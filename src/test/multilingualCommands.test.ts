import { describe, expect, it } from 'vitest';
import { SUPPORTED_LANGUAGES } from '../config/languages';
import { parseVoiceCommandLocally, type CustomerContext, type ProductContext } from '../services/llm/localFallbackParser';
import { VoiceCommandResultSchema, type NormalizedIntent } from '../services/llm/schema';

const SAMPLE_PRODUCTS: ProductContext[] = [
  { id: 'p1', name: 'Shirt', aliases: ['शर्ट', 'sharat', 'सட்டை', 'షర్టు', 'شर्ट', 'شرٹ', 'শার্ট', 'શર્ટ', 'शर्ट', 'ਸ਼ਰਟ', 'ସାର୍ଟ', 'চাৰ্ট', 'ಶರ್ಟ್', 'ഷർട്ട്'], unit: 'pcs', price: 500, stock: 25 },
  { id: 'p2', name: 'Rice', aliases: ['चावल', 'chawal', 'तांदूळ', 'ચોખા', 'চাল', 'அரிசி', 'బియ్యం', 'ಅಕ್ಕಿ', 'അരി', 'ਚੌਲ', 'ଚାଉଳ', 'চাউল', 'چاول'], unit: 'kg', price: 60, stock: 100 },
  { id: 'p3', name: 'Atta', aliases: ['आटा', 'aata', 'कणीक', 'લોટ', 'আটা', 'மாவு', 'పిండి', 'ಹಿಟ್ಟು', 'മാവ്', 'ਆਟਾ', 'ଅଟା', 'আটা', 'آٹا'], unit: 'kg', price: 45, stock: 80 },
  { id: 'p4', name: 'Sugar', aliases: ['चीनी', 'chini', 'साखर', 'ખાંડ', 'চিনি', 'சர்க்கரை', 'చక్కెర', 'ಸಕ್ಕರೆ', 'പഞ്ചസാര', 'ਖੰਡ', 'ଚିନି', 'چینی'], unit: 'kg', price: 42, stock: 40 },
];

const SAMPLE_CUSTOMERS: CustomerContext[] = [
  { id: 'c1', name: 'Ramesh', aliases: ['रमेश', 'રમેશ', 'রমেশ', 'ரமேஷ்', 'రమేష్', 'ರಮೇಶ್', 'രമേശ്', 'ਰਮੇਸ਼', 'ରମେଶ', 'ৰমেশ', 'رمیش'], balance: 1200 },
  { id: 'c2', name: 'Suresh', aliases: ['सुरेश', 'સુરેશ', 'সুরেশ', 'சுரேஷ்', 'సురేష్', 'سuresh', 'سریش'], balance: 500 },
];

interface CommandTestCase {
  lang: string;
  transcript: string;
  expectedIntent: NormalizedIntent;
  expectedQuantity?: number;
  expectedCustomer?: string;
}

const MULTILINGUAL_TEST_CASES: CommandTestCase[] = [
  // 1. Hindi (hi)
  { lang: 'hi', transcript: 'पाँच शर्ट रमेश के खाते में डाल दो', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'hi', transcript: 'दो किलो चावल नकद बेचा', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'hi', transcript: 'रमेश ने 500 रुपये जमा किए', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },
  { lang: 'hi', transcript: 'आज का हिसाब बताओ', expectedIntent: 'DAILY_SUMMARY' },

  // 2. English (en)
  { lang: 'en', transcript: 'Sell five shirts for cash', expectedIntent: 'ADD_SALE', expectedQuantity: 5 },
  { lang: 'en', transcript: 'Add 2 kg rice to Ramesh khata', expectedIntent: 'ADD_KHATA', expectedQuantity: 2, expectedCustomer: 'Ramesh' },
  { lang: 'en', transcript: 'Ramesh paid 300 rupees', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },
  { lang: 'en', transcript: 'Show daily summary', expectedIntent: 'DAILY_SUMMARY' },

  // 3. Hinglish (hinglish)
  { lang: 'hinglish', transcript: 'Paanch shirt Ramesh ke khate mein likho', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'hinglish', transcript: '2 kilo chawal UPI se becha', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'hinglish', transcript: 'Suresh ne 500 rupaye jama diye', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Suresh' },
  { lang: 'hinglish', transcript: 'Aaj ka hisaab batao', expectedIntent: 'DAILY_SUMMARY' },

  // 4. Marathi (mr)
  { lang: 'mr', transcript: 'पाच शर्ट रमेश खात्यात लिहा', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'mr', transcript: 'दोन किलो तांदूळ बिल करा', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'mr', transcript: 'रमेशने 400 रुपये दिली', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 5. Gujarati (gu)
  { lang: 'gu', transcript: 'પાંચ શર્ટ રમેશ ખાતામાં લખો', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'gu', transcript: 'બે કિલો ચોખા બિલ બનાવો', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'gu', transcript: 'રમેશે 500 રૂપિયા જમા આપ્યા', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 6. Bengali (bn)
  { lang: 'bn', transcript: 'পাঁচ শার্ট রমেশ খাতায় লেখো', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'bn', transcript: 'দুই কেজি চাল বিক্রি করো', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'bn', transcript: 'রমেশ 500 টাকা জমা দিয়েছে', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 7. Tamil (ta)
  { lang: 'ta', transcript: 'ஐந்து சட்டை ரமேஷ் கணக்கில் எழுது', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'ta', transcript: 'இரண்டு கிலோ அரிசி பில் போடு', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'ta', transcript: 'ரமேஷ் 500 ரூபாய் கொடுத்தார்', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 8. Telugu (te)
  { lang: 'te', transcript: 'ఐదు షర్టు రమేష్ ఖాతాలో వేయండి', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'te', transcript: 'రెండు కిలోల బియ్యం బిల్లు చేయండి', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'te', transcript: 'రమేష్ 500 రూపాయలు ఇచ్చాడు', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 9. Kannada (kn)
  { lang: 'kn', transcript: 'ಐದು ಶರ್ಟ್ ರಮೇಶ್ ಖಾತೆಗೆ ಹಾಕಿ', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'kn', transcript: 'ಎರಡು ಕೆಜಿ ಅಕ್ಕಿ ಬಿಲ್ ಮಾಡಿ', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'kn', transcript: 'ರಮೇಶ್ 500 ರೂಪಾಯಿ ಕೊಟ್ಟರು', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 10. Malayalam (ml)
  { lang: 'ml', transcript: 'അഞ്ച് ഷർട്ട് രമേശ് ഖാതയിൽ എഴുതുക', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'ml', transcript: 'രണ്ട് കിലോ അരി ബില്ല് ചെയ്യുക', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'ml', transcript: 'രമേശ് 500 രൂപ തന്നു', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 11. Punjabi (pa)
  { lang: 'pa', transcript: 'ਪੰਜ ਸ਼ਰਟ ਰਮੇਸ਼ ਖਾਤੇ ਵਿੱਚ ਪਾਓ', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'pa', transcript: 'ਦੋ ਕਿਲੋ ਚੌਲ ਬਿੱਲ ਬਣਾਓ', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'pa', transcript: 'ਰਮੇਸ਼ ਨੇ 500 ਰੁਪਏ ਦਿੱਤੇ', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 12. Odia (or)
  { lang: 'or', transcript: 'ପାଞ୍ଚ ସାର୍ଟ ରମେଶ ଖାତାରେ ଲେଖ', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'or', transcript: 'ଦୁଇ କିଲୋ ଚାଉଳ ବିଲ୍ କରନ୍ତୁ', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'or', transcript: 'ରମେଶ 500 ଟଙ୍କା ଦେଲେ', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 13. Assamese (as)
  { lang: 'as', transcript: 'পাঁচ চাৰ্ট ৰমেশ খাতাত লিখক', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'as', transcript: 'দুই কেজি চাউল বিল বনাওক', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'as', transcript: 'ৰমেশে 500 টকা জমা দিলে', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },

  // 14. Urdu (ur)
  { lang: 'ur', transcript: 'پانچ شرٹ رمیش کے کھاتے میں لکھیں', expectedIntent: 'ADD_KHATA', expectedQuantity: 5, expectedCustomer: 'Ramesh' },
  { lang: 'ur', transcript: 'دو کلو چاول بل بنائیں', expectedIntent: 'ADD_SALE', expectedQuantity: 2 },
  { lang: 'ur', transcript: 'رمیش نے 500 روپے دے دیے', expectedIntent: 'RECORD_PAYMENT', expectedCustomer: 'Ramesh' },
];

describe('Multilingual voice command understanding (3+ commands per launch language)', () => {
  it('covers at least 3 sample commands for every supported launch language', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const count = MULTILINGUAL_TEST_CASES.filter((c) => c.lang === lang.code).length;
      expect(count, `Expected >= 3 sample commands for ${lang.code}`).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(MULTILINGUAL_TEST_CASES)(
    'parses [$lang]: "$transcript" -> $expectedIntent',
    ({ lang, transcript, expectedIntent, expectedQuantity, expectedCustomer }) => {
      const result = parseVoiceCommandLocally({
        transcript,
        uiLanguage: lang,
        autoDetect: true,
        products: SAMPLE_PRODUCTS,
        customers: SAMPLE_CUSTOMERS,
        todaySalesTotal: 2500,
        pendingUdharTotal: 1700,
        lowStockCount: 1,
      });

      const validated = VoiceCommandResultSchema.safeParse(result);
      expect(validated.success).toBe(true);
      expect(result.intent).toBe(expectedIntent);
      expect(result.replyText.length).toBeGreaterThan(0);

      if (expectedQuantity !== undefined) {
        expect(result.items[0]?.quantity).toBe(expectedQuantity);
      }
      if (expectedCustomer !== undefined) {
        expect(result.customerName).toBe(expectedCustomer);
      }
    }
  );

  it('supports mixed-language / auto-detect when spoken language differs from UI language', () => {
    const result = parseVoiceCommandLocally({
      transcript: 'Paanch shirt Ramesh ke khate mein likho',
      uiLanguage: 'ta', // Tamil UI, Hinglish voice command
      autoDetect: true,
      products: SAMPLE_PRODUCTS,
      customers: SAMPLE_CUSTOMERS,
    });

    expect(result.intent).toBe('ADD_KHATA');
    expect(result.detectedLanguage).toBe('hinglish');
    expect(result.items[0]?.productName).toBe('Shirt');
    expect(result.items[0]?.quantity).toBe(5);
    expect(result.customerName).toBe('Ramesh');
    // Reply is generated in the user's selected Tamil UI language
    expect(result.replyText).toMatch(/[\u0B80-\u0BFF]/);
  });
});
