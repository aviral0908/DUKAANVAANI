import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, LogOut, ShieldAlert, Trash2 } from 'lucide-react';
import { SUPPORTED_LANGUAGES, getLanguageConfig } from '../config/languages';
import { useAuth } from '../contexts/AuthContext';
import { PasswordInput } from '../components/auth/PasswordInput';
import { mapAuthErrorToTranslationKey } from '../services/auth/authErrors';
import { MIN_PASSWORD_LENGTH } from '../services/auth/passwordStrength';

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

export const SettingsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const {
    user,
    profile,
    shop,
    updateShopDetails,
    updateLanguagePreferences,
    updateEmail,
    updatePhone,
    updatePassword,
    signOut,
    signOutAllDevices,
    deleteAccount,
  } = useAuth();

  // Shop Details State
  const [shopName, setShopName] = useState(shop?.name ?? '');
  const [businessType, setBusinessType] = useState(shop?.business_type ?? 'kirana');
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(
    shop?.low_stock_threshold ?? 5
  );
  const [shopMsg, setShopMsg] = useState<string | null>(null);

  // Language & Voice State
  const currentLang = getLanguageConfig(i18n.language).code;
  const [langMsg, setLangMsg] = useState<string | null>(null);
  const [shopErr, setShopErr] = useState<string | null>(null);

  // Email & Phone State
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [contactMsg, setContactMsg] = useState<string | null>(null);
  const [contactErr, setContactErr] = useState<string | null>(null);

  // Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  // Delete Account State
  const [deleteInput, setDeleteInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [sessionMsg, setSessionMsg] = useState<string | null>(null);

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setShopMsg(null);
    setShopErr(null);
    const res = await updateShopDetails({
      name: shopName,
      business_type: businessType,
      low_stock_threshold: Math.max(0, Number(lowStockThreshold) || 0),
    });
    if (res.error) {
      setShopErr(`${t('auth.errors.unknown')} (${res.error.message})`);
    } else {
      setShopMsg(t('settings.shopSaved'));
    }
  };

  const handleSelectLanguage = async (code: string) => {
    setLangMsg(null);
    const res = await updateLanguagePreferences({ preferred_language: code });
    if (!res.error) setLangMsg(t('settings.languageSaved'));
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactMsg(null);
    setContactErr(null);
    const res = await updateEmail(newEmail);
    if (res.error) {
      setContactErr(t(mapAuthErrorToTranslationKey(res.error)));
    } else {
      setContactMsg(t('settings.emailChangeSent'));
      setNewEmail('');
    }
  };

  const handleChangePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactMsg(null);
    setContactErr(null);
    const res = await updatePhone(newPhone);
    if (res.error) {
      setContactErr(t(mapAuthErrorToTranslationKey(res.error)));
    } else {
      setContactMsg(t('settings.phoneChangeSent'));
      setNewPhone('');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordErr(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordErr(t('auth.errors.weakPassword'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr(t('auth.errors.passwordMismatch'));
      return;
    }

    const res = await updatePassword(newPassword);
    if (res.error) {
      setPasswordErr(t(mapAuthErrorToTranslationKey(res.error)));
    } else {
      setPasswordMsg(t('settings.passwordChanged'));
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const handleLogoutAll = async () => {
    await signOutAllDevices();
    setSessionMsg(t('settings.logoutAllConfirm'));
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteInput.trim() !== t('settings.deleteConfirmWord')) return;
    setDeleting(true);
    setDeleteErr(null);
    const res = await deleteAccount();
    if (res.error) {
      setDeleteErr(t('settings.deleteError'));
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-stone-900">{t('settings.title')}</h1>

      {/* 1. Language & Voice Preferences */}
      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-stone-900">{t('settings.languageSection')}</h2>
          <p className="text-xs text-stone-500">{t('language.subtitle')}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === currentLang;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => void handleSelectLanguage(lang.code)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-start text-sm transition ${
                  active
                    ? 'border-amber-600 bg-amber-50 font-semibold text-amber-900'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <span className="truncate">
                  {lang.nativeName}{' '}
                  <span className="text-xs text-stone-500">({lang.name})</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-amber-600" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 border-t border-stone-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-sm text-stone-800">
            <input
              type="checkbox"
              checked={profile?.auto_detect_voice ?? true}
              onChange={(e) =>
                void updateLanguagePreferences({ auto_detect_voice: e.target.checked })
              }
              className="h-4 w-4 accent-amber-600"
            />
            <span>{t('language.autoDetect')}</span>
          </label>

          <label className="flex items-center gap-2 text-sm text-stone-800">
            <input
              type="checkbox"
              checked={profile?.tts_enabled ?? true}
              onChange={(e) =>
                void updateLanguagePreferences({ tts_enabled: e.target.checked })
              }
              className="h-4 w-4 accent-amber-600"
            />
            <span>{t('language.ttsEnabled')}</span>
          </label>
        </div>

        {langMsg && <p className="text-sm font-medium text-emerald-700">{langMsg}</p>}
      </section>

      {/* 2. Shop Details */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-lg font-bold text-stone-900">{t('settings.shopSection')}</h2>
        <form onSubmit={(e) => void handleSaveShop(e)} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              {t('settings.shopName')}
            </label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="h-11 w-full rounded-xl border border-stone-300 px-3 text-base"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              {t('settings.businessType')}
            </label>
            <select
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
            >
              {BUSINESS_TYPE_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(`onboarding.businessTypes.${key}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              {t('settings.lowStockThreshold')}
            </label>
            <input
              type="number"
              min={0}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-stone-300 px-3 text-base"
            />
          </div>

          <div className="sm:col-span-3 flex items-center gap-3">
            <button
              type="submit"
              className="h-11 rounded-xl bg-amber-600 px-5 text-sm font-semibold text-white hover:bg-amber-700"
            >
              {t('settings.saveShopSettings')}
            </button>
            {shopMsg && <span className="text-sm font-medium text-emerald-700">{shopMsg}</span>}
            {shopErr && <span className="text-sm font-medium text-red-700">{shopErr}</span>}
          </div>
        </form>
      </section>

      {/* 3. Email & Phone */}
      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <h2 className="text-lg font-bold text-stone-900">{t('settings.accountSection')}</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <form onSubmit={(e) => void handleChangeEmail(e)} className="space-y-2">
            <div className="text-xs text-stone-500">
              {t('settings.currentEmail')}: {user?.email || '—'}
            </div>
            <label className="block text-sm font-medium text-stone-700">
              {t('settings.newEmailLabel')}
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="h-11 flex-1 rounded-xl border border-stone-300 px-3 text-sm"
              />
              <button
                type="submit"
                className="h-11 rounded-xl border border-stone-300 px-4 text-sm font-semibold hover:bg-stone-50"
              >
                {t('settings.changeEmailButton')}
              </button>
            </div>
          </form>

          <form onSubmit={(e) => void handleChangePhone(e)} className="space-y-2">
            <div className="text-xs text-stone-500">
              {t('settings.currentPhone')}: {user?.phone || '—'}
            </div>
            <label className="block text-sm font-medium text-stone-700">
              {t('settings.newPhoneLabel')}
            </label>
            <div className="flex gap-2">
              <input
                type="tel"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+919876543210"
                className="h-11 flex-1 rounded-xl border border-stone-300 px-3 text-sm"
              />
              <button
                type="submit"
                className="h-11 rounded-xl border border-stone-300 px-4 text-sm font-semibold hover:bg-stone-50"
              >
                {t('settings.changePhoneButton')}
              </button>
            </div>
          </form>
        </div>
        {contactMsg && <p className="text-sm font-medium text-emerald-700">{contactMsg}</p>}
        {contactErr && <p className="text-sm text-red-700">{contactErr}</p>}
      </section>

      {/* 4. Password & Sessions */}
      <section className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <h2 className="text-lg font-bold text-stone-900">{t('settings.securitySection')}</h2>
        <form onSubmit={(e) => void handleChangePassword(e)} className="max-w-md space-y-3">
          <h3 className="text-sm font-semibold text-stone-800">
            {t('settings.changePasswordTitle')}
          </h3>
          <PasswordInput
            id="settings-new-password"
            label={t('settings.newPasswordLabel')}
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            showStrengthMeter
          />
          <PasswordInput
            id="settings-confirm-password"
            label={t('settings.confirmNewPasswordLabel')}
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
          />
          {passwordErr && <p className="text-sm text-red-700">{passwordErr}</p>}
          {passwordMsg && <p className="text-sm font-medium text-emerald-700">{passwordMsg}</p>}
          <button
            type="submit"
            className="h-11 rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white hover:bg-stone-800"
          >
            {t('settings.changePasswordButton')}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 pt-4">
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-stone-300 px-4 text-sm font-semibold text-stone-800 hover:bg-stone-50"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('settings.logoutButton')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogoutAll()}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>{t('settings.logoutAllDevicesButton')}</span>
          </button>
          <p className="text-xs text-stone-500">{t('settings.logoutAllHint')}</p>
          {sessionMsg && <span className="text-xs font-medium text-emerald-700">{sessionMsg}</span>}
        </div>
      </section>

      {/* 5. Danger Zone: Delete Account */}
      <section className="space-y-3 rounded-2xl border border-red-200 bg-red-50/60 p-5">
        <div className="flex items-center gap-2 text-red-800">
          <Trash2 className="h-5 w-5" />
          <h2 className="text-lg font-bold">{t('settings.deleteAccountTitle')}</h2>
        </div>
        <p className="text-sm text-red-900">{t('settings.deleteAccountWarning')}</p>

        <form onSubmit={(e) => void handleDeleteAccount(e)} className="max-w-md space-y-3">
          <label className="block text-xs font-semibold text-red-900">
            {t('settings.deleteTypePrompt')}
          </label>
          <input
            type="text"
            value={deleteInput}
            onChange={(e) => setDeleteInput(e.target.value)}
            placeholder={t('settings.deleteConfirmWord')}
            className="h-11 w-full rounded-xl border border-red-300 bg-white px-3 text-sm"
          />
          {deleteErr && <p className="text-xs font-medium text-red-700">{deleteErr}</p>}
          <button
            type="submit"
            disabled={deleting || deleteInput.trim() !== t('settings.deleteConfirmWord')}
            className="h-11 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? t('settings.deletingAccount') : t('settings.deleteAccountButton')}
          </button>
        </form>
      </section>
    </div>
  );
};
