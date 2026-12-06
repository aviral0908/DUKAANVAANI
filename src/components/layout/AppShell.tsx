import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Mic,
  Package,
  BookOpen,
  Receipt,
  Settings,
  Store,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { LanguageQuickSwitch } from '../language/LanguageQuickSwitch';

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, key: 'nav.dashboard', end: true },
  { to: '/voice', icon: Mic, key: 'nav.voicePos' },
  { to: '/inventory', icon: Package, key: 'nav.inventory' },
  { to: '/khata', icon: BookOpen, key: 'nav.khata' },
  { to: '/transactions', icon: Receipt, key: 'nav.transactions' },
  { to: '/settings', icon: Settings, key: 'nav.settings' },
];

export const AppShell: React.FC = () => {
  const { t } = useTranslation();
  const { shop, signOut } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-e border-stone-200 bg-white md:flex">
        <div className="flex items-center gap-3 border-b border-stone-200 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-base font-bold text-stone-900">
              {t('app.name')}
            </div>
            <div className="truncate text-xs text-stone-500">{shop?.name}</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, icon: Icon, key, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-amber-50 font-semibold text-amber-900'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span>{t(key)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-stone-200 p-3">
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-600 transition hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur-xs md:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white md:hidden">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-stone-900 md:text-base">
                {shop?.name ?? t('app.name')}
              </div>
              <div className="truncate text-xs text-stone-500">
                {shop ? t(`onboarding.businessTypes.${shop.business_type}`) : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LanguageQuickSwitch />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-200 bg-white md:hidden">
        {NAV_ITEMS.filter((item) => item.to !== '/transactions').map(
          ({ to, icon: Icon, key, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium ${
                  isActive ? 'text-amber-700' : 'text-stone-500'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate px-1">{t(key)}</span>
            </NavLink>
          )
        )}
      </nav>
    </div>
  );
};
