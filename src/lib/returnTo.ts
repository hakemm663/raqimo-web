/**
 * Claude, ChatGPT or Google sent the person to a /connect/… page while they were signed out: remember that page for the
 * length of the sign-in (this tab only), then go back to it instead of the dashboard.
 */
const ITEM = "raqimo.connect.return";
const KEEP_MS = 20 * 60_000;
const ours = (url: unknown): url is string => typeof url === "string" && /^\/connect\/(authorize|google)(\?|$)/.test(url);

export const isConnectPath = (path: string) => /^\/connect\/(authorize|google)\/?$/.test(path);
export function rememberReturn(url: string, now = Date.now()): void {
  if (!ours(url)) return;
  try { sessionStorage.setItem(ITEM, JSON.stringify({ url, at: now })); } catch { /* private mode: they end on the dashboard */ }
}
export function takeReturn(now = Date.now()): string | null {
  try {
    const raw = sessionStorage.getItem(ITEM);
    if (!raw) return null;
    sessionStorage.removeItem(ITEM);
    const v = JSON.parse(raw) as { url?: unknown; at?: unknown };
    return ours(v.url) && typeof v.at === "number" && now - v.at < KEEP_MS ? v.url : null;
  } catch { return null; }
}
/** Where an app may be answered: a web page or its own app link, never script or data. */
export function safeRedirect(url: string): string | null {
  try { return /^(javascript|data|vbscript|file|blob|about):$/i.test(new URL(url).protocol) ? null : url; } catch { return null; }
}
