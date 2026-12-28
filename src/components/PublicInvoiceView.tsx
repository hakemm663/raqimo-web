import React, { useEffect, useState } from "react";
import { vatPercent } from "../lib/vat";
import { Check, Copy, Download, Globe, Loader2, MessageCircle, AlertCircle } from "lucide-react";
import { formatCurrency, formatDate, waPhone } from "../utils/formatters";
import { Avatar } from "./v2/Avatar";
import { supabase } from "../lib/supabase";
import { CurrencyCode } from "../types";

import "../os/future.css";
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
  paid: { en: "Paid", ar: "مدفوعة", cls: "rqx-positive" },
  partial: { en: "Partly paid", ar: "مدفوعة جزئيًا", cls: "rqx-info" },
  sent: { en: "Awaiting payment", ar: "بانتظار الدفع", cls: "rqx-warning" },
  overdue: { en: "Overdue", ar: "متأخرة", cls: "rqx-negative" },
} as const;

/**
 * The page a business's customer opens from the shared link: always light, like the
 * paper it replaces. What to pay and how comes first; the invoice itself is beside it. It shows exactly what the business billed and how to pay them —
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
      const res = await fetch(`${API_BASE}/public/invoices/${encodeURIComponent(token)}/pdf?lang=${isAr ? "ar" : "en"}`);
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
      <div dir={isAr ? "rtl" : "ltr"} className="min-h-screen rq-canvas flex items-center justify-center p-6 text-white">
        {state === "loading" ? (
          <div className="flex items-center gap-2 text-sm text-white/60"><Loader2 className="w-4 h-4 animate-spin" />{t("Loading invoice…", "جارٍ تحميل الفاتورة…")}</div>
        ) : (
          <div className="max-w-sm text-center rq-panel rounded-2xl border border-white/10 p-8 shadow-sm">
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
  const wa = (en: string, ar: string) => (bizWa ? `https://wa.me/${bizWa}?text=${encodeURIComponent(t(en, ar))}` : null);
  const confirmLink = wa(`Hello, I've paid invoice ${inv.invoice_number}.`, `مرحبًا، قمت بدفع الفاتورة ${inv.invoice_number}.`);
  const askLink = wa(`Hello, how can I pay invoice ${inv.invoice_number}?`, `مرحبًا، كيف يمكنني دفع الفاتورة ${inv.invoice_number}؟`);

  const qty = (n: number) => Number(n).toLocaleString(isAr ? "ar-EG" : "en-US", { maximumFractionDigits: 3 });
  const paid = Math.min(Number(inv.amount_paid) || 0, Number(inv.total) || 0), share = Number(inv.total) > 0 ? paid / Number(inv.total) : 0;
  const days = inv.due_date ? Math.round((Date.parse(`${inv.due_date.slice(0, 10)}T12:00:00Z`) - Date.parse(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date())}T12:00:00Z`)) / 864e5) : null;
  const dueText = balance <= 0 || days == null ? null
    : days < 0 ? t(`${-days} ${days === -1 ? "day" : "days"} late`, `متأخرة ${qty(-days)} يومًا`)
    : days === 0 ? t("Due today", "تستحق اليوم") : t(`Due in ${days} ${days === 1 ? "day" : "days"}`, `تستحق خلال ${qty(days)} يومًا`);
  const line = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-6 ${strong ? "pt-3 mt-1 border-t border-white/10 text-lg font-bold text-white" : "text-white/60"}`}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
  );

  return (
    <div dir={isAr ? "rtl" : "ltr"} lang={isAr ? "ar" : "en"} className="min-h-screen rq-canvas text-white" style={{ fontFamily: isAr ? "Cairo, 'Plus Jakarta Sans', sans-serif" : "'Plus Jakarta Sans', Cairo, sans-serif" }}>
      <div className="h-1 bg-brand-gradient" aria-hidden="true" />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <header className="flex items-center gap-3 mb-6">
          {biz.logo_url ? <img src={biz.logo_url} alt="" className="h-11 w-auto max-w-[130px] object-contain" /> : <Avatar name={bizName || "R"} size={44} />}
          <p className="min-w-0 flex-1 text-base sm:text-lg font-bold leading-tight line-clamp-2">{bizName}</p>
          <div className="flex gap-2 print:hidden">
            <button onClick={() => setIsAr((v) => !v)} className="rqx-chip"><Globe className="size-4" aria-hidden="true" />{isAr ? "English" : "العربية"}</button>
            <button onClick={downloadPdf} disabled={pdfBusy} className="rqx-chip">{pdfBusy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" aria-hidden="true" />}PDF</button>
          </div>
        </header>
        {pdfError && <p role="alert" className="mb-4 text-sm rqx-negative">{pdfError}</p>}

        <main className="grid lg:grid-cols-[1fr_340px] gap-5 items-start">
          {/* What to pay and how: first on a phone, beside the invoice on a desktop */}
          <aside className="lg:order-2 lg:sticky lg:top-6 rq-panel rounded-3xl border p-6 space-y-5">
            <div>
              <span className={`rqx-badge ${status.cls}`}><span className="rqx-dot" />{isAr ? status.ar : status.en}</span>
              <p className="mt-4 text-sm text-white/60">{balance > 0 ? t("Amount to pay", "المبلغ المطلوب") : t("Paid in full. Thank you!", "مدفوعة بالكامل. شكرًا لك!")}</p>
              <p className="mt-1 text-[clamp(1.75rem,6vw,2.25rem)] leading-tight font-extrabold tabular-nums">{money(balance > 0 ? balance : inv.total)}</p>
              {dueText && <p className={`mt-1 text-sm font-semibold ${days! < 0 ? "rqx-negative" : "text-white/70"}`}>{dueText} · {formatDate(inv.due_date, isAr)}</p>}
            </div>
            {paid > 0 && balance > 0 && (
              <div>
                <div className="h-2 rounded-full rq-inset overflow-hidden" aria-hidden="true"><div className="h-full rounded-full bg-brand-gradient" style={{ width: `${share * 100}%` }} /></div>
                <p className="mt-2 text-sm text-white/60">{t(`${money(paid)} of ${money(inv.total)} already paid`, `دُفع ${money(paid)} من ${money(inv.total)}`)}</p>
              </div>
            )}
            {balance > 0 && payOptions.length > 0 && (
              <section aria-label={t("How to pay", "طرق الدفع")} className="space-y-2 pt-5 border-t border-white/10">
                <h2 className="text-sm font-bold">{t("How to pay", "طرق الدفع")}</h2>
                {payOptions.map((o) => (
                  <button key={o.key} onClick={() => copy(o.value, o.key)} className="w-full flex items-center gap-3 p-3 rounded-2xl rq-inset border text-start cursor-pointer">
                    <span className="min-w-0 flex-1"><span className="block text-xs text-white/60">{o.label}</span><span className="block text-sm font-semibold break-all" dir="ltr" style={{ textAlign: isAr ? "right" : "left" }}>{o.value}</span></span>
                    <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold rqx-info">{copied === o.key ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}{copied === o.key ? t("Copied", "تم النسخ") : t("Copy", "نسخ")}</span>
                  </button>
                ))}
              </section>
            )}
            {balance > 0 && confirmLink && (payOptions.length > 0
              ? <a href={confirmLink} target="_blank" rel="noopener noreferrer" className="rqx-btn w-full"><MessageCircle className="size-4" aria-hidden="true" />{t("I have paid, tell them", "دفعت، أخبرهم")}</a>
              : <a href={askLink!} target="_blank" rel="noopener noreferrer" className="rqx-btn w-full"><MessageCircle className="size-4" aria-hidden="true" />{t("Ask how to pay", "اسأل عن طريقة الدفع")}</a>)}
          </aside>

          <article className="lg:order-1 rq-panel rounded-3xl border overflow-hidden">
            <div className="p-6 sm:p-8 flex flex-wrap items-start justify-between gap-4">
              <div><p className="text-sm text-white/60">{t("Invoice", "فاتورة")}</p><h1 className="text-2xl font-extrabold tabular-nums" dir="ltr">{inv.invoice_number}</h1></div>
              <dl className="grid grid-cols-2 gap-x-8 text-sm">
                <div><dt className="text-white/60">{t("Issued", "تاريخ الإصدار")}</dt><dd className="font-semibold mt-0.5">{formatDate(inv.issue_date, isAr)}</dd></div>
                <div><dt className="text-white/60">{t("Due", "الاستحقاق")}</dt><dd className="font-semibold mt-0.5">{inv.due_date ? formatDate(inv.due_date, isAr) : "—"}</dd></div>
              </dl>
            </div>
            <div className="px-6 sm:px-8 pb-6 grid sm:grid-cols-2 gap-5 text-sm">
              <div><p className="text-white/60">{t("From", "من")}</p><p className="font-semibold mt-0.5">{bizName}</p>
                {[biz.address, biz.phone, biz.email].filter(Boolean).map((x) => <p key={x} className="text-white/60"><bdi>{x}</bdi></p>)}
                {biz.tax_number && <p className="text-white/60">{t("Tax number", "الرقم الضريبي")} {biz.tax_number}</p>}</div>
              <div><p className="text-white/60">{t("To", "إلى")}</p><p className="font-semibold mt-0.5">{customerName || "—"}</p>
                {inv.customer?.address && <p className="text-white/60"><bdi>{inv.customer.address}</bdi></p>}</div>
            </div>
            <ul className="border-t border-white/10 px-6 sm:px-8">
              {inv.items.map((it, i) => (
                <li key={i} className="flex items-start justify-between gap-6 py-4 border-b border-white/10">
                  <span className="min-w-0"><span className="block font-semibold" dir="auto">{isAr && it.description_ar ? it.description_ar : it.description}</span>
                    <span className="block text-sm text-white/60 tabular-nums">{qty(it.quantity)} × {money(it.unit_price)}</span></span>
                  <span className="shrink-0 font-semibold tabular-nums">{money(it.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="p-6 sm:p-8 ms-auto w-full sm:max-w-sm space-y-2 text-sm">
              {line(t("Subtotal", "المجموع"), money(inv.subtotal))}
              {Number(inv.discount_amount) > 0 && line(t("Discount", "الخصم"), `−${money(inv.discount_amount)}`)}
              {(Number(inv.vat_rate) > 0 || Number(inv.vat_amount) > 0) && line(vatPercent(inv.subtotal, inv.discount_amount, inv.vat_rate, inv.vat_amount) == null ? t("VAT", "ضريبة القيمة المضافة") : t(`VAT ${inv.vat_rate}%`, `ضريبة ${qty(inv.vat_rate)}%`), money(inv.vat_amount))}
              {line(t("Total", "الإجمالي"), money(inv.total), true)}
            </dl>
            {inv.notes && <div className="mx-6 sm:mx-8 mb-8 p-4 rounded-2xl rq-inset border text-sm"><p className="font-semibold">{t("Note", "ملاحظة")}</p><p className="mt-1 text-white/70 whitespace-pre-wrap" dir="auto">{inv.notes}</p></div>}
          </article>
        </main>
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 text-xs text-white/60">
          <span>{t(`Questions? Contact ${bizName}.`, `لأي استفسار تواصل مع ${bizName}.`)}</span>
          <a href="https://raqmio.com" target="_blank" rel="noopener noreferrer" className="font-semibold">{t("Made with Raqimo", "صُنعت برقيمو")}</a>
        </footer>
      </div>
    </div>
  );
};
