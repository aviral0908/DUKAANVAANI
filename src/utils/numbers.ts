import { SUPPORTED_LANGUAGES, getLanguageConfig } from '../config/languages';

const DIGIT_ZERO_CODES: number[] = Array.from(
  new Set(
    SUPPORTED_LANGUAGES.flatMap((lang) => lang.digitsZeros ?? [])
  )
);

/**
 * Converts numerals in any configured Indian/Arabic script to ASCII digits (0-9).
 */
export function normalizeScriptDigits(input: string): string {
  let result = '';
  for (const ch of input) {
    const code = ch.codePointAt(0);
    if (code === undefined) {
      result += ch;
      continue;
    }
    let replaced = false;
    for (const zero of DIGIT_ZERO_CODES) {
      if (code >= zero && code <= zero + 9) {
        result += String(code - zero);
        replaced = true;
        break;
      }
    }
    if (!replaced) {
      result += ch;
    }
  }
  return result;
}

function buildNumberLookup(languageHint?: string): Map<string, number> {
  const lookup = new Map<string, number>();

  // Load all languages first, then apply languageHint last so it takes priority
  for (const lang of SUPPORTED_LANGUAGES) {
    for (const [word, val] of Object.entries(lang.spokenNumbers)) {
      lookup.set(word.normalize('NFC').toLowerCase(), val);
    }
  }

  if (languageHint) {
    const preferred = getLanguageConfig(languageHint);
    for (const [word, val] of Object.entries(preferred.spokenNumbers)) {
      lookup.set(word.normalize('NFC').toLowerCase(), val);
    }
  }

  return lookup;
}

const CLEAN_TOKEN_REGEX = /^[^\p{L}\p{M}\p{N}.]+|[^\p{L}\p{M}\p{N}.]+$/gu;

function cleanWord(token: string): string {
  return normalizeScriptDigits(token)
    .normalize('NFC')
    .toLowerCase()
    .replace(CLEAN_TOKEN_REGEX, '');
}

/**
 * Parses a spoken number word or digit string across all configured languages.
 */
export function parseSpokenNumber(
  token: string,
  languageHint?: string
): number | null {
  const cleaned = cleanWord(token);
  if (!cleaned) return null;

  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }

  const lookup = buildNumberLookup(languageHint);

  // Direct single-word lookup
  if (lookup.has(cleaned)) {
    return lookup.get(cleaned)!;
  }

  // Handle multi-word compound spoken numbers e.g. "दो सौ", "five hundred", "two thousand"
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 2) {
    const first = parseSpokenNumber(parts[0], languageHint);
    const second = lookup.get(parts[1]);
    if (first !== null && second !== undefined) {
      if (second === 100 || second === 1000 || second === 12) {
        return first * second;
      }
      if (first >= 20 && second < 10) {
        return first + second;
      }
    }
  }

  return null;
}

export interface ExtractedNumber {
  raw: string;
  value: number;
  tokenIndex: number;
}

/**
 * Extracts all numeric values (digits or spoken words in any supported language) from a transcript.
 */
export function extractNumbersFromText(
  text: string,
  languageHint?: string
): ExtractedNumber[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const results: ExtractedNumber[] = [];
  const lookup = buildNumberLookup(languageHint);

  for (let i = 0; i < tokens.length; i++) {
    const currentClean = cleanWord(tokens[i]);
    if (!currentClean) continue;

    // Check two-token multiplier like "दो सौ" / "पांच सौ" / "two hundred"
    if (i + 1 < tokens.length) {
      const nextClean = cleanWord(tokens[i + 1]);
      const baseVal = parseSpokenNumber(currentClean, languageHint);
      const multVal = lookup.get(nextClean);
      if (
        baseVal !== null &&
        multVal !== undefined &&
        (multVal === 100 || multVal === 1000 || multVal === 12)
      ) {
        results.push({
          raw: `${tokens[i]} ${tokens[i + 1]}`,
          value: baseVal * multVal,
          tokenIndex: i,
        });
        i++;
        continue;
      }
    }

    const singleVal = parseSpokenNumber(currentClean, languageHint);
    if (singleVal !== null) {
      results.push({
        raw: tokens[i],
        value: singleVal,
        tokenIndex: i,
      });
    }
  }

  return results;
}

/**
 * Formats numbers in Indian numbering system (lakh/crore grouping) with ₹ symbol.
 */
export function formatINR(
  amount: number,
  options?: { decimals?: number }
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasFraction = Math.abs(safe % 1) > 0.001;
  const decimals = options?.decimals ?? (hasFraction ? 2 : 0);

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

/**
 * Formats plain numbers using Indian grouping (e.g. 1,25,000).
 */
export function formatIndianNumber(value: number, maxDecimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxDecimals,
  }).format(safe);
}
