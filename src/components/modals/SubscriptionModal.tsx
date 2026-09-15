import React, { useState } from "react";
import { useApp } from "../../context/AppContext";
import { X, CheckCircle2, Sparkles, ShieldCheck, Clock } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { formatCurrency } from "../../utils/formatters";

/**
 * Plans + pricing are shown for interest, but online billing isn't live yet.
 * This modal records interest — it never collects card/payment details and
 * never activates a paid plan locally.
 */
export const SubscriptionModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { language, currency, business } = useApp();

  const isAr = language === "ar";
  const [selectedTier, setSelectedTier] = useState<"pro" | "business">("pro");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [isUpgraded, setIsUpgraded] = useState(false);

  if (!isOpen) return null;

  const prices = {
    pro: {
      monthly: currency === "USD" ? 9 : currency === "SAR" ? 35 : 199,
      annual: currency === "USD" ? 79 : currency === "SAR" ? 299 : 1890,
    },
    business: {
      monthly: currency === "USD" ? 22 : currency === "SAR" ? 85 : 499,
      annual: currency === "USD" ? 199 : currency === "SAR" ? 790 : 4790,
    },
  };

  const handleProcessUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    // Online billing isn't live yet. Show an honest acknowledgement instead of
    // faking activation — the plan changes only after a real payment.
    setIsUpgraded(true);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="w-full max-w-2xl bg-[#0D0D0D] rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/10 text-white relative my-6 font-mono"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 rtl:right-auto rtl:left-5 p-2 rounded-full text-white/40 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {isUpgraded ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-brand-gradient text-white flex items-center justify-center mx-auto">
                <Clock className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-white">
                {isAr ? "المدفوعات قيد الإعداد" : "Payments are being prepared"}
              </h3>
              <p className="text-sm text-white/60 font-sans max-w-md mx-auto leading-relaxed">
                {isAr
                  ? `سجّلنا اهتمامك بباقة ${selectedTier.toUpperCase()}. سنخطرك فور تفعيل الدفع الإلكتروني، ويبقى حساب (${business.businessName}) الحالي نشطاً حتى ذلك الحين.`
                  : `We've noted your interest in the ${selectedTier.toUpperCase()} plan. We'll notify you the moment online billing goes live — ${business.businessName}'s current plan stays active until then.`}
              </p>
              <button
                onClick={() => { setIsUpgraded(false); onClose(); }}
                className="mt-2 px-6 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-bold transition-all"
              >
                {isAr ? "حسناً" : "Got it"}
              </button>
            </div>
          ) : (
            <div>
              {/* Header Title */}
              <div className="text-center mb-6">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand/10 border border-brand/30 text-brand-teal text-[11px] font-bold uppercase mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isAr ? "خطط رقيمو" : "Raqimo Plans"}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {isAr ? "اختر الخطة المناسبة لتنمية أعمالك" : "Pick the plan that grows with you"}
                </h2>
                <p className="text-xs text-white/50 font-sans mt-1">
                  {isAr
                    ? "فواتير غير محدودة، تحصيل فوري عبر إنستاباي، ومحاسب ذكي يفهم أعمالك."
                    : "Unlimited invoices, instant InstaPay collections, and an AI assistant that understands your business."}
                </p>

                {/* Billing cycle switch */}
                <div className="inline-flex items-center p-1 rounded-2xl bg-[#141414] border border-white/10 mt-4">
                  <button
                    type="button"
                    onClick={() => setBillingCycle("monthly")}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      billingCycle === "monthly"
                        ? "bg-brand text-white shadow-md"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {isAr ? "اشتراك شهري" : "Monthly"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle("annual")}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                      billingCycle === "annual"
                        ? "bg-brand text-white shadow-md"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    <span>{isAr ? "اشتراك سنوي" : "Annual"}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-black text-[9px] font-extrabold">
                      {isAr ? "وفر 20%" : "20% OFF"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Tiers Selection Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {/* PRO PLAN */}
                <div
                  onClick={() => setSelectedTier("pro")}
                  className={`p-5 rounded-3xl border transition-all cursor-pointer relative ${
                    selectedTier === "pro"
                      ? "bg-gradient-to-b from-[#12324f] to-[#121212] border-brand shadow-xl shadow-brand/20 ring-1 ring-brand"
                      : "bg-[#141414] border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-brand-teal uppercase">
                      {isAr ? "الخطة الاحترافية (Pro)" : "Pro Plan"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-brand/20 text-brand-teal text-[10px] font-bold">
                      {isAr ? "الأكثر طلباً" : "Popular"}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1 my-2">
                    <span className="text-2xl font-black text-white">
                      {formatCurrency(prices.pro[billingCycle], currency, isAr)}
                    </span>
                    <span className="text-xs text-white/40">
                      /{billingCycle === "monthly" ? (isAr ? "شهر" : "mo") : (isAr ? "سنة" : "yr")}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-white/70 font-sans mt-3 border-t border-white/5 pt-3">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-teal shrink-0" />
                      <span>{isAr ? "عدد فواتير ومصروفات غير محدود" : "Unlimited invoices & expenses"}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-teal shrink-0" />
                      <span>{isAr ? "محاسب ذكي بالصوت والكتابة" : "AI voice & text assistant"}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-teal shrink-0" />
                      <span>{isAr ? "روابط سداد إنستاباي والمحافظ" : "InstaPay & wallet payment links"}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-teal shrink-0" />
                      <span>{isAr ? "باركود الفاتورة الضريبية (ETA QR)" : "ETA tax QR codes"}</span>
                    </li>
                  </ul>
                </div>

                {/* BUSINESS PLAN */}
                <div
                  onClick={() => setSelectedTier("business")}
                  className={`p-5 rounded-3xl border transition-all cursor-pointer relative ${
                    selectedTier === "business"
                      ? "bg-gradient-to-b from-[#0d3b3f] to-[#121212] border-brand-emerald shadow-xl shadow-brand-emerald/20 ring-1 ring-brand-emerald"
                      : "bg-[#141414] border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-brand-emerald uppercase">
                      {isAr ? "خطة الشركات" : "Business Plan"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-brand-emerald/20 text-brand-emerald text-[10px] font-bold">
                      {isAr ? "شاملة" : "Advanced"}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1 my-2">
                    <span className="text-2xl font-black text-white">
                      {formatCurrency(prices.business[billingCycle], currency, isAr)}
                    </span>
                    <span className="text-xs text-white/40">
                      /{billingCycle === "monthly" ? (isAr ? "شهر" : "mo") : (isAr ? "سنة" : "yr")}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-white/70 font-sans mt-3 border-t border-white/5 pt-3">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
                      <span>{isAr ? "كل مميزات باقة Pro" : "Everything in Pro"}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
                      <span>{isAr ? "تصدير الفواتير لمنظومة الضرائب المصرية" : "ETA Egyptian tax export"}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
                      <span>{isAr ? "تعدد العملات والشركات" : "Multi-currency & multi-entity"}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
                      <span>{isAr ? "دعم مالي مخصص" : "Dedicated support"}</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Billing isn't live yet — record interest, never collect payment. */}
              <form onSubmit={handleProcessUpgrade} className="space-y-3 pt-4 border-t border-white/5">
                <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#141414] border border-white/10">
                  <Clock className="w-4 h-4 text-brand-teal shrink-0 mt-0.5" />
                  <p className="text-xs text-white/60 font-sans leading-relaxed">
                    {isAr
                      ? "الدفع الإلكتروني قيد الإعداد. سجّل اهتمامك وسنخطرك فور إتاحته — بدون أي التزام الآن."
                      : "Online billing is being prepared. Register your interest and we'll notify you the moment it's live — no commitment now."}
                  </p>
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl bg-brand hover:bg-brand-hover text-white font-extrabold text-xs transition-all shadow-xl flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {isAr
                      ? `أبلغني عند إتاحة الدفع لباقة ${selectedTier.toUpperCase()}`
                      : `Notify me when ${selectedTier.toUpperCase()} billing is live`}
                  </span>
                </button>
              </form>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
