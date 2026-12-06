# DukaanVaani (दुकानवाणी)

Voice-first multilingual Indian shopkeeper assistant for smart billing (POS), inventory management, and customer udhar khata — built with React, TypeScript, Tailwind CSS, `react-i18next`, Supabase Auth & PostgreSQL RLS, and Gemini AI (`gemini-3.8-flash`).

---

## Key Features

### 1. Config-Driven Full Multi-Language Support (14 Launch Languages + RTL)
- **Launch languages**: Hindi (`hi`), English (`en`), Hinglish (`hinglish`), Marathi (`mr`), Gujarati (`gu`), Bengali (`bn`), Tamil (`ta`), Telugu (`te`), Kannada (`kn`), Malayalam (`ml`), Punjabi (`pa`), Odia (`or`), Assamese (`as`), and **Urdu (`ur` with full RTL layout)**.
- **Zero-code extensibility**: Adding a new language requires adding **one config entry** in [`src/config/languages.ts`](src/config/languages.ts) and **one JSON file** in `src/locales/<code>.json`. [`src/i18n/index.ts`](src/i18n/index.ts) discovers locale files automatically via `import.meta.glob`.
- **Script typography**: Google Fonts **Noto Sans** families loaded for Latin, Devanagari, Gujarati, Bengali/Assamese, Tamil, Telugu, Kannada, Malayalam, Gurmukhi, Odia, and Nastaliq Urdu / Arabic.
- **Language Pickers**: Shown on first launch (before login), visible on Login/Signup headers, as a quick-switch icon in the app header, and in Settings — persisted to `localStorage` and `user_profiles.preferred_language`.
- **Voice Input (STT) & AI Parsing**:
  - Pluggable `STTProvider` interface ([`src/services/stt/STTService.ts`](src/services/stt/STTService.ts)) with Web Speech API (`hi-IN`, `en-IN`, `mr-IN`, `gu-IN`, `bn-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `pa-IN`, `or-IN`, `as-IN`, `ur-IN`) and ready adapters for **Google STT / Sarvam / Whisper**.
  - **Auto-detect & Mixed-Language Mode**: Speak in any language or Hinglish regardless of UI language.
  - **Strict Normalized JSON Schema**: Gemini 3.8 Flash (via [`supabase/functions/parse-voice-command`](supabase/functions/parse-voice-command/index.ts)) and the local multilingual fallback parser always emit normalized English intents (`ADD_SALE`, `ADD_KHATA`, `RECORD_PAYMENT`, `ADD_STOCK`, etc.) and localized AI replies in the user's selected language.
- **TTS with Graceful Fallback**: Uses `window.speechSynthesis` ([`src/services/tts/TTSService.ts`](src/services/tts/TTSService.ts)); if no voice is installed for the active language, gracefully falls back to text-only and shows a small translated note.
- **Cross-Script Fuzzy Matching**: [`src/utils/fuzzyMatch.ts`](src/utils/fuzzyMatch.ts) combines aliases + Indic-to-Latin phonetic skeletons so `"शर्ट"`, `"shirt"`, and `"sharat"` match seamlessly across scripts.
- **Indian Numbers & Localized Dates**: Recognizes spoken numbers & native digits across all 14 languages, formats currency in Indian lakh/crore grouping with `₹`, and formats dates via `Intl.DateTimeFormat`.

### 2. Production-Grade Authentication & Security (Supabase Auth Only)
- **Methods**: Email + Password, Phone + OTP (`+91` default E.164), and Google OAuth (`/auth/callback`).
- **Email Verification Gate**: Unverified email users are restricted to `/verify-email` before accessing `/onboarding` or the shop.
- **Password Recovery**: Dedicated `/forgot-password` and `/reset-password` pages.
- **Password Rules**: Minimum 8 characters, strength meter, rule checklist, and show/hide toggle.
- **Session & Route Protection**: Persistent sessions with automatic token refresh, flicker-free loading state, protected routes, secure logout, and **Log Out from All Devices** (`signOut({ scope: 'global' })`).
- **Bot & Brute-Force Protection**: Cloudflare Turnstile / hCaptcha widget on auth forms + progressive client & PostgreSQL RPC lockout after repeated failed logins.
- **Onboarding & Account Management**: First-signup shop onboarding (shop name, business type, language, low-stock threshold) + Settings for changing shop details, password, email, phone, and full permanent account deletion via [`supabase/functions/delete-account`](supabase/functions/delete-account/index.ts).
- **Database RLS & Staff-Ready Schema**: Every table in [`supabase/migrations/202612060001_initial_schema.sql`](supabase/migrations/202612060001_initial_schema.sql) enforces `auth.uid()` Row Level Security, guarantees one `owner` per shop, and supports future `manager` and `cashier` staff roles.

---

## Local Setup

### Prerequisites
- Node.js 20+ (tested on Node 24)
- A Supabase project ([setup guide](docs/SUPABASE_SETUP.md))

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Frontend Environment
Copy `.env.example` to `.env` and fill in your Supabase public credentials:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_APP_URL=http://localhost:5173
VITE_CAPTCHA_PROVIDER=turnstile
VITE_CAPTCHA_SITE_KEY=your-turnstile-site-key
VITE_LLM_PROVIDER=gemini_edge
```

> **Important:** Never put `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in `.env`. They must only be set in Supabase Edge Function secrets.

### 3. Configure Supabase Backend (Auth, DB, Edge Functions)
Follow the complete step-by-step instructions in **[`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md)** to:
1. Run [`supabase/migrations/202612060001_initial_schema.sql`](supabase/migrations/202612060001_initial_schema.sql)
2. Configure Email verification & Redirect URLs
3. Enable Phone OTP (MSG91 or Twilio) and Google OAuth
4. Enable Cloudflare Turnstile / hCaptcha
5. Deploy `parse-voice-command` (with `GEMINI_API_KEY`) and `delete-account` (with `SUPABASE_SERVICE_ROLE_KEY`)

### 4. Run Development Server
```bash
npm run dev
```

---

## Verification & Testing

Run the automated test suite (covering auth guards, rate limiting, password rules, cross-script fuzzy matching, locale completeness across all 14 JSON files, Indian formatting/dates, TTS fallback, and **42+ sample voice commands across all 14 launch languages**):

```bash
npm test
npm run typecheck
npm run build
```

For end-to-end live verification against Supabase, follow **[`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md)**.

---

## Adding a New Language Later (Zero Code Changes)
1. Add one entry to `SUPPORTED_LANGUAGES` in [`src/config/languages.ts`](src/config/languages.ts) (including `code`, `dir`, `speechLocale`, `intlLocale`, `fontFamily`, and `spokenNumbers`).
2. Add one matching translation file `src/locales/<code>.json` (using `src/locales/en.json` as the key reference).
3. Run `npm test` to automatically verify translation key parity and speech configuration.
