import { getLanguageConfig } from '../config/languages';

export type DateFormatStyle = 'short' | 'medium' | 'long';

function toValidDate(input: Date | string | number): Date | null {
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatLocalizedDate(
  input: Date | string | number,
  languageCode?: string,
  style: DateFormatStyle = 'medium'
): string {
  const date = toValidDate(input);
  if (!date) return '';

  const config = getLanguageConfig(languageCode);
  const options: Intl.DateTimeFormatOptions =
    style === 'short'
      ? { day: '2-digit', month: 'short', year: 'numeric' }
      : style === 'long'
        ? { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }
        : { day: 'numeric', month: 'short', year: 'numeric' };

  try {
    return new Intl.DateTimeFormat(config.intlLocale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-IN', options).format(date);
  }
}

export function formatLocalizedDateTime(
  input: Date | string | number,
  languageCode?: string
): string {
  const date = toValidDate(input);
  if (!date) return '';

  const config = getLanguageConfig(languageCode);
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  };

  try {
    return new Intl.DateTimeFormat(config.intlLocale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-IN', options).format(date);
  }
}
