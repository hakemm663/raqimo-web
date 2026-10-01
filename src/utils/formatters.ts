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
      return { label: isArabic ? "مدفوعة جزئيًا" : "Partly paid", bg: "bg-sky-500/10 text-sky-300 border-sky-500/20", dot: "bg-sky-400" };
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

function downloadCsv(filename: string, rows: unknown[][]) {
  const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const filePrefix = (businessName?: string) =>
  businessName ? `${businessName.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/gi, "_")}_` : "raqimo_";

export function exportInvoicesToCsv(invoices: Invoice[], businessName?: string) {
  downloadCsv(`${filePrefix(businessName)}invoices_${new Date().toISOString().slice(0, 10)}.csv`, [
    ["Invoice", "Customer", "Phone", "Issue date", "Due date", "Status", "Currency", "Subtotal", "Discount", "VAT %", "VAT", "Total", "Paid", "Balance due"],
    ...invoices.map((i) => [
      i.invoiceNumber, i.customerName, i.customerPhone, i.issueDate, i.dueDate ?? "", i.status, i.currency,
      i.subtotal, i.discount, i.vatRate, i.vatAmount, i.total, i.amountPaid, i.balanceDue,
    ]),
  ]);
}

export function exportExpensesToCsv(expenses: Expense[], businessName?: string) {
  downloadCsv(`${filePrefix(businessName)}expenses_${new Date().toISOString().slice(0, 10)}.csv`, [
    ["Date", "Category", "Description", "Amount", "Currency", "Receipt"],
    ...expenses.map((e) => [e.date, e.category, e.title, e.amount, e.currency, e.hasReceipt ? "yes" : "no"]),
  ]);
}

/** YYYY-MM-DD for "today" in Cairo (the business calendar used by the backend). */
export function businessToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
}
