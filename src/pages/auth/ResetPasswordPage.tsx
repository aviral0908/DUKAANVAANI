import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { AuthShell } from '../../components/layout/AuthShell';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { mapAuthErrorToTranslationKey } from '../../services/auth/authErrors';
import { MIN_PASSWORD_LENGTH } from '../../services/auth/passwordStrength';

export const ResetPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { authStatus, session, isPasswordRecovery, updatePassword } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingCode, setCheckingCode] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Handle PKCE ?code= exchange if arriving directly from email reset link
  useEffect(() => {
    let active = true;
    const exchangeIfNeeded = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        if (code && supabase) {
          await supabase.auth.exchangeCodeForSession(code);
        }
      } catch {
        // Handled cleanly below if session remains missing
      } finally {
        if (active) setCheckingCode(false);
      }
    };
    void exchangeIfNeeded();
    return () => {
      active = false;
    };
  }, []);

  const hasValidSession = Boolean(session || isPasswordRecovery);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setErrorMsg(t('auth.errors.weakPassword'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(t('auth.errors.passwordMismatch'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await updatePassword(newPassword);
      if (res.error) {
        setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
      } else {
        setSuccess(true);
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 1200);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')}>
      {checkingCode || authStatus === 'loading' ? (
        <div className="py-8 text-center text-sm text-stone-600">{t('common.loading')}</div>
      ) : success ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{t('auth.passwordUpdatedMessage')}</span>
        </div>
      ) : !hasValidSession ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <span>{t('auth.recoveryInvalid')}</span>
          </div>
          <Link
            to="/forgot-password"
            className="flex h-12 w-full items-center justify-center rounded-xl bg-amber-600 text-base font-semibold text-white hover:bg-amber-700"
          >
            {t('auth.sendResetLink')}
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

          <PasswordInput
            id="reset-new-password"
            label={t('auth.newPasswordLabel')}
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            showStrengthMeter
          />

          <PasswordInput
            id="reset-confirm-password"
            label={t('auth.confirmPasswordLabel')}
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder={t('auth.confirmPasswordPlaceholder')}
            autoComplete="new-password"
          />

          <button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-xl bg-amber-600 text-base font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
          >
            {submitting ? t('common.loading') : t('auth.updatePasswordButton')}
          </button>
        </form>
      )}
    </AuthShell>
  );
};
