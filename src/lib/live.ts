/**
 * Live data: a page refreshes the parts that changed, never the whole website.
 *
 *  • Every successful write announces its topic ("invoices", "work", "hr"…).
 *  • Every loader remembers which topics it read, and re-reads quietly when a related one changes.
 *  • A teammate's change arrives as a notification (Supabase Realtime), another tab's through
 *    BroadcastChannel, and coming back to the page after a while counts as "anything may have changed".
 */
type Topic = string;
type Listener = (topics: Set<Topic> | "all") => void;

/** Topics that change together: paying an invoice moves the customer, the report and the order. */
const GROUPS: Topic[][] = [
  ["invoices", "payments", "expenses", "recurring-expenses", "customers", "products", "reports", "commerce", "deliveries", "crm", "proposals", "installments", "workspace", "lifecycle"],
  ["work", "crm", "workspace", "lifecycle", "proposals"],
  ["hr", "team", "work", "workspace"],
  ["social", "crm", "customers"],
  ["businesses", "workspace", "reports"],
];
/**
 * Writes that change nothing on screen, or happen on their own (a heartbeat must not start a refresh).
 * `workspace/state` is the settings copy this page saves by itself: announcing it loaded every page twice at start.
 */
const QUIET = /^\/(auth|me|app|public|pay|workspace\/state|ai\/(ask|conversations)|notifications|billing\/quote)\b|\/(ping|presence|heartbeat|read|typing|preview|validate|activity)(\/|\?|$)/;

const listeners = new Set<Listener>();
let reading: Set<Topic> | null = null;
let pending: Set<Topic> | "all" | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("raqimo-live");

export const topicOf = (endpoint: string): Topic => endpoint.replace(/^\//, "").split(/[/?]/)[0];

/** Do these reads show something the changed topics touch? */
export function related(read: Set<Topic>, changed: Set<Topic> | "all"): boolean {
  if (changed === "all" || read.size === 0) return true;
  return [...changed].some((c) => read.has(c) || GROUPS.some((g) => g.includes(c) && g.some((t) => read.has(t))));
}

function flush() {
  const now = pending;
  pending = null; timer = undefined;
  if (now) for (const l of [...listeners]) l(now);
}
/** Groups the changes of the same moment, so saving five lines refreshes once. */
export function announce(topics: Topic[] | "all", fromOtherTab = false) {
  pending = topics === "all" || pending === "all" ? "all" : new Set([...(pending ?? []), ...topics]);
  clearTimeout(timer);
  timer = setTimeout(flush, 350);
  if (!fromOtherTab) tabs?.postMessage(topics);
}
export function onLive(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Called by the API client. */
export const noteRead = (endpoint: string) => { reading?.add(topicOf(endpoint)); };
export const noteWrite = (endpoint: string) => { if (!QUIET.test(endpoint)) announce(topicOf(endpoint) === "ai" ? "all" : [topicOf(endpoint)]); };

/** Runs a loader and returns the topics it asked for (before its first await). */
export function trackReads<T>(run: () => T): { result: T; topics: Set<Topic> } {
  const outer = reading;
  const topics = (reading = new Set<Topic>());
  try { return { result: run(), topics }; } finally { reading = outer; }
}

if (tabs) tabs.onmessage = (e) => announce(e.data === "all" ? "all" : (e.data as Topic[]), true);

/** Back on the page, or back online, after a minute or more: check for news. */
const STALE_MS = 60_000;
if (typeof document !== "undefined") {
  let seen = Date.now();
  const back = () => {
    if (document.visibilityState !== "visible") { seen = Date.now(); return; }
    if (Date.now() - seen >= STALE_MS) { seen = Date.now(); announce("all", true); }
  };
  document.addEventListener("visibilitychange", back);
  window.addEventListener("online", () => announce("all", true));
  // A confirmed Raqimo AI action can touch anything.
  window.addEventListener("raqimo:ai-action", () => announce("all"));
}
