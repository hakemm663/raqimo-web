import React, { useEffect, useState } from "react";
import { vatPercent } from "../lib/vat";
import { Check, Copy, Download, Globe, Loader2, MessageCircle, AlertCircle } from "lucide-react";
import { formatCurrency, formatDate, waPhone } from "../utils/formatters";
import { supabase } from "../lib/supabase";
import { CurrencyCode } from "../types";

import { API_BASE_URL as API_BASE } from "../lib/api";

interface PublicInvoice {
  invoice_number: string;
  status: "sent" | "partial" | "paid" | "overdue";
  issue_date: string;
  due_date: string | null;
  currency: CurrencyCode;
  subtotal: number;
  discount_amount: number;
  vat_rate: number;
  vat_amount: number;
  total: number;
  amount_paid: number;
  balance_due?: number;
  notes: string | null;
  business: {
    name: string; name_ar?: string | null; phone?: string | null; email?: string | null; address?: string | null;
    logo_url?: string | null; tax_number?: string | null; bank_name?: string | null; bank_iban?: string | null;
    instapay_handle?: string | null; wallet_number?: string | null;
  };
  customer: { name?: string | null; name_ar?: string | null; company?: string | null; address?: string | null } | null;
  items: Array<{ description: string; description_ar?: string | null; quantity: number; unit_price: number; line_total: number }>;
}

const STATUS = {
  paid: { en: "Paid", ar: "مدفوعة", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  partial: { en: "Partly paid", ar: "مدفوعة جزئيًا", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  sent: { en: "Awaiting payment", ar: "بانتظار الدفع", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  overdue: { en: "Overdue", ar: "متأخرة", cls: "bg-rose-50 text-rose-700 border-rose-200" },
} as const;

/**
 * The page a business's customer opens from the shared link. Light, printable,
 * bilingual. It shows exactly what the business billed and how to pay them —
 * Raqimo does not collect money here, so there is no "pay" button that pretends
 * otherwise. Opening the page is recorded on the owner's invoice timeline.
 */
export const PublicInvoiceView: React.FC<{ token: string; onBackToApp?: () => void }> = ({ token }) => {
  const [inv, setInv] = useState<PublicInvoice | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [isAr, setIsAr] = useState<boolean>(() => {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "ar" || q === "en") return q === "ar";
    return (navigator.language || "").toLowerCase().startsWith("ar");
  });
  const [copied, setCopied] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => { document.head.removeChild(meta); };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      setState("loading");
      try {
        // If the business owner is signed in on this browser, say so — their
        // own preview must not count as "the customer viewed it".
        const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } } as any));
        const headers: Record<string, string> = {};
        if (data?.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
        const res = await fetch(`${API_BASE}/public/invoices/${encodeURIComponent(token)}`, { headers });
        if (!alive) return;
        if (res.status === 404) return setState("missing");
        if (!res.ok) return setState("error");
        setInv(await res.json());
        setState("ready");
      } catch {
        if (alive) setState("error");
      }
    })();
    return () => { alive = false; };
  }, [token]);

  useEffect(() => {
    if (inv) document.title = `${isAr ? "فاتورة" : "Invoice"} ${inv.invoice_number} · ${inv.business?.name ?? ""}`;
  }, [inv, isAr]);

  const t = (en: string, ar: string) => (isAr ? ar : en);
  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1800);
    } catch { /* clipboard blocked — the value is visible to copy by hand */ }
  };

  const downloadPdf = async () => {
    setPdfBusy(true);
    setPdfError(null);
    try {
      const res = await fetch(`${API_BASE}/public/invoices/${encodeURIComponent(token)}/pdf`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${inv?.invoice_number ?? "invoice"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      setPdfError(t("The PDF couldn't be created right now. Please try again in a moment.", "تعذّر إنشاء ملف PDF الآن. حاول مرة أخرى بعد قليل."));
    } finally {
      setPdfBusy(false);
    }
  };

  if (state !== "ready" || !inv) {
    return (
      <div dir={isAr ? "rtl" : "ltr"} className="min-h-screen bg-[#0A0A0A] flex items-center justify-center p-6 text-white">
        {state === "loading" ? (
          <div className="flex items-center gap-2 text-sm text-white/60"><Loader2 className="w-4 h-4 animate-spin" />{t("Loading invoice…", "جارٍ تحميل الفاتورة…")}</div>
        ) : (
          <div className="max-w-sm text-center bg-[#0F0F0F] rounded-2xl border border-white/10 p-8 shadow-sm">
            <AlertCircle className="w-8 h-8 text-white/50 mx-auto" />
            <h1 className="mt-3 font-bold">{state === "missing" ? t("This invoice link isn't available", "رابط الفاتورة غير متاح") : t("Something went wrong", "حدث خطأ")}</h1>
            <p className="mt-2 text-sm text-white/60">
              {state === "missing"
                ? t("It may have been cancelled, or the link is incomplete. Please ask the business for a new link.", "ربما أُلغيت الفاتورة أو أن الرابط غير مكتمل. اطلب رابطًا جديدًا من النشاط التجاري.")
                : t("Please check your connection and reload the page.", "تحقق من اتصالك ثم أعد تحميل الصفحة.")}
            </p>
          </div>
        )}
      </div>
    );
  }

  const cur = inv.currency;
  const money = (n: number) => formatCurrency(Number(n) || 0, cur, isAr);
  const balance = inv.balance_due ?? Math.max(Number(inv.total) - Number(inv.amount_paid), 0);
  const status = STATUS[inv.status] ?? STATUS.sent;
  const biz = inv.business ?? ({} as PublicInvoice["business"]);
  const bizName = (isAr ? biz.name_ar || biz.name : biz.name) || "";
  const customerName = inv.customer ? (isAr ? inv.customer.name_ar || inv.customer.name : inv.customer.company || inv.customer.name) : null;
  const payOptions = [
    biz.instapay_handle && { key: "instapay", label: t("InstaPay", "إنستاباي"), value: biz.instapay_handle },
    biz.wallet_number && { key: "wallet", label: t("Mobile wallet", "محفظة إلكترونية"), value: biz.wallet_number },
    biz.bank_iban && { key: "iban", label: biz.bank_name ? `${t("Bank transfer", "تحويل بنكي")} · ${biz.bank_name}` : t("Bank transfer (IBAN)", "تحويل بنكي (IBAN)"), value: biz.bank_iban },
  ].filter(Boolean) as Array<{ key: string; label: string; value: string }>;
  const bizWa = biz.phone ? waPhone(biz.phone) : "";
  const confirmLink = bizWa
    ? `https://wa.me/${bizWa}?text=${encodeURIComponent(t(`Hello, I've paid invoice ${inv.invoice_number}.`, `مرحبًا، قمت بدفع الفاتورة ${inv.invoice_number}.`))}`
    : null;

  return (
    <div dir={isAr ? "rtl" : "ltr"} lang={isAr ? "ar" : "en"} className="min-h-screen bg-[#0F0F0F]/5 text-white py-6 sm:py-10 px-4" style={{ fontFamily: isAr ? "Cairo, 'Plus Jakarta Sans', sans-serif" : "'Plus Jakarta Sans', Cairo, sans-serif" }}>
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-end gap-2 print:hidden">
          <button onClick={() => setIsAr((v) => !v)} className="px-3 py-1.5 rounded-full bg-[#0F0F0F] border border-white/10 text-xs font-bold text-white/70 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" /> {isAr ? "English" : "العربية"}
          </button>
          <button onClick={downloadPdf} disabled={pdfBusy} className="px-3 py-1.5 rounded-full bg-[#0F0F0F] border border-white/10 text-xs font-bold text-white/70 flex items-center gap-1.5 disabled:opacity-50">
            {pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} PDF
          </button>
        </div>
        {pdfError && <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{pdfError}</p>}

        <main className="bg-[#0F0F0F] rounded-3xl border border-white/10 shadow-sm overflow-hidden">
          <header className="p-6 sm:p-8 flex items-start justify-between gap-4 border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              {biz.logo_url && <img src={biz.logo_url} alt="" className="h-12 w-auto max-w-[120px] object-contain" />}
              <div className="min-w-0">
                <div className="font-extrabold text-lg leading-tight truncate">{bizName}</div>
                <div className="text-xs text-white/60 mt-0.5">{[biz.address, biz.phone, biz.email].filter(Boolean).join(" · ")}</div>
                {biz.tax_number && <div className="text-xs text-white/60">{t("Tax ID", "الرقم الضريبي")} {biz.tax_number}</div>}
              </div>
            </div>
            <div className="text-end shrink-0">
              <div className="text-xs text-white/60">{t("Invoice", "فاتورة")}</div>
              <div className="font-bold font-mono">{inv.invoice_number}</div>
              <span className={`inline-block mt-2 px-2.5 py-1 rounded-full text-[11px] font-bold border ${status.cls}`}>{isAr ? status.ar : status.en}</span>
            </div>
          </header>

          <section className="p-6 sm:p-8 grid sm:grid-cols-2 gap-6 border-b border-white/10">
            <div>
              <div className="text-[11px] font-bold text-white/50 uppercase tracking-wide">{t("Billed to", "إلى")}</div>
              <div className="font-semibold mt-1">{customerName || "—"}</div>
              {inv.customer?.address && <div className="text-sm text-white/60">{inv.customer.address}</div>}
              <div className="text-xs text-white/60 mt-3">
                {t("Issued", "تاريخ الإصدار")} {formatDate(inv.issue_date, isAr)}
                {inv.due_date && <> · {t("Due", "الاستحقاق")} {formatDate(inv.due_date, isAr)}</>}
              </div>
            </div>
            <div className={`rounded-2xl p-5 ${balance > 0 ? "bg-[#141414] text-white" : "bg-emerald-50 text-emerald-900"}`}>
              <div className="text-xs opacity-75">{balance > 0 ? t("Amount due", "المبلغ المستحق") : t("Paid in full — thank you!", "مدفوعة بالكامل — شكرًا لك!")}</div>
              <div className="text-3xl font-extrabold font-mono mt-1">{money(balance > 0 ? balance : inv.total)}</div>
              {Number(inv.amount_paid) > 0 && balance > 0 && (
                <div className="text-xs opacity-75 mt-1">{t("Already paid", "مدفوع سابقًا")} {money(inv.amount_paid)} {t("of", "من")} {money(inv.total)}</div>
              )}
            </div>
          </section>

          <section className="p-6 sm:p-8 border-b border-white/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] text-white/50 uppercase">
                  <th className="text-start font-bold pb-2">{t("Description", "الوصف")}</th>
                  <th className="text-end font-bold pb-2 w-16">{t("Qty", "الكمية")}</th>
                  <th className="text-end font-bold pb-2 w-28">{t("Price", "السعر")}</th>
                  <th className="text-end font-bold pb-2 w-28">{t("Amount", "المبلغ")}</th>
                </tr>
              </thead>
              <tbody>
                {inv.items.map((it, i) => (
                  <tr key={i} className="border-t border-white/10 align-top">
                    <td className="py-3 pe-2">
                      <div className="font-medium">{isAr && it.description_ar ? it.description_ar : it.description}</div>
                    </td>
                    <td className="py-3 text-end font-mono">{Number(it.quantity).toLocaleString("en-US", { maximumFractionDigits: 3 })}</td>
                    <td className="py-3 text-end font-mono">{money(it.unit_price)}</td>
                    <td className="py-3 text-end font-mono font-semibold">{money(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 ms-auto w-full sm:w-72 space-y-1.5 text-sm font-mono">
              <div className="flex justify-between text-white/60"><span>{t("Subtotal", "المجموع")}</span><span>{money(inv.subtotal)}</span></div>
              {Number(inv.discount_amount) > 0 && <div className="flex justify-between text-white/60"><span>{t("Discount", "الخصم")}</span><span>−{money(inv.discount_amount)}</span></div>}
              {(Number(inv.vat_rate) > 0 || Number(inv.vat_amount) > 0) && <div className="flex justify-between text-white/60"><span>{vatPercent(inv.subtotal, inv.discount_amount, inv.vat_rate, inv.vat_amount) == null ? t("VAT", "ضريبة القيمة المضافة") : t(`VAT ${inv.vat_rate}%`, `ضريبة ${inv.vat_rate}%`)}</span><span>{money(inv.vat_amount)}</span></div>}
              <div className="flex justify-between font-bold text-base pt-2 border-t border-white/10"><span>{t("Total", "الإجمالي")}</span><span>{money(inv.total)}</span></div>
            </div>
          </section>

          {balance > 0 && payOptions.length > 0 && (
            <section className="p-6 sm:p-8 border-b border-white/10">
              <h2 className="font-bold">{t("How to pay", "طرق الدفع")}</h2>
              <p className="text-xs text-white/60 mt-1">{t(`Pay ${bizName} directly using one of these:`, `ادفع إلى ${bizName} مباشرة بإحدى الطرق التالية:`)}</p>
              <div className="mt-4 space-y-2">
                {payOptions.map((o) => (
                  <div key={o.key} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0A0A0A] border border-white/10">
                    <div className="min-w-0">
                      <div className="text-[11px] text-white/60">{o.label}</div>
                      <div className="font-mono font-semibold break-all" dir="ltr">{o.value}</div>
                    </div>
                    <button onClick={() => copy(o.value, o.key)} className="shrink-0 px-3 py-1.5 rounded-lg bg-[#0F0F0F] border border-white/10 text-xs font-bold flex items-center gap-1">
                      {copied === o.key ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === o.key ? t("Copied", "تم النسخ") : t("Copy", "نسخ")}
                    </button>
                  </div>
                ))}
              </div>
              {confirmLink && (
                <a href={confirmLink} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] text-white text-sm font-bold">
                  <MessageCircle className="w-4 h-4" /> {t("Tell them you've paid", "أخبرهم أنك دفعت")}
                </a>
              )}
            </section>
          )}

          {inv.notes && (
            <section className="p-6 sm:p-8 border-b border-white/10">
              <div className="text-[11px] font-bold text-white/50 uppercase">{t("Note", "ملاحظة")}</div>
              <p className="text-sm text-white/80 whitespace-pre-wrap mt-1" dir="auto">{inv.notes}</p>
            </section>
          )}

          <footer className="px-6 sm:px-8 py-4 text-[11px] text-white/50 flex items-center justify-between">
            <span>{t("Questions about this invoice? Contact", "لأي استفسار عن هذه الفاتورة تواصل مع")} {bizName}</span>
            <a href="https://raqmio.com" target="_blank" rel="noopener noreferrer" className="hover:text-white/70">{t("Made with Raqimo", "صُنعت برقيمو")}</a>
          </footer>
        </main>
      </div>
    </div>
  );
};
