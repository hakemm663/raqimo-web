import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import confetti from "canvas-confetti";
import { User, Session } from "@supabase/supabase-js";
import {
  AiChatMessage,
  AiChatSession,
  AppNotification,
  BusinessProfile,
  CurrencyCode,
  Customer,
  Expense,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
} from "../types";
import { initialBusinessProfile, samplePhoneContacts } from "../data/initialData";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { raqimoApi, resolveBusinessId, ensureBusinessId, setActiveBusinessId, clearBusinessIdCache, onBusinessIdResolved } from "../lib/api";
import { parseAccountingPrompt } from "../utils/formatters";
import { fetchAuthProviders } from "../lib/authSettings";
import { getWebPushToken } from "../lib/firebase";

export type NavTab =
  | "dashboard"
  | "invoices"
  | "expenses"
  | "create"
  | "insights"
  | "customers"
  | "products"
  | "ai"
  | "notifications"
  | "settings";
export type DeviceFrameType = "iphone" | "android" | "tablet" | "fullscreen";

interface AppContextType {
  language: "en" | "ar";
  setLanguage: (lang: "en" | "ar") => void;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  currency: CurrencyCode;
  setCurrency: (cur: CurrencyCode) => void;
  deviceFrame: DeviceFrameType;
  setDeviceFrame: (frame: DeviceFrameType) => void;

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
  retryDataLoad: () => void;
  demoMode: boolean;
  setDemoMode: (demo: boolean) => void;
  signInWithEmail: (email: string, pass: string) => Promise<{ error: any }>;
  signUpWithEmail: (email: string, pass: string, businessName?: string, ownerName?: string) => Promise<{ error: any }>;
  signInWithGoogle: () => Promise<void>;
  /** Send a password-reset email carrying a one-time code (email OTP flow). */
  sendPasswordResetOtp: (email: string) => Promise<{ error: any }>;
  /** Verify the 6-digit recovery code the user received by email. */
  verifyRecoveryOtp: (email: string, token: string) => Promise<{ error: any }>;
  /** Set a new password for the currently-recovered session. */
  updatePassword: (password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  /** Permanently delete the account (DELETE /me), then sign out to the landing page. */
  deleteAccount: () => Promise<{ success: boolean; error?: string }>;
  /** Request notification permission and register this browser for web push. */
  enableWebPush: () => Promise<{ success: boolean; error?: string }>;
  /** Whether the Google provider is enabled on the Supabase project (so the UI
   *  only offers Google sign-in / linking when it actually works). */
  googleAuthEnabled: boolean;
  /** Whether the signed-in user has a Google identity linked. */
  isGoogleLinked: boolean;
  /** Start linking a Google identity to the current account (redirects out). */
  linkGoogle: () => Promise<{ error: any }>;
  /** Unlink the Google identity from the current account. */
  unlinkGoogle: () => Promise<{ error: any }>;
  setSubscriptionTier: (tier: "free" | "pro" | "business") => Promise<void>;
  updateBusinessProfile: (updates: Partial<BusinessProfile>) => Promise<{ success: boolean; error?: any }>;
  uploadBusinessLogo: (file: File) => Promise<{ success: boolean; error?: string }>;
  removeBusinessLogo: () => Promise<{ success: boolean; error?: string }>;

  business: BusinessProfile;
  setBusiness: React.Dispatch<React.SetStateAction<BusinessProfile>>;
  invoices: Invoice[];
  expenses: Expense[];
  customers: Customer[];
  phoneContacts: Customer[];

  refreshData: () => Promise<void>;

  addInvoice: (invoice: Omit<Invoice, "id" | "invoiceNumber" | "publicShareToken">) => Promise<Invoice>;
  updateInvoiceStatus: (id: string, status: InvoiceStatus, paymentMethod?: string) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  addExpense: (expense: Omit<Expense, "id">) => Promise<Expense>;
  deleteExpense: (id: string) => Promise<void>;
  uploadExpenseReceipt: (expenseId: string, file: File) => Promise<{ success: boolean; storagePath?: string; signedUrl?: string; error?: string }>;
  getExpenseReceiptUrl: (expenseId: string) => Promise<string | null>;
  deleteExpenseReceipt: (expenseId: string) => Promise<boolean>;
  addCustomer: (customer: Omit<Customer, "id" | "code" | "createdAt" | "totalInvoiced" | "outstandingBalance">) => Promise<Customer>;
  importContacts: (selectedIds: string[]) => Promise<void>;

  netProfit: number;
  totalRevenue: number;
  totalCollected: number;
  totalExpenses: number;
  totalOutstanding: number;
  collectionRate: number;
  avgDaysToGetPaid: number;

  notifications: AppNotification[];
  unreadNotificationsCount: number;
  addNotification: (notif: Omit<AppNotification, "id" | "timestamp" | "isRead">) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;

  aiMessages: AiChatMessage[];
  aiSessions: AiChatSession[];
  currentSessionId: string;
  isAiThinking: boolean;
  sendAiMessage: (message: string, isVoice?: boolean) => Promise<void>;
  executeAiAction: (action: string, actionData: any) => Promise<void>;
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
  architectureModalOpen: boolean;
  setArchitectureModalOpen: (open: boolean) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isSubscriptionModalOpen: boolean;
  setIsSubscriptionModalOpen: (open: boolean) => void;
  isReceiptScanModalOpen: boolean;
  setIsReceiptScanModalOpen: (open: boolean) => void;
  isPaymobModalOpen: boolean;
  setIsPaymobModalOpen: (open: boolean) => void;

  simulateRealTimePayment: (invoiceId: string) => void;

  draftInvoicePreFill: Partial<Invoice> | null;
  setDraftInvoicePreFill: (data: Partial<Invoice> | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// ── Field mappers ─────────────────────────────────────────────────────────────
// Backend returns snake_case DB columns. These normalize to the app's types.

function mapApiCustomer(c: any): Customer {
  return {
    id: c.id,
    code: c.code || `CUST-${c.id.substring(0, 4).toUpperCase()}`,
    name: c.name || "Unnamed Customer",
    nameAr: c.name_ar || c.nameAr || undefined,
    phone: c.phone || "",
    email: c.email || undefined,
    company: c.company || undefined,
    address: c.address || undefined,
    totalInvoiced: Number(c.total_invoiced ?? c.totalInvoiced ?? 0),
    outstandingBalance: Number(c.outstanding_balance ?? c.outstandingBalance ?? 0),
    currency: (c.currency || "EGP") as CurrencyCode,
    avatarColor: "bg-emerald-600",
    createdAt: (c.created_at || c.createdAt || new Date().toISOString()).split("T")[0],
  };
}

function mapApiInvoice(inv: any): Invoice {
  const items: InvoiceItem[] = (inv.items || inv.invoice_items || []).map((it: any) => ({
    id: it.id || `it-${Math.random().toString(36).substring(2, 7)}`,
    name: it.description || it.name || "Item",
    quantity: Number(it.quantity || 1),
    price: Number(it.unit_price ?? it.unitPrice ?? it.price ?? 0),
  }));

  const rawStatus = (inv.status || "").toLowerCase();
  let status: InvoiceStatus = "outstanding";
  if (rawStatus === "paid") status = "paid";
  else if (rawStatus === "overdue") status = "overdue";
  else if (rawStatus === "draft") status = "draft";
  else if (rawStatus === "void") status = "draft";
  // sent / partial / outstanding → outstanding

  const customer = inv.customer || {};
  return {
    id: inv.id,
    invoiceNumber: inv.invoice_number || inv.invoiceNumber || `INV-${inv.id?.substring(0, 6).toUpperCase()}`,
    customerId: inv.customer_id || inv.customerId || customer.id || "",
    customerName: customer.name || inv.customer_name || inv.customerName || "Client",
    customerPhone: customer.phone || inv.customer_phone || inv.customerPhone || "",
    customerEmail: customer.email || inv.customer_email || inv.customerEmail || undefined,
    issueDate: (inv.issue_date || inv.issueDate || inv.created_at || "").split("T")[0] || new Date().toISOString().split("T")[0],
    dueDate: (inv.due_date || inv.dueDate || inv.due_at || "").split("T")[0] || new Date(Date.now() + 15 * 86400000).toISOString().split("T")[0],
    items: items.length > 0 ? items : [{ id: "it-1", name: "Services", quantity: 1, price: Number(inv.total || 0) }],
    subtotal: Number(inv.subtotal ?? inv.total ?? 0),
    discount: Number(inv.discount_amount ?? inv.discount ?? 0),
    vatRate: Number(inv.vat_rate ?? inv.vatRate ?? inv.tax_rate ?? 14),
    vatAmount: Number(inv.vat_amount ?? inv.vatAmount ?? inv.tax ?? 0),
    total: Number(inv.total ?? 0),
    currency: (inv.currency || "EGP") as CurrencyCode,
    status,
    notes: inv.notes || "",
    paymentTerms: inv.payment_terms || inv.paymentTerms || "Due in 15 days",
    paidAt: inv.paid_at || inv.paidAt || undefined,
    paymentMethod: (inv.payment_method || inv.paymentMethod || "InstaPay") as any,
    publicShareToken: inv.public_share_token || inv.publicShareToken || inv.share_token || inv.id,
  };
}

function mapApiExpense(e: any): Expense {
  return {
    id: e.id,
    title: e.description || e.title || e.category || "Expense",
    amount: Number(e.amount || 0),
    category: (e.category || "Purchases") as any,
    date: (e.spent_at || e.expense_date || e.expenseDate || e.created_at || "").split("T")[0] || new Date().toISOString().split("T")[0],
    currency: (e.currency || "EGP") as CurrencyCode,
    notes: e.notes || e.description || "",
    receiptUrl: e.receipt_url || e.receiptUrl || undefined,
    receiptStoragePath: e.receipt_storage_path || e.receiptStoragePath || undefined,
    paymentMethod: e.payment_method || e.paymentMethod || "Cash",
  };
}

function mapApiNotification(n: any): AppNotification {
  return {
    id: n.id,
    title: n.title_en || n.title || "",
    titleAr: n.title_ar || n.title_en || "",
    message: n.body_en || n.body || "",
    messageAr: n.body_ar || n.body_en || "",
    type: (n.type || "system") as any,
    timestamp: (n.created_at || new Date().toISOString()),
    isRead: !!n.read_at,
    relatedId: n.data?.invoiceId || n.data?.invoice_id || undefined,
  };
}

// ── Provider ──────────────────────────────────────────────────────────────────

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem("raqimo_theme") !== "light"; // default dark
    } catch {
      return true;
    }
  });
  const [currency, setCurrency] = useState<CurrencyCode>("EGP");
  const [deviceFrame, setDeviceFrame] = useState<DeviceFrameType>("iphone");
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [showLandingPage, setShowLandingPage] = useState<boolean>(true);

  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [isDataLoading, setIsDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<boolean>(false);
  const [isSupabaseOnline] = useState<boolean>(isSupabaseConfigured);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [googleAuthEnabled, setGoogleAuthEnabled] = useState<boolean>(false);

  const [business, setBusiness] = useState<BusinessProfile>(initialBusinessProfile);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [phoneContacts] = useState<Customer[]>(samplePhoneContacts);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;

  const addNotification = (notif: Omit<AppNotification, "id" | "timestamp" | "isRead">) => {
    setNotifications((prev) => [{ ...notif, id: `notif-${Date.now()}`, timestamp: "Just now", isRead: false }, ...prev]);
  };
  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    // Persist for real (backend) notifications; skip purely-local optimistic ones.
    if (!id.startsWith("notif-")) raqimoApi.markNotificationRead(id).catch(() => {});
  };
  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    raqimoApi.markAllNotificationsRead().catch(() => {});
  };
  const clearAllNotifications = () => setNotifications([]);

  // Load the persisted notification feed from the backend (single source of
  // truth for both the header bell and the Notifications page).
  const loadNotifications = useCallback(async () => {
    const res = await raqimoApi.listNotifications();
    if (!res.success || !res.data) return;
    const arr: any[] = Array.isArray(res.data) ? res.data : (res.data as any).data || [];
    setNotifications(arr.map(mapApiNotification));
  }, []);

  // Modals
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [shareModalInvoice, setShareModalInvoice] = useState<Invoice | null>(null);
  const [publicPreviewInvoice, setPublicPreviewInvoice] = useState<Invoice | null>(null);
  const [architectureModalOpen, setArchitectureModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isReceiptScanModalOpen, setIsReceiptScanModalOpen] = useState(false);
  const [isPaymobModalOpen, setIsPaymobModalOpen] = useState(false);
  const [draftInvoicePreFill, setDraftInvoicePreFill] = useState<Partial<Invoice> | null>(null);

  // AI chat (UI state; backend manages conversation persistence via conversationId)
  const [aiConversationId, setAiConversationId] = useState<string | undefined>(undefined);
  const [currentSessionId, setCurrentSessionId] = useState<string>("session-1");
  const [aiSessions, setAiSessions] = useState<AiChatSession[]>([
    {
      id: "session-1",
      title: "AI Accountant",
      titleAr: "المحاسب الذكي",
      createdAt: new Date().toISOString().split("T")[0],
      updatedAt: new Date().toISOString().split("T")[0],
      messagesCount: 1,
    },
  ]);
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([
    {
      id: "welcome-ai",
      role: "assistant",
      content: "Hello! 👋 I am Raqimo AI, your dedicated accountant agent. I can create invoices, record expenses, and analyze your cash flow. What would you like to do?",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      action: "none",
    },
  ]);
  const [isAiThinking, setIsAiThinking] = useState(false);

  const createNewAiSession = () => {
    const newId = `session-${Date.now()}`;
    setAiSessions((prev) => [
      {
        id: newId,
        title: `Session #${prev.length + 1}`,
        titleAr: `جلسة #${prev.length + 1}`,
        createdAt: new Date().toISOString().split("T")[0],
        updatedAt: new Date().toISOString().split("T")[0],
        messagesCount: 1,
      },
      ...prev,
    ]);
    setCurrentSessionId(newId);
    setAiConversationId(undefined); // start fresh conversation with backend
    setAiMessages([
      {
        id: `welcome-${newId}`,
        role: "assistant",
        content: language === "ar"
          ? "بدأنا جلسة جديدة! أنا جاهز لتنفيذ أي عملية محاسبية."
          : "New session started. Ready to create invoices, log expenses, or answer financial questions.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        action: "none",
      },
    ]);
  };

  const switchAiSession = (sessionId: string) => setCurrentSessionId(sessionId);

  const deleteAiSession = (sessionId: string) => {
    if (aiSessions.length <= 1) return;
    setAiSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (currentSessionId === sessionId) {
      const remaining = aiSessions.filter((s) => s.id !== sessionId);
      if (remaining.length > 0) setCurrentSessionId(remaining[0].id);
    }
  };

  useEffect(() => {
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language]);

  // Apply and persist the light/dark theme. The default is dark; light is opt-in
  // and drives a semantic override layer in index.css via [data-theme="light"].
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    try {
      localStorage.setItem("raqimo_theme", isDark ? "dark" : "light");
    } catch { /* storage unavailable — fall back to dark visuals */ }
  }, [isDark]);

  // ── Data fetch from REST API ─────────────────────────────────────────────────
  const fetchApiData = useCallback(async () => {
    setIsDataLoading(true);
    try {
      // 1. Bootstrap the account. Preferred call is GET /me (profile + the
      //    businesses the user belongs to). Older deployed backends have no
      //    /me and return 404 — in that case fall back to GET /businesses
      //    (+ create-if-missing) so this keeps working during the rollout.
      const { data: sessionData } = await supabase.auth.getSession();
      const meta = (sessionData.session?.user?.user_metadata ?? {}) as Record<string, any>;
      const fallbackName =
        meta.business_name || meta.full_name || sessionData.session?.user?.email?.split("@")[0];

      let bizId: string | null = null;
      const meRes = await raqimoApi.getMe();
      if (meRes.success && meRes.data) {
        const first = (meRes.data.businesses || [])[0];
        if (first?.id) {
          bizId = first.id;
          setActiveBusinessId(bizId);
        }
      }
      // /me missing (404) or the account has no business yet → resolve/create.
      if (!bizId) {
        const ensured = await ensureBusinessId({ name: fallbackName, ownerName: meta.full_name || undefined });
        bizId = ensured.id;
        if (!bizId) {
          console.warn(`[AppContext] fetchApiData: no business ID — data fetch aborted. ${ensured.error || meRes.error || ""}`);
          setDataError(true);
          return;
        }
      }

      const bizRes = await raqimoApi.getBusiness(bizId);
      if (bizRes.success && bizRes.data) {
        setDataError(false);
        const b = bizRes.data;
        setBusiness({
          id: b.id,
          logoUrl: b.logo_url || b.logoUrl || "",
          businessName: b.name || b.businessName || "My Business",
          businessNameAr: b.name_ar || b.nameAr || "مؤسستي",
          ownerName: b.owner_name || b.ownerName || "Owner",
          ownerNameAr: b.owner_name_ar || b.ownerNameAr || "صاحب العمل",
          taxNumber: b.tax_number || b.taxNumber || "",
          commercialRegister: b.commercial_register || b.commercialRegister || "",
          phone: b.phone || "",
          email: b.email || "",
          address: b.address || "",
          defaultCurrency: (b.default_currency || b.defaultCurrency || "EGP") as CurrencyCode,
          defaultVatRate: b.default_vat_rate ?? b.defaultVatRate ?? 14,
          subscriptionTier: (b.subscription_tier || b.subscriptionTier || "free") as any,
          bankDetails: {
            bankName: b.bank_name || b.bankDetails?.bankName || "",
            accountNumber: b.bank_account_number || b.bankDetails?.accountNumber || "",
            iban: b.bank_iban || b.iban || b.bankDetails?.iban || "",
            instaPayHandle: b.instapay_handle || b.bankDetails?.instaPayHandle || "",
            vodafoneCashNumber: b.wallet_number || b.vodafoneCashNumber || b.bankDetails?.vodafoneCashNumber || "",
          },
        });
        const cur = b.default_currency || b.defaultCurrency;
        if (cur) setCurrency(cur as CurrencyCode);
      } else {
        console.warn('[AppContext] getBusiness failed:', bizRes.error);
      }

      // 2. Customers
      const custRes = await raqimoApi.listCustomers({ limit: 100 });
      if (custRes.success && custRes.data != null) {
        const list: any[] = Array.isArray(custRes.data) ? custRes.data : custRes.data.items || [];
        setCustomers(list.map(mapApiCustomer));
        console.log(`[AppContext] customers loaded: ${list.length}`);
      } else {
        console.warn('[AppContext] listCustomers failed:', custRes.error);
      }

      // 3. Invoices
      const invRes = await raqimoApi.listInvoices({ limit: 100 });
      if (invRes.success && invRes.data != null) {
        const list: any[] = Array.isArray(invRes.data) ? invRes.data : invRes.data.items || [];
        // Deleting an invoice voids it on the backend (records are kept for audit,
        // never hard-deleted). Voided invoices are hidden from the app's lists so
        // "delete" behaves as the user expects — gone, and staying gone.
        const visible = list.filter((i) => (i.status || "").toLowerCase() !== "void");
        setInvoices(visible.map(mapApiInvoice));
        console.log(`[AppContext] invoices loaded: ${visible.length} (of ${list.length})`);
      } else {
        console.warn('[AppContext] listInvoices failed:', invRes.error);
      }

      // 4. Expenses
      const expRes = await raqimoApi.listExpenses({ limit: 100 });
      if (expRes.success && expRes.data != null) {
        const list: any[] = Array.isArray(expRes.data) ? expRes.data : expRes.data.items || [];
        setExpenses(list.map(mapApiExpense));
        console.log(`[AppContext] expenses loaded: ${list.length}`);
      } else {
        console.warn('[AppContext] listExpenses failed:', expRes.error);
      }
    } catch (err) {
      console.error("[AppContext] fetchApiData error:", err);
    } finally {
      setIsDataLoading(false);
    }
  }, []);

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
    const unsub = onBusinessIdResolved(() => { if (isMounted) fetchApiData(); });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoadingAuth(false);
      if (session?.user) fetchApiData();
    }).catch(() => { if (isMounted) setIsLoadingAuth(false); });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchApiData();
    });

    return () => { isMounted = false; subscription.unsubscribe(); unsub(); };
  }, [fetchApiData]);

  const signInWithEmail = async (email: string, pass: string) => {
    if (!isSupabaseConfigured) {
      setDemoMode(true); setShowLandingPage(false); setActiveTab("dashboard");
      return { error: null };
    }
    const res = await supabase.auth.signInWithPassword({ email, password: pass });
    if (!res.error && res.data.user) {
      setUser(res.data.user); setSession(res.data.session);
      setDemoMode(false); setShowLandingPage(false); setActiveTab("dashboard");
      await fetchApiData();
    }
    return { error: res.error };
  };

  const signUpWithEmail = async (email: string, pass: string, businessName?: string, ownerName?: string) => {
    if (!isSupabaseConfigured) {
      setDemoMode(true); setShowLandingPage(false); setActiveTab("dashboard");
      return { error: null };
    }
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
      setDemoMode(false); setShowLandingPage(false); setActiveTab("dashboard");
      await fetchApiData();
    }
    return { error: res.error };
  };

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured) {
      setDemoMode(true); setShowLandingPage(false); setActiveTab("dashboard");
      return;
    }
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
      setDemoMode(false); setShowLandingPage(false); setActiveTab("dashboard");
      await fetchApiData();
    }
    return { error: res.error };
  };

  const signOut = async () => {
    // Best-effort: de-register this device's push token before the token is
    // cleared. Never let a failure here block sign-out.
    try { await raqimoApi.deleteNotificationToken(fcmTokenRef.current || undefined); } catch { /* ignore */ }
    fcmTokenRef.current = null;
    if (isSupabaseConfigured) await supabase.auth.signOut();
    clearBusinessIdCache();
    setUser(null); setSession(null);
    setInvoices([]); setCustomers([]); setExpenses([]);
    setBusiness(initialBusinessProfile);
    setDemoMode(false); setShowLandingPage(true); setActiveTab("dashboard");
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

  // Load + live-subscribe the persisted notification feed (bell + page share it).
  useEffect(() => {
    if (!user) { setNotifications([]); return; }
    loadNotifications();
    const channel = supabase
      .channel(`notif-app-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => setNotifications((prev) => [mapApiNotification(payload.new), ...prev]))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => loadNotifications())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, loadNotifications]);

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

  const setSubscriptionTier = async (tier: "free" | "pro" | "business") => {
    setBusiness((prev) => ({ ...prev, subscriptionTier: tier }));
  };

  const updateBusinessProfile = async (updates: Partial<BusinessProfile>): Promise<{ success: boolean; error?: any }> => {
    // Optimistic local update
    setBusiness((prev) => ({
      ...prev,
      ...updates,
      bankDetails: { ...prev.bankDetails, ...(updates.bankDetails || {}) },
    }));
    if (updates.defaultCurrency) setCurrency(updates.defaultCurrency);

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
    if (!res.success) console.warn("Business update failed:", res.error);
    return { success: res.success, error: res.error };
  };

  // ── Business logo (signed-upload flow, mirrors expense receipts) ─────────────
  const uploadBusinessLogo = async (file: File): Promise<{ success: boolean; error?: string }> => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
    if (!allowed.includes(file.type)) return { success: false, error: "Use a PNG, JPG, WEBP or SVG image." };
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

  // ── Derived metrics ───────────────────────────────────────────────────────────
  const totalRevenue = invoices.reduce((acc, inv) => acc + inv.total, 0);
  const totalCollected = invoices.filter((i) => i.status === "paid").reduce((acc, i) => acc + i.total, 0);
  const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
  const totalOutstanding = invoices
    .filter((i) => i.status === "outstanding" || i.status === "overdue")
    .reduce((acc, i) => acc + i.total, 0);
  const netProfit = totalCollected - totalExpenses;
  const collectionRate = totalRevenue > 0 ? Math.round((totalCollected / totalRevenue) * 100) : 0;
  const paidInvoices = invoices.filter((i) => i.status === "paid" && i.paidAt && i.issueDate);
  const avgDaysToGetPaid =
    paidInvoices.length > 0
      ? Math.round(
          paidInvoices.reduce((acc, inv) => {
            const days = Math.max(1, Math.round((new Date(inv.paidAt!).getTime() - new Date(inv.issueDate).getTime()) / 86400000));
            return acc + days;
          }, 0) / paidInvoices.length
        )
      : 0;

  // ── Invoice actions ───────────────────────────────────────────────────────────
  const addInvoice = async (data: Omit<Invoice, "id" | "invoiceNumber" | "publicShareToken">): Promise<Invoice> => {
    const optId = `inv-${Date.now()}`;
    const optimistic: Invoice = { ...data, id: optId, invoiceNumber: `INV-${Date.now()}`, publicShareToken: optId };
    setInvoices((prev) => [optimistic, ...prev]);

    try {
      const res = await raqimoApi.createInvoice({
        customerId: data.customerId,
        dueDate: data.dueDate,
        issueDate: data.issueDate,
        currency: data.currency,
        discountAmount: data.discount,
        vatRate: data.vatRate,
        notes: data.notes,
        items: data.items.map((it) => ({
          description: it.name,
          quantity: it.quantity,
          unitPrice: it.price,
          // Private cost — powers product margins, never shown to the customer.
          ...(it.costPrice != null && it.costPrice > 0 ? { costPrice: it.costPrice } : {}),
        })),
      });
      if (res.success && res.data) {
        const created = mapApiInvoice(res.data);
        setInvoices((prev) => prev.map((inv) => (inv.id === optId ? created : inv)));
        return created;
      }
    } catch (e) {
      console.warn("createInvoice error:", e);
    }
    return optimistic;
  };

  const updateInvoiceStatus = async (id: string, status: InvoiceStatus, paymentMethod?: string) => {
    const target = invoices.find((i) => i.id === id);
    if (!target) return;

    // Optimistic update, remembered so we can roll back if the server rejects it.
    const snapshot = target;
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === id
          ? { ...inv, status, paidAt: status === "paid" ? new Date().toISOString() : undefined, paymentMethod: (paymentMethod as any) || inv.paymentMethod }
          : inv
      )
    );

    // Persist to the backend and WAIT for the result — never assume success.
    const res =
      status === "paid"
        ? await raqimoApi.recordInvoicePayment(id, {
            amount: target.total,
            paymentMethod: paymentMethod || "InstaPay",
            currency: target.currency,
          })
        : await raqimoApi.updateInvoice(id, { status });

    if (!res.success) {
      // Roll back the optimistic change and tell the user the truth.
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? snapshot : inv)));
      addNotification({
        title: "Couldn't update invoice",
        titleAr: "تعذّر تحديث الفاتورة",
        message: `Invoice #${target.invoiceNumber} was not updated: ${res.error || "please try again."}`,
        messageAr: `لم يتم تحديث الفاتورة #${target.invoiceNumber}: ${res.error || "يرجى المحاولة مرة أخرى."}`,
        type: "system",
        relatedId: id,
      });
      return;
    }

    // Success. Re-sync the invoice from the server — a DB trigger recomputes the
    // amount paid and status, so the authoritative record wins over our guess.
    const fresh = await raqimoApi.getInvoiceById(id);
    if (fresh.success && fresh.data) {
      const mapped = mapApiInvoice(fresh.data);
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? mapped : inv)));
    }

    if (status === "paid") {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === target.customerId
            ? { ...c, outstandingBalance: Math.max(0, c.outstandingBalance - target.total) }
            : c
        )
      );
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } }).catch(() => {});
      addNotification({
        title: "Payment Collected",
        titleAr: "تم تحصيل الفاتورة",
        message: `Invoice #${target.invoiceNumber} (${target.total.toLocaleString()} ${target.currency}) collected via ${paymentMethod || "InstaPay"}.`,
        messageAr: `تم سداد الفاتورة #${target.invoiceNumber} بقيمة ${target.total.toLocaleString()} ${target.currency}.`,
        type: "payment_received",
        relatedId: id,
      });
    }
  };

  const deleteInvoice = async (id: string) => {
    // Confirm with the backend FIRST, then update the UI. No optimistic removal —
    // if the delete endpoint is unavailable, the list is left exactly as it was
    // (never a disappear-then-reappear that looks like a crash).
    const res = await raqimoApi.deleteInvoice(id);
    if (res.success) {
      setInvoices((prev) => prev.filter((i) => i.id !== id));
    } else {
      addNotification({
        title: "Couldn't delete invoice",
        titleAr: "تعذّر حذف الفاتورة",
        message: res.error || "The invoice could not be deleted. Please try again.",
        messageAr: res.error || "تعذّر حذف الفاتورة. يرجى المحاولة مرة أخرى.",
        type: "system",
      });
    }
  };

  // ── Expense actions ───────────────────────────────────────────────────────────
  const addExpense = async (data: Omit<Expense, "id">): Promise<Expense> => {
    const optId = `exp-${Date.now()}`;
    const optimistic: Expense = { ...data, id: optId };
    setExpenses((prev) => [optimistic, ...prev]);

    try {
      const res = await raqimoApi.createExpense({
        description: data.title,
        amount: data.amount,
        category: data.category,
        spentAt: data.date,
        currency: data.currency,
      });
      if (res.success && res.data) {
        const created = mapApiExpense(res.data);
        setExpenses((prev) => prev.map((e) => (e.id === optId ? created : e)));
        return created;
      }
    } catch (err) {
      console.warn("createExpense error:", err);
    }
    return optimistic;
  };

  const deleteExpense = async (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    raqimoApi.deleteExpense(id).catch((err) => console.warn("deleteExpense error:", err));
  };

  const uploadExpenseReceipt = async (expenseId: string, file: File): Promise<{ success: boolean; storagePath?: string; signedUrl?: string; error?: string }> => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) return { success: false, error: "Only JPG, PNG, WEBP supported." };
    if (file.size > 10 * 1024 * 1024) return { success: false, error: "Max file size is 10MB." };

    try {
      const urlRes = await raqimoApi.getExpenseReceiptUploadUrl(expenseId, file.name, file.type, file.size);
      if (!urlRes.success || !urlRes.data) throw new Error(urlRes.error || "Upload init failed.");
      const { signedUrl, storagePath } = urlRes.data;

      if (signedUrl.startsWith("http")) {
        const up = await fetch(signedUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
        if (!up.ok) throw new Error(`Upload failed (${up.status})`);
      }

      const completeRes = await raqimoApi.completeExpenseReceiptUpload(expenseId, storagePath);
      if (!completeRes.success) throw new Error(completeRes.error || "Failed to link receipt.");

      const signedDownload = completeRes.data?.receiptSignedUrl;
      setExpenses((prev) =>
        prev.map((e) => (e.id === expenseId ? { ...e, receiptStoragePath: storagePath, receiptSignedUrl: signedDownload } : e))
      );
      return { success: true, storagePath, signedUrl: signedDownload };
    } catch (err: any) {
      return { success: false, error: err.message || "Upload failed." };
    }
  };

  const getExpenseReceiptUrl = async (expenseId: string): Promise<string | null> => {
    const res = await raqimoApi.getExpenseReceiptUrl(expenseId).catch(() => ({ success: false }));
    return res.success && (res as any).data?.signedUrl ? (res as any).data.signedUrl : null;
  };

  const deleteExpenseReceipt = async (expenseId: string): Promise<boolean> => {
    const res = await raqimoApi.deleteExpenseReceipt(expenseId).catch(() => ({ success: false }));
    if (res.success) {
      setExpenses((prev) =>
        prev.map((e) => (e.id === expenseId ? { ...e, receiptStoragePath: undefined, receiptSignedUrl: undefined } : e))
      );
    }
    return res.success;
  };

  // ── Customer actions ──────────────────────────────────────────────────────────
  const addCustomer = async (data: Omit<Customer, "id" | "code" | "createdAt" | "totalInvoiced" | "outstandingBalance">): Promise<Customer> => {
    const optId = `cust-${Date.now()}`;
    const optimistic: Customer = {
      ...data,
      id: optId,
      code: `CUST-${String(customers.length + 1).padStart(4, "0")}`,
      totalInvoiced: 0,
      outstandingBalance: 0,
      createdAt: new Date().toISOString().split("T")[0],
      avatarColor: "bg-emerald-600",
    };
    setCustomers((prev) => [...prev, optimistic]);

    try {
      const res = await raqimoApi.createCustomer({ name: data.name, nameAr: data.nameAr, phone: data.phone, email: data.email, company: data.company });
      if (res.success && res.data) {
        const created = mapApiCustomer(res.data);
        setCustomers((prev) => prev.map((c) => (c.id === optId ? created : c)));
        return created;
      }
    } catch (err) {
      console.warn("createCustomer error:", err);
    }
    return optimistic;
  };

  const importContacts = async (selectedIds: string[]) => {
    const toImport = phoneContacts.filter((c) => selectedIds.includes(c.id));
    for (const c of toImport) {
      await addCustomer({ name: c.name, nameAr: c.nameAr, phone: c.phone, email: c.email, company: c.company, currency });
    }
  };

  const simulateRealTimePayment = (invoiceId: string) => {
    updateInvoiceStatus(invoiceId, "paid", "InstaPay");
    confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }).catch(() => {});
  };

  // ── AI ────────────────────────────────────────────────────────────────────────
  const executeAiAction = async (action: string, actionData: any) => {
    // If backend returned a proposalId, confirm it and refresh
    if (actionData?.proposalId) {
      try {
        await raqimoApi.confirmAiProposal(actionData.proposalId);
        await fetchApiData();
      } catch (err) {
        console.warn("AI proposal confirm error:", err);
      }
      return;
    }

    // Local execution for NLP-parsed actions
    if (action === "create_invoice") {
      let cust = customers.find((c) => c.name.toLowerCase() === (actionData.customerName || "").toLowerCase());
      if (!cust) cust = await addCustomer({ name: actionData.customerName || "New Client", phone: actionData.customerPhone || "+20 100 000 0000", currency });

      const items: InvoiceItem[] = (actionData.items || []).map((it: any, idx: number) => ({
        id: `item-${Date.now()}-${idx}`, name: it.name || "Service", quantity: Number(it.quantity) || 1, price: Number(it.price) || 500,
      }));
      const subtotal = items.reduce((acc, i) => acc + i.quantity * i.price, 0);
      const discount = Number(actionData.discount) || 0;
      const vatRate = actionData.vatRate !== undefined ? Number(actionData.vatRate) : 14;
      const vatAmount = ((subtotal - discount) * vatRate) / 100;
      const total = subtotal - discount + vatAmount;

      const created = await addInvoice({
        customerId: cust.id, customerName: cust.name, customerPhone: cust.phone, customerEmail: cust.email,
        issueDate: new Date().toISOString().split("T")[0],
        dueDate: actionData.dueDate || new Date(Date.now() + 15 * 86400000).toISOString().split("T")[0],
        items: items.length > 0 ? items : [{ id: "i1", name: "Consulting", quantity: 1, price: 1000 }],
        subtotal: subtotal || 1000, discount, vatRate, vatAmount: vatAmount || 140, total: total || 1140,
        currency, status: "outstanding", paymentTerms: "Due in 15 days",
        notes: actionData.notes || "Created by Raqimo AI",
      });
      setShareModalInvoice(created);
    } else if (action === "add_expense" || action === "create_expense" || action === "record_expense") {
      await addExpense({
        title: actionData.description || actionData.title || "Expense",
        amount: Number(actionData.amount) || 100,
        category: actionData.category || "Purchases",
        date: actionData.spent_at || actionData.date || new Date().toISOString().split("T")[0],
        currency,
        paymentMethod: "Cash",
        notes: actionData.notes || "",
      });
    } else if (action === "record_payment") {
      if (actionData.invoiceId) await updateInvoiceStatus(actionData.invoiceId, "paid", actionData.method || "InstaPay");
    } else if (action === "create_customer") {
      await addCustomer({ name: actionData.name || "New Client", nameAr: actionData.nameAr, phone: actionData.phone, email: actionData.email, company: actionData.company, currency });
    }
  };

  const sendAiMessage = async (userPrompt: string, isVoice: boolean = false) => {
    if (!userPrompt.trim()) return;
    const userMsg: AiChatMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      content: userPrompt,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      isVoiceInput: isVoice,
    };
    setAiMessages((prev) => [...prev, userMsg]);
    setIsAiThinking(true);

    try {
      let replyText = "";
      let action: any = "none";
      let actionData: any = {};
      let gotResult = false;

      // Primary: NestJS backend /ai/ask
      const backendRes = await raqimoApi.sendAiMessage({
        question: userPrompt,
        conversationId: aiConversationId,
        history: !aiConversationId
          ? aiMessages.slice(-8).map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))
          : undefined,
      });

      if (backendRes.success && backendRes.data) {
        const d = backendRes.data;
        // Persist conversationId for threading
        if (d.conversationId) setAiConversationId(d.conversationId);

        if (d.type === "answer") {
          replyText = d.answer || "";
          gotResult = true;
        } else if (d.type === "proposal" && Array.isArray(d.proposals) && d.proposals.length > 0) {
          // Map backend proposal to UI action format
          const proposal = d.proposals[0];
          replyText = d.message || "I've prepared the following action. Confirm to execute, or reject to cancel.";
          action = proposal.tool; // e.g. "create_invoice", "record_expense", "record_payment"
          actionData = { ...proposal.arguments, proposalId: proposal.id };
          // Also store other proposals if multiple
          if (d.proposals.length > 1) {
            actionData._allProposals = d.proposals;
          }
          gotResult = true;
        }
      }

      // Fallback: local NLP parser
      if (!gotResult) {
        const parsed = parseAccountingPrompt(userPrompt, customers, language);
        replyText = parsed.replyText;
        action = parsed.action;
        actionData = parsed.actionData;
      }

      setAiMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "assistant",
          content: replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          action,
          actionData,
          actionStatus: action !== "none" ? "pending" : undefined,
        },
      ]);
    } catch (err: any) {
      console.error("AI chat error:", err);
      setAiMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          role: "assistant",
          content: language === "ar"
            ? "عذراً، حدث خطأ. يرجى المحاولة مرة أخرى."
            : "Sorry, an error occurred. Please try again.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  const clearAiChat = () => {
    setAiConversationId(undefined);
    setAiMessages([
      {
        id: `welcome-${Date.now()}`,
        role: "assistant",
        content: language === "ar"
          ? "مرحباً! 👋 أنا رقيمو AI. كيف أساعدك اليوم؟"
          : "Hello! 👋 I am Raqimo AI. How can I help today?",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        action: "none",
      },
    ]);
  };

  return (
    <AppContext.Provider
      value={{
        language, setLanguage, isDark, setIsDark, currency, setCurrency,
        deviceFrame, setDeviceFrame, activeTab, setActiveTab,
        showLandingPage, setShowLandingPage,
        user, session, isSupabaseOnline, isLoadingAuth, isDataLoading,
        dataError, retryDataLoad: fetchApiData,
        demoMode, setDemoMode,
        signInWithEmail, signUpWithEmail, signInWithGoogle,
        sendPasswordResetOtp, verifyRecoveryOtp, updatePassword, signOut, deleteAccount,
        enableWebPush,
        googleAuthEnabled, isGoogleLinked, linkGoogle, unlinkGoogle,
        setSubscriptionTier, updateBusinessProfile, uploadBusinessLogo, removeBusinessLogo,
        business, setBusiness, invoices, expenses, customers, phoneContacts,
        refreshData: fetchApiData,
        addInvoice, updateInvoiceStatus, deleteInvoice,
        addExpense, deleteExpense, uploadExpenseReceipt, getExpenseReceiptUrl, deleteExpenseReceipt,
        addCustomer, importContacts,
        netProfit, totalRevenue, totalCollected, totalExpenses, totalOutstanding, collectionRate, avgDaysToGetPaid,
        notifications, unreadNotificationsCount,
        addNotification, markNotificationAsRead, markAllNotificationsAsRead, clearAllNotifications,
        aiMessages, aiSessions, currentSessionId, isAiThinking,
        sendAiMessage, executeAiAction, clearAiChat,
        createNewAiSession, switchAiSession, deleteAiSession,
        quickActionOpen, setQuickActionOpen,
        shareModalInvoice, setShareModalInvoice,
        publicPreviewInvoice, setPublicPreviewInvoice,
        architectureModalOpen, setArchitectureModalOpen,
        isAuthModalOpen, setIsAuthModalOpen,
        isSubscriptionModalOpen, setIsSubscriptionModalOpen,
        isReceiptScanModalOpen, setIsReceiptScanModalOpen,
        isPaymobModalOpen, setIsPaymobModalOpen,
        simulateRealTimePayment,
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
