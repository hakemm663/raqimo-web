import React, { useState } from "react";
import { RaqimoLogo } from "./RaqimoLogo";
import {
  Sparkles,
  Zap,
  ShieldCheck,
  Smartphone,
  Globe,
  Receipt,
  MessageSquare,
  TrendingUp,
  CheckCircle,
  ArrowRight,
  DollarSign,
  QrCode,
  Layers,
  ChevronRight,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { navigate } from "../lib/navigation";

export const LandingPage: React.FC<{ onExploreDemo: () => void }> = ({
  onExploreDemo,
}) => {
  const { language, setLanguage } = useApp();

  const isAr = language === "ar";
  // Pricing CTAs remember the plan the visitor picked before routing to /auth.
  const [, setSelectedPlan] = useState<"free" | "pro" | "business">("pro");

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="min-h-screen bg-[#050505] text-[#F0F0F0] flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200"
    >
      {/* Navigation Header */}
      <header className="border-b border-white/5 bg-[#050505]/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <RaqimoLogo className="w-10 h-10" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg text-white tracking-tight">
                  Raqimo
                </span>
                <span className="text-brand-teal font-bold text-sm font-arabic">
                  رقيمو
                </span>
              </div>
              <span className="text-[10px] text-white/40 font-mono block">
                {isAr ? "أعمالك المالية، بوضوح" : "Your business finances, made clear"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <button
              onClick={() => setLanguage(isAr ? "en" : "ar")}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 font-bold transition-colors"
            >
              {isAr ? "English" : "العربية"}
            </button>

            <button
              onClick={onExploreDemo}
              className="hidden sm:flex px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold transition-all items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-teal" />
              <span>{isAr ? "جرّبها الآن" : "Live Demo"}</span>
            </button>

            <button
              onClick={() => navigate("/auth")}
              className="px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white font-extrabold shadow-lg shadow-brand/20 transition-all flex items-center gap-1.5"
            >
              <span>{isAr ? "تسجيل الدخول" : "Sign In"}</span>
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 px-4 sm:px-6 lg:px-8">
        {/* Ambient subtle glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-brand/10 blur-[120px] pointer-events-none rounded-full" />

        <div className="max-w-5xl mx-auto text-center space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand/10 border border-brand/20 text-brand-teal text-xs font-mono font-bold">
            <span className="w-2 h-2 rounded-full bg-brand-teal animate-pulse" />
            <span>
              {isAr
                ? "على هاتفك وعلى شاشتك — أعمالك في مكان واحد"
                : "On your phone and on your desk — your business in one place"}
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.15]">
            {isAr ? (
              <>
                افهم أموال أعمالك <br />
                <span className="text-brand-gradient">
                  دون الحاجة لخبرة محاسبية
                </span>
              </>
            ) : (
              <>
                Understand your business money <br />
                <span className="text-brand-gradient">
                  without needing to be an accountant
                </span>
              </>
            )}
          </h1>

          <p className="text-sm sm:text-base text-white/60 max-w-2xl mx-auto leading-relaxed">
            {isAr
              ? "أرسل الفواتير، اعرف من يدين لك، تتبّع مصروفاتك، واحصل على إجابات واضحة عن أموالك — مع تذكيرات فورية للدفع عبر إنستاباي والواتساب."
              : "Send invoices, see who owes you, track what you spend, and get plain-language answers about your money — with instant InstaPay & WhatsApp payment reminders."}
          </p>

          {/* Quick Dual Platform Badges */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-4 font-mono text-xs">
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0A0A0A] border border-white/10 text-white/80">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              <span>{isAr ? "تطبيق iOS و Android" : "iOS & Android app"}</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0A0A0A] border border-white/10 text-white/80">
              <Globe className="w-4 h-4 text-teal-400" />
              <span>Web SaaS Dashboard</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0A0A0A] border border-white/10 text-white/80">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>{isAr ? "بياناتك آمنة في السحابة" : "Secure cloud sync"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 border-y border-white/5 bg-[#0A0A0A]/40">
        <div className="max-w-6xl mx-auto">
          <div className="text-center space-y-2 mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              {isAr ? "كل ما تحتاجه لإدارة أموالك بذكاء" : "Engineered for Complete Financial Mastery"}
            </h2>
            <p className="text-xs sm:text-sm text-white/40">
              {isAr
                ? "تكامل سلس بين هاتفك المحمول ولوحة التحكم المكتبية"
                : "Real-time synchronization between your mobile pocket and desktop browser"}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4 hover:border-emerald-500/30 transition-all">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                <Receipt className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-white">
                {isAr ? "فوترة سريعة بالصوت وضريبة 14%" : "Voice Invoicing & 14% Egyptian VAT"}
              </h3>
              <p className="text-xs text-white/50 leading-relaxed">
                {isAr
                  ? "تحدث فقط باللغة العامية أو الفصحى، وسيقوم حاسبها AI بإنشاء فاتورة ضريبية كاملة بالأصناف والأسعار."
                  : "Speak naturally in Arabic or English to generate complete tax-compliant invoices with automatic VAT calculations."}
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4 hover:border-emerald-500/30 transition-all">
              <div className="w-12 h-12 rounded-2xl bg-teal-500/10 text-teal-400 border border-teal-500/20 flex items-center justify-center">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-white">
                {isAr ? "تذكيرات الواتساب والدفع الفوري" : "WhatsApp Reminders & InstaPay"}
              </h3>
              <p className="text-xs text-white/50 leading-relaxed">
                {isAr
                  ? "إرسال رسائل تذكير مهذبة عبر واتساب بضغطة زر مع رابط ويب مباشر للسداد الفوري عبر انستاباي وفودافون كاش."
                  : "Draft high-converting polite WhatsApp reminders with 1-click customer payment links supporting InstaPay & Vodafone Cash."}
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4 hover:border-emerald-500/30 transition-all">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-white">
                {isAr ? "محاسب ذكي يفهم أعمالك" : "An AI accountant that gets your business"}
              </h3>
              <p className="text-xs text-white/50 leading-relaxed">
                {isAr
                  ? "تحليل التدفق النقدي، تقديم نصائح لزيادة الأرباح، وتنبيهات الاستحقاق الضريبي التلقائي."
                  : "Real-time financial health diagnostics, profitability recommendations, and cash-flow forecasting."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-bold text-xs">
              <DollarSign className="w-3.5 h-3.5" />
              <span>{isAr ? "باقات اشتراك مرنة وعادلة" : "Transparent SaaS Pricing"}</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
              {isAr ? "اختر الخطة المناسبة لحجم أعمالك" : "Simple Plans Built for Scaling Businesses"}
            </h2>
            <p className="text-xs sm:text-sm text-white/50">
              {isAr
                ? "استخدم نفس الحساب على الموبايل والويب دون أي تكاليف إضافية"
                : "One subscription works seamlessly across your mobile app and web dashboard"}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
            {/* Free Plan */}
            <div className="p-8 rounded-3xl bg-[#0A0A0A] border border-white/10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-white">Free Starter</h3>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-white/5 text-white/50">
                    {isAr ? "مجاني دائماً" : "Forever Free"}
                  </span>
                </div>
                <div className="flex items-baseline gap-1 font-mono">
                  <span className="text-4xl font-black text-white">0</span>
                  <span className="text-xs text-white/50">EGP / mo</span>
                </div>
                <p className="text-xs text-white/50">
                  {isAr ? "مثالي للمستقلين والمشاريع الفردية الجديدة." : "Perfect for solo freelancers getting started."}
                </p>
                <ul className="space-y-2.5 text-xs text-white/70 font-mono pt-4 border-t border-white/5">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Up to 15 invoices / month</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>PDF Generation & InstaPay links</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Expense tracking & 14% VAT</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => {
                  setSelectedPlan("free");
                  navigate("/auth?mode=signup");
                }}
                className="w-full py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs font-mono transition-colors"
              >
                {isAr ? "ابدأ مجاناً" : "Select Starter"}
              </button>
            </div>

            {/* Pro Plan (Highlighted) */}
            <div className="pro-card p-8 rounded-3xl bg-gradient-to-b from-[#141E18] to-[#0A0A0A] border-2 border-emerald-500/50 relative flex flex-col justify-between space-y-6 shadow-2xl shadow-emerald-500/10">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-emerald-500 text-black text-[10px] font-bold font-mono uppercase tracking-wider">
                {isAr ? "الأكثر طلباً للشركات" : "Most Popular"}
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-white">Professional</h3>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">
                    Pro
                  </span>
                </div>
                <div className="flex items-baseline gap-1 font-mono">
                  <span className="text-4xl font-black text-emerald-400">299</span>
                  <span className="text-xs text-white/50">EGP / mo</span>
                </div>
                <p className="text-xs text-white/60">
                  {isAr ? "للشركات الصغيرة ومقدمي الخدمات التجارية." : "Everything small businesses need to grow fast."}
                </p>
                <ul className="space-y-2.5 text-xs text-white/80 font-mono pt-4 border-t border-white/10">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Unlimited Invoices & PDF Export</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Full AI Accountant Agent (Voice & Text)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>WhatsApp 1-Click Reminder Integration</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Real-time Mobile + Web Cloud Sync</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => {
                  setSelectedPlan("pro");
                  navigate("/auth?mode=signup");
                }}
                className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs font-mono shadow-xl shadow-emerald-500/20 transition-all"
              >
                {isAr ? "اختيار باقة المحترفين" : "Select Pro Plan"}
              </button>
            </div>

            {/* Business Plan */}
            <div className="p-8 rounded-3xl bg-[#0A0A0A] border border-white/10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-white">Business Enterprise</h3>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-white/5 text-white/50">
                    Scale
                  </span>
                </div>
                <div className="flex items-baseline gap-1 font-mono">
                  <span className="text-4xl font-black text-white">699</span>
                  <span className="text-xs text-white/50">EGP / mo</span>
                </div>
                <p className="text-xs text-white/50">
                  {isAr ? "للوكالات والمؤسسات متعددة الفروع والموظفين." : "For agencies and multi-member operations."}
                </p>
                <ul className="space-y-2.5 text-xs text-white/70 font-mono pt-4 border-t border-white/5">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Unlimited everything + Multiple staff seats</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Automated Quarterly VAT Tax Report</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Custom Brand Domain & Payment Portal</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => {
                  setSelectedPlan("business");
                  navigate("/auth?mode=signup");
                }}
                className="w-full py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs font-mono transition-colors"
              >
                {isAr ? "اختيار باقة الأعمال" : "Select Business Plan"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Final call-to-action → the dedicated /auth experience */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[#080808] border-t border-white/5">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {isAr ? "جاهز للبدء؟" : "Ready to get started?"}
          </h2>
          <p className="text-sm text-white/50 max-w-lg mx-auto">
            {isAr
              ? "أنشئ حساب منشأتك في دقائق — بريد إلكتروني أو حساب Google. لا حاجة لبطاقة."
              : "Create your business account in minutes — email or Google. No card required."}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => navigate("/auth?mode=signup")}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-brand hover:bg-brand-hover text-white font-extrabold text-sm shadow-xl shadow-brand/20 flex items-center justify-center gap-2 transition-all"
            >
              <span>{isAr ? "إنشاء حساب" : "Create account"}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </button>
            <button
              onClick={() => navigate("/auth")}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-sm transition-all"
            >
              {isAr ? "تسجيل الدخول" : "Sign in"}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/5 py-8 px-4 text-center text-xs text-white/40 font-mono">
        <p>Raqimo · رقيمو © 2026. Two-Platform SaaS Financial Suite.</p>
        <p className="text-[10px] text-white/20 mt-1">
          {isAr ? "بياناتك محمية ومزامنة بأمان." : "Your data is protected and securely synced."}
        </p>
      </footer>
    </div>
  );
};
