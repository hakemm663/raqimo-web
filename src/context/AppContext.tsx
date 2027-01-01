import { reportError } from "../lib/errorReporting";
import { setPushReady } from "../os/notifications/alerts";
import { roleDataAccess } from "../lib/roleData";
import { announce } from "../lib/live";
import { useLive } from "../lib/useLive";
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { User, Session } from "@supabase/supabase-js";
import {
  AiChatMessage,
  AiChatSession,
  InboxNotification,
  BusinessProfile,
  CurrencyCode,
  Customer,
  Expense,
  HomeReport,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  PaymentMethod,
} from "../types";
import { initialBusinessProfile } from "../data/initialData";
import { isConnectPath } from "../lib/returnTo";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import {
  raqimoApi,
  fetchAllPages,
  resolveBusinessId,
  ensureBusinessId,
  setActiveBusinessId,
  clearBusinessIdCache,
  onBusinessIdResolved,
} from "../lib/api";
import { fetchAuthProviders } from "../lib/authSettings";
import { isInvitedMember, pickActiveBusiness, type Viewer } from "../lib/viewer";
import { getWebPushToken, onForegroundMessage } from "../lib/firebase";

export type NavTab =
  | "dashboard"
  | "invoices"
  | "expenses"
  | "create"
  | "insights"
  | "customers"
  | "crm"       // Frontend-only CRM workspace
  | "tasks"     // Frontend-only task manager
  | "products"
  | "ai"
  | "notifications"
  | "settings";

/** Result of every write: either it happened on the server, or it did not and
 *  `error` says why in words a person understands. There is no third option —
 *  the UI never shows an action as done until the server confirmed it. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T; error?: undefined; code?: undefined }
  | { ok: false; data?: undefined; error: string; code?: string };

export type HomePeriod = "month" | "30d" | "quarter" | "ytd" | "all";

export interface NewInvoiceInput {
  customerId?: string;
  issueDate?: string;
  dueDate?: string | null;
  currency?: CurrencyCode;
  discount?: number;
  vatRate?: number;
  notes?: string;
  status?: "draft" | "sent";
  items: Array<{ name: string; quantity: number; price: number; costPrice?: number; productId?: string }>;
}

export interface PaymentInput {
  amount: number;
  method: PaymentMethod;
  paidAt?: string;
  reference?: string;
  remainderDueDate?: string;
  /** The bank or wallet the money arrived in. */
  moneyAccountId?: string;
}

export interface NewExpenseInput {
  title?: string;
  amount: number;
  category: string;
  date?: string;
  currency?: CurrencyCode;
  vatAmount?: number;
  paidFrom?: Expense["paidFrom"];
  paidOn?: string;
  supplierId?: string | null; moneyAccountId?: string | null; costCenterId?: string | null;
}

export interface NewCustomerInput {
  name: string;
  nameAr?: string;
  phone?: string;
  email?: string;
  company?: string;
  address?: string;
}

interface AppContextType {
  language: "en" | "ar";
  setLanguage: (lang: "en" | "ar") => void;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  /** The business's default currency (from Settings). Read-only here. */
  currency: CurrencyCode;

  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  showLandingPage: boolean;
  setShowLandingPage: (show: boolean) => void;

  user: User | null;
  session: Session | null;
  isSupabaseOnline: boolean;
  isLoadingAuth: boolean;
  isDataLoading: boolean;
  /** True when we're signed in but couldn't reach the backend to load data. */
  dataError: boolean;
  /** Why this account has no business to open; null when there is one. */
  setupError: string | null;
  retryDataLoad: () => void;
  signInWithEmail: (email: string, pass: string) => Promise<{ error: any }>;
  /** `needsConfirmation`: the account waits for the link in the email; nobody is signed in yet. */
  signUpWithEmail: (email: string, pass: string, businessName?: string, ownerName?: string) => Promise<{ error: any; needsConfirmation?: boolean }>;
  resendConfirmation: (email: string) => Promise<{ error: any }>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordResetOtp: (email: string) => Promise<{ error: any }>;
  verifyRecoveryOtp: (email: string, token: string) => Promise<{ error: any }>;
  updatePassword: (password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ success: boolean; error?: string }>;
  enableWebPush: () => Promise<{ success: boolean; error?: string }>;
  googleAuthEnabled: boolean;
  isGoogleLinked: boolean;
  linkGoogle: () => Promise<{ error: any }>;
  unlinkGoogle: () => Promise<{ error: any }>;
  updateBusinessProfile: (updates: Partial<BusinessProfile>) => Promise<{ success: boolean; error?: any }>;
  uploadBusinessLogo: (file: File) => Promise<{ success: boolean; error?: string }>;
  removeBusinessLogo: () => Promise<{ success: boolean; error?: string }>;

  business: BusinessProfile;
  /** The signed-in person (not the business owner): name from GET /me, role in the open business. */
  viewer: Viewer;
  invoices: Invoice[];
  expenses: Expense[];
  customers: Customer[];
  /** Totals reported by the server for each list (for "showing N of M"). */
  listTotals: { invoices: number; expenses: number; customers: number };
  /** Increments after every successful write — screens that fetch their own
   *  data (reports, detail drawers) re-fetch when it changes. */
  dataVersion: number;

  refreshData: () => Promise<void>;

  /** THE Home numbers (same as mobile and Raqimo AI). */
  home: HomeReport | null;
  homeLoading: boolean;
  homeError: string | null;
  homePeriod: HomePeriod;
  setHomePeriod: (p: HomePeriod) => void;

  addInvoice: (input: NewInvoiceInput) => Promise<ActionResult<Invoice>>;
  sendInvoice: (id: string) => Promise<ActionResult<{ url: string }>>;
  recordPayment: (invoiceId: string, input: PaymentInput) => Promise<ActionResult<Invoice>>;
  deletePayment: (paymentId: string, invoiceId?: string | null) => Promise<ActionResult>;
  voidInvoice: (id: string) => Promise<ActionResult>;
  refreshInvoice: (id: string) => Promise<Invoice | null>;

  addExpense: (input: NewExpenseInput) => Promise<ActionResult<Expense>>;
  updateExpense: (id: string, input: Partial<NewExpenseInput>) => Promise<ActionResult<Expense>>;
  deleteExpense: (id: string) => Promise<ActionResult>;
  uploadExpenseReceipt: (expenseId: string, file: File) => Promise<{ success: boolean; storagePath?: string; error?: string }>;
  getExpenseReceiptUrl: (expenseId: string) => Promise<string | null>;
  deleteExpenseReceipt: (expenseId: string) => Promise<boolean>;

  addCustomer: (input: NewCustomerInput) => Promise<ActionResult<Customer>>;
  updateCustomer: (id: string, input: Partial<NewCustomerInput>) => Promise<ActionResult<Customer>>;
  removeCustomer: (id: string) => Promise<ActionResult<null>>;

  /** The real notification inbox (GET /notifications), live via Realtime. */
  notifications: InboxNotification[];
  notificationsLoaded: boolean;
  unreadNotificationsCount: number;
  reloadNotifications: () => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;

  aiMessages: AiChatMessage[];
  aiSessions: AiChatSession[];
  currentSessionId: string;
  isAiThinking: boolean;
  sendAiMessage: (message: string, isVoice?: boolean) => Promise<void>;
  /** Confirm (execute) or reject a proposal the AI prepared. */
  executeAiAction: (messageId: string, proposalId: string) => Promise<void>;
  rejectAiAction: (messageId: string, proposalId: string) => Promise<void>;
  clearAiChat: () => void;
  createNewAiSession: () => void;
  switchAiSession: (sessionId: string) => void;
  deleteAiSession: (sessionId: string) => void;

  quickActionOpen: boolean;
  setQuickActionOpen: (open: boolean) => void;
  shareModalInvoice: Invoice | null;
  setShareModalInvoice: (invoice: Invoice | null) => void;
  publicPreviewInvoice: Invoice | null;
  setPublicPreviewInvoice: (invoice: Invoice | null) => void;
  detailInvoiceId: string | null;
  setDetailInvoiceId: (id: string | null) => void;
  isSubscriptionModalOpen: boolean;
  setIsSubscriptionModalOpen: (open: boolean) => void;
  isReceiptScanModalOpen: boolean;
  setIsReceiptScanModalOpen: (open: boolean) => void;
  isPaymobModalOpen: boolean;
  setIsPaymobModalOpen: (open: boolean) => void;

  draftInvoicePreFill: Partial<NewInvoiceInput> | null;
  setDraftInvoicePreFill: (data: Partial<NewInvoiceInput> | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// ── Field mappers ─────────────────────────────────────────────────────────────
// The backend returns snake_case rows. These map them 1:1 — nothing is
// invented: a missing due date stays missing, a void invoice stays void.
//
// Rows are untyped JSON, so the input is `ApiRow` (not `any`) and every field is
// read through the `num`/`str`/`bool` coercers. That keeps the mappers
// strict-safe AND guarantees the UI never receives `NaN`/`undefined` for a
// numeric or text field (a bad/absent value falls back to the documented
// default, matching the "no NaN / no Invalid Date" screen contract).

type ApiRow = Record<string, unknown>;
/** Coerce to a finite number; non-numeric/absent → `fallback`. */
const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
/** Coerce to string; `null`/`undefined` → `fallback`. */
const str = (v: unknown, fallback = ""): string => (v == null ? fallback : String(v));
/** Read an optional string, returning `undefined` when empty/absent. */
const optStr = (v: unknown): string | undefined => {
  const s = v == null ? "" : String(v);
  return s === "" ? undefined : s;
};
const asRow = (v: unknown): ApiRow => (v && typeof v === "object" ? (v as ApiRow) : {});

export function mapApiCustomer(c: ApiRow): Customer {
  return {
    id: str(c.id),
    code: str(c.code),
    name: str(c.name),
    nameAr: optStr(c.name_ar),
    phone: str(c.phone),
    email: optStr(c.email),
    company: optStr(c.company),
    address: optStr(c.address),
    totalInvoiced: num(c.total_invoiced),
    totalPaid: num(c.total_paid),
    outstandingBalance: num(c.outstanding_balance),
    openInvoices: num(c.open_invoices),
    overdueInvoices: num(c.overdue_invoices),
    lastInvoiceDate: c.last_invoice_date == null ? null : str(c.last_invoice_date),
    currency: (str(c.currency) || "EGP") as CurrencyCode,
    createdAt: str(c.created_at).split("T")[0],
  };
}

const STATUSES: InvoiceStatus[] = ["draft", "sent", "partial", "paid", "overdue", "void"];

export function mapApiInvoice(inv: ApiRow): Invoice {
  const items: InvoiceItem[] = (Array.isArray(inv.items) ? (inv.items as unknown[]) : [])
    .map(asRow)
    .sort((a, b) => num(a.position) - num(b.position))
    .map((it) => ({
      id: str(it.id),
      name: str(it.description),
      nameAr: optStr(it.description_ar),
      quantity: num(it.quantity),
      price: num(it.unit_price),
    }));
  const raw = str(inv.status).toLowerCase();
  const status: InvoiceStatus = raw === "cancelled" ? "void" : (STATUSES.includes(raw as InvoiceStatus) ? (raw as InvoiceStatus) : "sent");
  const total = num(inv.total);
  const amountPaid = num(inv.amount_paid);
  const customer = asRow(inv.customer);
  const bool = (v: unknown, fallback: boolean): boolean => (typeof v === "boolean" ? v : fallback);
  return {
    id: str(inv.id),
    invoiceNumber: str(inv.invoice_number),
    customerId: str(inv.customer_id) || str(customer.id),
    customerName: str(customer.name),
    customerNameAr: optStr(customer.name_ar),
    customerPhone: str(customer.phone),
    customerEmail: optStr(customer.email),
    issueDate: str(inv.issue_date).slice(0, 10),
    dueDate: inv.due_date ? String(inv.due_date).slice(0, 10) : null,
    items,
    subtotal: num(inv.subtotal),
    discount: num(inv.discount_amount),
    vatRate: num(inv.vat_rate),
    vatAmount: num(inv.vat_amount),
    total,
    amountPaid,
    balanceDue: num(inv.balance_due, Math.max(total - amountPaid, 0)),
    currency: (str(inv.currency) || "EGP") as CurrencyCode,
    status,
    notes: str(inv.notes),
    paidAt: optStr(inv.paid_at),
    publicShareToken: str(inv.public_share_token),
    createdAt: optStr(inv.created_at),
    canEditItems: bool(inv.can_edit_items, status !== "void" && amountPaid === 0),
    canVoid: bool(inv.can_void, status !== "void" && amountPaid === 0),
    canRecordPayment: bool(inv.can_record_payment, !["void", "draft", "paid"].includes(status)),
  };
}

export function mapApiExpense(e: ApiRow): Expense {
  return {
    id: str(e.id),
    title: str(e.description) || str(e.category),
    amount: num(e.amount),
    category: str(e.category) || "Other",
    date: str(e.spent_at || e.created_at).slice(0, 10),
    currency: (str(e.currency) || "EGP") as CurrencyCode,
    notes: str(e.description),
    receiptStoragePath: optStr(e.receipt_path),
    hasReceipt: Boolean(e.receipt_path),
    vatAmount: num(e.vat_amount),
    paidFrom: (optStr(e.paid_from) as Expense["paidFrom"]) ?? "cash",
    supplierId: optStr(e.supplier_id), moneyAccountId: optStr(e.money_account_id), costCenterId: optStr(e.cost_center_id),
  };
}

function mapBusiness(b: ApiRow): BusinessProfile {
  return {
    id: str(b.id),
    logoUrl: str(b.logo_url),
    businessName: str(b.name),
    businessNameAr: str(b.name_ar),
    ownerName: str(b.owner_name),
    ownerNameAr: str(b.owner_name_ar),
    taxNumber: str(b.tax_number),
    commercialRegister: str(b.commercial_register),
    phone: str(b.phone),
    email: str(b.email),
    address: str(b.address),
    receiptFooter: str(b.receipt_footer),
    defaultCurrency: (str(b.default_currency) || "EGP") as CurrencyCode,
    defaultVatRate: num(b.default_vat_rate, 14),
    bankDetails: {
      bankName: str(b.bank_name),
      accountNumber: str(b.bank_account_number),
      iban: str(b.bank_iban),
      instaPayHandle: str(b.instapay_handle),
      vodafoneCashNumber: str(b.wallet_number),
    },
  };
}

const fail = (res: { error?: string; code?: string }, fallback: string): { ok: false; error: string; code?: string } =>
  ({ ok: false, error: res.error || fallback, code: res.code });

const nowTime = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** True when the viewer asked the OS to reduce motion — skip confetti etc. */
function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ── Sign-in cooldown ──────────────────────────────────────────────────────────
// A light client-side throttle so a person (or a script) can't hammer the
// password endpoint from this browser. It is defence-in-depth only — Supabase
// enforces the real server-side limit — but it gives instant, friendly feedback
// instead of a wall of 400s. After 3 failed tries for an email, each further
// try waits 5 s longer, capped at 30 s. A success clears the counter.
const SIGN_IN_FREE_ATTEMPTS = 3;
const SIGN_IN_STEP_MS = 5_000;
const SIGN_IN_MAX_MS = 30_000;
const signInAttempts = new Map<string, { fails: number; nextAllowedAt: number }>();

/** ms the caller must still wait before another attempt for `email`, or 0. */
function signInCooldownRemaining(email: string): number {
  const rec = signInAttempts.get(email.trim().toLowerCase());
  if (!rec) return 0;
  return Math.max(0, rec.nextAllowedAt - Date.now());
}
function recordSignInFailure(email: string): void {
  const key = email.trim().toLowerCase();
  const rec = signInAttempts.get(key) ?? { fails: 0, nextAllowedAt: 0 };
  rec.fails += 1;
  const over = rec.fails - SIGN_IN_FREE_ATTEMPTS;
  rec.nextAllowedAt = over > 0 ? Date.now() + Math.min(over * SIGN_IN_STEP_MS, SIGN_IN_MAX_MS) : 0;
  signInAttempts.set(key, rec);
}
function clearSignInThrottle(email: string): void {
  signInAttempts.delete(email.trim().toLowerCase());
}

// ── Provider ──────────────────────────────────────────────────────────────────

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<"en" | "ar">(() => {
    try {
      const saved = localStorage.getItem("raqimo_lang");
      if (saved === "ar" || saved === "en") return saved;
    } catch { /* storage unavailable */ }
    return typeof navigator !== "undefined" && navigator.language?.startsWith("ar") ? "ar" : "en";
  });
  const setLanguage = (lang: "en" | "ar") => {
    setLanguageState(lang);
    try { localStorage.setItem("raqimo_lang", lang); } catch { /* ignore */ }
    // Keep the account's language in sync so push notifications and emails
    // arrive in the same language (best-effort).
    raqimoApi.updateMe({ locale: lang }).catch(() => undefined);
  };
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem("raqimo_theme") !== "light";
    } catch {
      return true;
    }
  });
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [showLandingPage, setShowLandingPage] = useState<boolean>(true);

  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [isDataLoading, setIsDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<boolean>(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isSupabaseOnline] = useState<boolean>(isSupabaseConfigured);
  const [googleAuthEnabled, setGoogleAuthEnabled] = useState<boolean>(false);

  const [business, setBusiness] = useState<BusinessProfile>(initialBusinessProfile);
  const [viewer, setViewer] = useState<Viewer>({ fullName: "", role: null, invited: false });
  const currency = business.defaultCurrency || "EGP";
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [listTotals, setListTotals] = useState({ invoices: 0, expenses: 0, customers: 0 });
  const [dataVersion, setDataVersion] = useState(0);
  const bump = () => setDataVersion((v) => v + 1);

  const [home, setHome] = useState<HomeReport | null>(null);
  const [homeLoading, setHomeLoading] = useState(false);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [homePeriod, setHomePeriod] = useState<HomePeriod>("month");

  const [notifications, setNotifications] = useState<InboxNotification[]>([]);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const unreadNotificationsCount = notifications.filter((n) => !n.read_at).length;
  const reloadNotifications = useCallback(async () => {
    const res = await raqimoApi.listNotifications();
    if (!res.success || !res.data) return;
    const arr = (Array.isArray(res.data) ? res.data : (res.data as any).data || []) as InboxNotification[];
    setNotifications(arr);
    setNotificationsLoaded(true);
  }, []);
  const markNotificationAsRead = async (id: string) => {
    const n = notifications.find((x) => x.id === id);
    if (!n || n.read_at) return;
    setNotifications((prev) => prev.map((x) => (x.id === id ? { ...x, read_at: new Date().toISOString() } : x)));
    await raqimoApi.markNotificationRead(id);
  };
  const markAllNotificationsAsRead = async () => {
    const now = new Date().toISOString();
    setNotifications((prev) => prev.map((x) => ({ ...x, read_at: x.read_at || now })));
    await raqimoApi.markAllNotificationsRead();
  };

  // Modals / drawers
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [shareModalInvoice, setShareModalInvoice] = useState<Invoice | null>(null);
  const [publicPreviewInvoice, setPublicPreviewInvoice] = useState<Invoice | null>(null);
  const [detailInvoiceId, setDetailInvoiceId] = useState<string | null>(null);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isReceiptScanModalOpen, setIsReceiptScanModalOpen] = useState(false);
  const [isPaymobModalOpen, setIsPaymobModalOpen] = useState(false);
  const [draftInvoicePreFill, setDraftInvoicePreFill] = useState<Partial<NewInvoiceInput> | null>(null);

  // ── AI chat ───────────────────────────────────────────────────────────────────
  const welcome = (lang: "en" | "ar"): AiChatMessage => ({
    id: `welcome-${Date.now()}`,
    role: "assistant",
    content: lang === "ar"
      ? "أهلاً! أنا رقيمو AI. اسألني عن أموالك — مثل «كم لي عند العملاء؟» — أو اطلب مني تجهيز فاتورة أو مصروف وسأعرضه عليك للتأكيد قبل الحفظ."
      : "Hi! I'm Raqimo AI. Ask me about your money — like “How much am I waiting to collect?” — or ask me to prepare an invoice or expense. I'll show it to you to confirm before anything is saved.",
    timestamp: nowTime(),
    action: "none",
  });
  const [aiConversationId, setAiConversationId] = useState<string | undefined>(undefined);
  const [currentSessionId, setCurrentSessionId] = useState<string>("session-1");
  const [aiSessions, setAiSessions] = useState<AiChatSession[]>([
    { id: "session-1", title: "Raqimo AI", titleAr: "رقيمو AI", createdAt: new Date().toISOString().slice(0, 10), messagesCount: 1 },
  ]);
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>(() => [welcome(language)]);

  // The welcome is seeded at init in the initial language, but the app may
  // switch language afterwards (e.g. from the user's saved locale). Keep the
  // greeting in the active language until the conversation actually starts.
  useEffect(() => {
    setAiMessages((prev) =>
      prev.length === 1 && prev[0].id.startsWith("welcome-") ? [welcome(language)] : prev
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);
  const [isAiThinking, setIsAiThinking] = useState(false);

  // Notification inbox: load once signed in, then stay live via Realtime
  // (RLS-scoped to this user) and refresh on foreground push messages.
  useEffect(() => {
    if (!user) { setNotifications([]); setNotificationsLoaded(false); return; }
    reloadNotifications();
    const retry = setTimeout(reloadNotifications, 1500); // the session token can lag first paint
    const channel = supabase
      .channel(`notif-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          setNotifications((prev) => [payload.new as InboxNotification, ...prev.filter((n) => n.id !== (payload.new as any).id)]);
          announce("all", true); // someone did something: refresh what is on screen
        })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => setNotifications((prev) => prev.map((n) => (n.id === (payload.new as any).id ? (payload.new as InboxNotification) : n))))
      .subscribe();
    let off = () => {};
    onForegroundMessage(() => reloadNotifications()).then((fn) => { off = fn; }).catch(() => {});
    return () => { clearTimeout(retry); supabase.removeChannel(channel); off(); };
  }, [user?.id, reloadNotifications]);

  // The AI chat (page + floating assistant) restores the latest conversation
  // itself — see src/lib/ai/agentChatStore.ts.

  const clearAiChat = () => {
    setAiConversationId(undefined);
    setAiMessages([welcome(language)]);
  };
  const createNewAiSession = () => {
    const newId = `session-${Date.now()}`;
    setAiSessions((prev) => [
      { id: newId, title: `Chat ${prev.length + 1}`, titleAr: `محادثة ${prev.length + 1}`, createdAt: new Date().toISOString().slice(0, 10), messagesCount: 1 },
      ...prev,
    ]);
    setCurrentSessionId(newId);
    clearAiChat();
  };
  const switchAiSession = (sessionId: string) => setCurrentSessionId(sessionId);
  const deleteAiSession = (sessionId: string) => {
    if (aiSessions.length <= 1) return;
    const remaining = aiSessions.filter((s) => s.id !== sessionId);
    setAiSessions(remaining);
    if (currentSessionId === sessionId && remaining[0]) setCurrentSessionId(remaining[0].id);
  };

  useEffect(() => {
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    // Pages a business's customer opens (invoice, delivery) are always light, whatever theme this browser uses.
    if (/^\/(i|t|invoice|track)\//.test(window.location.pathname)) { root.setAttribute("data-theme", "light"); return; }
    const changing = root.getAttribute("data-theme") && root.getAttribute("data-theme") !== (isDark ? "dark" : "light");
    if (changing && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("rq-theme-anim");
      window.setTimeout(() => root.classList.remove("rq-theme-anim"), 320);
    }
    root.setAttribute("data-theme", isDark ? "dark" : "light");
    try {
      localStorage.setItem("raqimo_theme", isDark ? "dark" : "light");
    } catch { /* storage unavailable */ }
  }, [isDark]);

  // ── Data loading ──────────────────────────────────────────────────────────────
  const loadedForUserRef = useRef<string | null>(null);
  const inFlightRef = useRef<Promise<void> | null>(null);

  const reloadBusiness = useCallback(async () => {
    const id = await resolveBusinessId();
    if (!id) return;
    const res = await raqimoApi.getBusiness(id);
    if (res.success && res.data) setBusiness(mapBusiness(res.data));
  }, []);

  const roleRef = useRef<string | null>(null);
  const loadLists = useCallback(async () => {
    const access = roleDataAccess(roleRef.current);
    const skip = { success: true, data: [], pagination: { total: 0, limit: 0, offset: 0 } } as Awaited<ReturnType<typeof fetchAllPages<any>>>;
    const [cust, inv, exp] = await Promise.all([
      access.customers ? fetchAllPages<any>("/customers") : Promise.resolve(skip),
      access.invoices ? fetchAllPages<any>("/invoices") : Promise.resolve(skip),
      access.expenses ? fetchAllPages<any>("/expenses") : Promise.resolve(skip),
    ]);
    if (cust.success) setCustomers((cust.data ?? []).map(mapApiCustomer));
    if (inv.success) setInvoices((inv.data ?? []).map(mapApiInvoice));
    if (exp.success) setExpenses((exp.data ?? []).map(mapApiExpense));
    setListTotals({
      customers: cust.pagination?.total ?? 0,
      invoices: inv.pagination?.total ?? 0,
      expenses: exp.pagination?.total ?? 0,
    });
    return cust.success && inv.success && exp.success;
  }, []);

  const loadHome = useCallback(async (period: HomePeriod) => {
    if (!roleDataAccess(roleRef.current).home) { setHomeLoading(false); return; }
    setHomeLoading(true);
    const res = await raqimoApi.getHome({ period });
    if (res.success && res.data) {
      setHome(res.data as HomeReport);
      setHomeError(null);
    } else {
      setHomeError(res.error || "We couldn't load your numbers.");
    }
    setHomeLoading(false);
  }, []);

  const fetchApiData = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current;
    const run = (async () => {
      setIsDataLoading(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const sUser = sessionData.session?.user;
        if (!sUser) return;
        const meta = (sUser.user_metadata ?? {}) as Record<string, any>;
        const fallbackName = meta.business_name || meta.full_name || sUser.email?.split("@")[0];

        let bizId: string | null = null;
        let invited = meta.must_change_password === true;
        const meRes = await raqimoApi.getMe();
        if (meRes.success && meRes.data) {
          const memberships = (meRes.data.businesses || []).map((b) => ({ id: b.id, role: b.role }));
          invited = isInvitedMember(meta, memberships);
          let saved: string | null = null;
          try { saved = localStorage.getItem("raqimo_business_id"); } catch { /* storage unavailable */ }
          const pick = pickActiveBusiness(memberships, saved, invited);
          if (pick) {
            bizId = pick;
            setActiveBusinessId(pick);
          }
          const role = memberships.find((m) => m.id === pick)?.role ?? null;
          roleRef.current = role;
          setViewer({ fullName: (meRes.data.full_name || meta.full_name || "").trim(), role, invited });
          if (meRes.data.locale === "ar" || meRes.data.locale === "en") {
            try {
              if (!localStorage.getItem("raqimo_lang")) setLanguageState(meRes.data.locale);
            } catch { /* ignore */ }
          }
        }
        if (!bizId) {
          // An invited employee joins the owner's business; never create a separate one for them.
          if (invited) {
            setSetupError(meRes.success ? "not_a_member" : meRes.error || "unreachable");
            setDataError(true);
            return;
          }
          const ensured = await ensureBusinessId({ name: fallbackName, ownerName: meta.full_name || undefined });
          bizId = ensured.id;
          if (!bizId) {
            setSetupError(ensured.error || "unreachable");
            reportError(new Error(`Business setup failed: ${ensured.error ?? "no reason"}`), "promise");
            setDataError(true);
            return;
          }
        }

        setSetupError(null);
        const bizRes = await raqimoApi.getBusiness(bizId);
        if (!bizRes.success || !bizRes.data) {
          setDataError(true);
          return;
        }
        setBusiness(mapBusiness(bizRes.data));
        const [listsOk] = await Promise.all([loadLists(), loadHome(homePeriodRef.current)]);
        setDataError(!listsOk);
        loadedForUserRef.current = sUser.id;
      } catch (err) {
        if (import.meta.env.DEV) console.error("[AppContext] load failed:", err);
        setDataError(true);
      } finally {
        setIsDataLoading(false);
      }
    })();
    inFlightRef.current = run;
    try { await run; } finally { inFlightRef.current = null; }
  }, [loadLists, loadHome]);

  const homePeriodRef = useRef<HomePeriod>(homePeriod);
  useEffect(() => {
    homePeriodRef.current = homePeriod;
    if (loadedForUserRef.current) loadHome(homePeriod);
  }, [homePeriod, loadHome]);

  /** After a write: reload lists + home numbers so every screen agrees. */
  const liveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const afterWrite = useCallback(async () => {
    clearTimeout(liveTimer.current);
    bump();
    await Promise.all([loadLists(), loadHome(homePeriodRef.current)]);
  }, [loadLists, loadHome]);

  // Money lists and home numbers follow every change: an order, a payment on another tab, a
  // teammate's work, or coming back after a while. A write made here already refreshed them,
  // so the short wait lets afterWrite() win and nothing loads twice.
  useLive(["invoices", "customers", "expenses", "reports"], () => {
    if (!loadedForUserRef.current) return;
    clearTimeout(liveTimer.current);
    liveTimer.current = setTimeout(() => { void afterWrite(); }, 300);
  });

  // Learn which sign-in providers are actually enabled on the project, so the
  // UI only offers ones that work (no dead "Continue with Google" button).
  useEffect(() => {
    let alive = true;
    if (!isSupabaseConfigured) return;
    fetchAuthProviders().then((p) => { if (alive) setGoogleAuthEnabled(p.google); });
    return () => { alive = false; };
  }, []);

  // ── Auth ─────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoadingAuth(false);
      return;
    }
    let isMounted = true;

    // Safety net: if the first fetchApiData runs before the session is stable
    // (business ID can't be resolved), this fires once the ID is available.
    const unsub = onBusinessIdResolved(() => { if (isMounted && !loadedForUserRef.current) fetchApiData(); });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoadingAuth(false);
      if (session?.user && session.user.id !== loadedForUserRef.current) fetchApiData();
    }).catch(() => { if (isMounted) setIsLoadingAuth(false); });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      // Token refreshes fire this every hour; only (re)load data when the
      // signed-in person actually changes.
      const uid = session?.user?.id ?? null;
      if (uid && uid !== loadedForUserRef.current && (_event === "SIGNED_IN" || _event === "INITIAL_SESSION" || _event === "USER_UPDATED")) {
        fetchApiData();
      }
      if (!uid) loadedForUserRef.current = null;
    });

    return () => { isMounted = false; subscription.unsubscribe(); unsub(); };
  }, [fetchApiData]);

  const signInWithEmail = async (email: string, pass: string) => {
    if (!isSupabaseConfigured) return { error: { message: "Sign-in is not available right now." } };
    const waitMs = signInCooldownRemaining(email);
    if (waitMs > 0) {
      const secs = Math.ceil(waitMs / 1000);
      return { error: { code: "too_many_attempts", message: `Too many attempts. Please wait ${secs} second${secs === 1 ? "" : "s"} and try again.` } };
    }
    const res = await supabase.auth.signInWithPassword({ email, password: pass });
    if (!res.error && res.data.user) {
      clearSignInThrottle(email);
      setUser(res.data.user); setSession(res.data.session);
      setShowLandingPage(false); setActiveTab("dashboard");
      await fetchApiData();
    } else if (res.error) {
      recordSignInFailure(email);
    }
    return { error: res.error };
  };

  const signUpWithEmail = async (email: string, pass: string, businessName?: string, ownerName?: string) => {
    if (!isSupabaseConfigured) return { error: { message: "Sign-up is not available right now." } };
    const res = await supabase.auth.signUp({
      email, password: pass,
      options: {
        // full_name → Supabase user metadata (used as the account display name
        // and, on first load, to seed the new business's ownerName).
        // business_name is read by ensureBusinessId to create the workspace.
        data: {
          full_name: ownerName || businessName || "",
          business_name: businessName || "My Business",
        },
        emailRedirectTo: window.location.origin + "/auth/callback",
      },
    });
    if (!res.error && res.data.user && res.data.session) {
      // Session present → email confirmation is off; sign the user straight in.
      setUser(res.data.user); setSession(res.data.session);
      setShowLandingPage(false); setActiveTab("dashboard");
      await fetchApiData();
    }
    return { error: res.error, needsConfirmation: !res.error && !res.data.session };
  };

  const resendConfirmation = async (email: string) => {
    if (!isSupabaseConfigured) return { error: { message: "Sign-up is not available right now." } };
    const res = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: window.location.origin + "/auth/callback" } });
    return { error: res.error };
  };

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured) return;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth/callback" },
    });
  };

  const sendPasswordResetOtp = async (email: string) => {
    if (!isSupabaseConfigured) return { error: null };
    // Supabase emails a recovery link + a one-time code; we use the code (OTP).
    const res = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/auth/callback",
    });
    return { error: res.error };
  };

  const verifyRecoveryOtp = async (email: string, token: string) => {
    if (!isSupabaseConfigured) return { error: null };
    const res = await supabase.auth.verifyOtp({ email, token: token.trim(), type: "recovery" });
    if (!res.error && res.data.user) {
      setUser(res.data.user); setSession(res.data.session);
    }
    return { error: res.error };
  };

  const updatePassword = async (password: string) => {
    if (!isSupabaseConfigured) return { error: null };
    const res = await supabase.auth.updateUser({ password });
    if (!res.error && res.data.user) {
      setUser(res.data.user);
      setShowLandingPage(false); setActiveTab("dashboard");
      await fetchApiData();
    }
    return { error: res.error };
  };

  const signOut = async () => {
    // Clear the local session and UI state FIRST so sign-out feels instant on
    // the first click. The network cleanup (push-token revoke + Supabase
    // sign-out) runs in the background and must never block or be awaited —
    // awaiting the token revoke here was what made the button need a 2nd click.
    const tokenToRevoke = fcmTokenRef.current;
    fcmTokenRef.current = null;
    clearBusinessIdCache();
    setUser(null); setSession(null);
    setInvoices([]); setCustomers([]); setExpenses([]); setHome(null); setSetupError(null);
    setBusiness(initialBusinessProfile);
    clearAiChat();
    setShowLandingPage(true); setActiveTab("dashboard");
    void (async () => {
      setPushReady(false);
      // Only this browser: the phone keeps its notifications.
      try { if (tokenToRevoke) await raqimoApi.deleteNotificationToken(tokenToRevoke); } catch { /* ignore */ }
      try { if (isSupabaseConfigured) await supabase.auth.signOut(); } catch { /* ignore */ }
      try { window.location.assign(isConnectPath(window.location.pathname) ? "/auth" : language === "ar" ? "/ar" : "/en"); } catch { /* ignore */ }
    })();
  };

  const deleteAccount = async (): Promise<{ success: boolean; error?: string }> => {
    if (!isSupabaseConfigured) {
      // Demo/offline: nothing to delete server-side — just return to landing.
      await signOut();
      return { success: true };
    }
    const res = await raqimoApi.deleteAccount();
    if (!res.success) {
      return { success: false, error: res.error || "We couldn't delete your account. Please try again." };
    }
    // Account (and owned businesses) are gone. Clear the now-orphaned session
    // and land on the marketing page.
    await signOut();
    return { success: true };
  };

  // ── Web push (FCM) ────────────────────────────────────────────────────────
  const fcmTokenRef = useRef<string | null>(null);
  const enableWebPush = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const token = await getWebPushToken();
      if (!token) return { success: false, error: "Notifications are blocked or unsupported in this browser." };
      fcmTokenRef.current = token;
      const res = await raqimoApi.registerNotificationToken(token);
      setPushReady(res.success);
      return res.success ? { success: true } : { success: false, error: res.error };
    } catch (e) {
      return { success: false, error: (e as Error).message };
    }
  }, []);

  // On login, silently re-register the push token if permission is already granted.
  useEffect(() => {
    if (!user) return;
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      enableWebPush();
    }
  }, [user, enableWebPush]);

  const isGoogleLinked = Boolean(
    user?.identities?.some((i) => i.provider === "google")
  );

  const linkGoogle = async () => {
    if (!isSupabaseConfigured) return { error: null };
    // Requires "Manual linking" enabled for the Supabase project. Redirects to
    // Google and returns to /auth/callback, which completes the session.
    const res = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth/callback" },
    });
    return { error: res.error };
  };

  const unlinkGoogle = async () => {
    if (!isSupabaseConfigured) return { error: null };
    const google = user?.identities?.find((i) => i.provider === "google");
    if (!google) return { error: { message: "No Google account is linked." } };
    const res = await supabase.auth.unlinkIdentity(google);
    if (!res.error) {
      // Refresh the local user so the UI reflects the removed identity.
      const { data } = await supabase.auth.getUser();
      if (data.user) setUser(data.user);
    }
    return { error: res.error };
  };

  const updateBusinessProfile = async (updates: Partial<BusinessProfile>): Promise<{ success: boolean; error?: any }> => {
    // Optimistic local update
    setBusiness((prev) => ({
      ...prev,
      ...updates,
      bankDetails: { ...prev.bankDetails, ...(updates.bankDetails || {}) },
    }));

    const bizId = business.id || (await resolveBusinessId());
    if (!bizId) {
      return { success: false, error: "We couldn't reach your workspace to save. Please try again." };
    }

    const payload: Record<string, any> = {};
    if (updates.businessName !== undefined) payload.name = updates.businessName;
    if (updates.businessNameAr !== undefined) payload.nameAr = updates.businessNameAr;
    if (updates.ownerName !== undefined) payload.ownerName = updates.ownerName;
    if (updates.ownerNameAr !== undefined) payload.ownerNameAr = updates.ownerNameAr;
    if (updates.taxNumber !== undefined) payload.taxNumber = updates.taxNumber;
    if (updates.commercialRegister !== undefined) payload.commercialRegister = updates.commercialRegister;
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.email !== undefined) payload.email = updates.email;
    if (updates.address !== undefined) payload.address = updates.address;
    if (updates.receiptFooter !== undefined) payload.receiptFooter = updates.receiptFooter;
    if (updates.defaultCurrency !== undefined) payload.defaultCurrency = updates.defaultCurrency;
    if (updates.defaultVatRate !== undefined) payload.defaultVatRate = updates.defaultVatRate;
    if (updates.bankDetails) {
      const bd = updates.bankDetails;
      if (bd.bankName !== undefined) payload.bankName = bd.bankName;
      if (bd.accountNumber !== undefined) payload.bankAccountNumber = bd.accountNumber;
      if (bd.iban !== undefined) payload.bankIban = bd.iban;
      // Backend DTO field is `instapayHandle` (lowercase p) — a mismatch here was
      // the "Failed to save profile" 400 (forbidNonWhitelisted rejects it).
      if (bd.instaPayHandle !== undefined) payload.instapayHandle = bd.instaPayHandle;
      if (bd.vodafoneCashNumber !== undefined) payload.walletNumber = bd.vodafoneCashNumber;
    }

    const res = await raqimoApi.updateBusiness(bizId, payload);
    if (!res.success) {
      // Put the saved values back — the server did not accept the change.
      await reloadBusiness();
      return { success: false, error: res.error };
    }
    bump();
    return { success: true };
  };

  // ── Business logo (signed-upload flow, mirrors expense receipts) ─────────────
  const uploadBusinessLogo = async (file: File): Promise<{ success: boolean; error?: string }> => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) return { success: false, error: "Use a PNG, JPG or WEBP image." };
    if (file.size > 5 * 1024 * 1024) return { success: false, error: "Max logo size is 5MB." };
    const bizId = business.id || (await resolveBusinessId());
    if (!bizId) return { success: false, error: "We couldn't reach your workspace. Please try again." };
    try {
      const urlRes = await raqimoApi.getBusinessLogoUploadUrl(bizId, file.name, file.type, file.size);
      if (!urlRes.success || !urlRes.data) throw new Error(urlRes.error || "Upload init failed.");
      const { signedUrl, storagePath } = urlRes.data;
      if (signedUrl?.startsWith("http")) {
        const up = await fetch(signedUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
        if (!up.ok) throw new Error(`Upload failed (${up.status})`);
      }
      const done = await raqimoApi.completeBusinessLogoUpload(bizId, storagePath);
      if (!done.success) throw new Error(done.error || "Failed to save the logo.");
      setBusiness((prev) => ({ ...prev, logoUrl: done.data?.logoUrl || prev.logoUrl }));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Logo upload failed." };
    }
  };

  const removeBusinessLogo = async (): Promise<{ success: boolean; error?: string }> => {
    const bizId = business.id || (await resolveBusinessId());
    if (!bizId) return { success: false, error: "We couldn't reach your workspace." };
    const res = await raqimoApi.deleteBusinessLogo(bizId).catch(() => ({ success: false, error: "Network error." }));
    if (res.success) setBusiness((prev) => ({ ...prev, logoUrl: "" }));
    return { success: res.success, error: (res as any).error };
  };

  // ── Invoice actions ───────────────────────────────────────────────────────────
  const addInvoice = async (input: NewInvoiceInput): Promise<ActionResult<Invoice>> => {
    const res = await raqimoApi.createInvoice({
      customerId: input.customerId || undefined,
      issueDate: input.issueDate,
      dueDate: input.dueDate || undefined,
      currency: input.currency,
      discountAmount: input.discount || 0,
      vatRate: input.vatRate,
      notes: input.notes || undefined,
      status: input.status,
      items: input.items.map((it) => ({
        description: it.name.trim(),
        quantity: it.quantity,
        unitPrice: it.price,
        ...(it.productId ? { productId: it.productId } : {}),
        // Private cost — powers product margins, never shown to the customer.
        ...(it.costPrice != null && it.costPrice > 0 ? { costPrice: it.costPrice } : {}),
      })),
    } as any);
    if (!res.success || !res.data) return fail(res, "The invoice was not saved.");
    const created = mapApiInvoice(res.data);
    await afterWrite();
    return { ok: true, data: created };
  };

  const refreshInvoice = async (id: string): Promise<Invoice | null> => {
    const res = await raqimoApi.getInvoiceById(id);
    if (!res.success || !res.data) return null;
    const fresh = mapApiInvoice(res.data);
    setInvoices((prev) => prev.map((i) => (i.id === id ? fresh : i)));
    return fresh;
  };

  const sendInvoice = async (id: string): Promise<ActionResult<{ url: string }>> => {
    const res = await raqimoApi.sendInvoice(id);
    if (!res.success || !res.data) return fail(res, "The invoice was not sent.");
    await afterWrite();
    return { ok: true, data: { url: res.data.url } };
  };

  const recordPayment = async (invoiceId: string, input: PaymentInput): Promise<ActionResult<Invoice>> => {
    const res = await raqimoApi.payInvoice(invoiceId, {
      amount: input.amount,
      method: input.method,
      paidAt: input.paidAt,
      reference: input.reference || undefined,
      remainderDueDate: input.remainderDueDate || undefined,
      ...(input.moneyAccountId ? { moneyAccountId: input.moneyAccountId } : {}),
    });
    if (!res.success) return fail(res, "The payment was not recorded.");
    await afterWrite();
    const fresh = await refreshInvoice(invoiceId);
    if (fresh?.status === "paid" && !prefersReducedMotion()) {
      void import("canvas-confetti").then(({ default: confetti }) => confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } })).catch(() => undefined);
    }
    return fresh ? { ok: true, data: fresh } : { ok: false, error: "Payment saved — refresh to see the latest status." };
  };

  const deletePayment = async (paymentId: string, invoiceId?: string | null): Promise<ActionResult> => {
    const res = await raqimoApi.deletePayment(paymentId);
    if (!res.success) return fail(res, "The payment was not removed.");
    await afterWrite();
    if (invoiceId) await refreshInvoice(invoiceId);
    return { ok: true, data: undefined };
  };

  const voidInvoice = async (id: string): Promise<ActionResult> => {
    const res = await raqimoApi.deleteInvoice(id);
    if (!res.success) return fail(res, "The invoice was not voided.");
    await afterWrite();
    return { ok: true, data: undefined };
  };

  // ── Expense actions ───────────────────────────────────────────────────────────
  const addExpense = async (input: NewExpenseInput): Promise<ActionResult<Expense>> => {
    const res = await raqimoApi.createExpense({
      description: input.title?.trim() || undefined,
      amount: input.amount,
      category: input.category.trim() || "Other",
      spentAt: input.date,
      currency: input.currency,
      ...(input.vatAmount !== undefined ? { vatAmount: input.vatAmount } : {}),
      ...(input.paidFrom !== undefined ? { paidFrom: input.paidFrom } : {}),
      ...(input.supplierId ? { supplierId: input.supplierId } : {}), ...(input.moneyAccountId ? { moneyAccountId: input.moneyAccountId } : {}), ...(input.costCenterId ? { costCenterId: input.costCenterId } : {}),
    });
    if (!res.success || !res.data) return fail(res, "The expense was not saved.");
    await afterWrite();
    return { ok: true, data: mapApiExpense(res.data) };
  };

  const updateExpense = async (id: string, input: Partial<NewExpenseInput>): Promise<ActionResult<Expense>> => {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.description = input.title;
    if (input.amount !== undefined) patch.amount = input.amount;
    if (input.category !== undefined) patch.category = input.category;
    if (input.date !== undefined) patch.spentAt = input.date;
    if (input.vatAmount !== undefined) patch.vatAmount = input.vatAmount;
    if (input.paidFrom !== undefined) patch.paidFrom = input.paidFrom;
    if (input.paidOn !== undefined) patch.paidOn = input.paidOn;
    for (const k of ["supplierId", "moneyAccountId", "costCenterId"] as const) if (input[k] !== undefined) patch[k] = input[k];
    const res = await raqimoApi.updateExpense(id, patch);
    if (!res.success || !res.data) return fail(res, "The expense was not updated.");
    await afterWrite();
    return { ok: true, data: mapApiExpense(res.data) };
  };

  const deleteExpense = async (id: string): Promise<ActionResult> => {
    const res = await raqimoApi.deleteExpense(id);
    if (!res.success) return fail(res, "The expense was not deleted.");
    await afterWrite();
    return { ok: true, data: undefined };
  };

  const uploadExpenseReceipt = async (expenseId: string, file: File): Promise<{ success: boolean; storagePath?: string; error?: string }> => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];
    if (!allowed.includes(file.type)) return { success: false, error: "Use a photo (JPG, PNG, WEBP, HEIC) or a PDF." };
    if (file.size > 8 * 1024 * 1024) return { success: false, error: "The file must be 8 MB or smaller." };
    const urlRes = await raqimoApi.getExpenseReceiptUploadUrl(expenseId, file.name, file.type, file.size);
    if (!urlRes.success || !urlRes.data) return { success: false, error: urlRes.error || "The upload could not start." };
    const { signedUrl, storagePath } = urlRes.data;
    try {
      const up = await fetch(signedUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!up.ok) return { success: false, error: "The upload did not finish. Please try again." };
    } catch {
      return { success: false, error: "The upload did not finish. Check your connection and try again." };
    }
    const done = await raqimoApi.completeExpenseReceiptUpload(expenseId, storagePath);
    if (!done.success) return { success: false, error: done.error || "The receipt was not attached." };
    setExpenses((prev) => prev.map((e) => (e.id === expenseId ? { ...e, receiptStoragePath: storagePath, hasReceipt: true } : e)));
    bump();
    return { success: true, storagePath };
  };

  const getExpenseReceiptUrl = async (expenseId: string): Promise<string | null> => {
    const res = await raqimoApi.getExpenseReceiptUrl(expenseId);
    return res.success && res.data?.signedUrl ? res.data.signedUrl : null;
  };

  const deleteExpenseReceipt = async (expenseId: string): Promise<boolean> => {
    const res = await raqimoApi.deleteExpenseReceipt(expenseId);
    if (res.success) {
      setExpenses((prev) => prev.map((e) => (e.id === expenseId ? { ...e, receiptStoragePath: undefined, hasReceipt: false } : e)));
      bump();
    }
    return res.success;
  };

  // ── Customer actions ──────────────────────────────────────────────────────────
  const addCustomer = async (input: NewCustomerInput): Promise<ActionResult<Customer>> => {
    const body: Record<string, string> = { name: input.name.trim() };
    if (input.nameAr?.trim()) body.nameAr = input.nameAr.trim();
    if (input.phone?.trim()) body.phone = input.phone.trim();
    if (input.email?.trim()) body.email = input.email.trim();
    if (input.company?.trim()) body.company = input.company.trim();
    if (input.address?.trim()) body.address = input.address.trim();
    const res = await raqimoApi.createCustomer(body as any);
    if (!res.success || !res.data) return fail(res, "The customer was not saved.");
    const created = mapApiCustomer(res.data);
    setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    bump();
    return { ok: true, data: created };
  };

  const updateCustomer = async (id: string, input: Partial<NewCustomerInput>): Promise<ActionResult<Customer>> => {
    const res = await raqimoApi.updateCustomer(id, input);
    if (!res.success || !res.data) return fail(res, "The customer was not updated.");
    await afterWrite();
    return { ok: true, data: mapApiCustomer(res.data) };
  };

  /** Deletes a customer with no invoices (the backend refuses otherwise so the
   *  invoice history stays auditable). */
  const removeCustomer = async (id: string): Promise<ActionResult<null>> => {
    const res = await raqimoApi.archiveCustomer(id);
    if (!res.success) return fail(res, "The customer was not deleted.");
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    bump();
    return { ok: true, data: null };
  };

  // ── AI ────────────────────────────────────────────────────────────────────────
  const updateAiMessage = (id: string, patch: Partial<AiChatMessage>) =>
    setAiMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const sendAiMessage = async (userPrompt: string, isVoice: boolean = false) => {
    const question = userPrompt.trim();
    if (!question || isAiThinking) return;
    setAiMessages((prev) => [
      ...prev,
      { id: `msg-${Date.now()}`, role: "user", content: question, timestamp: nowTime(), isVoiceInput: isVoice },
    ]);
    setIsAiThinking(true);
    try {
      const res = await raqimoApi.sendAiMessage({ question, conversationId: aiConversationId });
      if (!res.success || !res.data) {
        const isAr = /[؀-ۿ]/.test(question) || language === "ar";
        const content =
          res.code === "ai_daily_limit" || res.code === "too_many_requests" ? (res.error as string)
          : res.status === 503 ? (isAr ? "رقيمو AI غير متاح الآن. يمكنك متابعة عملك من الشاشات العادية، وحاول لاحقًا." : "Raqimo AI isn't available right now. Everything else in Raqimo works — please try again later.")
          : (isAr ? "لم أتمكن من الرد. حاول مرة أخرى." : "I couldn't answer that. Please try again.");
        setAiMessages((prev) => [...prev, { id: `ai-err-${Date.now()}`, role: "assistant", content, timestamp: nowTime(), isError: true } as AiChatMessage]);
        return;
      }
      const d = res.data;
      if (d.conversationId) setAiConversationId(d.conversationId);
      if (d.type === "proposal" && Array.isArray(d.proposals) && d.proposals.length) {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: "assistant",
            content: d.message || "",
            timestamp: nowTime(),
            action: d.proposals[0].tool,
            actionData: { proposals: d.proposals },
            actionStatus: "pending",
          },
        ]);
      } else {
        setAiMessages((prev) => [
          ...prev,
          { id: `ai-${Date.now()}`, role: "assistant", content: d.answer || "", timestamp: nowTime(), action: "none" },
        ]);
      }
    } finally {
      setIsAiThinking(false);
    }
  };

  const proposalStates = (msg: AiChatMessage | undefined) => (msg?.actionData?.states ?? {}) as Record<string, any>;

  const executeAiAction = async (messageId: string, proposalId: string) => {
    const msg = aiMessages.find((m) => m.id === messageId);
    updateAiMessage(messageId, { actionData: { ...msg?.actionData, states: { ...proposalStates(msg), [proposalId]: { status: "working" } } } });
    const res = await raqimoApi.confirmAiProposal(proposalId);
    setAiMessages((prev) => prev.map((m) => {
      if (m.id !== messageId) return m;
      const states = { ...proposalStates(m), [proposalId]: res.success ? { status: "done", result: res.data?.result } : { status: "failed", error: res.error } };
      const all = (m.actionData?.proposals ?? []).every((p: any) => ["done", "rejected"].includes(states[p.id]?.status));
      return { ...m, actionData: { ...m.actionData, states }, actionStatus: all ? "executed" : m.actionStatus };
    }));
    if (res.success) await afterWrite();
  };

  const rejectAiAction = async (messageId: string, proposalId: string) => {
    const res = await raqimoApi.rejectAiProposal(proposalId);
    setAiMessages((prev) => prev.map((m) => {
      if (m.id !== messageId) return m;
      const states = { ...proposalStates(m), [proposalId]: res.success ? { status: "rejected" } : { status: "failed", error: res.error } };
      const all = (m.actionData?.proposals ?? []).every((p: any) => ["done", "rejected"].includes(states[p.id]?.status));
      return { ...m, actionData: { ...m.actionData, states }, actionStatus: all ? "dismissed" : m.actionStatus };
    }));
  };

  return (
    <AppContext.Provider
      value={{
        language, setLanguage, isDark, setIsDark, currency,
        activeTab, setActiveTab,
        showLandingPage, setShowLandingPage,
        user, session, isSupabaseOnline, isLoadingAuth, isDataLoading,
        dataError, setupError, retryDataLoad: () => { loadedForUserRef.current = null; fetchApiData(); },
        signInWithEmail, signUpWithEmail, resendConfirmation, signInWithGoogle,
        sendPasswordResetOtp, verifyRecoveryOtp, updatePassword, signOut, deleteAccount,
        enableWebPush,
        googleAuthEnabled, isGoogleLinked, linkGoogle, unlinkGoogle,
        updateBusinessProfile, uploadBusinessLogo, removeBusinessLogo,
        business, viewer, invoices, expenses, customers, listTotals, dataVersion,
        refreshData: afterWrite,
        home, homeLoading, homeError, homePeriod, setHomePeriod,
        addInvoice, sendInvoice, recordPayment, deletePayment, voidInvoice, refreshInvoice,
        addExpense, updateExpense, deleteExpense, uploadExpenseReceipt, getExpenseReceiptUrl, deleteExpenseReceipt,
        addCustomer, updateCustomer, removeCustomer,
        notifications, notificationsLoaded, unreadNotificationsCount,
        reloadNotifications, markNotificationAsRead, markAllNotificationsAsRead,
        aiMessages, aiSessions, currentSessionId, isAiThinking,
        sendAiMessage, executeAiAction, rejectAiAction, clearAiChat,
        createNewAiSession, switchAiSession, deleteAiSession,
        quickActionOpen, setQuickActionOpen,
        shareModalInvoice, setShareModalInvoice,
        publicPreviewInvoice, setPublicPreviewInvoice,
        detailInvoiceId, setDetailInvoiceId,
        isSubscriptionModalOpen, setIsSubscriptionModalOpen,
        isReceiptScanModalOpen, setIsReceiptScanModalOpen,
        isPaymobModalOpen, setIsPaymobModalOpen,
        draftInvoicePreFill, setDraftInvoicePreFill,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within an AppProvider");
  return context;
};
