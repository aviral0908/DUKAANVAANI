import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import { AuthShell } from '../../components/layout/AuthShell';
import { CaptchaWidget, getCaptchaConfig } from '../../components/auth/CaptchaWidget';
import { useAuth } from '../../contexts/AuthContext';
import { mapAuthErrorToTranslationKey } from '../../services/auth/authErrors';

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const { sendPasswordResetEmail, supabaseReady } = useAuth();

  const [email, setEmail] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleCaptcha = useCallback((token: string | null) => {
    setCaptchaToken(token);
  }, []);

  const captchaCfg = getCaptchaConfig();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabaseReady) {
      setErrorMsg(t('auth.errors.supabaseNotConfigured'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg(t('auth.errors.invalidEmail'));
      return;
    }
    if (captchaCfg.isConfigured && !captchaToken) {
      setErrorMsg(t('auth.captchaRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await sendPasswordResetEmail(email, captchaToken ?? undefined);
      if (res.error) {
        setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
        setCaptchaReset((c) => c + 1);
      } else {
        setSent(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')}>
      {sent ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h2 className="font-bold">{t('auth.resetSentTitle')}</h2>
              <p className="mt-1">{t('auth.resetSentMessage', { email: email.trim() })}</p>
            </div>
          </div>
          <Link
            to="/login"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 text-base font-semibold text-stone-800 hover:bg-stone-50"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t('auth.goToLogin')}</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
            >
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="block text-sm font-medium text-stone-800">
              {t('auth.emailLabel')}
            </label>
            <input
              id="forgot-email"
              type="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              className="h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
            />
          </div>

          <CaptchaWidget onTokenChange={handleCaptcha} resetCounter={captchaReset} />

          <button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-xl bg-amber-600 text-base font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
          >
            {submitting ? t('common.loading') : t('auth.sendResetLink')}
          </button>

          <p className="text-center text-sm">
            <Link to="/login" className="font-semibold text-amber-700 hover:underline">
              {t('auth.goToLogin')}
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
};
