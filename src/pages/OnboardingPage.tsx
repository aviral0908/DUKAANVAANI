import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '../components/layout/AuthShell';
import { SUPPORTED_LANGUAGES, getLanguageConfig } from '../config/languages';
import { useAuth } from '../contexts/AuthContext';
import { setAppLanguage } from '../i18n';
import { mapAuthErrorToTranslationKey } from '../services/auth/authErrors';

const BUSINESS_TYPE_KEYS = [
  'kirana',
  'clothing',
  'pharmacy',
  'electronics',
  'hardware',
  'dairy',
  'stationery',
  'other',
] as const;

export const OnboardingPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { completeOnboarding, signOut } = useAuth();

  const [shopName, setShopName] = useState('');
  const [businessType, setBusinessType] = useState<string>('kirana');
  const [language, setLanguage] = useState<string>(() =>
    getLanguageConfig(i18n.language).code
  );
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLanguageChange = async (code: string) => {
    setLanguage(code);
    await setAppLanguage(code);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!shopName.trim()) return;

    setSubmitting(true);
    try {
      const res = await completeOnboarding({
        shopName,
        businessType,
        language,
        lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 0),
      });
      if (res.error) {
        const key = mapAuthErrorToTranslationKey(res.error);
        const baseMsg = t(key);
        const detail =
          key === 'auth.errors.unknown' && res.error.message
            ? ` (${res.error.message})`
            : '';
        setErrorMsg(`${baseMsg}${detail}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title={t('onboarding.title')} subtitle={t('onboarding.subtitle')}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="shop-name" className="block text-sm font-medium text-stone-800">
            {t('onboarding.shopNameLabel')}
          </label>
          <input
            id="shop-name"
            type="text"
            required
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder={t('onboarding.shopNamePlaceholder')}
            className="h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="business-type" className="block text-sm font-medium text-stone-800">
            {t('onboarding.businessTypeLabel')}
          </label>
          <select
            id="business-type"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
            className="h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
          >
            {BUSINESS_TYPE_KEYS.map((key) => (
              <option key={key} value={key}>
                {t(`onboarding.businessTypes.${key}`)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="onboarding-lang" className="block text-sm font-medium text-stone-800">
            {t('onboarding.languageLabel')}
          </label>
          <select
            id="onboarding-lang"
            value={language}
            onChange={(e) => void handleLanguageChange(e.target.value)}
            className="h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="low-stock" className="block text-sm font-medium text-stone-800">
            {t('onboarding.lowStockLabel')}
          </label>
          <input
            id="low-stock"
            type="number"
            min={0}
            step={1}
            required
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(Number(e.target.value))}
            className="h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
          />
          <p className="text-xs text-stone-500">{t('onboarding.lowStockHint')}</p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="h-12 w-full rounded-xl bg-amber-600 text-base font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
        >
          {submitting ? t('onboarding.creatingShop') : t('onboarding.submitButton')}
        </button>

        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full py-2 text-center text-sm font-medium text-stone-500 hover:text-stone-800"
        >
          {t('auth.useAnotherAccount')}
        </button>
      </form>
    </AuthShell>
  );
};
