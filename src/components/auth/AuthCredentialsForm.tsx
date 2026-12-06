import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Smartphone, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { mapAuthErrorToTranslationKey } from '../../services/auth/authErrors';
import { MIN_PASSWORD_LENGTH } from '../../services/auth/passwordStrength';
import {
  checkLoginLockout,
  getLocalLockoutStatus,
  recordLoginAttempt,
} from '../../services/auth/rateLimiter';
import { CaptchaWidget, getCaptchaConfig } from './CaptchaWidget';
import { PasswordInput } from './PasswordInput';

const COUNTRY_CODES = [
  { code: '+91', label: '🇮🇳 +91' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+971', label: '🇦🇪 +971' },
  { code: '+65', label: '🇸🇬 +65' },
];

export const AuthCredentialsForm: React.FC<{ mode: 'login' | 'signup' }> = ({ mode }) => {
  const { t } = useTranslation();
  const {
    supabaseReady,
    signInWithEmail,
    signUpWithEmail,
    signInWithPhoneOtp,
    verifyPhoneOtp,
    signInWithGoogle,
  } = useAuth();

  const [tab, setTab] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetCounter, setCaptchaResetCounter] = useState(0);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);

  const captchaCfg = getCaptchaConfig();

  const handleCaptchaToken = useCallback((token: string | null) => {
    setCaptchaToken(token);
  }, []);

  // Countdown tick for OTP resend
  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  // Countdown tick for login rate-limit lockout
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const id = setTimeout(() => setLockoutSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(id);
  }, [lockoutSeconds]);

  // Sync lockout state whenever email/phone changes in login mode
  useEffect(() => {
    if (mode !== 'login') return;
    const id = tab === 'email' ? email : `${countryCode}${phoneDigits}`;
    if (!id.trim()) {
      setLockoutSeconds(0);
      setAttemptsRemaining(null);
      return;
    }
    const local = getLocalLockoutStatus(id);
    setLockoutSeconds(local.isLocked ? local.retryAfterSeconds : 0);
    setAttemptsRemaining(
      local.failedAttempts > 0 && !local.isLocked ? local.attemptsRemaining : null
    );
  }, [countryCode, email, mode, phoneDigits, tab]);

  const validateCaptcha = (): boolean => {
    if (captchaCfg.isConfigured && !captchaToken) {
      setErrorMsg(t('auth.captchaRequired'));
      return false;
    }
    return true;
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!supabaseReady) {
      setErrorMsg(t('auth.errors.supabaseNotConfigured'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg(t('auth.errors.invalidEmail'));
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMsg(t('auth.errors.weakPassword'));
      return;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setErrorMsg(t('auth.errors.passwordMismatch'));
      return;
    }
    if (!validateCaptcha()) return;

    if (mode === 'login') {
      const lock = await checkLoginLockout(email);
      if (lock.isLocked) {
        setLockoutSeconds(lock.retryAfterSeconds);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await signInWithEmail(email, password, captchaToken ?? undefined);
        if (res.error) {
          const updatedLock = await recordLoginAttempt(email, false);
          if (updatedLock.isLocked) {
            setLockoutSeconds(updatedLock.retryAfterSeconds);
          } else if (updatedLock.failedAttempts > 0) {
            setAttemptsRemaining(updatedLock.attemptsRemaining);
          }
          setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
          setCaptchaResetCounter((c) => c + 1);
        } else {
          await recordLoginAttempt(email, true);
        }
      } else {
        const res = await signUpWithEmail(email, password, captchaToken ?? undefined);
        if (res.error) {
          setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
          setCaptchaResetCounter((c) => c + 1);
        } else if (res.needsEmailVerification) {
          setInfoMsg(t('auth.verifyEmailSubtitle', { email: email.trim() }));
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formattedPhone = `${countryCode}${phoneDigits.replace(/\D/g, '')}`;

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!supabaseReady) {
      setErrorMsg(t('auth.errors.supabaseNotConfigured'));
      return;
    }
    const cleanDigits = phoneDigits.replace(/\D/g, '');
    if (cleanDigits.length < 8 || cleanDigits.length > 13) {
      setErrorMsg(t('auth.errors.invalidPhone'));
      return;
    }
    if (!validateCaptcha()) return;

    const lock = await checkLoginLockout(formattedPhone);
    if (lock.isLocked) {
      setLockoutSeconds(lock.retryAfterSeconds);
      return;
    }

    setSubmitting(true);
    try {
      const res = await signInWithPhoneOtp(formattedPhone, captchaToken ?? undefined);
      if (res.error) {
        setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
        setCaptchaResetCounter((c) => c + 1);
      } else {
        setOtpSent(true);
        setResendTimer(30);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg(t('auth.errors.invalidOtp'));
      return;
    }

    const lock = await checkLoginLockout(formattedPhone);
    if (lock.isLocked) {
      setLockoutSeconds(lock.retryAfterSeconds);
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyPhoneOtp(formattedPhone, otpCode);
      if (res.error) {
        const updated = await recordLoginAttempt(formattedPhone, false);
        if (updated.isLocked) setLockoutSeconds(updated.retryAfterSeconds);
        setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
      } else {
        await recordLoginAttempt(formattedPhone, true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    if (!supabaseReady) {
      setErrorMsg(t('auth.errors.supabaseNotConfigured'));
      return;
    }
    setSubmitting(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
      setSubmitting(false);
    }
  };

  const isLockedOut = lockoutSeconds > 0;

  return (
    <div className="space-y-5">
      {!supabaseReady && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <span>{t('auth.errors.supabaseNotConfigured')}</span>
        </div>
      )}

      {isLockedOut && (
        <div
          role="alert"
          data-testid="auth-lockout-banner"
          className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-sm font-medium text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>{t('auth.lockoutWarning', { seconds: lockoutSeconds })}</span>
        </div>
      )}

      {errorMsg && !isLockedOut && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <p>{errorMsg}</p>
          {attemptsRemaining !== null && attemptsRemaining > 0 && (
            <p className="mt-1 text-xs text-red-700">
              {t('auth.attemptsRemaining', { count: attemptsRemaining })}
            </p>
          )}
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Auth Method Tabs */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1">
        <button
          type="button"
          onClick={() => {
            setTab('email');
            setErrorMsg(null);
          }}
          className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition ${
            tab === 'email'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Mail className="h-4 w-4" />
          <span>{t('auth.emailTab')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('phone');
            setErrorMsg(null);
          }}
          className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition ${
            tab === 'phone'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Smartphone className="h-4 w-4" />
          <span>{t('auth.phoneTab')}</span>
        </button>
      </div>

      {tab === 'email' ? (
        <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-sm font-medium text-stone-800">
              {t('auth.emailLabel')}
            </label>
            <input
              id="auth-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              className="h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
            />
          </div>

          <PasswordInput
            id="auth-password"
            label={t('auth.passwordLabel')}
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            showStrengthMeter={mode === 'signup'}
          />

          {mode === 'signup' && (
            <PasswordInput
              id="auth-confirm-password"
              label={t('auth.confirmPasswordLabel')}
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder={t('auth.confirmPasswordPlaceholder')}
              autoComplete="new-password"
            />
          )}

          {mode === 'login' && (
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-sm font-medium text-amber-700 hover:underline"
              >
                {t('auth.forgotPasswordLink')}
              </Link>
            </div>
          )}

          <CaptchaWidget
            onTokenChange={handleCaptchaToken}
            resetCounter={captchaResetCounter}
          />

          <button
            type="submit"
            disabled={submitting || isLockedOut}
            className="h-12 w-full rounded-xl bg-amber-600 text-base font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? t('common.loading')
              : mode === 'login'
                ? t('auth.loginButton')
                : t('auth.signupButton')}
          </button>
        </form>
      ) : !otpSent ? (
        <form onSubmit={(e) => void handleSendOtp(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-phone" className="block text-sm font-medium text-stone-800">
              {t('auth.phoneLabel')}
            </label>
            <div className="flex gap-2">
              <select
                aria-label={t('auth.countryCodeLabel')}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="h-12 rounded-xl border border-stone-300 bg-white px-3 text-base font-medium text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                id="auth-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                value={phoneDigits}
                onChange={(e) => setPhoneDigits(e.target.value)}
                placeholder={t('auth.phonePlaceholder')}
                className="h-12 flex-1 rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
              />
            </div>
          </div>

          <CaptchaWidget
            onTokenChange={handleCaptchaToken}
            resetCounter={captchaResetCounter}
          />

          <button
            type="submit"
            disabled={submitting || isLockedOut}
            className="h-12 w-full rounded-xl bg-amber-600 text-base font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? t('common.loading') : t('auth.sendOtp')}
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-otp" className="block text-sm font-medium text-stone-800">
              {t('auth.otpLabel')} ({formattedPhone})
            </label>
            <input
              id="auth-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
              placeholder={t('auth.otpPlaceholder')}
              className="h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-center text-xl font-bold tracking-[0.35em] text-stone-900 outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || isLockedOut}
            className="h-12 w-full rounded-xl bg-amber-600 text-base font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? t('common.loading') : t('auth.verifyOtp')}
          </button>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setOtpCode('');
                setErrorMsg(null);
              }}
              className="font-medium text-stone-600 hover:text-stone-900"
            >
              {t('auth.changePhone')}
            </button>
            <button
              type="button"
              disabled={resendTimer > 0 || submitting}
              onClick={(e) => void handleSendOtp(e as unknown as React.FormEvent)}
              className="font-medium text-amber-700 hover:underline disabled:text-stone-400"
            >
              {resendTimer > 0
                ? t('auth.resendIn', { seconds: resendTimer })
                : t('auth.resendOtp')}
            </button>
          </div>
        </form>
      )}

      {/* Divider + Google OAuth */}
      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-stone-200" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-white px-3 text-stone-500">{t('auth.orDivider')}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleGoogle()}
        disabled={submitting}
        className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold text-stone-800 shadow-xs transition hover:bg-stone-50 disabled:opacity-60"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.23 1.16-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.21 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5 14.01c-.25-.73-.39-1.51-.39-2.31 0-.8.14-1.58.39-2.31V6.25H1.01A11.96 11.96 0 0 0 0 11.7c0 1.93.46 3.75 1.01 5.45l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.86L5 10c.98-2.96 3.74-5.25 7-5.25Z"
          />
        </svg>
        <span>{t('auth.googleButton')}</span>
      </button>

      {/* Footer Switch Link */}
      <p className="text-center text-sm text-stone-600">
        {mode === 'login' ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
        <Link
          to={mode === 'login' ? '/signup' : '/login'}
          className="font-semibold text-amber-700 hover:underline"
        >
          {mode === 'login' ? t('auth.goToSignup') : t('auth.goToLogin')}
        </Link>
      </p>
    </div>
  );
};
