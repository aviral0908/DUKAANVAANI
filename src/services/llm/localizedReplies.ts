import { formatINR } from '../../utils/numbers';
import type { NormalizedIntent, VoiceCommandItem } from './schema';

export interface ReplyContext {
  uiLanguage: string;
  intent: NormalizedIntent;
  items: VoiceCommandItem[];
  customerName: string | null;
  amount: number | null;
  todaySalesTotal?: number;
  pendingUdharTotal?: number;
  lowStockCount?: number;
  matchedStock?: number | null;
  matchedBalance?: number | null;
}

function summarizeItems(items: VoiceCommandItem[]): string {
  if (!items.length) return '';
  return items.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(', ');
}

interface LangReplyTemplates {
  sale: (items: string, total: string, customer: string | null) => string;
  khata: (customer: string, items: string, total: string) => string;
  payment: (customer: string, total: string) => string;
  stockIn: (items: string) => string;
  updatePrice: (item: string, price: string) => string;
  checkStock: (item: string, qty: number | null) => string;
  checkKhata: (customer: string, balance: string) => string;
  summary: (sales: string, udhar: string, lowCount: number) => string;
  addProduct: (item: string) => string;
  addCustomer: (customer: string) => string;
  unknown: () => string;
}

const TEMPLATES: Record<string, LangReplyTemplates> = {
  en: {
    sale: (items, total, customer) =>
      `Ready to record sale${items ? `: ${items}` : ''}${total ? ` for ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) =>
      `Ready to add ${total || items} udhar to ${c}'s khata${items ? ` (${items})` : ''}.`,
    payment: (c, total) => `Ready to record payment of ${total} from ${c}.`,
    stockIn: (items) => `Ready to add stock: ${items}.`,
    updatePrice: (item, price) => `Ready to update ${item} price to ${price}.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} has ${qty} in stock.` : `Could not find ${item} in inventory.`,
    checkKhata: (c, bal) => `${c}'s current udhar balance is ${bal}.`,
    summary: (sales, udhar, low) =>
      `Today's sales: ${sales}. Total pending udhar: ${udhar}. Low-stock items: ${low}.`,
    addProduct: (item) => `Ready to add new product: ${item}.`,
    addCustomer: (c) => `Ready to add new customer: ${c}.`,
    unknown: () => 'Please confirm the item, quantity, or customer name so I can record it.',
  },
  hi: {
    sale: (items, total, customer) =>
      `बिक्री दर्ज करने के लिए तैयार${items ? `: ${items}` : ''}${total ? `, कुल ${total}` : ''}${customer ? ` (${customer})` : ''}।`,
    khata: (c, items, total) =>
      `${c} के उधार खाते में ${total || items} लिखने के लिए तैयार हूँ।`,
    payment: (c, total) => `${c} से ${total} का भुगतान दर्ज करने के लिए तैयार हूँ।`,
    stockIn: (items) => `स्टॉक जोड़ने के लिए तैयार: ${items}।`,
    updatePrice: (item, price) => `${item} की कीमत ${price} करने के लिए तैयार हूँ।`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} का वर्तमान स्टॉक ${qty} है।` : `स्टॉक में ${item} नहीं मिला।`,
    checkKhata: (c, bal) => `${c} का बाकी उधार ${bal} है।`,
    summary: (sales, udhar, low) =>
      `आज की बिक्री ${sales}, कुल बाकी उधार ${udhar}, और कम स्टॉक वाले ${low} सामान हैं।`,
    addProduct: (item) => `नया सामान जोड़ने के लिए तैयार: ${item}।`,
    addCustomer: (c) => `नया ग्राहक जोड़ने के लिए तैयार: ${c}।`,
    unknown: () => 'कृपया सामान, मात्रा या ग्राहक का नाम स्पष्ट बोलें।',
  },
  hinglish: {
    sale: (items, total, customer) =>
      `Sale record karne ke liye ready${items ? `: ${items}` : ''}${total ? `, total ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) =>
      `${c} ke khate mein ${total || items} udhar likhne ke liye ready hoon.`,
    payment: (c, total) => `${c} se ${total} jama record karne ke liye ready hoon.`,
    stockIn: (items) => `Stock add karne ke liye ready: ${items}.`,
    updatePrice: (item, price) => `${item} ka rate ${price} karne ke liye ready hoon.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} ka stock abhi ${qty} bacha hai.` : `Inventory mein ${item} nahi mila.`,
    checkKhata: (c, bal) => `${c} ka baaki udhar ${bal} hai.`,
    summary: (sales, udhar, low) =>
      `Aaj ki bikri ${sales}, total baaki udhar ${udhar}, aur ${low} items low stock mein hain.`,
    addProduct: (item) => `Naya item add karne ke liye ready: ${item}.`,
    addCustomer: (c) => `Naya customer add karne ke liye ready: ${c}.`,
    unknown: () => 'Kripya item, quantity ya customer ka naam clear batayein.',
  },
  mr: {
    sale: (items, total, customer) =>
      `विक्री नोंदवण्यासाठी तयार${items ? `: ${items}` : ''}${total ? `, एकूण ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) => `${c} च्या उधार खात्यात ${total || items} नोंदवण्यासाठी तयार.`,
    payment: (c, total) => `${c} कडून ${total} जमा नोंदवण्यासाठी तयार.`,
    stockIn: (items) => `साठा वाढवण्यासाठी तयार: ${items}.`,
    updatePrice: (item, price) => `${item} चा दर ${price} करण्यासाठी तयार.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} चा सध्याचा साठा ${qty} आहे.` : `${item} साठ्यात सापडले नाही.`,
    checkKhata: (c, bal) => `${c} चे बाकी उधार ${bal} आहे.`,
    summary: (sales, udhar, low) =>
      `आजची विक्री ${sales}, एकूण बाकी उधार ${udhar}, आणि कमी साठा असलेल्या वस्तू ${low} आहेत.`,
    addProduct: (item) => `नवीन वस्तू जोडण्यासाठी तयार: ${item}.`,
    addCustomer: (c) => `नवीन ग्राहक जोडण्यासाठी तयार: ${c}.`,
    unknown: () => 'कृपया वस्तू, प्रमाण किंवा ग्राहकाचे नाव स्पष्ट सांगा.',
  },
  gu: {
    sale: (items, total, customer) =>
      `વેચાણ નોંધવા માટે તૈયાર${items ? `: ${items}` : ''}${total ? `, કુલ ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) => `${c} ના ઉધાર ખાતામાં ${total || items} લખવા માટે તૈયાર.`,
    payment: (c, total) => `${c} પાસેથી ${total} જમા નોંધવા માટે તૈયાર.`,
    stockIn: (items) => `સ્ટોક ઉમેરવા માટે તૈયાર: ${items}.`,
    updatePrice: (item, price) => `${item} નો ભાવ ${price} કરવા માટે તૈયાર.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} નો હાલનો સ્ટોક ${qty} છે.` : `${item} સ્ટોકમાં મળ્યું નથી.`,
    checkKhata: (c, bal) => `${c} નું બાકી ઉધાર ${bal} છે.`,
    summary: (sales, udhar, low) =>
      `આજનું વેચાણ ${sales}, કુલ બાકી ઉધાર ${udhar}, અને ઓછા સ્ટોકવાળી ${low} વસ્તુઓ છે.`,
    addProduct: (item) => `નવી વસ્તુ ઉમેરવા તૈયાર: ${item}.`,
    addCustomer: (c) => `નવો ગ્રાહક ઉમેરવા તૈયાર: ${c}.`,
    unknown: () => 'કૃપા કરીને વસ્તુ, જથ્થો અથવા ગ્રાહકનું નામ સ્પષ્ટ બોલો.',
  },
  bn: {
    sale: (items, total, customer) =>
      `বিক্রি সেভ করার জন্য প্রস্তুত${items ? `: ${items}` : ''}${total ? `, মোট ${total}` : ''}${customer ? ` (${customer})` : ''}।`,
    khata: (c, items, total) => `${c}-এর বাকি খাতায় ${total || items} লিখতে প্রস্তুত।`,
    payment: (c, total) => `${c} থেকে ${total} জমা নিতে প্রস্তুত।`,
    stockIn: (items) => `স্টক যোগ করতে প্রস্তুত: ${items}।`,
    updatePrice: (item, price) => `${item}-এর দাম ${price} করতে প্রস্তুত।`,
    checkStock: (item, qty) =>
      qty !== null ? `${item}-এর বর্তমান স্টক ${qty}।` : `স্টকে ${item} পাওয়া যায়নি।`,
    checkKhata: (c, bal) => `${c}-এর বাকি পাওনা ${bal}।`,
    summary: (sales, udhar, low) =>
      `আজকের বিক্রি ${sales}, মোট বাকি ${udhar}, এবং কম স্টকের পণ্য ${low}টি।`,
    addProduct: (item) => `নতুন পণ্য যোগ করতে প্রস্তুত: ${item}।`,
    addCustomer: (c) => `নতুন ক্রেতা যোগ করতে প্রস্তুত: ${c}।`,
    unknown: () => 'অনুগ্রহ করে পণ্যের নাম, পরিমাণ বা ক্রেতার নাম স্পষ্ট বলুন।',
  },
  ta: {
    sale: (items, total, customer) =>
      `விற்பனையைப் பதிவு செய்யத் தயார்${items ? `: ${items}` : ''}${total ? `, மொத்தம் ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) => `${c} கணக்கில் ${total || items} கடன் சேர்க்கத் தயார்.`,
    payment: (c, total) => `${c} இடமிருந்து ${total} வரவு பதிவு செய்யத் தயார்.`,
    stockIn: (items) => `சரக்கு சேர்க்கத் தயார்: ${items}.`,
    updatePrice: (item, price) => `${item} விலையை ${price} ஆக மாற்றத் தயார்.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} இருப்பு ${qty} உள்ளது.` : `${item} இருப்பில் இல்லை.`,
    checkKhata: (c, bal) => `${c} நிலுவைக் கடன் ${bal}.`,
    summary: (sales, udhar, low) =>
      `இன்றைய விற்பனை ${sales}, மொத்த கடன் ${udhar}, குறைந்த இருப்பு பொருட்கள் ${low}.`,
    addProduct: (item) => `புதிய பொருள் சேர்க்கத் தயார்: ${item}.`,
    addCustomer: (c) => `புதிய வாடிக்கையாளர் சேர்க்கத் தயார்: ${c}.`,
    unknown: () => 'பொருள், அளவு அல்லது வாடிக்கையாளர் பெயரைத் தெளிவாகக் கூறவும்.',
  },
  te: {
    sale: (items, total, customer) =>
      `అమ్మకం నమోదు చేయడానికి సిద్ధం${items ? `: ${items}` : ''}${total ? `, మొత్తం ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) => `${c} ఖాతాలో ${total || items} ఉధార్ రాయడానికి సిద్ధం.`,
    payment: (c, total) => `${c} నుండి ${total} చెల్లింపు నమోదు చేయడానికి సిద్ధం.`,
    stockIn: (items) => `స్టాక్ జోడించడానికి సిద్ధం: ${items}.`,
    updatePrice: (item, price) => `${item} ధర ${price} కి మార్చడానికి సిద్ధం.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} ప్రస్తుత స్టాక్ ${qty} ఉంది.` : `స్టాక్‌లో ${item} దొరకలేదు.`,
    checkKhata: (c, bal) => `${c} బాకీ మొత్తం ${bal}.`,
    summary: (sales, udhar, low) =>
      `ఈరోజు అమ్మకాలు ${sales}, మొత్తం బాకీ ${udhar}, తక్కువ స్టాక్ వస్తువులు ${low}.`,
    addProduct: (item) => `కొత్త వస్తువు జోడించడానికి సిద్ధం: ${item}.`,
    addCustomer: (c) => `కొత్త కస్టమర్ జోడించడానికి సిద్ధం: ${c}.`,
    unknown: () => 'దయచేసి వస్తువు, పరిమాణం లేదా కస్టమర్ పేరు స్పష్టంగా చెప్పండి.',
  },
  kn: {
    sale: (items, total, customer) =>
      `ಮಾರಾಟ ದಾಖಲಿಸಲು ಸಿದ್ಧವಾಗಿದೆ${items ? `: ${items}` : ''}${total ? `, ಒಟ್ಟು ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) => `${c} ಖಾತೆಗೆ ${total || items} ಸಾಲ ಸೇರಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.`,
    payment: (c, total) => `${c} ಅವರಿಂದ ${total} ಪಾವತಿ ದಾಖಲಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.`,
    stockIn: (items) => `ಸ್ಟಾಕ್ ಸೇರಿಸಲು ಸಿದ್ಧವಾಗಿದೆ: ${items}.`,
    updatePrice: (item, price) => `${item} ಬೆಲೆಯನ್ನು ${price} ಕ್ಕೆ ಬದಲಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} ಪ್ರಸ್ತುತ ಸ್ಟಾಕ್ ${qty} ಇದೆ.` : `ಸ್ಟಾಕ್‌ನಲ್ಲಿ ${item} ಸಿಗಲಿಲ್ಲ.`,
    checkKhata: (c, bal) => `${c} ಅವರ ಬಾಕಿ ಸಾಲ ${bal}.`,
    summary: (sales, udhar, low) =>
      `ಇಂದಿನ ಮಾರಾಟ ${sales}, ಒಟ್ಟು ಬಾಕಿ ಸಾಲ ${udhar}, ಕಡಿಮೆ ಸ್ಟಾಕ್ ವಸ್ತುಗಳು ${low}.`,
    addProduct: (item) => `ಹೊಸ ವಸ್ತು ಸೇರಿಸಲು ಸಿದ್ಧವಾಗಿದೆ: ${item}.`,
    addCustomer: (c) => `ಹೊಸ ಗ್ರಾಹಕ ಸೇರಿಸಲು ಸಿದ್ಧವಾಗಿದೆ: ${c}.`,
    unknown: () => 'ದಯವಿಟ್ಟು ವಸ್ತು, ಪ್ರಮಾಣ ಅಥವಾ ಗ್ರಾಹಕರ ಹೆಸರನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ.',
  },
  ml: {
    sale: (items, total, customer) =>
      `വിൽപ്പന രേഖപ്പെടുത്താൻ തയ്യാർ${items ? `: ${items}` : ''}${total ? `, ആകെ ${total}` : ''}${customer ? ` (${customer})` : ''}.`,
    khata: (c, items, total) => `${c} ഖാതയിൽ ${total || items} കടം ചേർക്കാൻ തയ്യാർ.`,
    payment: (c, total) => `${c} നൽകിയ ${total} പേയ്‌മെന്റ് രേഖപ്പെടുത്താൻ തയ്യാർ.`,
    stockIn: (items) => `സ്റ്റോക്ക് ചേർക്കാൻ തയ്യാർ: ${items}.`,
    updatePrice: (item, price) => `${item} വില ${price} ആക്കാൻ തയ്യാർ.`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} നിലവിലെ സ്റ്റോക്ക് ${qty} ആണ്.` : `സ്റ്റോക്കിൽ ${item} കണ്ടെത്തിയില്ല.`,
    checkKhata: (c, bal) => `${c} നൽകാനുള്ള ബാക്കി കടം ${bal}.`,
    summary: (sales, udhar, low) =>
      `ഇന്നത്തെ വിൽപ്പന ${sales}, ആകെ ബാക്കി കടം ${udhar}, കുറഞ്ഞ സ്റ്റോക്ക് ${low} ഇനങ്ങൾ.`,
    addProduct: (item) => `പുതിയ സാധനം ചേർക്കാൻ തയ്യാർ: ${item}.`,
    addCustomer: (c) => `പുതിയ ഉപഭോക്താവിനെ ചേർക്കാൻ തയ്യാർ: ${c}.`,
    unknown: () => 'സാധനം, അളവ് അല്ലെങ്കിൽ ഉപഭോക്താവിന്റെ പേര് വ്യക്തമായി പറയുക.',
  },
  pa: {
    sale: (items, total, customer) =>
      `ਵਿਕਰੀ ਦਰਜ ਕਰਨ ਲਈ ਤਿਆਰ${items ? `: ${items}` : ''}${total ? `, ਕੁੱਲ ${total}` : ''}${customer ? ` (${customer})` : ''}।`,
    khata: (c, items, total) => `${c} ਦੇ ਖਾਤੇ ਵਿੱਚ ${total || items} ਉਧਾਰ ਲਿਖਣ ਲਈ ਤਿਆਰ ਹਾਂ।`,
    payment: (c, total) => `${c} ਤੋਂ ${total} ਜਮ੍ਹਾਂ ਦਰਜ ਕਰਨ ਲਈ ਤਿਆਰ ਹਾਂ।`,
    stockIn: (items) => `ਸਟਾਕ ਜੋੜਨ ਲਈ ਤਿਆਰ: ${items}।`,
    updatePrice: (item, price) => `${item} ਦੀ ਕੀਮਤ ${price} ਕਰਨ ਲਈ ਤਿਆਰ ਹਾਂ।`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} ਦਾ ਮੌਜੂਦਾ ਸਟਾਕ ${qty} ਹੈ।` : `ਸਟਾਕ ਵਿੱਚ ${item} ਨਹੀਂ ਮਿਲਿਆ।`,
    checkKhata: (c, bal) => `${c} ਦਾ ਬਾਕੀ ਉਧਾਰ ${bal} ਹੈ।`,
    summary: (sales, udhar, low) =>
      `ਅੱਜ ਦੀ ਵਿਕਰੀ ${sales}, ਕੁੱਲ ਬਾਕੀ ਉਧਾਰ ${udhar}, ਅਤੇ ਘੱਟ ਸਟਾਕ ਵਾਲੇ ${low} ਸਮਾਨ ਹਨ।`,
    addProduct: (item) => `ਨਵਾਂ ਸਮਾਨ ਜੋੜਨ ਲਈ ਤਿਆਰ: ${item}।`,
    addCustomer: (c) => `ਨਵਾਂ ਗਾਹਕ ਜੋੜਨ ਲਈ ਤਿਆਰ: ${c}।`,
    unknown: () => 'ਕਿਰਪਾ ਕਰਕੇ ਸਮਾਨ, ਮਾਤਰਾ ਜਾਂ ਗਾਹਕ ਦਾ ਨਾਮ ਸਪਸ਼ਟ ਦੱਸੋ।',
  },
  or: {
    sale: (items, total, customer) =>
      `ବିକ୍ରି ସେଭ୍ କରିବାକୁ ପ୍ରସ୍ତୁତ${items ? `: ${items}` : ''}${total ? `, ମୋଟ ${total}` : ''}${customer ? ` (${customer})` : ''}।`,
    khata: (c, items, total) => `${c} ଖାତାରେ ${total || items} ଉଧାର ଲେଖିବାକୁ ପ୍ରସ୍ତୁତ।`,
    payment: (c, total) => `${c} ଙ୍କଠାରୁ ${total} ଜମା ସେଭ୍ କରିବାକୁ ପ୍ରସ୍ତୁତ।`,
    stockIn: (items) => `ଷ୍ଟକ୍ ଯୋଡ଼ିବାକୁ ପ୍ରସ୍ତୁତ: ${items}।`,
    updatePrice: (item, price) => `${item} ର ଦାମ୍ ${price} କରିବାକୁ ପ୍ରସ୍ତୁତ।`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} ର ବର୍ତ୍ତମାନ ଷ୍ଟକ୍ ${qty} ଅଛି।` : `ଷ୍ଟକରେ ${item} ମିଳିଲା ନାହିଁ।`,
    checkKhata: (c, bal) => `${c} ଙ୍କ ବାକି ଉଧାର ${bal} ଅଛି।`,
    summary: (sales, udhar, low) =>
      `ଆଜିର ବିକ୍ରି ${sales}, ମୋଟ ବାକି ଉଧାର ${udhar}, କମ୍ ଷ୍ଟକ୍ ଜିନିଷ ${low}ଟି।`,
    addProduct: (item) => `ନୂଆ ଜିନିଷ ଯୋଡ଼ିବାକୁ ପ୍ରସ୍ତୁତ: ${item}।`,
    addCustomer: (c) => `ନୂଆ ଗ୍ରାହକ ଯୋଡ଼ିବାକୁ ପ୍ରସ୍ତୁତ: ${c}।`,
    unknown: () => 'ଦୟାକରି ଜିନିଷ, ପରିମାଣ କିମ୍ବା ଗ୍ରାହକଙ୍କ ନାମ ସ୍ପଷ୍ଟ କୁହନ୍ତୁ।',
  },
  as: {
    sale: (items, total, customer) =>
      `বিক্ৰী ছেভ কৰিবলৈ প্ৰস্তুত${items ? `: ${items}` : ''}${total ? `, মুঠ ${total}` : ''}${customer ? ` (${customer})` : ''}।`,
    khata: (c, items, total) => `${c}-ৰ খাতাত ${total || items} বাকি লিখিবলৈ প্ৰস্তুত।`,
    payment: (c, total) => `${c}-ৰ পৰা ${total} জমা ল'বলৈ প্ৰস্তুত।`,
    stockIn: (items) => `ষ্টক যোগ কৰিবলৈ প্ৰস্তুত: ${items}।`,
    updatePrice: (item, price) => `${item}-ৰ দাম ${price} কৰিবলৈ প্ৰস্তুত।`,
    checkStock: (item, qty) =>
      qty !== null ? `${item}-ৰ বৰ্তমান ষ্টক ${qty} আছে।` : `ষ্টকত ${item} পোৱা নগ'ল।`,
    checkKhata: (c, bal) => `${c}-ৰ বাকি পাওনা ${bal}।`,
    summary: (sales, udhar, low) =>
      `আজিৰ বিক্ৰী ${sales}, মুঠ বাকি ${udhar}, কম ষ্টক সামগ্ৰী ${low}টা।`,
    addProduct: (item) => `নতুন সামগ্ৰী যোগ কৰিবলৈ প্ৰস্তুত: ${item}।`,
    addCustomer: (c) => `নতুন গ্ৰাহক যোগ কৰিবলৈ প্ৰস্তুত: ${c}।`,
    unknown: () => 'অনুগ্ৰহ কৰি সামগ্ৰী, পৰিমাণ বা গ্ৰাহকৰ নাম স্পষ্টকৈ কওক।',
  },
  ur: {
    sale: (items, total, customer) =>
      `فروخت محفوظ کرنے کے لیے تیار${items ? `: ${items}` : ''}${total ? `، کل ${total}` : ''}${customer ? ` (${customer})` : ''}۔`,
    khata: (c, items, total) => `${c} کے کھاتے میں ${total || items} ادھار درج کرنے کے لیے تیار ہوں۔`,
    payment: (c, total) => `${c} سے ${total} ادائیگی محفوظ کرنے کے لیے تیار ہوں۔`,
    stockIn: (items) => `اسٹاک شامل کرنے کے لیے تیار: ${items}۔`,
    updatePrice: (item, price) => `${item} کی قیمت ${price} کرنے کے لیے تیار ہوں۔`,
    checkStock: (item, qty) =>
      qty !== null ? `${item} کا موجودہ اسٹاک ${qty} ہے۔` : `اسٹاک میں ${item} نہیں ملا۔`,
    checkKhata: (c, bal) => `${c} کا باقی ادھار ${bal} ہے۔`,
    summary: (sales, udhar, low) =>
      `آج کی فروخت ${sales}، کل باقی ادھار ${udhar}، اور کم اسٹاک والے ${low} سامان ہیں۔`,
    addProduct: (item) => `نیا سامان شامل کرنے کے لیے تیار: ${item}۔`,
    addCustomer: (c) => `نیا گاہک شامل کرنے کے لیے تیار: ${c}۔`,
    unknown: () => 'براہ کرم سامان، مقدار یا گاہک کا نام واضح بتائیں۔',
  },
};

export function generateLocalizedReply(ctx: ReplyContext): string {
  const tpl = TEMPLATES[ctx.uiLanguage] ?? TEMPLATES.en;
  const itemSummary = summarizeItems(ctx.items);
  const totalStr = ctx.amount !== null ? formatINR(ctx.amount) : '';
  const customer = ctx.customerName ?? (ctx.uiLanguage === 'en' ? 'Customer' : 'Customer');
  const firstItem = ctx.items[0]?.productName ?? 'Item';

  switch (ctx.intent) {
    case 'ADD_SALE':
      return tpl.sale(itemSummary, totalStr, ctx.customerName);
    case 'ADD_KHATA':
      return tpl.khata(customer, itemSummary, totalStr);
    case 'RECORD_PAYMENT':
      return tpl.payment(customer, totalStr || formatINR(0));
    case 'ADD_STOCK':
      return tpl.stockIn(itemSummary || firstItem);
    case 'UPDATE_PRICE':
      return tpl.updatePrice(firstItem, totalStr || formatINR(ctx.items[0]?.unitPrice ?? 0));
    case 'CHECK_STOCK':
      return tpl.checkStock(firstItem, ctx.matchedStock ?? null);
    case 'CHECK_KHATA':
      return tpl.checkKhata(customer, formatINR(ctx.matchedBalance ?? 0));
    case 'DAILY_SUMMARY':
      return tpl.summary(
        formatINR(ctx.todaySalesTotal ?? 0),
        formatINR(ctx.pendingUdharTotal ?? 0),
        ctx.lowStockCount ?? 0
      );
    case 'ADD_PRODUCT':
      return tpl.addProduct(firstItem);
    case 'ADD_CUSTOMER':
      return tpl.addCustomer(customer);
    default:
      return tpl.unknown();
  }
}
