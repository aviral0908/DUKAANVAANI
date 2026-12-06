import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';

export type CaptchaProviderType = 'turnstile' | 'hcaptcha';

interface CaptchaWidgetProps {
  onTokenChange: (token: string | null) => void;
  resetCounter?: number;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback': () => void;
          'error-callback': () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
    hcaptcha?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback': () => void;
          'error-callback': () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

export function getCaptchaConfig(): {
  provider: CaptchaProviderType;
  siteKey: string;
  isConfigured: boolean;
} {
  const rawProvider = (import.meta.env.VITE_CAPTCHA_PROVIDER ?? 'turnstile').toLowerCase();
  const provider: CaptchaProviderType = rawProvider === 'hcaptcha' ? 'hcaptcha' : 'turnstile';
  const siteKey = (import.meta.env.VITE_CAPTCHA_SITE_KEY ?? '').trim();
  return {
    provider,
    siteKey,
    isConfigured: siteKey.length > 0,
  };
}

export const CaptchaWidget: React.FC<CaptchaWidgetProps> = ({
  onTokenChange,
  resetCounter = 0,
}) => {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const { provider, siteKey, isConfigured } = getCaptchaConfig();

  useEffect(() => {
    if (!isConfigured) {
      onTokenChange(null);
      return;
    }

    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current) return;

      if (provider === 'turnstile' && window.turnstile) {
        if (widgetIdRef.current) {
          window.turnstile.remove(widgetIdRef.current);
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          callback: (token) => onTokenChange(token),
          'expired-callback': () => onTokenChange(null),
          'error-callback': () => onTokenChange(null),
        });
      } else if (provider === 'hcaptcha' && window.hcaptcha) {
        widgetIdRef.current = window.hcaptcha.render(containerRef.current, {
          sitekey: siteKey,
          callback: (token) => onTokenChange(token),
          'expired-callback': () => onTokenChange(null),
          'error-callback': () => onTokenChange(null),
        });
      }
    };

    const scriptId = `captcha-script-${provider}`;
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (existing) {
      if ((provider === 'turnstile' && window.turnstile) || (provider === 'hcaptcha' && window.hcaptcha)) {
        renderWidget();
      } else {
        existing.addEventListener('load', renderWidget, { once: true });
      }
    } else {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.defer = true;
      script.src =
        provider === 'hcaptcha'
          ? 'https://js.hcaptcha.com/1/api.js?render=explicit'
          : 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = renderWidget;
      script.onerror = () => {
        if (!cancelled) setLoadError(true);
      };
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (provider === 'turnstile' && widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup errors
        }
      }
      widgetIdRef.current = null;
    };
  }, [isConfigured, onTokenChange, provider, siteKey]);

  useEffect(() => {
    if (resetCounter === 0 || !widgetIdRef.current) return;
    onTokenChange(null);
    try {
      if (provider === 'turnstile' && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
      } else if (provider === 'hcaptcha' && window.hcaptcha) {
        window.hcaptcha.reset(widgetIdRef.current);
      }
    } catch {
      // Ignore reset error
    }
  }, [onTokenChange, provider, resetCounter]);

  if (!isConfigured) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <span>{t('auth.captchaMissingConfig')}</span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-stone-600">
        {t('auth.captchaLabel')}
      </label>
      <div ref={containerRef} className="min-h-[65px]" />
      {loadError && <p className="text-xs text-red-600">{t('auth.captchaLoadError')}</p>}
    </div>
  );
};
