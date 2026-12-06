import { z } from 'zod';

export const NORMALIZED_INTENTS = [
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
] as const;

export type NormalizedIntent = (typeof NORMALIZED_INTENTS)[number];

export const NormalizedIntentSchema = z.enum(NORMALIZED_INTENTS);

export const PaymentMethodSchema = z.enum(['cash', 'upi', 'card', 'credit']);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const VoiceCommandItemSchema = z.object({
  productName: z.string(),
  normalizedQuery: z.string(),
  quantity: z.number().nonnegative(),
  unit: z.string(),
  unitPrice: z.number().nonnegative().nullable(),
});

export type VoiceCommandItem = z.infer<typeof VoiceCommandItemSchema>;

/**
 * Strict normalized JSON schema returned by the LLM regardless of the input language.
 */
export const VoiceCommandResultSchema = z.object({
  intent: NormalizedIntentSchema,
  confidence: z.number().min(0).max(1),
  detectedLanguage: z.string(),
  items: z.array(VoiceCommandItemSchema),
  customerName: z.string().nullable(),
  amount: z.number().nonnegative().nullable(),
  paymentMethod: PaymentMethodSchema.nullable(),
  replyText: z.string().min(1),
  needsConfirmation: z.boolean(),
  clarificationQuestion: z.string().nullable(),
});

export type VoiceCommandResult = z.infer<typeof VoiceCommandResultSchema>;

/**
 * Standard JSON Schema passed to Gemini Interactions API `response_format.schema`.
 */
export const VOICE_COMMAND_JSON_SCHEMA = {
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
      enum: [...NORMALIZED_INTENTS],
      description: 'Normalized English intent name for the shopkeeper command.',
    },
    confidence: {
      type: 'number',
      minimum: 0,
      maximum: 1,
    },
    detectedLanguage: {
      type: 'string',
      description:
        'Detected language code (hi, en, hinglish, mr, gu, bn, ta, te, kn, ml, pa, or, as, ur).',
    },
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
    replyText: {
      type: 'string',
      description: "Natural, polite shop assistant reply in the user's selected UI language.",
    },
    needsConfirmation: { type: 'boolean' },
    clarificationQuestion: { type: ['string', 'null'] },
  },
} as const;
