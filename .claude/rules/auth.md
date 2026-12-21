---
paths:
  - "src/components/auth/**"
  - "src/lib/supabase.ts"
  - "src/lib/authSettings.ts"
  - "src/lib/passwordPolicy.ts"
  - "src/lib/api.ts"
  - "e2e/auth.spec.ts"
  - "e2e/global-setup.ts"
---

Auth: Supabase Auth in the browser for sign-in only; every data call goes to the backend with the session's JWT.

- Key files: `src/lib/supabase.ts` (auth-only client from `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_ANON_KEY`; `isSupabaseConfigured`), `src/components/auth/AuthScreen.tsx`, `AuthCallback.tsx` (`/auth/callback`, PKCE `exchangeCodeForSession`), `FirstPasswordScreen.tsx`, `GoogleButton.tsx`, `PasswordChecklist.tsx`, `src/lib/passwordPolicy.ts`, auth actions in `src/context/AppContext.tsx` (`signInWithEmail`, `signUpWithEmail`, `signInWithGoogle`, reset via `resetPasswordForEmail` + `verifyOtp({ type: "recovery" })`).
- Request auth (`src/lib/api.ts`): `Authorization: Bearer <access_token>` plus `x-business-id: <uuid>` for business-scoped calls (`resolveBusinessId`, `ensureBusinessId`, `setActiveBusinessId`, `clearBusinessIdCache` on sign-out).
- Invariants: only the publishable/anon key in the client (RLS-scoped); never a service-role key. Supabase-js is NOT used for table reads/writes (the one exception is the Realtime signal in `src/os/social/live.ts`). All redirects go to `window.location.origin + "/auth/callback"`; a new origin must be added to Supabase Auth's redirect allowlist.
- Sign-up: `signUp` sends `full_name` and `business_name` in user metadata; the workspace is created from `business_name` by `ensureBusinessId`. When email confirmation is off a session comes back and the user is signed straight in. The business type is chosen once at sign-up and locked server-side.
- Password rules (`PASSWORD_RULES`: 8+ chars, lower, upper, digit, symbol) mirror the Supabase project's Auth policy; change both together.
- `must_change_password` in user metadata forces `FirstPasswordScreen` (employees created by an owner), which clears the flag with `updateUser`.
- Test: `npm test` (`test/unit/api-client.test.ts`), `npm run build`, e2e `e2e/auth.spec.ts` (unauthenticated parts run in CI; signed-in specs need `E2E_EMAIL`/`E2E_PASSWORD` of the QA account in `.env.local`). Never test with the owner's or a customer's account, never Google sign-in in automation.
