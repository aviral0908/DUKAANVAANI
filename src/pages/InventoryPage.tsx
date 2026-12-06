import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  deleteProductById,
  fetchShopWorkspace,
  saveProduct,
  type Product,
} from '../services/shop/shopDataService';
import { filterByCrossScriptSearch } from '../utils/fuzzyMatch';
import { formatINR, formatIndianNumber } from '../utils/numbers';
import { getErrorMessage } from '../utils/errors';

const UNIT_KEYS = ['pcs', 'kg', 'g', 'litre', 'ml', 'packet', 'dozen', 'box'] as const;

export const InventoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { shop } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [aliasesInput, setAliasesInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    if (!shop) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const ws = await fetchShopWorkspace(shop.id);
      setProducts(ws.products);
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    } finally {
      setLoading(false);
    }
  }, [shop, t]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const openModal = (prod?: Product) => {
    if (prod) {
      setEditing(prod);
      setAliasesInput(prod.aliases.join(', '));
    } else {
      setEditing({
        name: '',
        unit: 'pcs',
        price: 0,
        stock: 0,
        low_stock_threshold: null,
        category: '',
      });
      setAliasesInput('');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !editing?.name?.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const aliases = aliasesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await saveProduct(shop.id, {
        id: editing.id,
        name: editing.name,
        aliases,
        unit: editing.unit || 'pcs',
        price: Number(editing.price) || 0,
        stock: Number(editing.stock) || 0,
        low_stock_threshold:
          editing.low_stock_threshold !== null && editing.low_stock_threshold !== undefined
            ? Number(editing.low_stock_threshold)
            : null,
        category: editing.category?.trim() || null,
      });
      setEditing(null);
      await loadProducts();
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!shop || !window.confirm(t('inventory.deleteConfirm'))) return;
    setErrorMsg(null);
    try {
      await deleteProductById(shop.id, id);
      await loadProducts();
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    }
  };

  const filtered = filterByCrossScriptSearch(search, products);
  const defaultThresh = shop?.low_stock_threshold ?? 5;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-stone-900">{t('inventory.title')}</h1>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          <span>{t('inventory.addProduct')}</span>
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute inset-y-0 start-3.5 my-auto h-5 w-5 text-stone-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('inventory.searchPlaceholder')}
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
          {products.length === 0 ? t('inventory.emptyState') : t('common.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((p) => {
            const thresh = p.low_stock_threshold ?? defaultThresh;
            const isOut = p.stock <= 0;
            const isLow = !isOut && p.stock <= thresh;

            return (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-stone-900">{p.name}</h2>
                    {p.aliases.length > 0 && (
                      <p className="text-xs text-stone-500">{p.aliases.join(' • ')}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isOut
                        ? 'bg-red-100 text-red-800'
                        : isLow
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {isOut
                      ? t('inventory.outOfStockBadge')
                      : isLow
                        ? t('inventory.lowStockBadge')
                        : t('inventory.inStockBadge')}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                  <div className="flex gap-5 text-sm">
                    <div>
                      <span className="text-stone-500">{t('common.price')}: </span>
                      <span className="font-bold text-stone-900">{formatINR(p.price)}</span>
                    </div>
                    <div>
                      <span className="text-stone-500">{t('common.quantity')}: </span>
                      <span className="font-semibold text-stone-800">
                        {formatIndianNumber(p.stock)} {p.unit}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal(p)}
                      aria-label={t('common.edit')}
                      className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(p.id)}
                      aria-label={t('common.delete')}
                      className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900">
                {editing.id ? t('inventory.editProduct') : t('inventory.addProduct')}
              </h2>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-stone-700">
                {t('inventory.nameLabel')}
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
                {t('inventory.aliasesLabel')}
              </label>
              <input
                type="text"
                value={aliasesInput}
                onChange={(e) => setAliasesInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
              />
              <p className="mt-1 text-xs text-stone-500">{t('inventory.aliasesHint')}</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  {t('inventory.priceLabel')}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={editing.price ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, price: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  {t('inventory.stockLabel')}
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={editing.stock ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, stock: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  {t('inventory.unitLabel')}
                </label>
                <select
                  value={editing.unit ?? 'pcs'}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  className="h-11 w-full rounded-xl border border-stone-300 px-2 text-sm"
                >
                  {UNIT_KEYS.map((u) => (
                    <option key={u} value={u}>
                      {t(`inventory.units.${u}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="h-11 flex-1 rounded-xl bg-amber-600 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {saving ? t('common.saving') : t('common.save')}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-11 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700"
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
