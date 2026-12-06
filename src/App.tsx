import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import {
  OnboardingRoute,
  ProtectedRoute,
  PublicOnlyRoute,
  VerifyEmailRoute,
} from './components/auth/AuthGuards';
import { FirstLaunchLanguageModal } from './components/language/FirstLaunchLanguageModal';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { AuthCallbackPage } from './pages/auth/AuthCallbackPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { VoicePosPage } from './pages/VoicePosPage';
import { InventoryPage } from './pages/InventoryPage';
import { KhataPage } from './pages/KhataPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { SettingsPage } from './pages/SettingsPage';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-stone-50 p-6">
          <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-md">
            <h1 className="text-lg font-bold text-red-700">DukaanVaani</h1>
            <p className="mt-2 text-sm text-stone-700">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 h-10 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AppRoutes: React.FC = () => (
  <Routes>
    {/* OAuth & Email verification callback */}
    <Route path="/auth/callback" element={<AuthCallbackPage />} />
    {/* Dedicated password recovery flow */}
    <Route path="/reset-password" element={<ResetPasswordPage />} />

    {/* Public auth pages (authenticated users skip login) */}
    <Route element={<PublicOnlyRoute />}>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    </Route>

    {/* Email verification gate */}
    <Route element={<VerifyEmailRoute />}>
      <Route path="/verify-email" element={<VerifyEmailPage />} />
    </Route>

    {/* First-time shop onboarding */}
    <Route element={<OnboardingRoute />}>
      <Route path="/onboarding" element={<OnboardingPage />} />
    </Route>

    {/* Protected shop application */}
    <Route element={<ProtectedRoute />}>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/voice" element={<VoicePosPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/khata" element={<KhataPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Route>

    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export const App: React.FC = () => (
  <AppErrorBoundary>
    <AuthProvider>
      <BrowserRouter>
        <FirstLaunchLanguageModal />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </AppErrorBoundary>
);

export default App;
