import React, { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext";
import { X, CheckCircle2, Sparkles, Loader2, AlertCircle, Mail, ShieldCheck } from "lucide-react";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { raqimoApi } from "../../lib/api";
import { site } from "../../site.config";
import { InvoiceQuota } from "../../types";

type PlanId = "free" | "pro" | "business";
interface Plan { id: PlanId; nameEn: string; nameAr: string; priceEgp: number; invoiceLimit: number | null; cardPaymentsAvailable: boolean }
interface Sub { plan: PlanId; status: string; current_period_end: string | null; cancel_at_period_end: boolean }

/** Daily Raqimo AI questions per plan — mirrors the backend's allowance. */
const AI_DAILY: Record<PlanId, number> = { free: 30, pro: 300, business: 1000 };

/**
 * Plans and the current subscription, from the backend (/billing/*). Upgrading
 * starts a real Paymob checkout; the plan changes only after Paymob confirms
 * the payment to our webhook. When card payments aren't switched on, the modal
 * says so plainly and points to support — it never pretends to upgrade.
 */
export const SubscriptionModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { language } = useApp();
  const isAr = language === "ar";
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [sub, setSub] = useState<Sub | null>(null);
  const [quota, setQuota] = useState<InvoiceQuota | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<PlanId | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const load = () => {
    setLoadError(false);
    Promise.all([raqimoApi.getBillingPlans(), raqimoApi.getSubscription(), raqimoApi.getInvoiceQuota()]).then(([p, s, q]) => {
      if (!p.success || !s.success) { setLoadError(true); return; }
      setPlans((p.data ?? []) as Plan[]);
      setSub(s.data as Sub);
      if (q.success) setQuota(q.data as InvoiceQuota);
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setConfirmCancel(false);
    load();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  const current: PlanId = sub?.plan ?? "free";
  const paymentsOn = !!plans?.some((p) => p.cardPaymentsAvailable);

  const upgrade = async (plan: "pro" | "business") => {
    setBusy(plan);
    setError(null);
    const res = await raqimoApi.startCheckout(plan);
    if (res.success && res.data?.checkoutUrl) {
      window.location.assign(res.data.checkoutUrl);
      return;
    }
    setBusy(null);
    setError(res.error || (isAr ? "تعذّر بدء الدفع. حاول مرة أخرى." : "The payment couldn't be started. Please try again."));
  };

  const cancel = async () => {
    setBusy("cancel");
    setError(null);
    const res = await raqimoApi.cancelSubscription();
    setBusy(null);
    if (res.success) { setConfirmCancel(false); load(); }
    else setError(res.error || (isAr ? "لم يتم الإلغاء." : "The subscription wasn't cancelled."));
  };

  const features = (id: PlanId) => {
    const p = plans?.find((x) => x.id === id);
    const limit = p?.invoiceLimit;
    return [
      limit ? (isAr ? `${limit} فواتير شهريًا` : `${limit} invoices a month`) : isAr ? "فواتير بلا حد" : "Unlimited invoices",
      isAr ? `${AI_DAILY[id]} سؤال يوميًا لرقيمو AI` : `${AI_DAILY[id]} Raqimo AI questions a day`,
      isAr ? "روابط فواتير مع تتبع الفتح وملف PDF" : "Invoice links with open tracking, and PDFs",
      isAr ? "المصروفات والإيصالات والعملاء والتقارير" : "Expenses, receipts, customers and reports",
      isAr ? "الويب وتطبيق الجوال بنفس البيانات" : "Web and mobile app, same data",
    ];
  };

  return (
    <div className="rq-overlay rq-modal fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="plans-title" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl bg-[#0D0D0D] rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/10 text-white relative my-6">
        <button onClick={onClose} aria-label={isAr ? "إغلاق" : "Close"} className="absolute top-5 end-5 p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5">
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> {isAr ? "باقات رقيمو" : "Raqimo plans"}
          </div>
          <h2 id="plans-title" className="text-xl sm:text-2xl font-black">{isAr ? "اختر ما يناسب عملك" : "Pick what fits your business"}</h2>
          {quota && quota.limit != null && (
            <p className="text-xs text-white/65 mt-2">
              {isAr
                ? `استخدمت ${quota.used} من ${quota.limit} فواتير هذا الشهر · يتجدد ${formatDate(quota.resets_at, true)}`
                : `You've used ${quota.used} of ${quota.limit} invoices this month · resets ${formatDate(quota.resets_at, false)}`}
            </p>
          )}
        </div>

        {loadError ? (
          <div role="alert" className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-200 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="flex-1">{isAr ? "تعذّر تحميل الباقات." : "Plans couldn't be loaded."}</span>
            <button onClick={load} className="font-bold underline">{isAr ? "إعادة المحاولة" : "Retry"}</button>
          </div>
        ) : !plans || !sub ? (
          <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-white/60" aria-label={isAr ? "جارٍ التحميل" : "Loading"} /></div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(["free", "pro", "business"] as PlanId[]).map((id) => {
                const p = plans.find((x) => x.id === id);
                if (!p) return null;
                const isCurrent = current === id;
                const highlight = id === "pro";
                return (
                  <div key={id} className={`p-5 rounded-3xl border flex flex-col ${isCurrent ? "border-emerald-500 ring-1 ring-emerald-500 bg-emerald-500/5" : highlight ? "border-white/20 bg-[#141414]" : "border-white/10 bg-[#121212]"}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black">{isAr ? p.nameAr : p.nameEn}</span>
                      {isCurrent && <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-black text-[10px] font-bold">{isAr ? "باقتك" : "Current"}</span>}
                    </div>
                    <div className="flex items-baseline gap-1 my-3">
                      <span className="text-2xl font-black">{p.priceEgp === 0 ? (isAr ? "مجانًا" : "Free") : formatCurrency(p.priceEgp, "EGP", isAr)}</span>
                      {p.priceEgp > 0 && <span className="text-xs text-white/60">/{isAr ? "شهر" : "month"}</span>}
                    </div>
                    <ul className="space-y-1.5 text-xs text-white/70 flex-1">
                      {features(id).map((f) => (
                        <li key={f} className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-px" aria-hidden="true" /><span>{f}</span></li>
                      ))}
                    </ul>
                    {id !== "free" && !isCurrent && (
                      <button onClick={() => upgrade(id as "pro" | "business")} disabled={!paymentsOn || !!busy}
                        className="mt-4 w-full py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
                        {busy === id && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                        {isAr ? `الترقية إلى ${p.nameAr}` : `Upgrade to ${p.nameEn}`}
                      </button>
                    )}
                    {isCurrent && id !== "free" && sub.current_period_end && (
                      <p className="mt-4 text-[11px] text-white/65">
                        {sub.cancel_at_period_end
                          ? isAr ? `تنتهي في ${formatDate(sub.current_period_end, true)} ولن تتجدد.` : `Ends ${formatDate(sub.current_period_end, false)} and won't renew.`
                          : isAr ? `تتجدد في ${formatDate(sub.current_period_end, true)}.` : `Renews ${formatDate(sub.current_period_end, false)}.`}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {error && <p role="alert" className="mt-4 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />{error}</p>}

            {!paymentsOn && current === "free" && (
              <div className="mt-5 p-4 rounded-2xl bg-[#141414] border border-white/10 text-xs text-white/70 flex items-start gap-3">
                <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  {isAr ? "الدفع بالبطاقة داخل التطبيق غير مفعّل بعد. للترقية الآن راسلنا على " : "Card payment inside the app isn't switched on yet. To upgrade now, email us at "}
                  <a className="text-emerald-300 font-bold underline" href={`mailto:${site.supportEmail}?subject=${encodeURIComponent("Raqimo upgrade")}`}>{site.supportEmail}</a>
                  {isAr ? " وسنفعّل باقتك." : " and we'll activate your plan."}
                </p>
              </div>
            )}

            {current !== "free" && !sub.cancel_at_period_end && (
              <div className="mt-5 text-center">
                {confirmCancel ? (
                  <div className="inline-flex items-center gap-2">
                    <span className="text-xs text-white/60">{isAr ? "إيقاف التجديد؟ تبقى باقتك حتى نهاية الفترة." : "Stop renewal? Your plan stays until the period ends."}</span>
                    <button onClick={() => setConfirmCancel(false)} className="px-3 py-1.5 rounded-xl bg-white/5 text-xs font-bold">{isAr ? "لا" : "No"}</button>
                    <button onClick={cancel} disabled={busy === "cancel"} className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5">
                      {busy === "cancel" && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}{isAr ? "إيقاف التجديد" : "Stop renewal"}
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setConfirmCancel(true)} className="text-xs text-white/60 hover:text-white underline">{isAr ? "إلغاء الاشتراك" : "Cancel subscription"}</button>
                )}
              </div>
            )}

            <p className="mt-5 text-[11px] text-white/60 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {isAr ? "الدفع عبر Paymob. لا نخزن بيانات بطاقتك. الأسعار بالجنيه المصري." : "Payments are processed by Paymob. We never store your card details. Prices in EGP."}
            </p>
          </>
        )}
      </div>
    </div>
  );
};
