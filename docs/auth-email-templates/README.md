# Raqimo Auth — Supabase setup & branded email templates

Everything here is **dashboard/config** that lives outside the codebase.
Project: **Raqimo** (`ylyxhzzwiyetkujwhflk`). Ref: Supabase's
[email templates guide](https://supabase.com/docs/guides/auth/auth-email-templates).

## 1. Branded email templates
Authentication → **Emails** → select the template → **Body** (Source) → paste
the matching file. All use the Raqimo logo from `https://app.raqmio.com/raqimo_logo.png`.

| Supabase template | File | Key variables used |
| --- | --- | --- |
| Confirm sign up | [`confirm-signup.html`](./confirm-signup.html) | `{{ .ConfirmationURL }}` |
| Reset password | [`reset-password.html`](./reset-password.html) | `{{ .ConfirmationURL }}` + `{{ .Token }}` |
| Magic Link / OTP | [`magic-link.html`](./magic-link.html) | `{{ .ConfirmationURL }}` + `{{ .Token }}` |
| Invite user | [`invite-user.html`](./invite-user.html) | `{{ .ConfirmationURL }}` |
| Change Email Address | [`change-email.html`](./change-email.html) | `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .NewEmail }}` |
| Reauthentication | [`reauthentication.html`](./reauthentication.html) | `{{ .Token }}` |
| Security notification → Password changed | [`password-changed.html`](./password-changed.html) | `{{ .Email }}` — subject: `Your Raqimo password was changed` |

**Why the code + link:** the docs warn that some inboxes *prefetch* links, which
can expire a one-time token before the user clicks. Shipping the `{{ .Token }}`
OTP alongside the link (as these templates do) is the recommended mitigation and
is exactly what the app's OTP entry screen uses.

## 2. Email delivery — custom SMTP (fixes "Error sending recovery email")
Authentication → **Emails → SMTP Settings** (verified working with Mailjet on
2026-09-18 via a live test send):

| Field | Value |
| --- | --- |
| Host | `in-v3.mailjet.com` |
| Port | `587` |
| **Sender email** | `no-reply@raqmio.com` — **must** be on the SPF/DKIM-authenticated domain; a `@gmail.com` sender is rejected |
| Sender name | `Raqimo` |
| **Username** | the Mailjet **API Key** (from Mailjet → API Key Management) — not the literal text "MAILJET_API_KEY" |
| **Password** | the Mailjet **Secret Key** |

Keep the Mailjet **Secret Key** out of git and out of chat; rotate it in Mailjet
if it was ever pasted somewhere. Once saved, reset/confirm/magic-link emails send
immediately (Supabase-side — no app redeploy). Sign-up/sign-in don't need email
(auto-confirm is on).

## 3. Redirect URLs — Authentication → URL Configuration
- **Site URL:** `https://app.raqmio.com`
- **Redirect allow-list:** `https://app.raqmio.com/auth/callback` **and**
  `http://localhost:3000/auth/callback`.

Without these, Google sign-in and the reset link fail on return — that's the
`app.raqmio.com/?error=server_error…` you saw.

## 4. Google provider — Authentication → Sign In / Providers → Google
Enable it, add the Google OAuth **Client ID** + **secret** (Google Cloud Console).
Authorized redirect URI on Google's side is Supabase's callback:
`https://ylyxhzzwiyetkujwhflk.supabase.co/auth/v1/callback`.

## 5. Manual linking (fixes "Manual linking is disabled")
Authentication → **Sign In / Providers** → enable **Manual linking**, so the
Settings → Sign-in Methods "Connect Google" button works
(`supabase.auth.linkIdentity` / `unlinkIdentity`).

## 6. Backend service-role key (found empty)
`raqimo-backend/.env` has an **empty** `SUPABASE_SERVICE_ROLE_KEY`. Core flows
(auth, invoices, customers, expenses, reports) don't need it, but audit logs,
push-token registration, team management and Paymob do. Paste it from
Supabase → **Settings → API → `service_role` secret**. (The API no longer crashes
without it — audit is now best-effort — but set it for full functionality.)

## 7. Deploy
Deploy `raqimo-backend` `feat/auth` (adds `/me` + the invoice/audit fixes) and
this web branch. The `delete_own_account()` DB function is already applied to the
live database.
