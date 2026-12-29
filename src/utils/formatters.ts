import { saveFile } from "../lib/saveFile";
import { makeXlsx, type CellType, type XlsxSheet } from "../lib/xlsx";
import { CurrencyCode, InvoiceStatus, Invoice, Expense, PaymentMethod } from "../types";

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "EGP",
  isArabic: boolean = false
): string {
  const formattedNumber = new Intl.NumberFormat(isArabic ? "ar-EG" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  if (isArabic) {
    switch (currency) {
      case "EGP":
        return `${formattedNumber} ج.م`;
      case "SAR":
        return `${formattedNumber} ر.س`;
      case "AED":
        return `${formattedNumber} د.إ`;
      case "USD":
        return `${formattedNumber} $`;
      case "EUR":
        return `${formattedNumber} €`;
      default:
        return `${formattedNumber} ${currency}`;
    }
  } else {
    switch (currency) {
      case "EGP":
        return `EGP ${formattedNumber}`;
      case "SAR":
        return `SAR ${formattedNumber}`;
      case "AED":
        return `AED ${formattedNumber}`;
      case "USD":
        return `$${formattedNumber}`;
      case "EUR":
        return `€${formattedNumber}`;
      default:
        return `${currency} ${formattedNumber}`;
    }
  }
}

export function formatDate(dateString: string | null | undefined, isArabic: boolean = false): string {
  if (!dateString) return "";
  try {
    // A bare YYYY-MM-DD is a calendar date; parse at noon UTC so no timezone
    // can shift it to the previous/next day.
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateString);
    const date = dateOnly ? new Date(`${dateString}T12:00:00Z`) : new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat(isArabic ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: dateOnly ? "UTC" : "Africa/Cairo",
    }).format(date);
  } catch (e) {
    return dateString;
  }
}

export function getStatusBadge(status: InvoiceStatus, isArabic: boolean = false) {
  switch (status) {
    case "paid":
      return { label: isArabic ? "مدفوعة" : "Paid", bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-400" };
    case "partial":
      return { label: isArabic ? "مدفوعة جزئيًا" : "Partly paid", bg: "bg-sky-500/10 rqx-info border-sky-500/20", dot: "bg-sky-400" };
    case "sent":
      return { label: isArabic ? "بانتظار الدفع" : "Awaiting payment", bg: "bg-amber-500/10 text-amber-400 border-amber-500/20", dot: "bg-amber-400" };
    case "overdue":
      return { label: isArabic ? "متأخرة" : "Overdue", bg: "bg-rose-500/10 text-rose-400 border-rose-500/20", dot: "bg-rose-400" };
    case "void":
      return { label: isArabic ? "ملغاة" : "Void", bg: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20 line-through", dot: "bg-zinc-500" };
    case "draft":
    default:
      return { label: isArabic ? "مسودة" : "Draft", bg: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20", dot: "bg-zinc-400" };
  }
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { en: string; ar: string }> = {
  cash: { en: "Cash", ar: "نقدًا" },
  instapay: { en: "InstaPay", ar: "إنستاباي" },
  mobile_wallet: { en: "Mobile wallet", ar: "محفظة إلكترونية" },
  bank_transfer: { en: "Bank transfer", ar: "تحويل بنكي" },
  card: { en: "Card", ar: "بطاقة" },
  cheque: { en: "Cheque", ar: "شيك" },
  other: { en: "Other", ar: "أخرى" },
};

/** Normalise a phone for wa.me (digits only; Egyptian local 01… → 201…). */
export function waPhone(phone: string): string {
  let digits = (phone || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("01")) digits = `2${digits}`;
  return digits;
}

export function generateWhatsAppLink(phone: string, text: string): string {
  const p = waPhone(phone);
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Spreadsheet-safe CSV cell: quotes escaped, and formulas neutralised
 *  (a customer named "=HYPERLINK(...)" must not execute in Excel). */
function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const filePrefix = (businessName?: string) =>
  businessName ? `${businessName.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/gi, "_")}_` : "raqimo_";

export type ExportFormat = "xlsx" | "csv";
const CATEGORY_FALLBACK = (c: string) => c.replace(/_/g, " ");

function exportSheet(name: string, sheet: XlsxSheet, format: ExportFormat, businessName?: string) {
  const file = `${filePrefix(businessName)}${name}_${businessToday()}`;
  if (format === "xlsx") return saveFile(new Blob([makeXlsx(sheet)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${file}.xlsx`);
  saveFile(new Blob([toCsvText(sheet)], { type: "text/csv;charset=utf-8" }), `${file}.csv`);
}

/** Numbers stay plain numbers (a minus is a minus, not a formula); only text is guarded. */
export function toCsvText(sheet: XlsxSheet): string {
  const line = (row: unknown[], types: (CellType | undefined)[]) =>
    row.map((v, i) => (types[i] && types[i] !== "text" && v !== "" && v != null && (types[i] === "date" || Number.isFinite(Number(v))) ? String(v) : csvCell(v))).join(",");
  return "\uFEFF" + [line(sheet.columns.map((c) => c.header), []), ...sheet.rows.map((r) => line(r, sheet.columns.map((c) => c.type)))].join("\r\n");
}

export function invoicesSheet(invoices: Invoice[], isAr: boolean): XlsxSheet {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return {
    name: t("Invoices", "الفواتير"), rtl: isAr,
    columns: [
      { header: t("Invoice", "رقم الفاتورة"), width: 18 }, { header: t("Customer", "العميل"), width: 26 }, { header: t("Phone", "الهاتف"), width: 18 },
      { header: t("Issue date", "تاريخ الإصدار"), type: "date", width: 14 }, { header: t("Due date", "تاريخ الاستحقاق"), type: "date", width: 14 },
      { header: t("Status", "الحالة"), width: 18 }, { header: t("Currency", "العملة"), width: 10 },
      { header: t("Subtotal", "المجموع"), type: "money", width: 14 }, { header: t("Discount", "الخصم"), type: "money", width: 12 },
      { header: t("VAT %", "نسبة الضريبة"), type: "number", width: 12 }, { header: t("VAT", "الضريبة"), type: "money", width: 12 },
      { header: t("Total", "الإجمالي"), type: "money", width: 14 }, { header: t("Paid", "المدفوع"), type: "money", width: 14 }, { header: t("Balance due", "المتبقي"), type: "money", width: 14 },
    ],
    rows: invoices.map((i) => [
      i.invoiceNumber, (isAr && i.customerNameAr) || i.customerName, i.customerPhone, i.issueDate?.slice(0, 10), i.dueDate?.slice(0, 10) ?? "", getStatusBadge(i.status, isAr).label, i.currency,
      i.subtotal, i.discount, i.vatRate, i.vatAmount, i.total, i.amountPaid, i.balanceDue,
    ]),
  };
}

export function expensesSheet(expenses: Expense[], isAr: boolean, categoryLabel: (c: string) => string = CATEGORY_FALLBACK): XlsxSheet {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return {
    name: t("Expenses", "المصروفات"), rtl: isAr,
    columns: [
      { header: t("Date", "التاريخ"), type: "date", width: 14 }, { header: t("Category", "الفئة"), width: 20 }, { header: t("Description", "الوصف"), width: 36 },
      { header: t("Amount", "المبلغ"), type: "money", width: 14 }, { header: t("Currency", "العملة"), width: 10 }, { header: t("Receipt", "إيصال"), width: 10 },
    ],
    rows: expenses.map((e) => [e.date?.slice(0, 10), categoryLabel(e.category), (isAr && e.titleAr) || e.title, e.amount, e.currency, e.hasReceipt ? t("Yes", "نعم") : t("No", "لا")]),
  };
}

export const exportInvoices = (list: Invoice[], format: ExportFormat, isAr: boolean, businessName?: string) => exportSheet("invoices", invoicesSheet(list, isAr), format, businessName);
export const exportExpenses = (list: Expense[], format: ExportFormat, isAr: boolean, businessName?: string, categoryLabel?: (c: string) => string) =>
  exportSheet("expenses", expensesSheet(list, isAr, categoryLabel), format, businessName);

/** YYYY-MM-DD for "today" in Cairo (the business calendar used by the backend). */
export function businessToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
}
