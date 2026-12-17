/**
 * WhatsApp Embedded Signup (Meta JS SDK): the owner picks their WhatsApp
 * Business Account and number in Meta's window; we get a one-time `code` plus
 * the WABA and phone-number ids, which the API exchanges server-side.
 * Only public ids reach the browser (app id, config id) — never a token.
 */
declare global { interface Window { FB?: any; fbAsyncInit?: () => void } }

let sdk: Promise<any> | null = null;
function loadSdk(appId: string, version: string): Promise<any> {
  if (sdk) return sdk;
  sdk = new Promise((resolve, reject) => {
    if (window.FB) { window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version }); return resolve(window.FB); }
    window.fbAsyncInit = () => { window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version }); resolve(window.FB); };
    const s = document.createElement("script");
    s.src = "https://connect.facebook.net/en_US/sdk.js";
    s.async = true; s.defer = true; s.crossOrigin = "anonymous";
    s.onerror = () => { sdk = null; reject(new Error("Could not load Meta's sign-in. Check your connection or ad blocker and try again.")); };
    document.body.appendChild(s);
  });
  return sdk;
}

export async function runWhatsAppSignup(cfg: { appId: string; configId: string; graphVersion: string }): Promise<{ code: string; wabaId?: string; phoneNumberId?: string; redirectUri?: string }> {
  const FB = await loadSdk(cfg.appId, cfg.graphVersion);
  // Filled by the window message (a holder object, so TypeScript keeps the union type).
  const got: { session: { wabaId: string; phoneNumberId: string } | null; cancelled: string | null } = { session: null, cancelled: null };
  const onMsg = (e: MessageEvent) => {
    if (!/(^|\.)facebook\.com$/.test(new URL(e.origin).hostname)) return;
    try {
      const d = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      if (d?.type !== "WA_EMBEDDED_SIGNUP") return;
      if (String(d.event).startsWith("FINISH")) got.session = { wabaId: d.data?.waba_id ? String(d.data.waba_id) : "", phoneNumberId: d.data?.phone_number_id ? String(d.data.phone_number_id) : "" };
      else if (d.event === "CANCEL") got.cancelled = d.data?.current_step ?? "cancelled";
    } catch { /* not ours */ }
  };
  window.addEventListener("message", onMsg);
  try {
    const code = await new Promise<string>((resolve, reject) => {
      FB.login((r: any) => (r?.authResponse?.code ? resolve(r.authResponse.code) : reject(new Error("WhatsApp setup was closed before it finished."))), {
        config_id: cfg.configId, response_type: "code", override_default_response_type: true,
        extras: { setup: {}, featureType: "", sessionInfoVersion: "3" },
      });
    });
    // The session message can land just after the login callback.
    for (let i = 0; i < 12 && !got.session && !got.cancelled; i++) await new Promise((r) => setTimeout(r, 250));
    // Ids are a hint: without them the API finds the account and number from the code.
    const sess = got.session;
    // The page that opened the popup: Meta may bind the code to it as redirect_uri.
    return { code, wabaId: sess?.wabaId || undefined, phoneNumberId: sess?.phoneNumberId || undefined, redirectUri: window.location.protocol === "https:" ? window.location.origin + window.location.pathname : undefined };
  } finally {
    window.removeEventListener("message", onMsg);
  }
}
