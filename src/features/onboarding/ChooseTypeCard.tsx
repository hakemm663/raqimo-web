import React from "react";
import { ArrowRight, Shapes } from "lucide-react";
import { openOnboarding } from "./openOnboarding";

/**
 * Shown to an owner/admin until the business type is chosen (F-07). The type
 * shapes the menu, the home panels and the words Raqimo uses, and is chosen
 * once, so this stays until it is set (it cannot be dismissed for good).
 * `variant="sidebar"` is the compact form for the navigation.
 */
export const ChooseTypeCard: React.FC<{ t: (en: string, ar: string) => string; variant?: "home" | "sidebar" }> = ({ t, variant = "home" }) => {
  if (variant === "sidebar") {
    return (
      <button type="button" onClick={openOnboarding}
        className="flex w-full cursor-pointer items-start gap-2 rounded-2xl border border-brand-teal/35 bg-brand-teal/10 p-2.5 text-start outline-none transition-colors hover:border-brand-teal/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring">
        <Shapes className="mt-0.5 size-4 shrink-0 text-brand-teal" aria-hidden />
        <span className="min-w-0">
          <span className="block text-[11px] font-bold text-sidebar-foreground">{t("Choose your business type", "اختر نوع نشاطك")}</span>
          <span className="block text-[10px] leading-snug text-sidebar-foreground/65">{t("Unlocks the tools made for what you do.", "يفتح الأدوات المصممة لما تعمله.")}</span>
        </span>
      </button>
    );
  }
  return (
    <section className="p-5 rounded-3xl border border-cyan-500/25 bg-cyan-500/5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between" aria-labelledby="choose-type-title">
      <div className="flex items-start gap-3 min-w-0">
        <span className="w-10 h-10 rounded-2xl bg-brand-gradient grid place-items-center text-white shrink-0" aria-hidden="true"><Shapes className="w-5 h-5" /></span>
        <div className="min-w-0">
          <h2 id="choose-type-title" className="text-sm font-black text-white">{t("Choose your business type", "اختر نوع نشاطك")}</h2>
          <p className="text-xs text-white/65 mt-0.5">{t("Raqimo shapes your menu, home and words around what you do — a clinic, a shop, an agency… You pick it once. Until then you have the everyday money tools.", "يشكّل رقيمو قائمتك وصفحتك الرئيسية ومصطلحاتك حول ما تعمله — عيادة أو متجر أو وكالة… تختاره مرة واحدة. حتى ذلك الحين لديك أدوات المال اليومية.")}</p>
        </div>
      </div>
      <button type="button" onClick={openOnboarding} className="px-4 py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
        {t("Choose business type", "اختر نوع النشاط")}<ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
      </button>
    </section>
  );
};
