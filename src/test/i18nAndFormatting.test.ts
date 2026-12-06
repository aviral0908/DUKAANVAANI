import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { SUPPORTED_LANGUAGES, getLanguageConfig } from '../config/languages';
import { WebSpeechTTSProvider } from '../services/tts/TTSService';
import { formatLocalizedDate } from '../utils/dates';
import { formatINR, parseSpokenNumber, normalizeScriptDigits } from '../utils/numbers';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('Config-driven 14-language i18n, RTL, numbers, dates, and TTS fallback', () => {
  it('includes all 14 launch languages and marks Urdu as RTL', () => {
    const expectedCodes = [
      'hi', 'en', 'hinglish', 'mr', 'gu', 'bn', 'ta',
      'te', 'kn', 'ml', 'pa', 'or', 'as', 'ur',
    ];
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual(expectedCodes);
    expect(getLanguageConfig('ur').dir).toBe('rtl');
    for (const lang of SUPPORTED_LANGUAGES.filter((l) => l.code !== 'ur')) {
      expect(lang.dir).toBe('ltr');
    }
  });

  it('has complete translation JSON key parity across all 14 locale files', () => {
    const localesDir = path.resolve(process.cwd(), 'src/locales');
    const enJson = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'en.json'), 'utf8')
    ) as Record<string, unknown>;
    const enKeys = flattenKeys(enJson);

    for (const lang of SUPPORTED_LANGUAGES) {
      const filePath = path.join(localesDir, `${lang.code}.json`);
      expect(fs.existsSync(filePath), `Missing locale file for ${lang.code}`).toBe(true);
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
      expect(flattenKeys(data), `Key mismatch in ${lang.code}.json`).toEqual(enKeys);
    }
  });

  it('maps voice locales correctly for every supported language', () => {
    const expectedSpeechLocales: Record<string, string> = {
      hi: 'hi-IN',
      en: 'en-IN',
      hinglish: 'en-IN',
      mr: 'mr-IN',
      gu: 'gu-IN',
      bn: 'bn-IN',
      ta: 'ta-IN',
      te: 'te-IN',
      kn: 'kn-IN',
      ml: 'ml-IN',
      pa: 'pa-IN',
      or: 'or-IN',
      as: 'as-IN',
      ur: 'ur-IN',
    };
    for (const [code, locale] of Object.entries(expectedSpeechLocales)) {
      expect(getLanguageConfig(code).speechLocale).toBe(locale);
    }
  });

  it('understands spoken numbers & native digits across languages and formats INR in Indian grouping', () => {
    expect(parseSpokenNumber('पाँच')).toBe(5);
    expect(parseSpokenNumber('paanch')).toBe(5);
    expect(parseSpokenNumber('5')).toBe(5);
    expect(parseSpokenNumber('ஐந்து')).toBe(5);
    expect(parseSpokenNumber('ఐదు')).toBe(5);
    expect(parseSpokenNumber('پانچ')).toBe(5);
    expect(normalizeScriptDigits('५२')).toBe('52');
    expect(normalizeScriptDigits('৫২')).toBe('52');

    expect(formatINR(123456)).toBe('₹1,23,456');
    expect(formatINR(1234567.5)).toBe('₹12,34,567.50');
  });

  it('formats dates cleanly in localized locales without throwing', () => {
    const sampleDate = new Date('2026-12-06T10:00:00Z');
    for (const lang of SUPPORTED_LANGUAGES) {
      const formatted = formatLocalizedDate(sampleDate, lang.code);
      expect(formatted.length).toBeGreaterThan(4);
    }
  });

  it('gracefully falls back to text-only when device has no TTS voice for selected language', async () => {
    const originalSynth = window.speechSynthesis;
    const originalUtterance = globalThis.SpeechSynthesisUtterance;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ name: 'English US', lang: 'en-US' }],
        cancel: vi.fn(),
        speak: vi.fn(),
        addEventListener: vi.fn(),
      },
    });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: vi.fn(),
    });

    try {
      const tts = new WebSpeechTTSProvider();
      const res = await tts.speak('வணக்கம்', 'ta', true);
      expect(res.spoken).toBe(false);
      expect(res.usedFallbackTextOnly).toBe(true);
      expect(res.reason).toBe('no_voice');
    } finally {
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: originalSynth,
      });
      Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: originalUtterance,
      });
    }
  });
});
