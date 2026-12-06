import React, { useState } from 'react';
import { Eye, EyeOff, CheckCircle2, Circle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { evaluatePasswordStrength } from '../../services/auth/passwordStrength';

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  showStrengthMeter?: boolean;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete = 'current-password',
  required = true,
  showStrengthMeter = false,
}) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  const evaluation = evaluatePasswordStrength(value);

  const barColor =
    evaluation.level === 'strong'
      ? 'bg-emerald-600'
      : evaluation.level === 'good'
        ? 'bg-lime-600'
        : evaluation.level === 'fair'
          ? 'bg-amber-500'
          : 'bg-red-500';

  const strengthLabelKey =
    evaluation.level === 'strong'
      ? 'auth.strengthStrong'
      : evaluation.level === 'good'
        ? 'auth.strengthGood'
        : evaluation.level === 'fair'
          ? 'auth.strengthFair'
          : 'auth.strengthWeak';

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-stone-800">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? t('auth.passwordPlaceholder')}
          autoComplete={autoComplete}
          required={required}
          className="h-12 w-full rounded-xl border border-stone-300 bg-white ps-4 pe-12 text-base text-stone-900 shadow-xs outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-stone-500 hover:text-stone-800"
        >
          {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>

      {showStrengthMeter && value.length > 0 && (
        <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-stone-600">{t('auth.strengthLabel')}</span>
            <span className="text-stone-800">{t(strengthLabelKey)}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`h-1.5 rounded-full transition-colors ${
                  evaluation.score >= step ? barColor : 'bg-stone-200'
                }`}
              />
            ))}
          </div>
          <ul className="space-y-1 pt-1 text-xs text-stone-600">
            <RuleRow met={evaluation.minLengthMet} text={t('auth.ruleMinLength')} />
            <RuleRow met={evaluation.hasUpperAndLower} text={t('auth.ruleUpperLower')} />
            <RuleRow met={evaluation.hasNumber} text={t('auth.ruleNumber')} />
            <RuleRow met={evaluation.hasSymbol} text={t('auth.ruleSymbol')} />
          </ul>
        </div>
      )}
    </div>
  );
};

const RuleRow: React.FC<{ met: boolean; text: string }> = ({ met, text }) => (
  <li className={`flex items-center gap-1.5 ${met ? 'text-emerald-700' : 'text-stone-500'}`}>
    {met ? (
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
    ) : (
      <Circle className="h-3.5 w-3.5 shrink-0" />
    )}
    <span>{text}</span>
  </li>
);
