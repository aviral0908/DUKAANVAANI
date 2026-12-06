import { getLanguageConfig } from '../../config/languages';

export interface TTSSpeakResult {
  spoken: boolean;
  usedFallbackTextOnly: boolean;
  voiceName?: string;
  locale?: string;
  reason?: 'no_voice' | 'unsupported' | 'disabled' | 'error';
}

export interface TTSProvider {
  isSupported(): boolean;
  findVoiceForLanguage(languageCode: string): SpeechSynthesisVoice | null;
  speak(text: string, languageCode: string, enabled?: boolean): Promise<TTSSpeakResult>;
  stop(): void;
}

function getVoicesWithWait(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const existing = synth.getVoices();
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(synth.getVoices());
    };
    const timer = setTimeout(finish, 350);
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener(
        'voiceschanged',
        () => {
          clearTimeout(timer);
          finish();
        },
        { once: true }
      );
    }
  });
}

function selectVoice(
  voices: SpeechSynthesisVoice[],
  languageCode: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const config = getLanguageConfig(languageCode);
  const candidates = [config.speechLocale, ...(config.fallbackSpeechLocales ?? [])];

  // 1. Exact locale match (e.g. hi-IN, ta-IN, ur-IN)
  for (const locale of candidates) {
    const exact = voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase());
    if (exact) return exact;
  }

  // 2. Language prefix match ONLY if exact language prefix matches (not falling back to English for Tamil!)
  const primaryPrefix = config.speechLocale.split('-')[0].toLowerCase();
  const prefixMatch = voices.find((v) =>
    v.lang.toLowerCase().startsWith(`${primaryPrefix}-`) ||
    v.lang.toLowerCase() === primaryPrefix
  );
  if (prefixMatch) return prefixMatch;

  return null;
}

export class WebSpeechTTSProvider implements TTSProvider {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  findVoiceForLanguage(languageCode: string): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    return selectVoice(window.speechSynthesis.getVoices(), languageCode);
  }

  async speak(
    text: string,
    languageCode: string,
    enabled = true
  ): Promise<TTSSpeakResult> {
    if (!enabled) {
      return { spoken: false, usedFallbackTextOnly: false, reason: 'disabled' };
    }
    if (!this.isSupported() || typeof SpeechSynthesisUtterance === 'undefined') {
      return { spoken: false, usedFallbackTextOnly: true, reason: 'unsupported' };
    }

    const synth = window.speechSynthesis;
    const voices = await getVoicesWithWait(synth);
    const voice = selectVoice(voices, languageCode);

    if (!voice) {
      return {
        spoken: false,
        usedFallbackTextOnly: true,
        reason: 'no_voice',
      };
    }

    return new Promise((resolve) => {
      try {
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = 0.98;
        utterance.onend = () =>
          resolve({
            spoken: true,
            usedFallbackTextOnly: false,
            voiceName: voice.name,
            locale: voice.lang,
          });
        utterance.onerror = () =>
          resolve({
            spoken: false,
            usedFallbackTextOnly: true,
            reason: 'error',
          });
        synth.speak(utterance);
      } catch {
        resolve({
          spoken: false,
          usedFallbackTextOnly: true,
          reason: 'error',
        });
      }
    });
  }

  stop(): void {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
  }
}

export const defaultTTSProvider: TTSProvider = new WebSpeechTTSProvider();
