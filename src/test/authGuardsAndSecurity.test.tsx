import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import {
  OnboardingRoute,
  ProtectedRoute,
  PublicOnlyRoute,
  VerifyEmailRoute,
} from '../components/auth/AuthGuards';
import type { AuthContextValue, AuthStatus } from '../contexts/AuthContext';
import { mapAuthErrorToTranslationKey } from '../services/auth/authErrors';
import { evaluatePasswordStrength } from '../services/auth/passwordStrength';
import {
  getLocalLockoutStatus,
  recordLocalLoginAttempt,
} from '../services/auth/rateLimiter';

const mockUseAuth = vi.fn<() => Partial<AuthContextValue>>();

vi.mock('../contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../contexts/AuthContext')>();
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
  };
});

function renderGuardedRoutes(status: AuthStatus, initialEntry: string) {
  mockUseAuth.mockReturnValue({ authStatus: status });

  return render(
    React.createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
      React.createElement(
        Routes,
        null,
        React.createElement(
          Route,
          { element: React.createElement(PublicOnlyRoute) },
          React.createElement(Route, {
            path: '/login',
            element: React.createElement('div', null, 'LOGIN_PAGE'),
          })
        ),
        React.createElement(
          Route,
          { element: React.createElement(VerifyEmailRoute) },
          React.createElement(Route, {
            path: '/verify-email',
            element: React.createElement('div', null, 'VERIFY_EMAIL_PAGE'),
          })
        ),
        React.createElement(
          Route,
          { element: React.createElement(OnboardingRoute) },
          React.createElement(Route, {
            path: '/onboarding',
            element: React.createElement('div', null, 'ONBOARDING_PAGE'),
          })
        ),
        React.createElement(
          Route,
          { element: React.createElement(ProtectedRoute) },
          React.createElement(Route, {
            path: '/',
            element: React.createElement('div', null, 'PROTECTED_APP'),
          })
        )
      )
    )
  );
}

describe('Auth guards, security rules, rate limiting, and error mapping', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows loading state without flicker when authStatus is loading', () => {
    renderGuardedRoutes('loading', '/');
    expect(screen.getByTestId('auth-loading-screen')).toBeInTheDocument();
    expect(screen.queryByText('LOGIN_PAGE')).not.toBeInTheDocument();
    expect(screen.queryByText('PROTECTED_APP')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected route to /login', () => {
    renderGuardedRoutes('unauthenticated', '/');
    expect(screen.getByText('LOGIN_PAGE')).toBeInTheDocument();
  });

  it('redirects unverified email users to /verify-email before accessing app', () => {
    renderGuardedRoutes('unverified_email', '/');
    expect(screen.getByText('VERIFY_EMAIL_PAGE')).toBeInTheDocument();
  });

  it('redirects verified users without a shop to /onboarding', () => {
    renderGuardedRoutes('needs_onboarding', '/');
    expect(screen.getByText('ONBOARDING_PAGE')).toBeInTheDocument();
  });

  it('allows authenticated users into protected app and skips /login', () => {
    renderGuardedRoutes('authenticated', '/');
    expect(screen.getByText('PROTECTED_APP')).toBeInTheDocument();

    renderGuardedRoutes('authenticated', '/login');
    expect(screen.queryByText('LOGIN_PAGE')).not.toBeInTheDocument();
    expect(screen.getAllByText('PROTECTED_APP').length).toBeGreaterThan(0);
  });

  it('enforces minimum 8-character password rule and strength levels', () => {
    expect(evaluatePasswordStrength('abc123').isValid).toBe(false);
    expect(evaluatePasswordStrength('abc12345').minLengthMet).toBe(true);
    expect(evaluatePasswordStrength('abc12345').isValid).toBe(true);
    expect(evaluatePasswordStrength('StrongPass@2026').level).toBe('strong');
  });

  it('locks out account after 5 failed login attempts and clears on success', () => {
    const now = 1_700_000_000_000;
    for (let i = 0; i < 4; i++) {
      const st = recordLocalLoginAttempt('shop@example.com', false, now + i * 1000);
      expect(st.isLocked).toBe(false);
    }
    const locked = recordLocalLoginAttempt('shop@example.com', false, now + 5000);
    expect(locked.isLocked).toBe(true);
    expect(locked.retryAfterSeconds).toBe(60);

    const check = getLocalLockoutStatus('shop@example.com', now + 10_000);
    expect(check.isLocked).toBe(true);
    expect(check.retryAfterSeconds).toBe(55);

    const reset = recordLocalLoginAttempt('shop@example.com', true, now + 15_000);
    expect(reset.isLocked).toBe(false);
    expect(reset.failedAttempts).toBe(0);
  });

  it('maps Supabase auth errors to translated i18n keys', () => {
    expect(mapAuthErrorToTranslationKey({ code: 'invalid_credentials' })).toBe(
      'auth.errors.invalidCredentials'
    );
    expect(mapAuthErrorToTranslationKey({ code: 'user_already_exists' })).toBe(
      'auth.errors.userExists'
    );
    expect(mapAuthErrorToTranslationKey({ code: 'otp_expired' })).toBe(
      'auth.errors.otpExpired'
    );
    expect(mapAuthErrorToTranslationKey({ message: 'Failed to fetch' })).toBe(
      'auth.errors.networkError'
    );
  });

  it('never exposes Supabase service-role key or Gemini API key anywhere in src/', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const p = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(p) : [p];
      });

    for (const file of walk(srcRoot)) {
      if (file.endsWith('.test.ts') || file.endsWith('.test.tsx')) continue;
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toContain('SERVICE_ROLE');
      expect(content).not.toContain('GEMINI_API_KEY');
    }
  });

  it('grants authenticated table permissions while enforcing RLS across all user tables in SQL migration', () => {
    const sqlPath = path.resolve(
      process.cwd(),
      'supabase/migrations/202612060001_initial_schema.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');

    for (const table of [
      'user_profiles',
      'shops',
      'shop_members',
      'products',
      'customers',
      'transactions',
      'transaction_items',
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
      expect(sql).toContain(
        `grant select, insert, update, delete on public.${table} to authenticated;`
      );
    }
    expect(sql).toContain('alter table public.auth_rate_limits enable row level security;');
    expect(sql).toContain('revoke all on public.auth_rate_limits from anon, authenticated;');
  });
});
