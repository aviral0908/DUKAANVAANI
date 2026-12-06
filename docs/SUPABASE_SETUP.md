# Supabase Auth, Database & Edge Functions Setup Guide

Follow these steps to configure production authentication, Row Level Security (RLS), CAPTCHA, SMS OTP, Google OAuth, and Gemini voice parsing in Supabase for **DukaanVaani**.

> **Security Rule:** Never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in frontend `.env` files or `VITE_*` variables. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` belong in the frontend.

---

## 1. Create Supabase Project & Apply Database Migration

1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** → **New query** and execute the entire contents of:
   - `supabase/migrations/202612060001_initial_schema.sql`
   Or via Supabase CLI:
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
3. Verify under **Database → Tables** that RLS is **Enabled** on all tables:
   - `user_profiles`
   - `shops`
   - `shop_members` (enforces strictly one `owner` per shop via `one_owner_per_shop_idx`, with `manager` and `cashier` ready for multi-staff expansion)
   - `products`
   - `customers`
   - `transactions`
   - `transaction_items`
   - `auth_rate_limits` (locked down with zero direct client access; accessed only via `SECURITY DEFINER` RPCs)

---

## 2. Configure Authentication URLs & Email Provider

1. Go to **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173` (or your production domain, e.g. `https://dukaanvaani.example.com`).
   - **Redirect URLs** (add all):
     - `http://localhost:5173/auth/callback`
     - `http://localhost:5173/reset-password`
     - `http://localhost:5173/settings`
     - `https://your-production-domain.com/auth/callback`
     - `https://your-production-domain.com/reset-password`
2. Go to **Authentication → Providers → Email**:
   - Enable **Email provider**.
   - Enable **Confirm email** (required by DukaanVaani before accessing the shop).
   - Enable **Secure email change**.
   - Set **Minimum password length** to **8**.
3. *(Recommended for production)* Under **Project Settings → Auth → SMTP Settings**, configure your custom SMTP provider (Resend / Postmark / SES) so verification and password-reset emails don't hit Supabase's default 2-emails/hour limit.

---

## 3. Enable Phone + OTP (MSG91 or Twilio)

1. Go to **Authentication → Providers → Phone** and toggle **Enable Phone provider**.
2. Choose your SMS provider:
   - **Option A: MSG91 (Recommended for India)**
     1. Create an MSG91 account, register your DLT Sender ID and OTP template (required by TRAI for Indian `+91` SMS delivery).
     2. In Supabase Phone settings, select **MSG91**, paste your **Auth Key** and **Template ID**.
   - **Option B: Twilio**
     1. Create a Twilio Verify Service or Messaging Service + phone number.
     2. Select **Twilio** in Supabase, enter your **Account SID**, **Auth Token**, and **Messaging Service SID**.
3. Save settings. Phone numbers in the UI default to `+91` and submit in E.164 format.

---

## 4. Enable Google OAuth

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   - Configure **OAuth consent screen**.
   - Create **OAuth 2.0 Client ID (Web application)**.
   - Add Authorized redirect URI:
     `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. Copy **Client ID** and **Client Secret**.
3. In Supabase **Authentication → Providers → Google**:
   - Toggle **Enable Google**.
   - Paste **Client ID** and **Client Secret** and save.

---

## 5. Enable CAPTCHA (Cloudflare Turnstile or hCaptcha) & Rate Limits

1. Go to **Authentication → Bot and Abuse Protection (Attack Protection)**:
   - Enable **Enable Captcha protection**.
   - Choose **Cloudflare Turnstile** (recommended) or **hCaptcha**, and enter your **Secret Key**.
   - Put the corresponding **Site Key** into your frontend `.env`:
     ```env
     VITE_CAPTCHA_PROVIDER=turnstile
     VITE_CAPTCHA_SITE_KEY=your-turnstile-site-key
     ```
2. Under **Authentication → Rate Limits**, verify sensible limits for OTP SMS, email signups, and token refreshes (DukaanVaani also applies progressive client + database RPC lockout after 5 failed logins).

---

## 6. Deploy Server-Side Edge Functions (Gemini AI + Account Deletion)

Set secrets in Supabase (never in frontend `.env`):

```bash
supabase secrets set GEMINI_API_KEY=your-google-gemini-api-key
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

*(Note: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are typically pre-injected in hosted Supabase Edge Functions; `GEMINI_API_KEY` must be added explicitly.)*

Deploy both Edge Functions:

```bash
supabase functions deploy parse-voice-command
supabase functions deploy delete-account
```

Verify both appear under **Edge Functions** in the Supabase Dashboard.
