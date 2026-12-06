import { SUPPORTED_LANGUAGES } from '../config/languages';

export interface LanguageDetectionResult {
  languageCode: string;
  isMixed: boolean;
  confidence: number;
}

const HINGLISH_KEYWORDS = new Set([
  'aur', 'ka', 'ki', 'ke', 'ko', 'mein', 'me', 'pe', 'par', 'se', 'hai', 'hain',
  'do', 'de', 'diya', 'liya', 'daal', 'dal', 'likh', 'likho', 'banao', 'bana',
  'kitna', 'kitne', 'batao', 'bhejo', 'khata', 'udhar', 'udhaar', 'jama',
  'paisa', 'paise', 'rupaye', 'rupaya', 'bikri', 'becha', 'becho', 'kilo',
  'chawal', 'atta', 'aata', 'cheeni', 'chini', 'namak', 'tel', 'doodh',
  'sharat', 'paanch', 'panch', 'teen', 'chaar', 'char', 'ek', 'das', 'bees',
  'pachas', 'sau', 'hazaar', 'aaj', 'hisaab', 'hisab', 'maal', 'stock',
]);

const MARATHI_MARKERS = ['आणि', 'आहे', 'करा', 'खात्यात', 'लिहा', 'पाच', 'दोन', 'तांदूळ', 'किती', 'सांगा', 'विक्री', 'उधार'];
const ASSAMESE_CHARS = /[ৰৱ]/;

/**
 * Config-driven script + mixed-language detector across all supported launch languages.
 */
export function detectTranscriptLanguage(
  transcript: string,
  fallbackLanguageCode = 'en'
): LanguageDetectionResult {
  const text = transcript.trim();
  if (!text) {
    return { languageCode: fallbackLanguageCode, isMixed: false, confidence: 0.5 };
  }

  const scriptHits = new Map<string, number>();
  let latinCount = 0;
  let nonLatinCount = 0;

  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;

    if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) {
      latinCount++;
      continue;
    }

    for (const lang of SUPPORTED_LANGUAGES) {
      if (!lang.unicodeRanges) continue;
      const inRange = lang.unicodeRanges.some(([start, end]) => cp >= start && cp <= end);
      if (inRange) {
        scriptHits.set(lang.code, (scriptHits.get(lang.code) ?? 0) + 1);
        nonLatinCount++;
      }
    }
  }

  const isMixed = latinCount > 2 && nonLatinCount > 2;

  if (nonLatinCount > 0) {
    // Disambiguate shared scripts (Devanagari: hi vs mr; Bengali-Assamese: bn vs as)
    const devanagariHits = scriptHits.get('hi') ?? 0;
    const bengaliHits = scriptHits.get('bn') ?? 0;

    if (devanagariHits > 0 && devanagariHits >= nonLatinCount * 0.4) {
      const hasMarathiWord = MARATHI_MARKERS.some((m) => text.includes(m));
      const langCode = hasMarathiWord
        ? 'mr'
        : fallbackLanguageCode === 'mr'
          ? 'mr'
          : 'hi';
      return {
        languageCode: isMixed && langCode === 'hi' ? 'hinglish' : langCode,
        isMixed,
        confidence: 0.9,
      };
    }

    if (bengaliHits > 0 && bengaliHits >= nonLatinCount * 0.4) {
      const hasAssameseChar = ASSAMESE_CHARS.test(text);
      const langCode = hasAssameseChar || fallbackLanguageCode === 'as' ? 'as' : 'bn';
      return { languageCode: langCode, isMixed, confidence: 0.9 };
    }

    let topLang = fallbackLanguageCode;
    let maxHits = 0;
    for (const [code, hits] of scriptHits.entries()) {
      if (hits > maxHits) {
        maxHits = hits;
        topLang = code;
      }
    }

    return { languageCode: topLang, isMixed, confidence: 0.92 };
  }

  // Pure Latin script: distinguish English vs Romanized Hinglish
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const hinglishHits = words.filter((w) => HINGLISH_KEYWORDS.has(w)).length;
  if (hinglishHits >= 2 || (hinglishHits >= 1 && words.length <= 5)) {
    return { languageCode: 'hinglish', isMixed: true, confidence: 0.85 };
  }

  return {
    languageCode: fallbackLanguageCode === 'hinglish' ? 'hinglish' : 'en',
    isMixed: false,
    confidence: 0.85,
  };
}
