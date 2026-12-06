import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '../../components/layout/AuthShell';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

export const AuthCallbackPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { authStatus, refreshAuthState } = useAuth();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    const completeCallback = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const errDesc = params.get('error_description') || params.get('error');
        if (errDesc) {
          if (active) setError(true);
          return;
        }
        const code = params.get('code');
        if (code && supabase) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exErr) {
            if (active) setError(true);
            return;
          }
        }
        await refreshAuthState();
      } catch {
        if (active) setError(true);
      }
    };

    void completeCallback();
    return () => {
      active = false;
    };
  }, [refreshAuthState]);

  useEffect(() => {
    if (error || authStatus === 'loading') return;
    if (authStatus === 'authenticated') {
      navigate('/', { replace: true });
    } else if (authStatus === 'needs_onboarding') {
      navigate('/onboarding', { replace: true });
    } else if (authStatus === 'unverified_email') {
      navigate('/verify-email', { replace: true });
    }
  }, [authStatus, error, navigate]);

  return (
    <AuthShell title={t('app.name')} subtitle={t('auth.callbackCompleting')}>
      {error ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {t('auth.callbackError')}
          </div>
          <Link
            to="/login"
            className="flex h-12 w-full items-center justify-center rounded-xl bg-amber-600 text-base font-semibold text-white"
          >
            {t('auth.goToLogin')}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-8">
          <div className="mb-3 h-10 w-10 animate-spin rounded-full border-4 border-amber-200 border-t-amber-600" />
          <p className="text-sm text-stone-600">{t('auth.callbackCompleting')}</p>
        </div>
      )}
    </AuthShell>
  );
};
