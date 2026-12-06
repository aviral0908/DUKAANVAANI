import React, { useState } from 'react';
import { Globe, Check, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, getLanguageConfig } from '../../config/languages';
import { hasChosenInitialLanguage, setAppLanguage } from '../../i18n';

interface FirstLaunchLanguageModalProps {
  onDismiss?: () => void;
}

export const FirstLaunchLanguageModal: React.FC<FirstLaunchLanguageModalProps> = ({
  onDismiss,
}) => {
  const { t, i18n } = useTranslation();
  const [visible, setVisible] = useState<boolean>(() => !hasChosenInitialLanguage());
  const [selectedCode, setSelectedCode] = useState<string>(() =>
    getLanguageConfig(i18n.language).code
  );

  if (!visible) return null;

  const selectedConfig = getLanguageConfig(selectedCode);

  const handlePreviewLanguage = async (code: string) => {
    setSelectedCode(code);
    await setAppLanguage(code, { markPicked: false });
  };

  const handleContinue = async () => {
    await setAppLanguage(selectedCode, { markPicked: true });
    setVisible(false);
    onDismiss?.();
  };

  return (
    <div
      data-testid="first-launch-language-picker"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="border-b border-stone-200 bg-amber-50/70 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-600 text-white">
              <Globe className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-stone-900">
                {t('language.welcomeTitle')}
              </h1>
              <p className="text-sm text-stone-600">{t('language.welcomeSubtitle')}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === selectedCode;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => void handlePreviewLanguage(lang.code)}
                data-testid={`lang-option-${lang.code}`}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 text-start transition ${
                  active
                    ? 'border-amber-600 bg-amber-50 ring-2 ring-amber-200'
                    : 'border-stone-200 bg-white hover:border-amber-300 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-bold text-stone-900">
                      {lang.nativeName}
                    </div>
                    <div className="text-xs font-medium text-stone-500">{lang.name}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    {lang.dir === 'rtl' && (
                      <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">
                        {t('language.rtlBadge')}
                      </span>
                    )}
                    {active && <Check className="h-5 w-5 text-amber-600" />}
                  </div>
                </div>
                <p
                  dir={lang.dir}
                  className="mt-2 line-clamp-2 text-xs text-stone-600"
                >
                  “{lang.sampleCommand}”
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-6 py-4 sm:flex-row">
          <p className="text-xs text-stone-500">{t('language.configNote')}</p>
          <button
            type="button"
            onClick={() => void handleContinue()}
            data-testid="first-launch-continue"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 text-base font-semibold text-white shadow-sm transition hover:bg-amber-700 sm:w-auto"
          >
            <span>
              {t('language.continueWith', { language: selectedConfig.nativeName })}
            </span>
            <ArrowRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        </div>
      </div>
    </div>
  );
};
