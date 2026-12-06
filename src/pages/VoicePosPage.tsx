import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, MicOff, Send, Volume2, VolumeX, Check, X, Sparkles, Info } from 'lucide-react';
import { SUPPORTED_LANGUAGES, getLanguageConfig } from '../config/languages';
import { useAuth } from '../contexts/AuthContext';
import { defaultSTTProvider } from '../services/stt/STTService';
import { defaultTTSProvider, type TTSSpeakResult } from '../services/tts/TTSService';
import { defaultLLMService, type LLMParseResponse } from '../services/llm/LLMService';
import type { VoiceCommandResult } from '../services/llm/schema';
import {
  applyVoiceCommandToShop,
  fetchShopWorkspace,
  type ShopWorkspaceData,
} from '../services/shop/shopDataService';
import { formatINR } from '../utils/numbers';
import { getErrorMessage } from '../utils/errors';

export const VoicePosPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { shop, profile, updateLanguagePreferences } = useAuth();

  const [workspace, setWorkspace] = useState<ShopWorkspaceData>({
    products: [],
    customers: [],
    transactions: [],
  });

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [autoDetect, setAutoDetect] = useState<boolean>(
    profile?.auto_detect_voice ?? true
  );
  const [voiceLangOverride, setVoiceLangOverride] = useState<string>(
    profile?.voice_language_override ?? ''
  );
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(profile?.tts_enabled ?? true);

  const [parsedResponse, setParsedResponse] = useState<LLMParseResponse | null>(null);
  const [editableCommand, setEditableCommand] = useState<VoiceCommandResult | null>(null);
  const [ttsResult, setTtsResult] = useState<TTSSpeakResult | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sttSupported = defaultSTTProvider.isSupported();
  const uiConfig = getLanguageConfig(i18n.language);

  useEffect(() => {
    if (!shop) return;
    fetchShopWorkspace(shop.id)
      .then(setWorkspace)
      .catch((err) => {
        const detail = getErrorMessage(err);
        if (detail) setErrorMsg(`${t('auth.errors.unknown')} (${detail})`);
      });
  }, [shop, t]);

  const activeVoiceLang = voiceLangOverride || uiConfig.code;

  const processTranscript = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;

    setProcessing(true);
    setSavedNotice(null);
    setErrorMsg(null);
    setTtsResult(null);

    try {
      const startToday = new Date();
      startToday.setHours(0, 0, 0, 0);
      const todaySalesTotal = workspace.transactions
        .filter((tx) => tx.type === 'sale' && new Date(tx.created_at) >= startToday)
        .reduce((sum, tx) => sum + tx.total_amount, 0);
      const pendingUdharTotal = workspace.customers.reduce(
        (sum, c) => sum + Math.max(0, c.balance),
        0
      );
      const defaultThresh = shop?.low_stock_threshold ?? 5;
      const lowStockCount = workspace.products.filter(
        (p) => p.stock <= (p.low_stock_threshold ?? defaultThresh)
      ).length;

      const res = await defaultLLMService.parseVoiceCommand({
        transcript: clean,
        uiLanguage: uiConfig.code,
        voiceLanguageHint: activeVoiceLang,
        autoDetect,
        products: workspace.products,
        customers: workspace.customers,
        todaySalesTotal,
        pendingUdharTotal,
        lowStockCount,
      });

      setParsedResponse(res);
      setEditableCommand(res.result);

      if (ttsEnabled) {
        const speakRes = await defaultTTSProvider.speak(
          res.result.replyText,
          uiConfig.code,
          true
        );
        setTtsResult(speakRes);
      }
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    } finally {
      setProcessing(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      defaultSTTProvider.stopListening();
      setListening(false);
      return;
    }

    setInterimText('');
    setSavedNotice(null);
    setErrorMsg(null);
    setListening(true);

    defaultSTTProvider.startListening(
      { languageCode: activeVoiceLang, autoDetect, interimResults: true },
      {
        onInterim: (text) => setInterimText(text),
        onResult: (finalText) => {
          setTranscript(finalText);
          setInterimText('');
          void processTranscript(finalText);
        },
        onError: (code) => {
          setListening(false);
          if (code && code !== 'aborted') {
            setErrorMsg(`${t('voice.sttNotSupported')} (${code})`);
          }
        },
        onEnd: () => {
          setListening(false);
        },
      }
    );
  };

  const handleConfirmSave = async () => {
    if (!shop || !editableCommand) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await applyVoiceCommandToShop({
        shopId: shop.id,
        command: editableCommand,
        transcript,
        products: workspace.products,
        customers: workspace.customers,
      });
      const updated = await fetchShopWorkspace(shop.id);
      setWorkspace(updated);
      setSavedNotice(t('voice.actionApplied'));
      setEditableCommand(null);
      setParsedResponse(null);
    } catch (err) {
      const detail = getErrorMessage(err);
      setErrorMsg(detail ? `${t('auth.errors.unknown')} (${detail})` : t('auth.errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const sampleCommands = [
    uiConfig.sampleCommand,
    getLanguageConfig('hinglish').sampleCommand,
    getLanguageConfig('en').sampleCommand,
  ].filter((v, idx, arr) => arr.indexOf(v) === idx);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">{t('voice.title')}</h1>
        <p className="text-sm text-stone-600">{t('voice.subtitle')}</p>
      </div>

      {/* Voice Controls Bar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex items-center gap-2.5 text-sm font-medium text-stone-800">
            <input
              type="checkbox"
              checked={autoDetect}
              onChange={(e) => {
                const next = e.target.checked;
                setAutoDetect(next);
                void updateLanguagePreferences({ auto_detect_voice: next });
              }}
              className="h-4 w-4 rounded accent-amber-600"
            />
            <span>{t('language.autoDetect')}</span>
          </label>

          <div className="flex items-center gap-2">
            <label htmlFor="voice-lang-select" className="shrink-0 text-xs font-medium text-stone-500">
              {t('language.voiceInputLang')}:
            </label>
            <select
              id="voice-lang-select"
              value={voiceLangOverride}
              onChange={(e) => {
                const next = e.target.value;
                setVoiceLangOverride(next);
                void updateLanguagePreferences({ voice_language_override: next || null });
              }}
              className="h-10 w-full rounded-xl border border-stone-300 bg-white px-2.5 text-sm text-stone-800"
            >
              <option value="">
                {t('language.sameAsUi')} ({uiConfig.nativeName})
              </option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} ({lang.speechLocale})
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-start gap-2.5 text-sm font-medium text-stone-800 sm:justify-end">
            <input
              type="checkbox"
              checked={ttsEnabled}
              onChange={(e) => {
                const next = e.target.checked;
                setTtsEnabled(next);
                void updateLanguagePreferences({ tts_enabled: next });
              }}
              className="h-4 w-4 rounded accent-amber-600"
            />
            <span>{t('language.ttsEnabled')}</span>
          </label>
        </div>
      </div>

      {/* Mic + Text Input Console */}
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={toggleMic}
            disabled={!sttSupported || processing}
            className={`flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition ${
              listening
                ? 'animate-pulse bg-red-600 text-white'
                : 'bg-amber-600 text-white hover:bg-amber-700 disabled:bg-stone-300'
            }`}
            aria-label={listening ? t('voice.stopListening') : t('voice.tapToSpeak')}
          >
            {listening ? <MicOff className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
          </button>
          <div className="text-sm font-semibold text-stone-700">
            {listening ? t('voice.listening') : t('voice.tapToSpeak')}
          </div>

          {!sttSupported && (
            <p className="rounded-xl bg-stone-100 px-3 py-2 text-center text-xs text-stone-600">
              {t('voice.sttNotSupported')}
            </p>
          )}

          {interimText && (
            <p className="text-sm italic text-stone-500">“{interimText}”</p>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void processTranscript(transcript);
          }}
          className="mt-5 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder={t('voice.typeCommandPlaceholder')}
            className="h-12 flex-1 rounded-xl border border-stone-300 bg-stone-50 px-4 text-base text-stone-900 outline-none focus:border-amber-600 focus:bg-white focus:ring-2 focus:ring-amber-200"
          />
          <button
            type="submit"
            disabled={processing || !transcript.trim()}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4 rtl:rotate-180" />
            <span>{processing ? t('voice.aiThinking') : t('voice.sendCommand')}</span>
          </button>
        </form>

        {/* Sample Commands */}
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-stone-500">
            {t('voice.sampleCommandsTitle')}
          </div>
          <div className="flex flex-wrap gap-2">
            {sampleCommands.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => {
                  setTranscript(cmd);
                  void processTranscript(cmd);
                }}
                className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-700 transition hover:border-amber-400 hover:bg-amber-50"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          {savedNotice}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* AI Reply & Confirmation Card */}
      {editableCommand && parsedResponse && (
        <div className="space-y-4 rounded-3xl border border-amber-200 bg-white p-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-600" />
              <span className="text-sm font-bold text-stone-900">
                {t(`voice.txTypes.${editableCommand.intent}`)}
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">
                {t('language.detectedAs', {
                  language: getLanguageConfig(editableCommand.detectedLanguage).nativeName,
                })}
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                void defaultTTSProvider
                  .speak(editableCommand.replyText, uiConfig.code, true)
                  .then(setTtsResult)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <Volume2 className="h-4 w-4 text-amber-600" />
              <span>{t('voice.speakReply')}</span>
            </button>
          </div>

          <div className="rounded-2xl bg-amber-50/70 p-4 text-base font-medium text-stone-900">
            {editableCommand.replyText}
          </div>

          {ttsResult?.usedFallbackTextOnly && (
            <div
              data-testid="tts-fallback-note"
              className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600"
            >
              <VolumeX className="h-4 w-4 shrink-0 text-stone-500" />
              <span>
                {t('language.ttsFallbackNote', { language: uiConfig.nativeName })}
              </span>
            </div>
          )}

          {parsedResponse.provider === 'local_fallback' && (
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>{t('app.offlineNote')}</span>
            </div>
          )}

          {editableCommand.items.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-stone-500">
                {t('voice.editBeforeConfirm')}
              </div>
              {editableCommand.items.map((item, idx) => (
                <div
                  key={`${item.productName}-${idx}`}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-stone-200 p-3 sm:grid-cols-4"
                >
                  <input
                    type="text"
                    value={item.productName}
                    onChange={(e) => {
                      const next = [...editableCommand.items];
                      next[idx] = { ...item, productName: e.target.value };
                      setEditableCommand({ ...editableCommand, items: next });
                    }}
                    className="h-10 rounded-lg border border-stone-300 px-3 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={item.quantity}
                    onChange={(e) => {
                      const qty = Number(e.target.value) || 0;
                      const next = [...editableCommand.items];
                      next[idx] = { ...item, quantity: qty };
                      const newTotal = next.reduce(
                        (s, it) => s + it.quantity * (it.unitPrice ?? 0),
                        0
                      );
                      setEditableCommand({
                        ...editableCommand,
                        items: next,
                        amount: newTotal > 0 ? newTotal : editableCommand.amount,
                      });
                    }}
                    className="h-10 rounded-lg border border-stone-300 px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={item.unit}
                    onChange={(e) => {
                      const next = [...editableCommand.items];
                      next[idx] = { ...item, unit: e.target.value };
                      setEditableCommand({ ...editableCommand, items: next });
                    }}
                    className="h-10 rounded-lg border border-stone-300 px-3 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.unitPrice ?? 0}
                    onChange={(e) => {
                      const unitPrice = Number(e.target.value) || 0;
                      const next = [...editableCommand.items];
                      next[idx] = { ...item, unitPrice };
                      const newTotal = next.reduce(
                        (s, it) => s + it.quantity * (it.unitPrice ?? 0),
                        0
                      );
                      setEditableCommand({
                        ...editableCommand,
                        items: next,
                        amount: newTotal,
                      });
                    }}
                    className="h-10 rounded-lg border border-stone-300 px-3 text-sm"
                  />
                </div>
              ))}
            </div>
          )}

          {(editableCommand.customerName || editableCommand.amount !== null) && (
            <div className="flex flex-wrap gap-4 text-sm text-stone-700">
              {editableCommand.customerName && (
                <div>
                  <span className="font-medium text-stone-500">
                    {t('voice.matchedCustomer')}:{' '}
                  </span>
                  <span className="font-semibold">{editableCommand.customerName}</span>
                </div>
              )}
              {editableCommand.amount !== null && (
                <div>
                  <span className="font-medium text-stone-500">{t('common.total')}: </span>
                  <span className="font-bold text-stone-900">
                    {formatINR(editableCommand.amount)}
                  </span>
                </div>
              )}
            </div>
          )}

          {editableCommand.needsConfirmation && (
            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmSave()}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? t('common.saving') : t('voice.confirmAction')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditableCommand(null);
                  setParsedResponse(null);
                }}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-stone-300 px-5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                <X className="h-4 w-4" />
                <span>{t('voice.discardAction')}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
