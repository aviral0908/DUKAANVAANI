import { GoogleGenAI } from 'npm:@google/genai@2.3.0';
import { createClient as createSupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const VOICE_COMMAND_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'intent',
    'confidence',
    'detectedLanguage',
    'items',
    'customerName',
    'amount',
    'paymentMethod',
    'replyText',
    'needsConfirmation',
    'clarificationQuestion',
  ],
  properties: {
    intent: {
      type: 'string',
      enum: [
        'ADD_SALE',
        'ADD_KHATA',
        'RECORD_PAYMENT',
        'ADD_STOCK',
        'UPDATE_PRICE',
        'CHECK_STOCK',
        'CHECK_KHATA',
        'DAILY_SUMMARY',
        'ADD_PRODUCT',
        'ADD_CUSTOMER',
        'UNKNOWN',
      ],
    },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    detectedLanguage: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['productName', 'normalizedQuery', 'quantity', 'unit', 'unitPrice'],
        properties: {
          productName: { type: 'string' },
          normalizedQuery: { type: 'string' },
          quantity: { type: 'number', minimum: 0 },
          unit: { type: 'string' },
          unitPrice: { type: ['number', 'null'] },
        },
      },
    },
    customerName: { type: ['string', 'null'] },
    amount: { type: ['number', 'null'] },
    paymentMethod: {
      type: ['string', 'null'],
      enum: ['cash', 'upi', 'card', 'credit', null],
    },
    replyText: { type: 'string' },
    needsConfirmation: { type: 'boolean' },
    clarificationQuestion: { type: ['string', 'null'] },
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createSupabaseClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const {
      transcript,
      uiLanguage = 'en',
      voiceLanguageHint = 'en',
      autoDetect = true,
      products = [],
      customers = [],
      stats = {},
    } = body;

    const ai = new GoogleGenAI({ apiKey: geminiApiKey });

    const systemInstruction = `You are DukaanVaani, a multilingual Indian shopkeeper AI assistant.
Understand the transcript in ANY of these 14 languages/modes:
hi (Hindi), en (English), hinglish (Hinglish/code-mixed), mr (Marathi), gu (Gujarati), bn (Bengali), ta (Tamil), te (Telugu), kn (Kannada), ml (Malayalam), pa (Punjabi), or (Odia), as (Assamese), ur (Urdu).
Also understand spoken numbers in all these languages (e.g. पाँच, paanch, ఐదు, ஐந்து, پانچ) and code-mixed speech even when the UI language differs.
Match product and customer names across scripts and transliterations (e.g. "शर्ट", "shirt", "sharat") against the shop catalog below.
ALWAYS return the strict JSON schema with normalized English intent names and entity fields.
ALWAYS write "replyText" and any "clarificationQuestion" in the user's selected UI language: "${uiLanguage}".
Format currency amounts in Indian grouping with ₹ inside replyText.

Shop Catalog: ${JSON.stringify(products)}
Shop Customers: ${JSON.stringify(customers)}
Today Stats: ${JSON.stringify(stats)}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-3.8-flash',
      system_instruction: systemInstruction,
      input: `Voice transcript (hint=${voiceLanguageHint}, autoDetect=${autoDetect}): ${transcript}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: VOICE_COMMAND_JSON_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text ?? '';
    const parsed = JSON.parse(rawText);

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
