import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mic, TrendingUp, BookOpen, AlertTriangle, Package } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchShopWorkspace,
  type ShopWorkspaceData,
} from '../services/shop/shopDataService';
import { formatINR, formatIndianNumber } from '../utils/numbers';
import { formatLocalizedDateTime } from '../utils/dates';
import { getErrorMessage } from '../utils/errors';

export const DashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { shop } = useAuth();
  const [data, setData] = useState<ShopWorkspaceData>({
    products: [],
    customers: [],
    transactions: [],
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!shop) return;
    let active = true;
    setErrorMsg(null);
    fetchShopWorkspace(shop.id)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          const detail = getErrorMessage(err);
          setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shop, t]);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const todaySales = data.transactions
    .filter(
      (tx) =>
        (tx.type === 'sale' || tx.type === 'khata') &&
        new Date(tx.created_at) >= startOfToday
    )
    .reduce((sum, tx) => sum + tx.total_amount, 0);

  const pendingUdhar = data.customers.reduce(
    (sum, c) => sum + Math.max(0, c.balance),
    0
  );

  const defaultThreshold = shop?.low_stock_threshold ?? 5;
  const lowStockProducts = data.products.filter(
    (p) => p.stock <= (p.low_stock_threshold ?? defaultThreshold)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-r from-amber-600 to-orange-600 p-6 text-white shadow-md sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">
            {t('dashboard.welcome', { shop: shop?.name ?? t('app.name') })}
          </h1>
          <p className="mt-1 text-sm text-amber-100">{t('dashboard.quickVoicePrompt')}</p>
        </div>
        <Link
          to="/voice"
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-sm font-bold text-amber-700 shadow-sm transition hover:bg-amber-50"
        >
          <Mic className="h-5 w-5" />
          <span>{t('nav.voicePos')}</span>
        </Link>
      </div>

      {/* KPI Cards */}
      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={<TrendingUp className="h-5 w-5 text-emerald-600" />}
          label={t('dashboard.todaySales')}
          value={loading ? '...' : formatINR(todaySales)}
        />
        <StatCard
          icon={<BookOpen className="h-5 w-5 text-amber-600" />}
          label={t('dashboard.pendingUdhar')}
          value={loading ? '...' : formatINR(pendingUdhar)}
        />
        <StatCard
          icon={<AlertTriangle className="h-5 w-5 text-red-600" />}
          label={t('dashboard.lowStockItems')}
          value={loading ? '...' : formatIndianNumber(lowStockProducts.length)}
        />
        <StatCard
          icon={<Package className="h-5 w-5 text-sky-600" />}
          label={t('dashboard.totalProducts')}
          value={loading ? '...' : formatIndianNumber(data.products.length)}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Low Stock Alert List */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">
              {t('dashboard.lowStockAlertTitle')}
            </h2>
            <Link to="/inventory" className="text-xs font-semibold text-amber-700 hover:underline">
              {t('dashboard.viewAll')}
            </Link>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="py-4 text-sm text-stone-500">{t('dashboard.noLowStock')}</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {lowStockProducts.slice(0, 5).map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-stone-800">{p.name}</span>
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                    {formatIndianNumber(p.stock)} {p.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Transactions */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">
              {t('dashboard.recentTransactions')}
            </h2>
            <Link
              to="/transactions"
              className="text-xs font-semibold text-amber-700 hover:underline"
            >
              {t('dashboard.viewAll')}
            </Link>
          </div>
          {data.transactions.length === 0 ? (
            <p className="py-4 text-sm text-stone-500">{t('transactions.emptyState')}</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {data.transactions.slice(0, 5).map((tx) => (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-stone-900">
                      {tx.customer_name || tx.transcript || tx.type}
                    </div>
                    <div className="text-xs text-stone-500">
                      {formatLocalizedDateTime(tx.created_at, i18n.language)}
                    </div>
                  </div>
                  <div className="shrink-0 font-bold text-stone-900">
                    {formatINR(tx.total_amount)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon,
  label,
  value,
}) => (
  <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
    <div className="flex items-center justify-between">
      <span className="text-xs font-medium text-stone-500">{label}</span>
      {icon}
    </div>
    <div className="mt-2 text-xl font-bold text-stone-900 sm:text-2xl">{value}</div>
  </div>
);
