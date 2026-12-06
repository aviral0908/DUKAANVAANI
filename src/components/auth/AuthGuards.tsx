import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';

export const FullScreenLoader: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div
      data-testid="auth-loading-screen"
      className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-6 text-center"
    >
      <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-amber-200 border-t-amber-600" />
      <p className="text-base font-medium text-stone-700">{t('app.loading')}</p>
    </div>
  );
};

/**
 * Guards authenticated application routes.
 * Prevents flicker during initial session restore, enforces email verification,
 * and ensures new users complete shop onboarding.
 */
export const ProtectedRoute: React.FC = () => {
  const { authStatus } = useAuth();
  const location = useLocation();

  if (authStatus === 'loading') {
    return <FullScreenLoader />;
  }
  if (authStatus === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (authStatus === 'unverified_email') {
    return <Navigate to="/verify-email" replace />;
  }
  if (authStatus === 'needs_onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
};

/**
 * Guards public auth pages (/login, /signup, /forgot-password).
 * Authenticated users skip login without flicker.
 */
export const PublicOnlyRoute: React.FC = () => {
  const { authStatus } = useAuth();

  if (authStatus === 'loading') {
    return <FullScreenLoader />;
  }
  if (authStatus === 'unverified_email') {
    return <Navigate to="/verify-email" replace />;
  }
  if (authStatus === 'needs_onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  if (authStatus === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

/**
 * Route accessible only when logged in with an unverified email.
 */
export const VerifyEmailRoute: React.FC = () => {
  const { authStatus } = useAuth();

  if (authStatus === 'loading') {
    return <FullScreenLoader />;
  }
  if (authStatus === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }
  if (authStatus === 'needs_onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  if (authStatus === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

/**
 * Route accessible only when verified and awaiting shop onboarding.
 */
export const OnboardingRoute: React.FC = () => {
  const { authStatus } = useAuth();

  if (authStatus === 'loading') {
    return <FullScreenLoader />;
  }
  if (authStatus === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }
  if (authStatus === 'unverified_email') {
    return <Navigate to="/verify-email" replace />;
  }
  if (authStatus === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};
