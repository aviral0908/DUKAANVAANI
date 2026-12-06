import { getLanguageConfig } from '../../config/languages';

export interface STTOptions {
  languageCode: string;
  autoDetect?: boolean;
  interimResults?: boolean;
}

export interface STTCallbacks {
  onInterim?: (transcript: string) => void;
  onResult: (transcript: string, detectedLocale: string) => void;
  onError?: (errorCode: string) => void;
  onEnd?: () => void;
}

/**
 * Pluggable Speech-to-Text service contract.
 * Swap WebSpeechSTTProvider for GoogleSTTProvider, SarvamSTTProvider, or WhisperSTTProvider
 * without changing any UI component.
 */
export interface STTProvider {
  readonly providerName: string;
  isSupported(): boolean;
  startListening(options: STTOptions, callbacks: STTCallbacks): void;
  stopListening(): void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getWebSpeechConstructor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Default browser-native STT provider using the Web Speech API + config-driven locale mapping.
 */
export class WebSpeechSTTProvider implements STTProvider {
  readonly providerName = 'web-speech-api';
  private activeRecognition: SpeechRecognitionLike | null = null;

  isSupported(): boolean {
    return getWebSpeechConstructor() !== null;
  }

  startListening(options: STTOptions, callbacks: STTCallbacks): void {
    const Ctor = getWebSpeechConstructor();
    if (!Ctor) {
      callbacks.onError?.('stt_not_supported');
      callbacks.onEnd?.();
      return;
    }

    this.stopListening();

    const langConfig = getLanguageConfig(options.languageCode);
    const primaryLocale =
      options.autoDetect && langConfig.code === 'hinglish'
        ? 'en-IN'
        : langConfig.speechLocale;
    const fallbackLocale =
      langConfig.fallbackSpeechLocales?.find((l) => l !== primaryLocale) ?? 'en-IN';

    this.launchRecognition(Ctor, primaryLocale, fallbackLocale, options, callbacks, false);
  }

  private launchRecognition(
    Ctor: SpeechRecognitionCtor,
    recognitionLocale: string,
    fallbackLocale: string,
    options: STTOptions,
    callbacks: STTCallbacks,
    isFallbackAttempt: boolean
  ): void {
    const recognition = new Ctor();
    let retryingWithFallback = false;

    recognition.lang = recognitionLocale;
    recognition.continuous = false;
    recognition.interimResults = options.interimResults ?? true;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event) => {
      let interim = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalTranscript += `${text} `;
        } else {
          interim += `${text} `;
        }
      }

      if (interim.trim()) {
        callbacks.onInterim?.(interim.trim());
      }
      if (finalTranscript.trim()) {
        callbacks.onResult(finalTranscript.trim(), recognitionLocale);
      }
    };

    recognition.onerror = (event) => {
      if (
        event.error === 'language-not-supported' &&
        !isFallbackAttempt &&
        fallbackLocale !== recognitionLocale
      ) {
        retryingWithFallback = true;
        this.activeRecognition = null;
        this.launchRecognition(
          Ctor,
          fallbackLocale,
          fallbackLocale,
          options,
          callbacks,
          true
        );
        return;
      }
      callbacks.onError?.(event.error || 'stt_error');
    };

    recognition.onend = () => {
      if (retryingWithFallback) return;
      this.activeRecognition = null;
      callbacks.onEnd?.();
    };

    this.activeRecognition = recognition;
    try {
      recognition.start();
    } catch {
      this.activeRecognition = null;
      callbacks.onError?.('stt_start_failed');
      callbacks.onEnd?.();
    }
  }

  stopListening(): void {
    if (this.activeRecognition) {
      try {
        this.activeRecognition.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      this.activeRecognition = null;
    }
  }
}

/**
 * Ready-to-wire adapter for server-backed audio STT providers
 * (Google Cloud STT, Sarvam AI Bulbul/Saaras, or OpenAI Whisper via Supabase Edge Function).
 */
export class EdgeFunctionSTTProvider implements STTProvider {
  readonly providerName: string;
  private readonly endpointUrl: string;
  private readonly getAuthToken: () => Promise<string | null>;
  private mediaRecorder: MediaRecorder | null = null;

  constructor(config: {
    providerName: 'sarvam' | 'google-stt' | 'whisper';
    endpointUrl: string;
    getAuthToken: () => Promise<string | null>;
  }) {
    this.providerName = config.providerName;
    this.endpointUrl = config.endpointUrl;
    this.getAuthToken = config.getAuthToken;
  }

  isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  startListening(options: STTOptions, callbacks: STTCallbacks): void {
    if (!this.isSupported()) {
      callbacks.onError?.('mic_not_supported');
      callbacks.onEnd?.();
      return;
    }

    const langConfig = getLanguageConfig(options.languageCode);

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        const chunks: BlobPart[] = [];
        const recorder = new MediaRecorder(stream);
        this.mediaRecorder = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const formData = new FormData();
            formData.append('audio', blob, 'command.webm');
            formData.append('locale', langConfig.speechLocale);
            formData.append('autoDetect', String(Boolean(options.autoDetect)));
            formData.append('provider', this.providerName);

            const token = await this.getAuthToken();
            const res = await fetch(this.endpointUrl, {
              method: 'POST',
              headers: token ? { Authorization: `Bearer ${token}` } : undefined,
              body: formData,
            });
            if (!res.ok) throw new Error(`STT HTTP ${res.status}`);
            const data = (await res.json()) as { transcript?: string; locale?: string };
            if (data.transcript) {
              callbacks.onResult(data.transcript, data.locale ?? langConfig.speechLocale);
            } else {
              callbacks.onError?.('empty_transcript');
            }
          } catch {
            callbacks.onError?.('remote_stt_failed');
          } finally {
            callbacks.onEnd?.();
          }
        };

        recorder.start();
      })
      .catch(() => {
        callbacks.onError?.('mic_permission_denied');
        callbacks.onEnd?.();
      });
  }

  stopListening(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.mediaRecorder = null;
  }
}

export const defaultSTTProvider: STTProvider = new WebSpeechSTTProvider();
