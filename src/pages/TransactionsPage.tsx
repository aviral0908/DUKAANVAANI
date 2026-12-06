import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchShopWorkspace,
  type TransactionRecord,
} from '../services/shop/shopDataService';
import { formatINR } from '../utils/numbers';
import { formatLocalizedDateTime } from '../utils/dates';
import { getErrorMessage } from '../utils/errors';

export const TransactionsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { shop } = useAuth();

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!shop) return;
    setErrorMsg(null);
    fetchShopWorkspace(shop.id)
      .then((ws) => setTransactions(ws.transactions))
      .catch((err) => {
        const detail = getErrorMessage(err);
        setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
      })
      .finally(() => setLoading(false));
  }, [shop, t]);

  const visible =
    filter === 'all' ? transactions : transactions.filter((tx) => tx.type === filter);

  const txTypeLabel = (type: TransactionRecord['type']) => {
    if (type === 'sale') return t('voice.txTypes.ADD_SALE');
    if (type === 'khata') return t('voice.txTypes.ADD_KHATA');
    if (type === 'payment') return t('voice.txTypes.RECORD_PAYMENT');
    return t('voice.txTypes.ADD_STOCK');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-stone-900">{t('transactions.title')}</h1>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'sale', 'khata', 'payment', 'stock_in'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === f
                  ? 'bg-amber-600 text-white'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              {f === 'all' ? t('transactions.filterAll') : txTypeLabel(f)}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-stone-500">{t('common.loading')}</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
          {t('transactions.emptyState')}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((tx) => (
            <div
              key={tx.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    {txTypeLabel(tx.type)}
                  </span>
                  <div className="mt-1 text-xs text-stone-500">
                    {formatLocalizedDateTime(tx.created_at, i18n.language)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-lg font-bold text-stone-900">
                    {formatINR(tx.total_amount)}
                  </div>
                  {tx.payment_method && (
                    <div className="text-xs text-stone-500">
                      {t(`voice.paymentMethods.${tx.payment_method}`)}
                    </div>
                  )}
                </div>
              </div>

              {tx.customer_name && (
                <div className="mt-2 text-sm text-stone-700">
                  <span className="font-medium text-stone-500">
                    {t('transactions.customerLabel')}:{' '}
                  </span>
                  <span>{tx.customer_name}</span>
                </div>
              )}

              {tx.transaction_items && tx.transaction_items.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {tx.transaction_items.map((item) => (
                    <span
                      key={item.id}
                      className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs text-stone-700"
                    >
                      {item.quantity} {item.unit} {item.product_name} ({formatINR(item.line_total)})
                    </span>
                  ))}
                </div>
              )}

              {tx.transcript && (
                <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">
                  <span className="font-semibold">{t('transactions.transcriptLabel')}: </span>
                  “{tx.transcript}”
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
