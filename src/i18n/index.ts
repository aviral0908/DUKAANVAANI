import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import {
  DEFAULT_LANGUAGE_CODE,
  SUPPORTED_LANGUAGES,
  getLanguageConfig,
  isSupportedLanguage,
} from '../config/languages';

export const LANGUAGE_STORAGE_KEY = 'dukaanvaani_language';
export const LANGUAGE_PICKED_STORAGE_KEY = 'dukaanvaani_lang_selected';

interface LocaleModule {
  default?: Record<string, unknown>;
  [key: string]: unknown;
}

const localeModules = import.meta.glob<LocaleModule>('../locales/*.json', {
  eager: true,
});

const resources: Record<string, { translation: Record<string, unknown> }> = {};

for (const lang of SUPPORTED_LANGUAGES) {
  const path = `../locales/${lang.code}.json`;
  const mod = localeModules[path];
  if (mod) {
    resources[lang.code] = {
      translation: (mod.default ?? mod) as Record<string, unknown>,
    };
  }
}

export function getSavedLanguage(): string {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && isSupportedLanguage(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access failures (e.g. SSR or restricted privacy contexts)
  }
  return DEFAULT_LANGUAGE_CODE;
}

export function hasChosenInitialLanguage(): boolean {
  try {
    return localStorage.getItem(LANGUAGE_PICKED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function applyLanguageDocumentEffects(languageCode: string): void {
  const config = getLanguageConfig(languageCode);
  if (typeof document !== 'undefined') {
    document.documentElement.dir = config.dir;
    document.documentElement.lang = config.speechLocale;
    document.documentElement.dataset.langCode = config.code;
    document.documentElement.style.setProperty('--font-app', config.fontFamily);
  }
}

export async function setAppLanguage(
  languageCode: string,
  options?: { markPicked?: boolean }
): Promise<void> {
  const config = getLanguageConfig(languageCode);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, config.code);
    if (options?.markPicked !== false) {
      localStorage.setItem(LANGUAGE_PICKED_STORAGE_KEY, 'true');
    }
  } catch {
    // Ignore storage errors
  }
  applyLanguageDocumentEffects(config.code);
  await i18n.changeLanguage(config.code);
}

const initialLanguage = getSavedLanguage();

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: DEFAULT_LANGUAGE_CODE,
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
});

applyLanguageDocumentEffects(initialLanguage);

export default i18n;
