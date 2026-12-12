import { ArrowUpRight, ChartNoAxesCombined, Check, FileText, Globe2, ShieldCheck, Sparkles, Wallet } from "lucide-react";

const copy = {
  en: {
    eyebrow: "BUSINESS FINANCE, WITHOUT THE FRICTION",
    title: "Know where your business stands.",
    accent: "Make your next move with clarity.",
    description: "Send invoices, track expenses, follow what customers owe, and understand your business numbers — in Arabic and English.",
    primary: "Create your account", secondary: "Sign in",
    featuresTitle: "The essentials. Connected.",
    features: [
      ["Invoicing", "Create professional invoices, share a link, and export PDFs.", FileText],
      ["Expense tracking", "Record business spending and keep receipts organized.", Wallet],
      ["Clear insights", "Understand invoiced sales, money received, expenses, and cash flow.", ChartNoAxesCombined],
      ["AI business assistant", "Ask questions about your records and review proposed actions before confirming.", Sparkles],
    ] as const,
    trust: ["Arabic and English", "Web and mobile sync", "You stay in control"],
    note: "Raqimo is a record-keeping and insights tool. It does not hold or transfer money.",
  },
  ar: {
    eyebrow: "إدارة مالية أوضح لأعمالك",
    title: "اعرف موقف أعمالك.",
    accent: "واتخذ خطوتك التالية بثقة.",
    description: "أرسل الفواتير، وسجّل المصروفات، وتابع مستحقاتك، وافهم أرقام أعمالك — بالعربية والإنجليزية.",
    primary: "أنشئ حسابك", secondary: "تسجيل الدخول",
    featuresTitle: "أدواتك الأساسية، في مكان واحد.",
    features: [
      ["الفواتير", "أنشئ فواتير احترافية وشارك روابطها ونزّل ملفات PDF.", FileText],
      ["تتبّع المصروفات", "سجّل مصروفات العمل واحتفظ بإيصالاتك منظمة.", Wallet],
      ["رؤية واضحة", "افهم الفواتير الصادرة والأموال المحصّلة والمصروفات والتدفق النقدي.", ChartNoAxesCombined],
      ["مساعد الأعمال الذكي", "اسأل عن سجلاتك وراجع الإجراءات المقترحة قبل تأكيدها.", Sparkles],
    ] as const,
    trust: ["العربية والإنجليزية", "مزامنة الويب والموبايل", "أنت صاحب القرار"],
    note: "رقيمو أداة لحفظ السجلات وفهم الأرقام. لا يحتفظ بالأموال ولا يحوّلها.",
  },
};

export function ModernLandingPage({
  language = "en",
  onLanguageChange,
  onSignIn,
  onGetStarted,
}: {
  language?: "en" | "ar";
  onLanguageChange?: (language: "en" | "ar") => void;
  onSignIn?: () => void;
  onGetStarted?: () => void;
}) {
  const isAr = language === "ar";
  const t = copy[language];
  return (
    <main className="rq-page overflow-hidden" dir={isAr ? "rtl" : "ltr"}>
      <nav className="rq-shell flex h-[76px] items-center justify-between border-b border-white/[.07]">
        <a href="/en" className="flex items-center gap-3 rq-link" aria-label="Raqimo home">
          <img src="/raqimo_logo.png" alt="Raqimo" className="h-10 w-10 rounded-xl object-contain" />
          <span className="text-xl font-black tracking-tight">Raqimo</span>
        </a>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onLanguageChange?.(isAr ? "en" : "ar")} className="rq-button rq-button-secondary !min-h-9 !px-3 !py-2">
            {isAr ? "English" : "العربية"}
          </button>
          <button type="button" onClick={onSignIn} className="rq-button rq-button-secondary !min-h-9 !px-3 !py-2">{t.secondary}</button>
          <button type="button" onClick={onGetStarted} className="rq-button !min-h-9 !px-3 !py-2">{t.primary}<ArrowUpRight size={15} /></button>
        </div>
      </nav>

      <section className="relative px-4 pb-24 pt-20 sm:pt-28">
        <div className="rq-hero-glow start-1/2 top-10 -translate-x-1/2" />
        <div className="rq-shell relative z-10 max-w-5xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#1fa6c9]/25 bg-[#1fa6c9]/[.08] px-4 py-2 text-[10px] font-extrabold tracking-[.16em] text-[#70d9e7]">
            <span className="h-2 w-2 rounded-full bg-[#10b981]" />{t.eyebrow}
          </div>
          <h1 className="mx-auto mt-8 max-w-4xl text-4xl font-black leading-[1.12] tracking-[-.045em] sm:text-6xl lg:text-7xl">
            {t.title}<br /><span className="rq-gradient-text">{t.accent}</span>
          </h1>
          <p className="mx-auto mt-7 max-w-2xl text-sm leading-7 text-[#aab5b8] sm:text-base">{t.description}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={onGetStarted} className="rq-button !px-6 !py-3">{t.primary}<ArrowUpRight size={17} /></button>
            <button type="button" onClick={onSignIn} className="rq-button rq-button-secondary !px-6 !py-3">{t.secondary}</button>
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-3 text-xs text-[#9aa5a8]">
            {t.trust.map((item) => <span key={item} className="inline-flex items-center gap-2"><Check size={14} className="text-[#42d6a0]" />{item}</span>)}
          </div>
        </div>
      </section>

      <section className="rq-shell pb-24">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div><p className="text-[10px] font-black tracking-[.18em] rq-gradient-text">RAQIMO</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">{t.featuresTitle}</h2></div>
          <ShieldCheck className="hidden h-8 w-8 text-[#1fa6c9] sm:block" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {t.features.map(([title, description, Icon]) => (
            <article key={title} className="rq-surface p-5">
              <div className="mb-5 grid h-11 w-11 place-items-center rounded-2xl border border-[#1fa6c9]/20 bg-[#1fa6c9]/[.08]">
                <Icon size={20} className="rq-icon-gradient" />
              </div>
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-xs leading-6 text-[#9aa5a8]">{description}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="border-t border-white/[.07] py-7">
        <div className="rq-shell flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#849094]">
          <span className="inline-flex items-center gap-2"><Globe2 size={14} />Raqimo — Your Business, Clearly.</span>
          <span>{t.note}</span>
        </div>
      </footer>
    </main>
  );
}
