export interface AuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
}

/**
 * Maps Supabase Auth errors and client validation errors to i18n translation keys (`auth.errors.*`).
 */
export function mapAuthErrorToTranslationKey(error: unknown): string {
  if (!error) return 'auth.errors.unknown';

  const errObj =
    typeof error === 'object' && error !== null
      ? (error as AuthErrorLike)
      : { message: String(error) };

  const code = (errObj.code ?? '').toLowerCase();
  const msg = (errObj.message ?? '').toLowerCase();

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'auth.errors.invalidCredentials';
  }
  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    code === 'phone_exists' ||
    msg.includes('already registered') ||
    msg.includes('already exists')
  ) {
    return 'auth.errors.userExists';
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'auth.errors.emailNotConfirmed';
  }
  if (code === 'otp_expired' || msg.includes('expired') || msg.includes('token has expired')) {
    return 'auth.errors.otpExpired';
  }
  if (msg.includes('invalid otp') || msg.includes('token') && msg.includes('invalid')) {
    return 'auth.errors.invalidOtp';
  }
  if (code === 'weak_password' || msg.includes('password should be at least')) {
    return 'auth.errors.weakPassword';
  }
  if (code === 'same_password' || msg.includes('should be different from the old password')) {
    return 'auth.errors.samePassword';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_sms_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    errObj.status === 429 ||
    msg.includes('rate limit') ||
    msg.includes('too many requests')
  ) {
    return 'auth.errors.rateLimited';
  }
  if (code === 'captcha_failed' || msg.includes('captcha')) {
    return 'auth.errors.captchaFailed';
  }
  if (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('err_network')
  ) {
    return 'auth.errors.networkError';
  }
  if (msg.includes('supabase_not_configured')) {
    return 'auth.errors.supabaseNotConfigured';
  }

  return 'auth.errors.unknown';
}
