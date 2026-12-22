import React, { useEffect } from "react";
import { useApp } from "../../context/AppContext";
import {
  X,
  Smartphone,
  Sparkles,
  Send,
  Camera,
  WifiOff,
  ShieldCheck,
  Zap,
  CheckCircle2,
  Download,
  Apple,
  Play,
  ArrowUpRight,
} from "lucide-react";

export const MobileAppModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { language } = useApp();
  const isAr = language === "ar";

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="rq-scrim fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity"
      />

      {/* Modal Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-app-title"
        className="relative z-10 w-full max-w-2xl bg-[#0C0C0C] border border-emerald-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl text-white max-h-[90vh] overflow-y-auto no-scrollbar font-sans"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label={isAr ? "إغلاق" : "Close"}
          className="absolute top-5 right-5 rtl:left-5 rtl:right-auto p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Top Header Pill */}
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
            <Smartphone className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest font-mono">
            {isAr ? "تطبيق الهاتف" : "MOBILE APP"}
          </span>
        </div>

        <h2 id="mobile-app-title" className="text-2xl sm:text-3xl font-black tracking-tight text-white">
          {isAr ? "رقيمو على iOS و Android" : "Raqimo on iOS & Android"}
        </h2>
        <p className="text-xs sm:text-sm text-white/60 mt-1.5 leading-relaxed">
          {isAr
            ? "أعمالك المالية في جيبك. كل ما على الويب متاح على هاتفك، ويبقى كل شيء محدّثاً في الاتجاهين."
            : "Your business finances in your pocket. Everything on the web is on your phone too, and it all stays up to date both ways."}
        </p>

        {/* 4 Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-6">
          <div className="p-4 rounded-2xl bg-[#060606] border border-white/5 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Send className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white font-mono">
              {isAr ? "فواتير وتذكيرات واتساب" : "Invoices & WhatsApp reminders"}
            </h4>
            <p className="text-[11px] text-white/65 leading-normal">
              {isAr
                ? "أنشئ فواتير مصرية احترافية وأرسل تذكيرات دفع لطيفة عبر واتساب مع رابط السداد."
                : "Create professional invoices and send polite payment reminders on WhatsApp with a pay link."}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#060606] border border-white/5 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white font-mono">
              {isAr ? "صوّر الإيصال وسجّل المصروف" : "Snap receipts for expenses"}
            </h4>
            <p className="text-[11px] text-white/65 leading-normal">
              {isAr
                ? "صوّر إيصال المصروف وسجّله في ثوانٍ، أينما كنت."
                : "Take a photo of a receipt and log the expense in seconds, wherever you are."}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#060606] border border-white/5 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white font-mono">
              {isAr ? "أنشئ فاتورة بصوتك" : "Create by voice"}
            </h4>
            <p className="text-[11px] text-white/65 leading-normal">
              {isAr
                ? "قل \"اعمل فاتورة لـ...\" بالعربية أو الإنجليزية، ويملأ رقيمو التفاصيل نيابة عنك."
                : 'Just say "create an invoice for…" in Arabic or English, and Raqimo fills it in.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#060606] border border-white/5 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white font-mono">
              {isAr ? "روابط دفع فورية" : "Instant payment links"}
            </h4>
            <p className="text-[11px] text-white/65 leading-normal">
              {isAr
                ? "شارك رابط الفاتورة ببيانات الدفع الخاصة بك ليعرف عميلك كيف يدفع."
                : "Share invoice links with your payment details so customers know how to pay."}
            </p>
          </div>
        </div>

        {/* Download Buttons / Coming Soon Banner */}
        <div className="p-5 rounded-3xl bg-emerald-500/5 border border-emerald-500/20 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest font-mono">
                {isAr ? "الإطلاق الرسمي قريباً" : "OFFICIAL APP STORE RELEASE"}
              </span>
              <h4 className="text-sm font-bold text-white mt-0.5">
                {isAr ? "احصل على إشعار عند إتاحة التحميل" : "Be the first to download"}
              </h4>
            </div>
            <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[11px] font-mono font-bold">
              {isAr ? "قريباً جداً" : "Coming Soon"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Apple App Store Disabled Button */}
            <button
              disabled
              className="flex items-center justify-center gap-3 py-3.5 px-4 rounded-2xl bg-white/5 border border-white/10 text-white/60 cursor-not-allowed font-mono text-xs opacity-75"
            >
              <Apple className="w-5 h-5 text-white/60" />
              <div className="text-left rtl:text-right">
                <span className="text-[9px] block text-white/60 uppercase">Coming Soon on</span>
                <span className="font-bold text-white/80">App Store (iOS)</span>
              </div>
            </button>

            {/* Google Play Store Disabled Button */}
            <button
              disabled
              className="flex items-center justify-center gap-3 py-3.5 px-4 rounded-2xl bg-white/5 border border-white/10 text-white/60 cursor-not-allowed font-mono text-xs opacity-75"
            >
              <Play className="w-5 h-5 text-white/60 fill-white/20" />
              <div className="text-left rtl:text-right">
                <span className="text-[9px] block text-white/60 uppercase">Coming Soon on</span>
                <span className="font-bold text-white/80">Google Play (Android)</span>
              </div>
            </button>
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-6 flex items-center justify-between text-[11px] text-white/60 font-mono">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isAr ? "متطابق 100% مع حساب الويب" : "Unified with Raqimo Web"}</span>
          </div>
          <button
            onClick={onClose}
            className="text-white hover:text-emerald-400 transition-colors underline font-bold"
          >
            {isAr ? "إغلاق ومتابعة الويب" : "Back to Web Dashboard"}
          </button>
        </div>
      </div>
    </div>
  );
};
