# DukaanVaani Manual QA Checklist

Use this checklist before releasing to production to verify every authentication, security, and multi-language workflow end-to-end against your live Supabase project.

## 1. Multi-Language & RTL Launch Checks
- [ ] **First Launch Picker (before login)**: Clear `localStorage`, open `/login`, verify the full-screen Language Picker appears with all 14 languages (`hi`, `en`, `hinglish`, `mr`, `gu`, `bn`, `ta`, `te`, `kn`, `ml`, `pa`, `or`, `as`, `ur`).
- [ ] **Urdu RTL**: Select **Urdu (`اردو`)** → confirm `<html dir="rtl">`, mirrored layouts, Noto Nastaliq Urdu rendering, and translated labels across Login/Signup.
- [ ] **Header Quick-Switch**: Use the globe quick-switch icon in the top header on Login and inside the Dashboard; confirm UI switches immediately and persists across page refresh (`localStorage`) and profile (`user_profiles.preferred_language`).
- [ ] **No Hardcoded Strings**: Switch through Hindi, Tamil, Bengali, Gujarati, and Urdu; verify auth tabs, error messages, buttons, and placeholders are all translated.

## 2. Signup & Email Verification
- [ ] **Password Rules & UI**: Enter < 8 characters → verify password strength meter shows `Weak` and submit blocks with translated error. Toggle show/hide password icon.
- [ ] **CAPTCHA**: Confirm Turnstile / hCaptcha widget renders and blocks submission until completed when `VITE_CAPTCHA_SITE_KEY` is configured.
- [ ] **Signup + Verification Gate**: Sign up with a real email + password → confirm redirect/gate at `/verify-email` (`I have verified my email` / `Resend verification email`). Attempting to navigate directly to `/` redirects back to `/verify-email`.
- [ ] **Verify Email**: Click the confirmation link in your email → `/auth/callback` completes and routes to `/onboarding`.

## 3. Onboarding
- [ ] Enter Shop Name, Business Type, Preferred Language, and Low-Stock Threshold → submit `Launch My Shop`.
- [ ] Verify database rows exist in `shops`, `shop_members` (`role = 'owner'`), and `user_profiles`, and app redirects to `/` without flicker.

## 4. Login Flows & Protected Routes
- [ ] **Authenticated Redirect**: While logged in, navigate manually to `/login` or `/signup` → confirm immediate redirect to `/`.
- [ ] **Loading Without Flicker**: Refresh `/` while signed in → confirm branded loading spinner appears cleanly without flashing `/login` first.
- [ ] **Unauthenticated Redirect**: In an incognito window, visit `/inventory` or `/settings` → confirm redirect to `/login`.
- [ ] **Phone + OTP**: Switch to `Phone + OTP` tab, enter `+91` + mobile number, complete CAPTCHA, receive SMS OTP, enter 6-digit OTP → confirm login succeeds.
- [ ] **Google OAuth**: Click `Continue with Google` → complete Google sign-in → confirm callback routes to `/onboarding` (new user) or `/` (existing user).

## 5. Rate Limiting, Lockout & Friendly Errors
- [ ] Enter wrong password 5 times in a row → confirm translated lockout banner (`Too many failed login attempts. Please wait 60s...`) disables login and counts down.
- [ ] Try signing up with an already-registered email → confirm friendly translated `User already exists` error.
- [ ] Enter an expired/wrong SMS OTP → confirm friendly translated OTP error.
- [ ] Simulate offline mode (`DevTools → Network → Offline`) during login → confirm friendly translated network error.

## 6. Forgot Password & Reset Password
- [ ] On `/login`, click `Forgot password?` → enter email + CAPTCHA → confirm reset email arrives.
- [ ] Click the email link → opens dedicated `/reset-password` page → enter new 8+ character password (with strength meter) and confirm → updates password and redirects to `/`.
- [ ] Log out and log back in with the new password to verify.

## 7. Settings, Session Expiry, Logout & Account Deletion
- [ ] **Update Shop & Language**: Change shop name, low-stock threshold, and language in `/settings` → reload page → verify changes persisted in Supabase.
- [ ] **Change Email / Phone / Password**: Test email/phone/password update forms in `/settings`.
- [ ] **Session Refresh / Expiry**: Leave app open past access token TTL or manually delete refresh token in DevTools Storage and refresh → confirm automatic token refresh works when valid, and expired/revoked sessions cleanly redirect to `/login`.
- [ ] **Log Out**: Click `Log Out` → confirm session clears and redirects to `/login`.
- [ ] **Log Out from All Devices**: Log in on two browsers/devices, click `Log Out from All Devices` on Browser A → refresh Browser B → verify Browser B's session is invalidated and redirects to `/login`.
- [ ] **Delete Account**: Type `DELETE` in Settings → Danger Zone → click `Delete My Account & All Data` → verify `auth.users`, `shops`, `products`, `customers`, and `transactions` rows are completely removed and user is redirected to `/login`.

## 8. Voice POS, Cross-Script Search & TTS Fallback
- [ ] **Voice / Text Command**: In `/voice`, test commands in Hindi, Hinglish, Tamil, and Urdu (including mixed-language voice while UI is in English). Verify normalized English intent + localized AI reply + Indian `₹` grouping (`₹1,23,456`).
- [ ] **TTS Fallback**: Select a language with no installed OS/browser TTS voice → confirm app gracefully skips speech without crashing and displays the small text-only fallback notice.
- [ ] **Cross-Script Fuzzy Search**: Add a product named `शर्ट` (or `Shirt`) → search `shirt`, `sharat`, and `शर्ट` in `/inventory` → confirm it matches in all three forms.
