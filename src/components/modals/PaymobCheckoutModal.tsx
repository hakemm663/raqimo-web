import React from "react";
import { useApp } from "../../context/AppContext";
import { X, ShieldCheck, Sparkles, Clock, Check } from "lucide-react";
import { formatCurrency } from "../../utils/formatters";

/**
 * Subscription billing is not live yet. The backend exposes /billing/* but the
 * Paymob payment flow isn't verified end-to-end, so this modal shows an honest
 * "being prepared" state instead of collecting card details or faking a charge.
 * It never activates a paid plan locally.
 */
export const PaymobCheckoutModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  tier: "pro" | "business";
  billingCycle: "monthly" | "annual";
}> = ({ isOpen, onClose, tier, billingCycle }) => {
  const { language } = useApp();
  const isAr = language === "ar";

  if (!isOpen) return null;

  const basePrice = tier === "pro" ? 399 : 899;
  const price = billingCycle === "annual" ? Math.round(basePrice * 0.8) * 12 : basePrice;
  const tierName =
    tier === "pro" ? (isAr ? "الاحترافية (Pro)" : "Pro") : (isAr ? "الشركات (Business)" : "Business");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity" />

      <div className="relative z-10 w-full max-w-md bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl text-white font-sans">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 rtl:left-5 rtl:right-auto p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2680EB] via-[#1FA6C9] to-[#10B981] flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7 text-white" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-white">
              {isAr ? "المدفوعات قيد الإعداد" : "Payments are being prepared"}
            </h2>
            <p className="text-sm text-white/60 leading-relaxed max-w-sm mx-auto">
              {isAr
                ? `باقة ${tierName} ستكون متاحة قريباً. سنخطرك فور تفعيل الدفع الإلكتروني، ويبقى حسابك الحالي نشطاً حتى ذلك الحين.`
                : `The ${tierName} plan will be available soon. We'll notify you the moment online billing goes live — your current plan stays active until then.`}
            </p>
          </div>

          {/* Plan summary — informational only, no charge is made */}
          <div className="p-4 rounded-2xl bg-[#060606] border border-white/10 flex items-center justify-between text-left rtl:text-right">
            <div>
              <span className="text-[11px] text-white/40 block">
                {isAr ? "الباقة المختارة" : "Selected plan"}
              </span>
              <span className="text-sm font-bold text-white">
                {tierName} · {billingCycle === "annual" ? (isAr ? "سنوي" : "Annual") : (isAr ? "شهري" : "Monthly")}
              </span>
            </div>
            <div className="text-right rtl:text-left">
              <span className="text-[11px] text-white/40 block">{isAr ? "السعر التقديري" : "Est. price"}</span>
              <span className="text-sm font-black text-[#1FA6C9]">{formatCurrency(price, "EGP", isAr)}</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 text-[11px] text-white/40">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              {isAr ? "دفع آمن" : "Secure payments"}
            </span>
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#1FA6C9]" />
              {isAr ? "إلغاء في أي وقت" : "Cancel anytime"}
            </span>
          </div>

          <button
            onClick={onClose}
            className="w-full py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all"
          >
            <Check className="w-4 h-4" />
            <span>{isAr ? "حسناً، فهمت" : "Got it"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
