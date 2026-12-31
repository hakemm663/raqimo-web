export type CurrencyCode = "EGP" | "USD" | "SAR" | "AED" | "EUR";

/** Mirrors the backend exactly. "partial" = some money received; "overdue" =
 *  past due with a balance left. Status is derived by the database from
 *  payments and due dates — the UI never sets paid/partial/overdue itself. */
export type InvoiceStatus = "draft" | "sent" | "partial" | "paid" | "overdue" | "void";

/** Statuses that still expect money. */
export const OPEN_STATUSES: InvoiceStatus[] = ["sent", "partial", "overdue"];

export interface InvoiceItem {
  id: string;
  name: string;
  nameAr?: string;
  quantity: number;
  price: number;
  discount?: number;
  /** Owner's private cost / buying price. Powers profit & margin intelligence.
   *  NEVER shown to the customer or on the invoice/PDF. */
  costPrice?: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerNameAr?: string;
  customerPhone: string;
  customerEmail?: string;
  issueDate: string;
  /** null when the invoice has no due date (never invented by the UI). */
  dueDate: string | null;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  vatRate: number; // e.g. 14 for Egyptian VAT
  vatAmount: number;
  total: number;
  /** Money received so far (sum of recorded payments). */
  amountPaid: number;
  /** total − amountPaid, never negative. */
  balanceDue: number;
  currency: CurrencyCode;
  status: InvoiceStatus;
  notes?: string;
  paidAt?: string;
  publicShareToken: string;
  createdAt?: string;
  /** What the owner may still do — the same rules the database enforces. */
  canEditItems: boolean;
  canVoid: boolean;
  canRecordPayment: boolean;
}

export type PaymentMethod = "cash" | "instapay" | "mobile_wallet" | "bank_transfer" | "card" | "cheque" | "other";

export interface Payment {
  id: string;
  invoiceId: string | null;
  invoiceNumber?: string;
  customerName?: string;
  amount: number;
  currency: CurrencyCode;
  method: PaymentMethod;
  reference?: string;
  paidAt: string;
}

export interface InvoiceEvent {
  id: string;
  type: "sent" | "delivered" | "link_opened" | "viewed" | "pdf_downloaded" | "paid";
  channel: "whatsapp" | "email" | "sms" | "web" | "manual" | "system";
  createdAt: string;
}

/**
 * Canonical Home analytics (GET /reports/home) — same numbers as mobile and AI.
 *
 * Field names are verified against the backend's authoritative builder,
 * `raqimo-backend` `src/modules/reports/reports.service.ts` `home()` (branch
 * `development`). That endpoint emits the canonical contract-E names
 * (`invoiced`, `net_cash`, `*_change_pct`, nullable `collection_rate`) AND the
 * deprecated contract-F aliases (`revenue`, `net_profit`) carrying the same
 * values, so both are present on the wire and both are typed here.
 *
 * Prefer the canonical names in new code. Every `*_change_pct` is
 * `number | null` (null when the prior period has no basis — hide the chip,
 * never render `+0.0%`). `collection_rate` is `number | null` (null when no
 * invoices were issued in-period — render "—", never `0%`).
 */
export interface HomeReport {
  period: { kind: string; from: string; to: string; granularity: "day" | "month" };
  currency_code: CurrencyCode;

  // ── Canonical names (contract E) — prefer these ──
  /** Σ total of invoices issued in-period (sent/partial/paid/overdue; excl. draft+void). */
  invoiced: number;
  invoiced_change_pct: number | null;
  /** Σ payments received in-period (cash basis; excludes payments on void invoices). */
  collected: number;
  collected_change_pct: number | null;
  expenses: number;
  expenses_change_pct: number | null;
  /** collected − expenses. Cash flow, NOT accounting profit. May be negative. */
  net_cash: number;
  net_cash_change_pct: number | null;
  /** collected share of what was billed (0–100); `null` when no collectible
   *  basis (no invoices issued in-period). Render "—" for null, never `0%`. */
  collection_rate: number | null;

  invoice_count: number;
  other_currency_invoice_count: number;
  outstanding: number;
  outstanding_invoice_count: number;
  trend: { date: string; income: number; expenses: number }[];

  // ── Deprecated aliases (contract F) — still emitted for released clients ──
  /** @deprecated alias of `invoiced` (same value). Prefer `invoiced`. */
  revenue: number;
  /** @deprecated alias of `invoiced_change_pct`. Prefer `invoiced_change_pct`. */
  revenue_change_pct: number | null;
  /** @deprecated alias of `net_cash` (same value). Prefer `net_cash`. */
  net_profit: number;
  /** @deprecated alias of `net_cash_change_pct`. Prefer `net_cash_change_pct`. */
  net_profit_change_pct: number | null;
}

export interface InvoiceQuota {
  plan: string;
  limit: number | null;
  used: number;
  remaining: number | null;
  resets_at: string;
}

/** Suggested categories; owners can use their own words too. */
export type ExpenseCategory = string;
export const SUGGESTED_EXPENSE_CATEGORIES = [
  "Rent", "Salaries", "Utilities", "Supplies", "Software", "Marketing", "Transport", "Maintenance", "Other",
] as const;

export interface Expense {
  id: string;
  title: string;
  titleAr?: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  currency: CurrencyCode;
  notes?: string;
  receiptUrl?: string;
  receiptStoragePath?: string;
  receiptSignedUrl?: string;
  /** True when a receipt file is actually stored for this expense. */
  hasReceipt: boolean;
  /** The VAT inside amount, when it can be reclaimed. */
  vatAmount?: number;
  paidFrom?: "cash" | "bank" | "wallet" | "card" | "unpaid";
  /** Who it was bought from, the account it was paid from, and the site or contract it was for. */
  supplierId?: string; moneyAccountId?: string; costCenterId?: string;
}

export interface Customer {
  id: string;
  code: string; // e.g. CUST-0016
  name: string;
  nameAr?: string;
  phone: string;
  email?: string;
  company?: string;
  address?: string;
  totalInvoiced: number;
  totalPaid: number;
  outstandingBalance: number;
  openInvoices: number;
  overdueInvoices: number;
  lastInvoiceDate?: string | null;
  currency: CurrencyCode;
  avatarColor?: string;
  createdAt: string;
}

export interface ContactImportItem {
  id: string;
  name: string;
  phone: string;
  company?: string;
  email?: string;
}

export type AiActionType =
  | "none"
  | "create_invoice"
  | "request_missing_info"
  | "draft_whatsapp_reminder"
  | "add_expense"
  | "create_expense"
  | "record_payment"
  | "create_customer"
  | "financial_insight";

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  action?: AiActionType;
  actionData?: any;
  actionStatus?: "pending" | "executed" | "dismissed";
  isVoiceInput?: boolean;
  /** The request failed — shown as an error, never as an answer. */
  isError?: boolean;
}

export interface BusinessProfile {
  id?: string;
  logoUrl?: string;
  businessName: string;
  businessNameAr: string;
  ownerName: string;
  ownerNameAr: string;
  taxNumber: string;
  commercialRegister: string;
  phone: string;
  email: string;
  address: string;
  /** A short line at the bottom of till and return receipts. */
  receiptFooter?: string;
  defaultCurrency: CurrencyCode;
  defaultVatRate: number;
  subscriptionTier?: "free" | "pro" | "business";
  subscriptionStatus?: "active" | "trialing" | "past_due" | "canceled";
  subscriptionRenewalDate?: string;
  paymentMethodSaved?: {
    cardBrand?: string;
    last4?: string;
    expiryDate?: string;
    type: "card" | "instapay" | "wallet";
  };
  bankDetails: {
    bankName: string;
    accountNumber: string;
    iban: string;
    instaPayHandle: string;
    vodafoneCashNumber: string;
  };
}


export type NotificationType =
  | "payment_received"
  | "invoice_viewed"
  | "overdue_alert"
  | "tax_deadline"
  | "ai_recommendation"
  | "system";

/** A row of the user's notification inbox (GET /notifications). */
export interface InboxNotification {
  id: string;
  type: string;
  title_en: string;
  title_ar: string;
  body_en: string;
  body_ar: string;
  data: Record<string, any> | null;
  read_at: string | null;
  created_at: string;
}

export interface AiChatSession {
  id: string;
  title: string;
  titleAr: string;
  createdAt: string;
  updatedAt?: string;
  messagesCount?: number;
  messages?: AiChatMessage[];
}



/** Report period selector (shared by reports utilities). */
export type PeriodKey = "month" | "quarter" | "ytd" | "all";

/** One bucket of the home-report trend series. */
export interface TrendPoint {
  date: string;
  income: number;
  expenses: number;
  label?: string;
}
