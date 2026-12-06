import { normalizeScriptDigits } from './numbers';

/**
 * Character-level phonetic transliteration table mapping Indic scripts and Urdu
 * into a common Latin approximation for cross-script fuzzy matching.
 */
const CHAR_TRANSLIT_MAP: Record<string, string> = {
  // Devanagari vowels & matras
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'अं': 'an', 'अः': 'ah',
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ं': 'n', 'ँ': 'n', 'ः': 'h',
  '्': '', '़': '',
  // Devanagari consonants
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'ळ': 'l',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f',

  // Gujarati
  'અ': 'a', 'આ': 'aa', 'ઇ': 'i', 'ઈ': 'ee', 'ઉ': 'u', 'ઊ': 'oo',
  'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au',
  'ા': 'a', 'િ': 'i', 'ી': 'i', 'ુ': 'u', 'ૂ': 'u',
  'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ೌ': 'au', 'ં': 'n', '્': '',
  'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh',
  'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'jh',
  'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh', 'ણ': 'n',
  'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh', 'ન': 'n',
  'પ': 'p', 'ફ': 'ph', 'બ': 'b', 'ભ': 'bh', 'મ': 'm',
  'ય': 'y', 'ર': 'r', 'લ': 'l', 'વ': 'v', 'શ': 'sh', 'ષ': 'sh', 'સ': 's', 'હ': 'h',

  // Bengali & Assamese
  'অ': 'o', 'আ': 'aa', 'ই': 'i', 'ঈ': 'ee', 'উ': 'u', 'ঊ': 'oo',
  'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u',
  'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', 'ং': 'ng', 'ঁ': 'n', '্': '',
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh',
  'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
  'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
  'য': 'j', 'র': 'r', 'ৰ': 'r', 'ল': 'l', 'ৱ': 'v', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
  'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y',

  // Gurmukhi (Punjabi)
  'ਅ': 'a', 'ਆ': 'aa', 'ਇ': 'i', 'ਈ': 'ee', 'ਉ': 'u', 'ਊ': 'oo', 'ਏ': 'e', 'ਐ': 'ai', 'ਓ': 'o', 'ਔ': 'au',
  'ਾ': 'a', 'ਿ': 'i', 'ੀ': 'i', 'ੁ': 'u', 'ੂ': 'u', 'ੇ': 'e', 'ੈ': 'ai', 'ੋ': 'o', 'ੌ': 'au', 'ੰ': 'n', 'ੱ': '', '੍': '',
  'ਕ': 'k', 'ਖ': 'kh', 'ਗ': 'g', 'ਘ': 'gh',
  'ਚ': 'ch', 'ਛ': 'chh', 'ਜ': 'j', 'ਝ': 'jh',
  'ਟ': 't', 'ਠ': 'th', 'ਡ': 'd', 'ਢ': 'dh', 'ਣ': 'n',
  'ਤ': 't', 'ਥ': 'th', 'ਦ': 'd', 'ਧ': 'dh', 'ਨ': 'n',
  'ਪ': 'p', 'ਫ': 'ph', 'ਬ': 'b', 'ਭ': 'bh', 'ਮ': 'm',
  'ਯ': 'y', 'ਰ': 'r', 'ਲ': 'l', 'ਵ': 'v', 'ਸ਼': 'sh', 'ਸ': 's', 'ਹ': 'h',

  // Tamil
  'அ': 'a', 'ஆ': 'aa', 'இ': 'i', 'ஈ': 'ee', 'உ': 'u', 'ஊ': 'oo', 'எ': 'e', 'ஏ': 'e', 'ஐ': 'ai', 'ஒ': 'o', 'ஓ': 'o',
  'ா': 'a', 'ி': 'i', 'ீ': 'i', 'ு': 'u', 'ூ': 'u', 'ெ': 'e', 'ே': 'e', 'ை': 'ai', 'ொ': 'o', 'ோ': 'o', '்': '',
  'க': 'k', 'ங': 'n', 'ச': 's', 'ஜ': 'j', 'ஞ': 'n', 'ட': 't', 'ண': 'n', 'த': 't', 'ந': 'n', 'ன': 'n',
  'ப': 'p', 'ம': 'm', 'ய': 'y', 'ர': 'r', 'ற': 'r', 'ல': 'l', 'ள': 'l', 'ழ': 'zh', 'வ': 'v', 'ஶ': 'sh', 'ஷ': 'sh', 'ஸ': 's', 'ஹ': 'h',

  // Telugu
  'అ': 'a', 'ఆ': 'aa', 'ఇ': 'i', 'ఈ': 'ee', 'ఉ': 'u', 'ఊ': 'oo', 'ఎ': 'e', 'ఏ': 'e', 'ఐ': 'ai', 'ఒ': 'o', 'ఓ': 'o',
  'ా': 'a', 'ి': 'i', 'ీ': 'i', 'ు': 'u', 'ూ': 'u', 'ె': 'e', 'ే': 'e', 'ై': 'ai', 'ొ': 'o', 'ో': 'o', '్': '', 'ం': 'n',
  'క': 'k', 'ఖ': 'kh', 'గ': 'g', 'ఘ': 'gh', 'చ': 'ch', 'జ': 'j',
  'ట': 't', 'డ': 'd', 'ణ': 'n', 'త': 't', 'ద': 'd', 'న': 'n',
  'ప': 'p', 'ఫ': 'ph', 'బ': 'b', 'భ': 'bh', 'మ': 'm',
  'య': 'y', 'ర': 'r', 'ల': 'l', 'వ': 'v', 'శ': 'sh', 'ష': 'sh', 'స': 's', 'హ': 'h',

  // Kannada
  'ಅ': 'a', 'ಆ': 'aa', 'ಇ': 'i', 'ಈ': 'ee', 'ಉ': 'u', 'ಊ': 'oo', 'ಎ': 'e', 'ಏ': 'e', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'o',
  'ಾ': 'a', 'ಿ': 'i', 'ೀ': 'i', 'ು': 'u', 'ೂ': 'u', 'ೆ': 'e', 'ೇ': 'e', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'o', '್': '', 'ಂ': 'n',
  'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಚ': 'ch', 'ಜ': 'j',
  'ಟ': 't', 'ಡ': 'd', 'ಣ': 'n', 'ತ': 't', 'ದ': 'd', 'ನ': 'n',
  'ಪ': 'p', 'ಫ': 'ph', 'ಬ': 'b', 'ಭ': 'bh', 'ಮ': 'm',
  'ಯ': 'y', 'ರ': 'r', 'ಲ': 'l', 'ವ': 'v', 'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's', 'ಹ': 'h',

  // Malayalam
  'അ': 'a', 'ആ': 'aa', 'ഇ': 'i', 'ഈ': 'ee', 'ഉ': 'u', 'ഊ': 'oo', 'എ': 'e', 'ഏ': 'e', 'ഐ': 'ai', 'ഒ': 'o', 'ഓ': 'o',
  'ാ': 'a', 'ി': 'i', 'ീ': 'i', 'ു': 'u', 'ൂ': 'u', 'െ': 'e', 'േ': 'e', 'ൈ': 'ai', 'ൊ': 'o', 'ോ': 'o', '്': '', 'ം': 'm',
  'ക': 'k', 'ഖ': 'kh', 'ഗ': 'g', 'ഘ': 'gh', 'ച': 'ch', 'ജ': 'j',
  'ട': 't', 'ഡ': 'd', 'ണ': 'n', 'ത': 't', 'ദ': 'd', 'ന': 'n',
  'പ': 'p', 'ഫ': 'ph', 'ബ': 'b', 'ഭ': 'bh', 'മ': 'm',
  'യ': 'y', 'ര': 'r', 'റ': 'r', 'ല': 'l', 'ള': 'l', 'വ': 'v', 'ശ': 'sh', 'ഷ': 'sh', 'സ': 's', 'ഹ': 'h',

  // Odia
  'ଅ': 'a', 'ଆ': 'aa', 'ଇ': 'i', 'ଈ': 'ee', 'ଉ': 'u', 'ଊ': 'oo', 'ଏ': 'e', 'ଐ': 'ai', 'ଓ': 'o', 'ଔ': 'au',
  'ା': 'a', 'ି': 'i', 'ୀ': 'i', 'ୁ': 'u', 'ୂ': 'u', 'େ': 'e', 'ୈ': 'ai', 'ୋ': 'o', 'ୌ': 'au', '୍': '', 'ଂ': 'n',
  'କ': 'k', 'ଖ': 'kh', 'ଗ': 'g', 'ଘ': 'gh', 'ଚ': 'ch', 'ଛ': 'chh', 'ଜ': 'j',
  'ଟ': 't', 'ଡ': 'd', 'ଣ': 'n', 'ତ': 't', 'ଦ': 'd', 'ନ': 'n',
  'ପ': 'p', 'ଫ': 'ph', 'ବ': 'b', 'ଭ': 'bh', 'ମ': 'm',
  'ଯ': 'j', 'ର': 'r', 'ଲ': 'l', 'ଳ': 'l', 'ଶ': 'sh', 'ଷ': 'sh', 'ସ': 's', 'ହ': 'h',

  // Urdu / Perso-Arabic
  'ا': 'a', 'آ': 'aa', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's',
  'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z',
  'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z',
  'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'گ': 'g',
  'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n', 'و': 'o', 'ہ': 'h', 'ھ': 'h', 'ی': 'i', 'ے': 'e', 'ئ': 'i',
};

/**
 * Transliterates any supported Indian script or Urdu text into a clean Latin form.
 */
export function transliterateToLatin(input: string): string {
  const normalized = normalizeScriptDigits(input).normalize('NFC').toLowerCase();
  let output = '';

  const chars = Array.from(normalized);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const twoChar = i + 1 < chars.length ? ch + chars[i + 1] : '';
    if (twoChar && CHAR_TRANSLIT_MAP[twoChar] !== undefined) {
      output += CHAR_TRANSLIT_MAP[twoChar];
      i++;
      continue;
    }
    if (CHAR_TRANSLIT_MAP[ch] !== undefined) {
      output += CHAR_TRANSLIT_MAP[ch];
    } else {
      output += ch;
    }
  }

  return output
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Produces a consonant-folded phonetic skeleton so cross-script & spelling variants
 * such as "शर्ट", "shirt", and "sharat" map to the exact same skeleton ("srt").
 */
export function toPhoneticSkeleton(input: string): string {
  const latin = transliterateToLatin(input);
  if (!latin) return '';

  return latin
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      if (/^\d+$/.test(word)) return word;

      const first = word[0];
      const startsWithVowel = 'aeiou'.includes(first);

      let folded = word
        .replace(/ph/g, 'f')
        .replace(/bh/g, 'b')
        .replace(/kh/g, 'k')
        .replace(/gh/g, 'g')
        .replace(/chh/g, 'c')
        .replace(/ch/g, 'c')
        .replace(/jh/g, 'j')
        .replace(/th/g, 't')
        .replace(/dh/g, 'd')
        .replace(/sh/g, 's')
        .replace(/zh/g, 'z')
        .replace(/qu|q/g, 'k')
        .replace(/c(?=[eiy])/g, 's')
        .replace(/c/g, 'k')
        .replace(/w/g, 'v')
        .replace(/z/g, 'j')
        .replace(/([a-z])\1+/g, '$1');

      // Strip vowels internally while preserving a leading vowel indicator if the word begins with one
      const body = folded.replace(/[aeiouyh]/g, '');
      const result = startsWithVowel
        ? `a${body}`
        : body || folded[0] || '';

      return result.replace(/(.)\1+/g, '$1');
    })
    .filter(Boolean)
    .join(' ');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return maxLen === 0 ? 1 : 1 - levenshtein(a, b) / maxLen;
}

/**
 * Computes cross-script similarity [0..1] between a query and a candidate string.
 */
export function computeCrossScriptScore(query: string, candidate: string): number {
  const qNorm = normalizeScriptDigits(query).normalize('NFC').trim().toLowerCase();
  const cNorm = normalizeScriptDigits(candidate).normalize('NFC').trim().toLowerCase();
  if (!qNorm || !cNorm) return 0;

  if (qNorm === cNorm) return 1;
  if (cNorm.includes(qNorm) || qNorm.includes(cNorm)) {
    const ratio = Math.min(qNorm.length, cNorm.length) / Math.max(qNorm.length, cNorm.length);
    return Math.max(0.84, 0.8 + ratio * 0.16);
  }

  const qLatin = transliterateToLatin(qNorm);
  const cLatin = transliterateToLatin(cNorm);
  if (qLatin && cLatin) {
    if (qLatin === cLatin) return 0.96;
    if (cLatin.includes(qLatin) || qLatin.includes(cLatin)) {
      const ratio = Math.min(qLatin.length, cLatin.length) / Math.max(qLatin.length, cLatin.length);
      return Math.max(0.82, 0.78 + ratio * 0.15);
    }
  }

  const qSkel = toPhoneticSkeleton(qNorm);
  const cSkel = toPhoneticSkeleton(cNorm);
  if (qSkel && cSkel) {
    if (qSkel === cSkel) return 0.93;

    // Check token-level skeleton match (e.g. "शर्ट" matching "Cotton Shirt" or "Men Shirt")
    const qTokens = qSkel.split(' ');
    const cTokens = cSkel.split(' ');
    let bestTokenScore = 0;
    for (const qt of qTokens) {
      for (const ct of cTokens) {
        if (qt === ct) {
          bestTokenScore = Math.max(bestTokenScore, 0.89);
        } else {
          const sim = stringSimilarity(qt, ct);
          if (sim > 0.72) {
            bestTokenScore = Math.max(bestTokenScore, sim * 0.86);
          }
        }
      }
    }

    const wholeSkelSim = stringSimilarity(qSkel, cSkel);
    const wholeLatinSim = qLatin && cLatin ? stringSimilarity(qLatin, cLatin) : 0;
    return Math.max(bestTokenScore, wholeSkelSim * 0.9, wholeLatinSim * 0.88);
  }

  return stringSimilarity(qNorm, cNorm) * 0.8;
}

export interface FuzzyMatchCandidate {
  id: string;
  name: string;
  aliases?: string[];
}

export interface FuzzyMatchResult<T extends FuzzyMatchCandidate> {
  item: T;
  score: number;
  matchedTerm: string;
}

/**
 * Finds best matching items across name + aliases using cross-script transliteration.
 */
export function findBestCrossScriptMatches<T extends FuzzyMatchCandidate>(
  query: string,
  candidates: T[],
  options?: { minScore?: number; limit?: number }
): Array<FuzzyMatchResult<T>> {
  const minScore = options?.minScore ?? 0.55;
  const limit = options?.limit ?? 5;
  if (!query.trim()) return [];

  const scored: Array<FuzzyMatchResult<T>> = [];

  for (const item of candidates) {
    const terms = [item.name, ...(item.aliases ?? [])].filter(Boolean);
    let bestScore = 0;
    let matchedTerm = item.name;

    for (const term of terms) {
      const score = computeCrossScriptScore(query, term);
      if (score > bestScore) {
        bestScore = score;
        matchedTerm = term;
      }
    }

    if (bestScore >= minScore) {
      scored.push({ item, score: bestScore, matchedTerm });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Filters a list for search UI bars using cross-script matching + substring convenience.
 */
export function filterByCrossScriptSearch<T extends FuzzyMatchCandidate>(
  query: string,
  items: T[]
): T[] {
  const trimmed = query.trim();
  if (!trimmed) return items;
  return findBestCrossScriptMatches(trimmed, items, {
    minScore: 0.52,
    limit: items.length,
  }).map((res) => res.item);
}
