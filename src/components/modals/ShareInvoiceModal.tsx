import React, { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext";
import { Share2, Copy, Check, ExternalLink, X, Globe, MessageCircle, Mail, Loader2, AlertCircle } from "lucide-react";
import { formatCurrency, generateWhatsAppLink } from "../../utils/formatters";
import { raqimoApi } from "../../lib/api";

/**
 * Share an invoice. The link is the real public page (/i/<random token>) that
 * the backend issues — the customer sees the invoice and how to pay, and every
 * open/view is tracked on the invoice timeline. Drafts have no link until sent.
 */
export const ShareInvoiceModal: React.FC = () => {
  const { shareModalInvoice: inv, setShareModalInvoice, business, language } = useApp();
  const isAr = language === "ar";
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Canonical share URL comes from the backend (flips draft→sent, logs "sent",
  // returns the /i/:token link). Fall back to the token we already have.
  const [invoiceUrl, setInvoiceUrl] = useState<string>(
    publicInvoiceUrl(shareModalInvoice?.publicShareToken)
  );

  useEffect(() => {
    setUrl(null);
    setError(null);
    setCopied(false);
    if (!inv) return;
    let alive = true;
    raqimoApi.shareInvoice(inv.id).then((res) => {
      if (!alive) return;
      if (res.success && res.data?.token) setUrl(`${window.location.origin}/i/${res.data.token}`);
      else setError(res.error || (isAr ? "تعذّر إنشاء الرابط." : "The link couldn't be created."));
    });
    return () => { alive = false; };
  }, [inv?.id]);

  useEffect(() => {
    if (!inv) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShareModalInvoice(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inv]);

  if (!inv) return null;

  const bizName = (isAr ? business.businessNameAr || business.businessName : business.businessName) || "";
  const amountText = formatCurrency(inv.balanceDue > 0 ? inv.balanceDue : inv.total, inv.currency, isAr);
  const message = url
    ? isAr
      ? `مرحبًا ${inv.customerName || ""}، هذه فاتورتك رقم ${inv.invoiceNumber} بقيمة ${amountText}:\n${url}\nشكرًا لتعاملك معنا — ${bizName}`
      : `Hi ${inv.customerName || ""}, here is your invoice ${inv.invoiceNumber} for ${amountText}:\n${url}\nThank you — ${bizName}`
    : "";

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      raqimoApi.recordInvoiceShared(inv.id, "manual");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(isAr ? "لم يتم النسخ — انسخ الرابط يدويًا." : "Couldn't copy — select the link and copy it manually.");
    }
  };

  const nativeShare = async () => {
    if (!url || !navigator.share) return;
    try {
      await navigator.share({ title: inv.invoiceNumber, text: message, url });
      raqimoApi.recordInvoiceShared(inv.id, "manual");
    } catch { /* user cancelled */ }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="share-title"
      onClick={() => setShareModalInvoice(null)}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0A0A0A] rounded-3xl p-6 shadow-2xl border border-white/10 text-white space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
              <Share2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 id="share-title" className="font-bold text-sm">{isAr ? "مشاركة الفاتورة" : "Share invoice"}</h3>
              <span className="text-xs text-white/60 font-mono">{inv.invoiceNumber} · {amountText}</span>
            </div>
          </div>
          <button onClick={() => setShareModalInvoice(null)} aria-label={isAr ? "إغلاق" : "Close"} className="p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> {error}
          </p>
        )}

        <div className="space-y-2">
          <label className="text-[11px] font-bold text-white/65" htmlFor="share-link">{isAr ? "رابط الفاتورة لعميلك" : "Invoice link for your customer"}</label>
          <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#0F0F0F] border border-white/10">
            <Globe className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            {url ? (
              <input id="share-link" type="text" readOnly value={url} onFocus={(e) => e.currentTarget.select()} dir="ltr"
                className="w-full bg-transparent text-xs text-white/90 font-mono focus:outline-none" />
            ) : (
              <span className="w-full text-xs text-white/60 flex items-center gap-2">{!error && <Loader2 className="w-3.5 h-3.5 animate-spin" />}{isAr ? "جارٍ تجهيز الرابط…" : "Preparing link…"}</span>
            )}
            <button onClick={copy} disabled={!url}
              className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-emerald-500 hover:text-black text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-40">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ" : "Copy"}</span>
            </button>
          </div>
          <p className="text-[10.5px] text-white/60">
            {isAr ? "سترى في نشاط الفاتورة متى فتحها عميلك." : "You'll see in the invoice's activity when your customer opens it."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <a
            href={url ? generateWhatsAppLink(inv.customerPhone, message) : undefined}
            target="_blank" rel="noopener noreferrer" aria-disabled={!url}
            onClick={(e) => { if (!url) e.preventDefault(); else raqimoApi.recordInvoiceShared(inv.id, "whatsapp"); }}
            className={`p-3.5 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#25D366] border border-[#25D366]/25 font-bold text-xs flex items-center justify-center gap-2 ${url ? "" : "opacity-40 pointer-events-none"}`}
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" /> WhatsApp
          </a>
          <a
            href={url && inv.customerEmail ? `mailto:${inv.customerEmail}?subject=${encodeURIComponent(`${isAr ? "فاتورة" : "Invoice"} ${inv.invoiceNumber}`)}&body=${encodeURIComponent(message)}` : undefined}
            onClick={(e) => { if (!url || !inv.customerEmail) e.preventDefault(); else raqimoApi.recordInvoiceShared(inv.id, "email"); }}
            aria-disabled={!url || !inv.customerEmail}
            title={!inv.customerEmail ? (isAr ? "لا يوجد بريد للعميل" : "No email on file for this customer") : undefined}
            className={`p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-bold text-xs flex items-center justify-center gap-2 border border-white/10 ${url && inv.customerEmail ? "" : "opacity-40 cursor-not-allowed"}`}
          >
            <Mail className="w-4 h-4 text-emerald-400" aria-hidden="true" /> {isAr ? "بريد إلكتروني" : "Email"}
          </a>
        </div>

        <div className="flex gap-2">
          {typeof navigator !== "undefined" && "share" in navigator && (
            <button onClick={nativeShare} disabled={!url} className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold disabled:opacity-40">
              {isAr ? "مشاركة…" : "More…"}
            </button>
          )}
          <a href={url ?? undefined} target="_blank" rel="noopener noreferrer"
            onClick={(e) => { if (!url) e.preventDefault(); }}
            className={`flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs flex items-center justify-center gap-2 ${url ? "" : "opacity-40 pointer-events-none"}`}>
            <ExternalLink className="w-4 h-4" aria-hidden="true" /> {isAr ? "معاينة صفحة العميل" : "Preview customer page"}
          </a>
        </div>

      </div>
    </div>
  );
};
