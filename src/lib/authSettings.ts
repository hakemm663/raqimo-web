/**
 * Reads the Supabase project's PUBLIC auth settings (GET /auth/v1/settings) to
 * learn which sign-in methods are actually enabled. The UI uses this so it only
 * ever offers methods that really work — e.g. the "Continue with Google" button
 * is shown only when the Google provider is enabled on the project. This keeps
 * us from shipping dead buttons to real users when a provider isn't configured.
 */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "";

export interface AuthProviders {
  google: boolean;
  email: boolean;
}

let cached: AuthProviders | null = null;

export async function fetchAuthProviders(): Promise<AuthProviders> {
  if (cached) return cached;
  const fallback: AuthProviders = { google: false, email: true };
  if (!supabaseUrl || !supabaseKey) return fallback;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseKey },
    });
    if (!res.ok) return fallback;
    const json = await res.json();
    const ext = json?.external ?? {};
    cached = { google: Boolean(ext.google), email: ext.email !== false };
    return cached;
  } catch {
    return fallback;
  }
}
