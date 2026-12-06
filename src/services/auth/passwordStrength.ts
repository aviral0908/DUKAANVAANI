export type PasswordStrengthLevel = 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordEvaluation {
  isValid: boolean;
  minLengthMet: boolean;
  hasUpperAndLower: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  score: number; // 0..4
  level: PasswordStrengthLevel;
}

export const MIN_PASSWORD_LENGTH = 8;

export function evaluatePasswordStrength(password: string): PasswordEvaluation {
  const minLengthMet = password.length >= MIN_PASSWORD_LENGTH;
  const hasUpperAndLower = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  let score = 0;
  if (minLengthMet) score += 1;
  if (hasUpperAndLower) score += 1;
  if (hasNumber) score += 1;
  if (hasSymbol) score += 1;
  if (password.length >= 12 && score >= 3) {
    score = 4;
  }

  const level: PasswordStrengthLevel =
    !minLengthMet || score <= 1
      ? 'weak'
      : score === 2
        ? 'fair'
        : score === 3
          ? 'good'
          : 'strong';

  return {
    isValid: minLengthMet,
    minLengthMet,
    hasUpperAndLower,
    hasNumber,
    hasSymbol,
    score,
    level,
  };
}
