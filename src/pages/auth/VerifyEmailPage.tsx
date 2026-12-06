import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MailCheck, RefreshCw, LogOut } from 'lucide-react';
import { AuthShell } from '../../components/layout/AuthShell';
import { useAuth } from '../../contexts/AuthContext';
import { mapAuthErrorToTranslationKey } from '../../services/auth/authErrors';

export const VerifyEmailPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, resendVerificationEmail, refreshAuthState, signOut } = useAuth();

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const email = user?.email ?? '';

  const handleResend = async () => {
    if (!email) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await resendVerificationEmail(email);
      if (res.error) {
        setErrorMsg(t(mapAuthErrorToTranslationKey(res.error)));
      } else {
        setStatusMsg(t('auth.verificationResent'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheck = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await refreshAuthState();
      setErrorMsg(t('auth.notVerifiedYet'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.verifyEmailTitle')}
      subtitle={t('auth.verifyEmailSubtitle', { email })}
    >
      <div className="space-y-4">
        <div className="flex justify-center py-2">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <MailCheck className="h-8 w-8" />
          </div>
        </div>

        {statusMsg && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleCheck()}
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-600 text-base font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" />
          <span>{t('auth.checkVerification')}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={busy || !email}
          className="h-12 w-full rounded-xl border border-stone-300 bg-white text-base font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-60"
        >
          {t('auth.resendVerification')}
        </button>

        <button
          type="button"
          onClick={() => void signOut()}
          className="flex h-11 w-full items-center justify-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900"
        >
          <LogOut className="h-4 w-4" />
          <span>{t('auth.useAnotherAccount')}</span>
        </button>
      </div>
    </AuthShell>
  );
};
