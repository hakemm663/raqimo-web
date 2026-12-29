import type { NavSectionId, WorkspaceNotification } from "../types/shared";

/** Sound on/off for new notifications and chat messages (a setting, stored in this browser). */
export const SOUND_KEY = "raqimo_notif_sound";
export const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; } };
export const setSound = (on: boolean) => { try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch { /* ignore */ } };

let ctx: AudioContext | null = null;
let lastChime = 0;
/** A short two-note chime made with Web Audio (no audio file). Throttled so a burst plays once. */
export function chime() {
  if (!soundOn() || Date.now() - lastChime < 1500) return;
  lastChime = Date.now();
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = ctx ?? new AC();
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime;
    [[880, 0], [1320, 0.12]].forEach(([f, d]) => {
      const o = ctx!.createOscillator(); const g = ctx!.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(0.18, t0 + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.35);
      o.connect(g).connect(ctx!.destination); o.start(t0 + d); o.stop(t0 + d + 0.4);
    });
  } catch { /* audio blocked until the first click: fine */ }
}

/** This browser is registered for push: Firebase shows the alert, so the page must not show a second one. */
let pushReady = false;
export const setPushReady = (on: boolean) => { pushReady = on; };

/** The section a notification link points to ("/app/invoices?invoice=1"), and the invoice to open. */
export function readTarget(url: unknown): { path: string; invoiceId: string | null } | null {
  if (typeof url !== "string" || !/^\/app(\/|\?|$)/.test(url)) return null;
  const [path, query = ""] = url.split("?");
  return { path, invoiceId: new URLSearchParams(query).get("invoice") };
}

/** System notification while the tab is in the background (only if the user allowed it). */
export function desktopAlert(title: string, body: string, onClick?: () => void) {
  try {
    if (pushReady || typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
    const n = new Notification(title, { body, icon: "/icon-192.png", tag: `raqimo-${title}` });
    n.onclick = () => { window.focus(); onClick?.(); n.close(); };
  } catch { /* unsupported */ }
}

const SECTION: Record<string, NavSectionId> = {
  orders: "ops-orders", deliveries: "ops-deliveries", tasks: "tasks-my", leave: "hr-leave", crm: "crm-deals",
  followups: "crm-followups", inventory: "ops-inventory", proposals: "proposals", expenses: "expenses",
  budgets: "expenses", billing: "settings-plan", home: "home", social: "social-inbox", "social-publishing": "social-publishing",
  "system-health": "system-health", approvals: "approvals", workflows: "workflows", purchasing: "ops-purchasing",
};
const CAT: Record<string, WorkspaceNotification["category"]> = {
  orders: "ops", deliveries: "ops", inventory: "ops", tasks: "ops", leave: "hr", crm: "crm", followups: "crm",
  proposals: "crm", social: "social", "social-publishing": "social",
};

/** Backend notification row → bell item. */
export function toWorkspaceNotification(n: any): WorkspaceNotification {
  const type = String(n.type ?? "");
  const route = n.data?.route as string | undefined;
  const social = type.startsWith("social");
  return {
    id: `srv_${n.id}`,
    titleEn: n.title_en, titleAr: n.title_ar, descriptionEn: n.body_en, descriptionAr: n.body_ar,
    category: (route && CAT[route]) || (social ? "social" : type.startsWith("ai") || type.startsWith("post_") ? "ai" : "finance"),
    unread: !n.read_at,
    createdAt: n.created_at,
    ...(typeof n.data?.tab === "string" ? { tab: n.data.tab } : {}),
    targetSection: (route && SECTION[route]) || (social ? "social-inbox"
      : type.includes("invoice") || type.includes("payment") || type.includes("overdue") || type.includes("installment") ? "invoices" : "home"),
  };
}
