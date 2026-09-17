# Raqimo Auth — Supabase dashboard setup

These are the **dashboard-side** settings that live outside the codebase.
Project: **Raqimo** (`ylyxhzzwiyetkujwhflk`).

## 1. Branded email templates
Authentication → **Emails** → pick the template → **Body** (Source) → paste:

| Template | File |
| --- | --- |
| Confirm sign up | [`confirm-signup.html`](./confirm-signup.html) |
| Reset password | [`reset-password.html`](./reset-password.html) |

The reset template ships **both** the secure link *and* the `{{ .Token }}`
6-digit code, so both reset paths in the app work (click the link → `/auth/callback`
→ set new password, or type the code on the OTP screen).

The logo loads from `https://app.raqmio.com/raqimo_logo.png` (served from
`public/`), so it appears once the web app is deployed.

## 2. Redirect URLs — Authentication → URL Configuration
- **Site URL:** `https://app.raqmio.com`
- **Redirect allow-list** (add all):
  - `https://app.raqmio.com/auth/callback`
  - `http://localhost:3000/auth/callback` (local testing)

Without these, Google sign-in and the reset link fail on return
(that's the `?error=server_error…` you saw on `app.raqmio.com/`).

## 3. Google provider — Authentication → Sign In / Providers → Google
Enable it and paste the Google OAuth **Client ID** + **Client secret**
(from Google Cloud Console → OAuth 2.0 credentials). Authorized redirect URI on
the Google side is the Supabase callback:
`https://ylyxhzzwiyetkujwhflk.supabase.co/auth/v1/callback`.

## 4. Account linking (for Settings → Connect Google)
Authentication → **Sign In / Providers** → enable **Manual linking**, so
`linkIdentity` / `unlinkIdentity` work for already-signed-in users.

## 5. Deploy the backend
The web calls `GET/PATCH/DELETE /me`. Deploy the `raqimo-backend` `feat/auth`
branch to `api.raqmio.com` — until then the live web falls back to `/businesses`.
The `delete_own_account()` DB function is already applied to the live database.
