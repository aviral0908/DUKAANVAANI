import React from 'react';
import { Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageQuickSwitch } from '../language/LanguageQuickSwitch';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({ title, subtitle, children }) => {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-amber-50 via-stone-50 to-stone-100">
      <header className="mx-auto flex w-full max-w-lg items-center justify-between px-4 pt-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-bold text-stone-900">{t('app.name')}</div>
            <div className="text-xs text-stone-500">{t('app.tagline')}</div>
          </div>
        </div>
        <LanguageQuickSwitch />
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-6">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-lg sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-stone-900">{title}</h1>
            <p className="mt-1.5 text-sm text-stone-600">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
};
