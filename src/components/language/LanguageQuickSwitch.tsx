import React, { useEffect, useRef, useState } from 'react';
import { Globe, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, getLanguageConfig } from '../../config/languages';
import { setAppLanguage } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';

export const LanguageQuickSwitch: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { t, i18n } = useTranslation();
  const { user, updateLanguagePreferences } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const current = getLanguageConfig(i18n.language);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSelect = async (code: string) => {
    setOpen(false);
    await setAppLanguage(code);
    if (user) {
      await updateLanguagePreferences({ preferred_language: code });
    }
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('language.quickSwitch')}
        aria-expanded={open}
        data-testid="language-quick-switch"
        className="flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 shadow-xs transition hover:border-amber-400 hover:bg-amber-50/50"
      >
        <Globe className="h-4 w-4 text-amber-600" />
        {!compact && <span className="max-w-[110px] truncate">{current.nativeName}</span>}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute end-0 z-50 mt-2 max-h-96 w-72 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-2 shadow-xl"
        >
          <div className="px-3 py-1.5 text-xs font-semibold text-stone-500">
            {t('language.chooseLanguage')}
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === current.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="menuitem"
                onClick={() => void handleSelect(lang.code)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-start text-sm transition ${
                  active
                    ? 'bg-amber-50 font-semibold text-amber-900'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                <span className="flex flex-col">
                  <span>{lang.nativeName}</span>
                  <span className="text-xs text-stone-500">{lang.name}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  {lang.dir === 'rtl' && (
                    <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">
                      {t('language.rtlBadge')}
                    </span>
                  )}
                  {active && <Check className="h-4 w-4 text-amber-600" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
