import { API_BASE_URL } from "./api";

/**
 * Tells the Raqimo API when a screen breaks, so we hear about it before the
 * customer has to write to us. Sends what broke and where, never what the user
 * typed or saw: ids, numbers, e-mails and query strings are removed first.
 */
export interface ClientError { message: string; stack?: string; path: string; source: "render" | "window" | "promise"; release: string }

const MAX_PER_VISIT = 5;
const seen = new Set<string>();

/** Noise we cannot fix: extensions, blocked scripts, and requests the user cancelled. */
const IGNORED = /ResizeObserver loop|^Script error\.?$|AbortError|chrome-extension:|moz-extension:|safari-web-extension:/i;

export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]")
    .replace(/([?#])[^\s):]*/g, "$1…")
    .replace(/\b[0-9a-f]{24,}\b/gi, "[token]")
    .replace(/\+?\d{7,}/g, "[number]");
}

export function describeError(error: unknown, source: ClientError["source"], path: string): ClientError | null {
  const err = error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error");
  if (IGNORED.test(`${err.name}: ${err.message}`) || IGNORED.test(err.message) || IGNORED.test(err.stack ?? "")) return null;
  return {
    message: scrub(`${err.name}: ${err.message}`).slice(0, 300),
    stack: err.stack ? scrub(err.stack).slice(0, 2000) : undefined,
    // Share links carry their secret in the path (/i/<token>), so tokens are cut here too.
    path: scrub(path.split(/[?#]/)[0]).slice(0, 200),
    source,
    release: typeof __APP_RELEASE__ === "string" ? __APP_RELEASE__ : "dev",
  };
}

export function reportError(error: unknown, source: ClientError["source"]): void {
  try {
    const body = describeError(error, source, window.location.pathname);
    if (!body || seen.size >= MAX_PER_VISIT || seen.has(body.message)) return;
    seen.add(body.message);
    if (!import.meta.env.PROD) return;
    void fetch(`${API_BASE_URL}/public/client-errors`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Reporting must never cause a second failure.
  }
}

export function installErrorReporting(): void {
  window.addEventListener("error", (e) => { if (e.error) reportError(e.error, "window"); });
  window.addEventListener("unhandledrejection", (e) => reportError(e.reason, "promise"));
}
