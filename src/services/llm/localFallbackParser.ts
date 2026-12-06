import { detectTranscriptLanguage } from '../../utils/languageDetect';
import { findBestCrossScriptMatches } from '../../utils/fuzzyMatch';
import {
  extractNumbersFromText,
  normalizeScriptDigits,
  parseSpokenNumber,
} from '../../utils/numbers';
import { generateLocalizedReply } from './localizedReplies';
import type {
  NormalizedIntent,
  PaymentMethod,
  VoiceCommandItem,
  VoiceCommandResult,
} from './schema';

export interface ProductContext {
  id: string;
  name: string;
  aliases: string[];
  unit: string;
  price: number;
  stock: number;
}

export interface CustomerContext {
  id: string;
  name: string;
  aliases: string[];
  balance: number;
}

export interface ParseCommandContext {
  transcript: string;
  uiLanguage: string;
  voiceLanguageHint?: string;
  autoDetect?: boolean;
  products: ProductContext[];
  customers: CustomerContext[];
  todaySalesTotal?: number;
  pendingUdharTotal?: number;
  lowStockCount?: number;
}

const UNIT_KEYWORDS: Array<{ unit: string; patterns: string[] }> = [
  {
    unit: 'kg',
    patterns: [
      'kg', 'kilo', 'किलो', 'किग्रा', 'કિલો', 'কেজি', 'কিলোগ্রাম', 'கிலோ', 'కిలో', 'కిలోల',
      'ಕೆಜಿ', 'ಕಿಲೋ', 'കിലോ', 'ਕਿਲੋ', 'କିଲੋ', 'কেজি', 'کلو', 'کلوگرام',
    ],
  },
  {
    unit: 'g',
    patterns: ['gram', 'grams', 'gm', 'g', 'ग्राम', 'ગ્રામ', 'গ্রাম', 'கிராம்', 'గ్రాము', 'ಗ್ರಾಂ', 'ഗ്രാം', 'ਗ੍ਰਾਮ', 'ଗ୍ରାମ୍', 'گرام'],
  },
  {
    unit: 'litre',
    patterns: ['litre', 'liter', 'litres', 'l', 'लीटर', 'लिटर', 'લિટર', 'লিটার', 'லிட்டர்', 'లీటర్', 'ಲೀಟರ್', 'ലിറ്റർ', 'ਲੀਟਰ', 'ଲିଟର୍', 'لیٹر'],
  },
  {
    unit: 'packet',
    patterns: ['packet', 'packets', 'pkt', 'पैकेट', 'पॅकेट', 'પેકેટ', 'প্যাকেট', 'பாக்கெட்', 'ప్యాకెట్', 'ಪ್ಯಾಕೆಟ್', 'പാക്കറ്റ്', 'ਪੈਕਟ', 'ପ୍ୟାକେଟ୍', 'পেকেট', 'پیکٹ'],
  },
  {
    unit: 'dozen',
    patterns: ['dozen', 'दर्जन', 'डझन', 'ડઝન', 'ডজন', 'டஜன்', 'డజను', 'ಡಜನ್', 'ഡസൻ', 'ਦਰਜਨ', 'ଡଜନ୍', 'ডজন', 'درجن'],
  },
  {
    unit: 'pcs',
    patterns: ['piece', 'pieces', 'pcs', 'pc', 'पीस', 'नग', 'નંગ', 'পিস', 'টি', 'টা', 'எண்ணிக்கை', 'పీసులు', 'ನಗು', 'എണ്ണം', 'ਪੀਸ', 'ପିସ୍', 'পিচ', 'پیس'],
  },
];

const INTENT_RULES: Array<{ intent: NormalizedIntent; keywords: string[]; priority: number }> = [
  {
    intent: 'DAILY_SUMMARY',
    priority: 100,
    keywords: [
      'daily summary', 'summary', 'today sales', 'todays sales', 'report',
      'आज का हिसाब', 'आज की बिक्री', 'कुल बिक्री', 'हिसাব', 'हिसाब बताओ',
      'aaj ka hisaab', 'aaj ka hisab', 'aaj ki bikri', 'hisaab batao', 'hisab batao',
      'आजचा हिशोब', 'आजची विक्री', 'આજનો હિસાબ', 'આજનું વેચાણ',
      'আজকের হিসাব', 'আজকের বিক্রি', 'இன்றைய கணக்கு', 'இன்றைய விற்பனை',
      'ఈరోజు లెక్క', 'ఈరోజు అమ్మకాలు', 'ಇಂದಿನ ಲೆಕ್ಕ', 'ಇಂದಿನ ಮಾರಾಟ',
      'ഇന്നത്തെ കണക്ക്', 'ഇന്നത്തെ വിൽപ്പന', 'ਅੱਜ ਦਾ ਹਿਸਾਬ', 'ਅੱਜ ਦੀ ਵਿਕਰੀ',
      'ଆଜିର ହିସାବ', 'ଆଜିର ବିକ୍ରି', 'আজিৰ হিচাপ', 'আজিৰ বিক্ৰী',
      'آج کا حساب', 'آج کی فروخت', 'کل فروخت',
    ],
  },
  {
    intent: 'RECORD_PAYMENT',
    priority: 95,
    keywords: [
      'paid', 'payment', 'received', 'settled', 'cleared', 'gave money', 'deposited',
      'जमा', 'दिए', 'चुकाया', 'मिले', 'भुगतान', 'वसूली',
      'jama', 'diya', 'diye', 'mile', 'chukaya', 'payment aaya',
      'दिली', 'मिळाली', 'જમા', 'આપ્યા', 'ચૂકવ્યા', 'জমা', 'দিয়েছে', 'পেয়েছি',
      'கொடுத்தார்', 'செலுத்தினார்', 'வரவு', 'ఇచ్చాడు', 'చెల్లించాడు', 'కట్టాడు',
      'ಕೊಟ್ಟರು', 'ಪಾವತಿ', 'തന്നു', 'അടച്ചു', 'ਦਿੱਤੇ', 'ਦੇ ਦਿੱਤੇ', 'ਜਮ੍ਹਾਂ',
      'ଦେଲେ', 'ଦେଇଛନ୍ତି', 'ଦିলে', 'দিলে', 'জমা দিলে', 'دے دیے', 'وصول', 'جمع', 'ادا',
    ],
  },
  {
    intent: 'CHECK_KHATA',
    priority: 90,
    keywords: [
      'check khata', 'check balance', 'how much owes', 'udhar balance', 'pending udhar',
      'कितना उधार', 'बाकी कितना', 'खाता बताओ', 'kitna baaki', 'baaki kitna', 'udhar batao',
      'किती बाकी', 'खाते सांगा', 'કેટલું બાકી', 'ખાતું બતાવો',
      'কত বাকি', 'বাকি কত', 'எவ்வளவு கடன்', 'பாக்கி எவ்வளவு',
      'బాకీ ఎంత', 'ఖాతా చెప్పు', 'ಬಾಕಿ ಎಷ್ಟು', 'ಖಾತೆ ತೋರಿಸಿ',
      'കടം എത്ര', 'ബാക്കി എത്ര', 'ਕਿੰਨਾ ਉਧਾਰ', 'ਬਾਕੀ ਕਿੰਨਾ',
      'ବାକି କେତେ', 'ଖାତା ଦେଖାଅ', 'বাকি কিমান', 'খাতা চোৱা',
      'ادھار کتنا', 'باقی کتنا', 'کھاتہ بتاؤ',
    ],
  },
  {
    intent: 'CHECK_STOCK',
    priority: 88,
    keywords: [
      'check stock', 'how much stock', 'how many left', 'in stock', 'stock available',
      'कितना बचा', 'स्टॉक कितना', 'कितने बचे', 'kitna bacha', 'stock check', 'kitna stock',
      'किती शिल्लक', 'साठा किती', 'કેટલો સ્ટોક', 'સ્ટોક ચેક',
      'কত স্টক', 'কতটা আছে', 'எவ்வளவு இருப்பு', 'இருப்பு எவ்வளவு',
      'స్టాక్ ఎంత', 'ఎంత ఉంది', 'ಸ್ಟಾಕ್ ಎಷ್ಟು', 'ಎಷ್ಟು ಇದೆ',
      'സ്റ്റോക്ക് എത്ര', 'എത്രയുണ്ട്', 'ਕਿੰਨਾ ਸਟਾਕ', 'ਕਿੰਨਾ ਪਿਆ',
      'ଷ୍ଟକ୍ କେତେ', 'କେତେ ଅଛି', 'ষ্টক কিমান', 'কিমান আছে',
      'اسٹاک کتنا', 'کتنا بچا', 'کتنا ہے',
    ],
  },
  {
    intent: 'UPDATE_PRICE',
    priority: 85,
    keywords: [
      'update price', 'change price', 'set price', 'new price',
      'कीमत बदल', 'दाम बदल', 'रेट बदल', 'भाव कर', 'rate badlo', 'price set', 'daam kar',
      'दर बदला', 'किंमत ठेवा', 'ભાવ બદલો', 'দাম বদলাও', 'দাম করো',
      'விலை மாற்று', 'ధర మార్చు', 'ಬೆಲೆ ಬದಲಿಸಿ', 'വില മാറ്റുക',
      'ਕੀਮਤ ਬਦਲੋ', 'ਰੇਟ ਬਦਲੋ', 'ଦାମ୍ ବଦଳାଅ', 'দাম সলনি', 'قیمت بدلو',
    ],
  },
  {
    intent: 'ADD_STOCK',
    priority: 82,
    keywords: [
      'add stock', 'restock', 'stock in', 'received stock', 'bought stock', 'inventory add',
      'स्टॉक जोड़', 'स्टॉक आया', 'माल आया', 'जोड़ दो स्टॉक',
      'stock add', 'stock aaya', 'maal aaya', 'stock badhao',
      'साठा जोडा', 'साठा आला', 'સ્ટોક ઉમેરો', 'માલ આવ્યો',
      'স্টক যোগ', 'মাল এসেছে', 'இருப்பு சேர்', 'ஸ்டாக் சேர்',
      'స్టాక్ వేయి', 'స్టాక్ చేర్చు', 'ಸ್ಟಾಕ್ ಸೇರಿಸಿ', 'സ്റ്റോക്ക് ചേർക്കുക',
      'ਸਟਾਕ ਪਾਓ', 'ਸਟਾਕ ਜੋੜੋ', 'ଷ୍ଟକ୍ ଯୋଡ଼', 'ষ্টক যোগ', 'اسٹاک شامل', 'مال آیا',
    ],
  },
  {
    intent: 'ADD_KHATA',
    priority: 80,
    keywords: [
      'khata', 'udhar', 'udhaar', 'credit', 'on credit', 'to account',
      'खाते में', 'उधार', 'खाता', 'खাতায়', 'khate mein', 'khate me', 'khata mein',
      'खात्यात', 'उधार लिहा', 'ખાતામાં', 'ઉધાર', 'খাতায়', 'বাকি লেখো', 'বাকি খাতায়',
      'கணக்கில்', 'கடன்', 'ఖాతాలో', 'ఉధార్', 'ఖాతా', 'ಖಾತೆಗೆ', 'ಸಾಲ',
      'ഖാതയിൽ', 'കടം', 'ਖਾਤੇ ਵਿੱਚ', 'ਉਧਾਰ', 'ଖାତାରେ', 'ଉଧାର',
      'খাতাত', 'বাকিত', 'کھاتے میں', 'ادھار',
    ],
  },
  {
    intent: 'ADD_CUSTOMER',
    priority: 75,
    keywords: [
      'add customer', 'new customer', 'नया ग्राहक', 'naya grahak', 'customer add',
      'नवीन ग्राहक', 'નવો ગ્રાહક', 'নতুন ক্রেতা', 'புதிய வாடிக்கையாளர்',
      'కొత్త కస్టమర్', 'ಹೊಸ ಗ್ರಾಹಕ', 'പുതിയ ഉപഭോക്താവ്', 'ਨਵਾਂ ਗਾਹਕ',
      'ନୂଆ ଗ୍ରାହକ', 'নতুন গ্ৰাহক', 'نیا گاہک',
    ],
  },
  {
    intent: 'ADD_PRODUCT',
    priority: 74,
    keywords: [
      'add product', 'new product', 'add item', 'नया सामान', 'naya item', 'product add',
      'नवीन वस्तू', 'નવી વસ્તુ', 'নতুন পণ্য', 'புதிய பொருள்',
      'కొత్త వస్తువు', 'ಹೊಸ ವಸ್ತು', 'പുതിയ സാധനം', 'ਨਵਾਂ ਸਮਾਨ',
      'ନୂଆ ଜିନିଷ', 'নতুন সামগ্ৰী', 'نیا سامان',
    ],
  },
  {
    intent: 'ADD_SALE',
    priority: 60,
    keywords: [
      'sell', 'sold', 'sale', 'bill', 'cash', 'upi', 'gpay', 'phonepe', 'paytm',
      'बेचा', 'बिक्री', 'बिल', 'नकद', 'becha', 'bikri', 'bill banao', 'banao',
      'विकले', 'बिल करा', 'વેચ્યું', 'બિલ', 'বিক্রি', 'বিল',
      'பில்', 'விற்பனை', 'விற்றது', 'బిల్లు', 'అమ్మాను', 'ಬಿಲ್', 'ಮಾರಾಟ',
      'ബില്ല്', 'വിറ്റു', 'ਵੇਚਿਆ', 'ਬਿੱਲ', 'ବିକ୍ରି', 'ବିଲ୍',
      'বিক্ৰী', 'বিল', 'بیچا', 'بل', 'فروخت',
    ],
  },
];

const PAYMENT_KEYWORDS: Array<{ method: PaymentMethod; words: string[] }> = [
  { method: 'upi', words: ['upi', 'gpay', 'google pay', 'phonepe', 'paytm', 'यूपीआई', 'ऑनलाइन', 'online'] },
  { method: 'card', words: ['card', 'debit', 'credit card', 'कार्ड', 'కార్డ్'] },
  { method: 'cash', words: ['cash', 'नकद', 'रोख', 'રોકડ', 'নগদ', 'ரொக்கம்', 'నగదు', 'ನಗದು', 'ക്യാഷ്', 'ਨਕਦ', 'ନଗଦ', 'নগদ', 'نقد'] },
];

const NOISE_WORDS = new Set([
  'sell', 'sold', 'add', 'to', 'for', 'of', 'and', 'in', 'on', 'the', 'a', 'an', 'bill', 'make',
  'create', 'record', 'payment', 'from', 'check', 'stock', 'khata', 'credit', 'udhar', 'udhaar',
  'cash', 'upi', 'rs', 'rupees', 'rupaye', 'inr', 'price', 'rate', 'update', 'set',
  'और', 'का', 'की', 'के', 'को', 'में', 'से', 'बिल', 'बनाओ', 'डाल', 'दो', 'लिखो', 'बेचा', 'जमा',
  'उधार', 'खाते', 'खाता', 'रुपये', 'नकद', 'aur', 'ka', 'ki', 'ke', 'ko', 'mein', 'me', 'daal', 'likho',
  'banao', 'khate', 'becha', 'jama', 'rupaye', 'आणि', 'करा', 'लिहा', 'खात्यात', 'अने', 'ના', 'માં', 'લખો',
  'আর', 'এবং', 'এর', 'লেখো', 'খাতায়', 'மற்றும்', 'பில்', 'போடு', 'கணக்கில்', 'எழுது',
  'మరియు', 'బిల్లు', 'చేయండి', 'ఖాతాలో', 'వేయండి', 'ಮತ್ತು', 'ಬಿಲ್', 'ಮಾಡಿ', 'ಖಾತೆಗೆ', 'ಹಾಕಿ',
  'ബില്ല്', 'ചെയ്യുക', 'എഴുതുക', 'അതെ', 'ਅਤੇ', 'ਬਿੱਲ', 'ਬਣਾਓ', 'ਵਿੱਚ', 'ਪਾਓ',
  'ଏବଂ', 'ବିଲ୍', 'କରନ୍ତୁ', 'ଖାତାରେ', 'ଲେଖ', 'আৰু', 'বিল', 'বনাওক', 'খাতাত',
  'اور', 'کا', 'کے', 'میں', 'بل', 'بنائیں', 'کھاتے', 'لکھیں', 'ادھار',
]);

function detectUnit(transcript: string, fallback = 'pcs'): string {
  const lower = normalizeScriptDigits(transcript).toLowerCase();
  for (const entry of UNIT_KEYWORDS) {
    if (entry.patterns.some((pat) => lower.includes(pat))) {
      return entry.unit;
    }
  }
  return fallback;
}

function detectPaymentMethod(
  transcript: string,
  intent: NormalizedIntent
): PaymentMethod | null {
  const lower = transcript.toLowerCase();
  for (const entry of PAYMENT_KEYWORDS) {
    if (entry.words.some((w) => lower.includes(w))) {
      return entry.method;
    }
  }
  if (intent === 'ADD_KHATA') return 'credit';
  if (intent === 'ADD_SALE' || intent === 'RECORD_PAYMENT') return 'cash';
  return null;
}

function detectIntent(transcript: string): NormalizedIntent {
  const lower = normalizeScriptDigits(transcript).normalize('NFC').toLowerCase();
  const sorted = [...INTENT_RULES].sort((a, b) => b.priority - a.priority);
  for (const rule of sorted) {
    if (rule.keywords.some((kw) => lower.includes(kw.normalize('NFC').toLowerCase()))) {
      return rule.intent;
    }
  }
  return 'UNKNOWN';
}

function extractMatchingCustomer(
  transcript: string,
  customers: CustomerContext[]
): { customer: CustomerContext | null; fallbackName: string | null } {
  const tokens = transcript.split(/[\s,،]+/).filter(Boolean);

  // Try 2-word and 1-word windows against existing customers via cross-script fuzzy matching
  let bestCustomer: CustomerContext | null = null;
  let bestScore = 0;

  for (let i = 0; i < tokens.length; i++) {
    const oneWord = tokens[i];
    const twoWord = i + 1 < tokens.length ? `${tokens[i]} ${tokens[i + 1]}` : '';
    for (const candidateQuery of [twoWord, oneWord].filter(Boolean)) {
      if (NOISE_WORDS.has(candidateQuery.toLowerCase())) continue;
      if (parseSpokenNumber(candidateQuery) !== null) continue;
      const matches = findBestCrossScriptMatches(candidateQuery, customers, {
        minScore: 0.72,
        limit: 1,
      });
      if (matches[0] && matches[0].score > bestScore) {
        bestScore = matches[0].score;
        bestCustomer = matches[0].item;
      }
    }
  }

  if (bestCustomer) {
    return { customer: bestCustomer, fallbackName: bestCustomer.name };
  }

  // Fallback heuristic: capitalized proper noun or token right before khata markers
  const proper = tokens.find(
    (t) =>
      /^[A-Z][a-z]{2,}$/.test(t) &&
      !NOISE_WORDS.has(t.toLowerCase()) &&
      parseSpokenNumber(t) === null
  );
  return { customer: null, fallbackName: proper ?? null };
}

function extractMatchingItems(
  transcript: string,
  products: ProductContext[],
  languageHint: string
): VoiceCommandItem[] {
  const tokens = transcript.split(/[\s,،]+/).filter(Boolean);
  const extractedNums = extractNumbersFromText(transcript, languageHint);
  const defaultQty = extractedNums[0]?.value ?? 1;
  const detectedUnit = detectUnit(transcript, 'pcs');

  const matchedMap = new Map<string, VoiceCommandItem>();

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (NOISE_WORDS.has(token.toLowerCase())) continue;
    if (parseSpokenNumber(token, languageHint) !== null) continue;

    const twoWord = i + 1 < tokens.length ? `${token} ${tokens[i + 1]}` : '';
    for (const query of [twoWord, token].filter(Boolean)) {
      const matches = findBestCrossScriptMatches(query, products, {
        minScore: 0.72,
        limit: 1,
      });
      const hit = matches[0];
      if (hit && !matchedMap.has(hit.item.id)) {
        // Find nearest preceding number token for this product's quantity
        let qty = defaultQty;
        for (const numEntry of extractedNums) {
          if (numEntry.tokenIndex < i && i - numEntry.tokenIndex <= 3) {
            qty = numEntry.value;
          }
        }

        matchedMap.set(hit.item.id, {
          productName: hit.item.name,
          normalizedQuery: query,
          quantity: qty,
          unit: detectUnit(tokens.slice(Math.max(0, i - 2), i + 2).join(' '), hit.item.unit),
          unitPrice: hit.item.price,
        });
      }
    }
  }

  if (matchedMap.size > 0) {
    return Array.from(matchedMap.values());
  }

  // If no catalog product matched, extract candidate product token (non-noise, non-number, non-unit)
  const unitWordSet = new Set(UNIT_KEYWORDS.flatMap((u) => u.patterns));
  const candidateTokens = tokens.filter((t) => {
    const lower = normalizeScriptDigits(t).toLowerCase();
    return (
      !NOISE_WORDS.has(lower) &&
      !unitWordSet.has(lower) &&
      parseSpokenNumber(lower, languageHint) === null &&
      lower.replace(/[^\p{L}\p{M}]/gu, '').length >= 2
    );
  });

  if (candidateTokens.length > 0) {
    return [
      {
        productName: candidateTokens[0],
        normalizedQuery: candidateTokens[0],
        quantity: defaultQty,
        unit: detectedUnit,
        unitPrice: null,
      },
    ];
  }

  return [];
}

/**
 * Deterministic multilingual fallback parser supporting all 14 launch languages & Hinglish.
 * Always outputs the exact VoiceCommandResult schema with normalized English intents/fields
 * and localized AI reply in the user's selected UI language.
 */
export function parseVoiceCommandLocally(ctx: ParseCommandContext): VoiceCommandResult {
  const detection = detectTranscriptLanguage(
    ctx.transcript,
    ctx.voiceLanguageHint || ctx.uiLanguage
  );
  const effectiveLang = detection.languageCode;
  let intent = detectIntent(ctx.transcript);

  const numbers = extractNumbersFromText(ctx.transcript, effectiveLang);
  const { customer, fallbackName } = extractMatchingCustomer(ctx.transcript, ctx.customers);
  const items =
    intent === 'DAILY_SUMMARY' || intent === 'CHECK_KHATA' || intent === 'ADD_CUSTOMER'
      ? []
      : extractMatchingItems(ctx.transcript, ctx.products, effectiveLang);

  // If intent still UNKNOWN, infer from entities (e.g. "5 shirt Ramesh" -> ADD_SALE or ADD_KHATA)
  if (intent === 'UNKNOWN') {
    if (items.length > 0 && customer) {
      intent = 'ADD_SALE';
    } else if (items.length > 0 && numbers.length > 0) {
      intent = 'ADD_SALE';
    } else if (customer && numbers.length > 0) {
      intent = 'ADD_KHATA';
    }
  }

  // Compute total amount
  let amount: number | null = null;
  if (intent === 'RECORD_PAYMENT' || intent === 'UPDATE_PRICE') {
    amount = numbers[numbers.length - 1]?.value ?? null;
  } else if (intent === 'ADD_KHATA' && items.length === 0 && numbers.length > 0) {
    amount = numbers[numbers.length - 1].value;
  } else if (items.length > 0) {
    const calculated = items.reduce(
      (sum, item) => sum + item.quantity * (item.unitPrice ?? 0),
      0
    );
    if (calculated > 0) {
      amount = calculated;
    } else if (
      numbers.length > 1 &&
      (ctx.transcript.includes('₹') ||
        /rupaye|rupees|rs|रुपये|টাকা|ரூபாய்|రూపాయలు|ರೂಪಾಯಿ|രൂപ|ਰੁਪਏ|ଟଙ୍କା|টকা|روپے/i.test(
          ctx.transcript
        ))
    ) {
      amount = numbers[numbers.length - 1].value;
    }
  }

  const matchedProduct =
    items.length > 0
      ? findBestCrossScriptMatches(items[0].productName, ctx.products, {
          minScore: 0.7,
          limit: 1,
        })[0]?.item ?? null
      : null;

  const paymentMethod = detectPaymentMethod(ctx.transcript, intent);

  const replyText = generateLocalizedReply({
    uiLanguage: ctx.uiLanguage,
    intent,
    items,
    customerName: customer?.name ?? fallbackName,
    amount,
    todaySalesTotal: ctx.todaySalesTotal,
    pendingUdharTotal: ctx.pendingUdharTotal,
    lowStockCount: ctx.lowStockCount,
    matchedStock: matchedProduct?.stock ?? null,
    matchedBalance: customer?.balance ?? null,
  });

  const isReadOnly =
    intent === 'DAILY_SUMMARY' || intent === 'CHECK_STOCK' || intent === 'CHECK_KHATA';

  return {
    intent,
    confidence: intent === 'UNKNOWN' ? 0.35 : 0.88,
    detectedLanguage: effectiveLang,
    items,
    customerName: customer?.name ?? fallbackName,
    amount,
    paymentMethod,
    replyText,
    needsConfirmation: !isReadOnly && intent !== 'UNKNOWN',
    clarificationQuestion: intent === 'UNKNOWN' ? replyText : null,
  };
}
