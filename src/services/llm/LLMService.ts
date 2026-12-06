import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import {
  parseVoiceCommandLocally,
  type ParseCommandContext,
} from './localFallbackParser';
import { VoiceCommandResultSchema, type VoiceCommandResult } from './schema';

export interface LLMParseResponse {
  result: VoiceCommandResult;
  provider: 'gemini' | 'local_fallback';
}

export interface LLMService {
  parseVoiceCommand(context: ParseCommandContext): Promise<LLMParseResponse>;
}

/**
 * Production LLM parser calling the `parse-voice-command` Supabase Edge Function
 * (backed by Gemini 3.8 Flash Interactions API with strict JSON schema output).
 * Falls back cleanly to the multilingual deterministic parser when offline or unconfigured.
 */
export class HybridGeminiLLMService implements LLMService {
  private readonly mode: 'gemini_edge' | 'local';

  constructor(mode?: string) {
    this.mode = mode === 'local' ? 'local' : 'gemini_edge';
  }

  async parseVoiceCommand(context: ParseCommandContext): Promise<LLMParseResponse> {
    if (this.mode === 'gemini_edge' && isSupabaseConfigured() && supabase) {
      try {
        const { data, error } = await supabase.functions.invoke('parse-voice-command', {
          body: {
            transcript: context.transcript,
            uiLanguage: context.uiLanguage,
            voiceLanguageHint: context.voiceLanguageHint ?? context.uiLanguage,
            autoDetect: Boolean(context.autoDetect),
            products: context.products.slice(0, 60).map((p) => ({
              name: p.name,
              aliases: p.aliases,
              unit: p.unit,
              price: p.price,
              stock: p.stock,
            })),
            customers: context.customers.slice(0, 60).map((c) => ({
              name: c.name,
              aliases: c.aliases,
              balance: c.balance,
            })),
            stats: {
              todaySalesTotal: context.todaySalesTotal ?? 0,
              pendingUdharTotal: context.pendingUdharTotal ?? 0,
              lowStockCount: context.lowStockCount ?? 0,
            },
          },
        });

        if (!error && data) {
          const parsed = VoiceCommandResultSchema.safeParse(data);
          if (parsed.success) {
            return { result: parsed.data, provider: 'gemini' };
          }
        }
      } catch {
        // Fall through to deterministic multilingual fallback
      }
    }

    return {
      result: parseVoiceCommandLocally(context),
      provider: 'local_fallback',
    };
  }
}

export const defaultLLMService: LLMService = new HybridGeminiLLMService(
  import.meta.env.VITE_LLM_PROVIDER
);
