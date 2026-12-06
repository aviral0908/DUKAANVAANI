import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Pencil, Trash2, IndianRupee, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  deleteCustomerById,
  fetchShopWorkspace,
  recordCustomerPayment,
  saveCustomer,
  type Customer,
} from '../services/shop/shopDataService';
import { filterByCrossScriptSearch } from '../utils/fuzzyMatch';
import { formatINR } from '../utils/numbers';
import { getErrorMessage } from '../utils/errors';

export const KhataPage: React.FC = () => {
  const { t } = useTranslation();
  const { shop } = useAuth();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Customer> | null>(null);
  const [aliasesInput, setAliasesInput] = useState('');
  const [payingCustomer, setPayingCustomer] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    if (!shop) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const ws = await fetchShopWorkspace(shop.id);
      setCustomers(ws.customers);
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    } finally {
      setLoading(false);
    }
  }, [shop, t]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const openEdit = (cust?: Customer) => {
    if (cust) {
      setEditing(cust);
      setAliasesInput(cust.aliases.join(', '));
    } else {
      setEditing({ name: '', phone: '', balance: 0, notes: '' });
      setAliasesInput('');
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !editing?.name?.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveCustomer(shop.id, {
        id: editing.id,
        name: editing.name,
        aliases: aliasesInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        phone: editing.phone?.trim() || null,
        balance: Number(editing.balance) || 0,
        notes: editing.notes?.trim() || null,
      });
      setEditing(null);
      await loadCustomers();
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !payingCustomer) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    setSaving(true);
    setErrorMsg(null);
    try {
      await recordCustomerPayment({
        shopId: shop.id,
        customer: payingCustomer,
        amount: amt,
      });
      setPayingCustomer(null);
      setPayAmount('');
      await loadCustomers();
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!shop || !window.confirm(t('khata.deleteConfirm'))) return;
    setErrorMsg(null);
    try {
      await deleteCustomerById(shop.id, id);
      await loadCustomers();
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    }
  };

  const totalReceivable = customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0);
  const filtered = filterByCrossScriptSearch(search, customers);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t('khata.title')}</h1>
          <p className="text-sm text-stone-600">
            {t('khata.totalReceivable')}:{' '}
            <span className="font-bold text-amber-700">{formatINR(totalReceivable)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEdit()}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          <span>{t('khata.addCustomer')}</span>
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute inset-y-0 start-3.5 my-auto h-5 w-5 text-stone-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('khata.searchPlaceholder')}
          className="h-12 w-full rounded-2xl border border-stone-300 bg-white ps-11 pe-4 text-base text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
        />
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-stone-500">{t('common.loading')}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
          {customers.length === 0 ? t('khata.emptyState') : t('common.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-stone-900">{c.name}</h2>
                  {c.phone && <p className="text-xs text-stone-500">{c.phone}</p>}
                  {c.aliases.length > 0 && (
                    <p className="text-xs text-stone-400">{c.aliases.join(' • ')}</p>
                  )}
                </div>
                <div className="text-end">
                  <div
                    className={`text-lg font-bold ${
                      c.balance > 0
                        ? 'text-red-700'
                        : c.balance < 0
                          ? 'text-emerald-700'
                          : 'text-stone-700'
                    }`}
                  >
                    {formatINR(Math.abs(c.balance))}
                  </div>
                  <div className="text-xs text-stone-500">
                    {c.balance > 0
                      ? t('khata.owesYou')
                      : c.balance < 0
                        ? t('khata.advanceCredit')
                        : t('khata.settled')}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setPayingCustomer(c);
                    setPayAmount(c.balance > 0 ? String(c.balance) : '');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <IndianRupee className="h-3.5 w-3.5" />
                  <span>{t('khata.recordPayment')}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    aria-label={t('common.edit')}
                    className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(c.id)}
                    aria-label={t('common.delete')}
                    className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4">
          <form
            onSubmit={(e) => void handleSaveCustomer(e)}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900">
                {editing.id ? t('khata.editCustomer') : t('khata.addCustomer')}
              </h2>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-stone-700">
                {t('khata.nameLabel')}
              </label>
              <input
                type="text"
                required
                value={editing.name ?? ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-base"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-stone-700">
                {t('khata.aliasesLabel')}
              </label>
              <input
                type="text"
                value={aliasesInput}
                onChange={(e) => setAliasesInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">
                  {t('khata.phoneLabel')}
                </label>
                <input
                  type="tel"
                  value={editing.phone ?? ''}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">
                  {t('khata.balanceLabel')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editing.balance ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, balance: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="h-11 flex-1 rounded-xl bg-amber-600 text-sm font-semibold text-white"
              >
                {saving ? t('common.saving') : t('common.save')}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-11 rounded-xl border border-stone-300 px-4 text-sm font-medium"
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        </div>
      )}

      {payingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4">
          <form
            onSubmit={(e) => void handleRecordPayment(e)}
            className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900">
                {t('khata.recordPayment')} — {payingCustomer.name}
              </h2>
              <button type="button" onClick={() => setPayingCustomer(null)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-stone-700">
                {t('khata.paymentAmount')}
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="h-12 w-full rounded-xl border border-stone-300 px-4 text-lg font-bold"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="h-11 flex-1 rounded-xl bg-emerald-600 text-sm font-semibold text-white"
              >
                {saving ? t('common.saving') : t('common.confirm')}
              </button>
              <button
                type="button"
                onClick={() => setPayingCustomer(null)}
                className="h-11 rounded-xl border border-stone-300 px-4 text-sm"
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
