# Security Policy

## Reporting a vulnerability

Please report security issues privately to **security@raqmio.com**. Do not open a
public GitHub issue for anything security-sensitive. We aim to acknowledge reports
within 72 hours.

## Security model for this repo (raqimo-web)

The web app is a **public client** — everything it ships is visible to anyone.

- **No secrets, ever.** The only values allowed in the browser bundle are the
  backend API base URL (`VITE_API_URL`), the Supabase project URL
  (`VITE_SUPABASE_URL`), and the Supabase **publishable/anon** key (RLS-scoped).
  Never add a Supabase service-role key, a backend secret, or any Paymob/ETA/AI
  secret — those live only in the backend.
- **All data goes through the backend API.** The web never reads or writes
  Supabase tables directly; Supabase-js is used for authentication only.
- **Auth:** the Supabase access token is sent as `Authorization: Bearer <jwt>`,
  and business-scoped requests also send `x-business-id: <uuid>`.
- **`.env` is git-ignored.** Treat any key that lands in git history as
  compromised: rotate it immediately.

## Dependencies

Keep dependencies current. CI runs typecheck + build on every pull request.
