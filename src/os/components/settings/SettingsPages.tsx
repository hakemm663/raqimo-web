import React, { useState } from "react";
import {
  Settings,
  Sliders,
  Bell,
  Lock,
  CreditCard,
  Save,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ListChecks,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { useApp } from "../../../context/AppContext";
import { PageHeader } from "../shared/PageHeader";
import { CurrencyCode } from "../../types/shared";

export const SettingsPages: React.FC<{
  section:
    | "settings-profile"
    | "settings-workspace"
    | "settings-notifications"
    | "settings-security"
    | "settings-plan";
}> = ({ section }) => {
  const { data, language, updateBusinessProfile, setActiveSection, pushToast } = useWorkspace();
  const isAr = language === "ar";
  const bp = data.businessProfile;

  const [name, setName] = useState(bp.name);
  const [city, setCity] = useState(bp.city);
  // Currency and VAT are business settings on the server (PATCH /businesses/:id).
  const app = useApp();
  const currency = app.business.defaultCurrency || "EGP";
  const vatRate = Number(app.business.defaultVatRate ?? 14);
  const [taxRate, setTaxRate] = useState(String(vatRate));
  const [saving, setSaving] = useState(false);
  const save = async (patch: { defaultCurrency?: CurrencyCode; defaultVatRate?: number }) => {
    setSaving(true);
    const r = await app.updateBusinessProfile(patch);
    setSaving(false);
    pushToast(
      r.success ? (isAr ? "تم الحفظ" : "Saved") : (isAr ? "تعذر الحفظ" : "Could not save"),
      r.success ? undefined : String(r.error ?? ""),
      r.success ? "success" : "error"
    );
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateBusinessProfile({
      name: name.trim() || bp.name,
      city: city.trim() || bp.city,
    });
  };

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      <PageHeader
        icon={
          section === "settings-workspace" ? (
            <Sliders className="w-5 h-5" />
          ) : section === "settings-notifications" ? (
            <Bell className="w-5 h-5" />
          ) : section === "settings-security" ? (
            <Lock className="w-5 h-5" />
          ) : section === "settings-plan" ? (
            <CreditCard className="w-5 h-5" />
          ) : (
            <Settings className="w-5 h-5" />
          )
        }
        breadcrumb={isAr ? "الإعدادات" : "Workspace Settings"}
        title={
          section === "settings-workspace"
            ? isAr
              ? "العملة والضريبة"
              : "Currency & tax"
            : section === "settings-notifications"
            ? isAr
              ? "تفضيلات التنبيهات"
              : "Notification Preferences"
            : section === "settings-security"
            ? isAr
              ? "الأمان وسجل التدقيق"
              : "Security & access"
            : section === "settings-plan"
            ? isAr
              ? "الاشتراك وخطة المنشأة"
              : "Subscription & Plan Usage"
            : isAr
            ? "ملف المنشأة والهوية"
            : "Business Profile & Identity"
        }
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "settings-profile", en: "Business Profile", ar: "ملف المنشأة", icon: Settings },
            { id: "settings-ai", en: "Business & AI knowledge", ar: "معرفة النشاط والذكاء", icon: Sparkles },
            { id: "settings-automations", en: "Onboarding checklists", ar: "قوائم التهيئة", icon: ListChecks },
            { id: "settings-workspace", en: "Workspace & Currency", ar: "العملة والمخزون", icon: Sliders },
            { id: "settings-notifications", en: "Notifications", ar: "التنبيهات", icon: Bell },
            { id: "settings-security", en: "Security", ar: "الأمان", icon: Lock },
            { id: "settings-plan", en: "Plan", ar: "الخطة", icon: CreditCard },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveSection(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                section === t.id
                  ? "bg-brand-gradient text-white"
                  : "bg-[#0F0F0F] border border-white/10 text-white/70 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? t.ar : t.en}</span>
            </button>
          );
        })}
      </div>

      {section === "settings-profile" && (
        <form onSubmit={saveProfile} className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-white/60">{isAr ? "اسم المنشأة" : "Business Name"}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-white/60">{isAr ? "المدينة / المقر" : "Headquarters City"}</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
              />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-brand-gradient text-white font-bold flex items-center gap-1.5 cursor-pointer">
            <Save className="w-3.5 h-3.5" />
            <span>{isAr ? "حفظ التعديلات" : "Save Business Profile"}</span>
          </button>
        </form>
      )}

      {section === "settings-workspace" && (
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-5 text-xs">
          <div className="space-y-2">
            <label className="font-bold text-white block">{isAr ? "العملة الافتراضية" : "Default currency"}</label>
            <p className="text-white/50 text-[11px]">
              {isAr ? "تُستخدم للفواتير والطلبات والتقارير الجديدة." : "Used for new invoices, orders and reports."}
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={isAr ? "العملة الافتراضية" : "Default currency"}>
              {(["EGP", "USD", "SAR", "AED", "EUR"] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={currency === c}
                  disabled={saving}
                  onClick={() => currency !== c && save({ defaultCurrency: c })}
                  className={`px-4 py-2 rounded-xl font-mono font-bold cursor-pointer border disabled:opacity-60 ${
                    currency === c
                      ? "bg-brand-gradient text-white border-transparent"
                      : "bg-[#0A0A0A] border-white/10 text-white/70"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(taxRate);
              if (taxRate.trim() === "" || !Number.isFinite(n) || n < 0 || n > 100) {
                pushToast(isAr ? "أدخل نسبة بين 0 و100" : "Enter a rate between 0 and 100", undefined, "warning");
                return;
              }
              void save({ defaultVatRate: n });
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="space-y-1">
              <label htmlFor="ws-vat" className="text-white/60">{isAr ? "نسبة ضريبة القيمة المضافة الافتراضية (%)" : "Default VAT (%)"}</label>
              <input
                id="ws-vat"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-32 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={saving || Number(taxRate) === vatRate}
              className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isAr ? "حفظ الضريبة" : "Save VAT"}
            </button>
            <p className="basis-full text-white/50 text-[11px]">
              {isAr ? "تُطبّق على البنود الجديدة التي لا تحدد نسبة خاصة بها." : "Applied to new lines that don't set their own rate."}
            </p>
          </form>
        </div>
      )}

      {section === "settings-notifications" && (
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3 text-xs">
          {[
            { en: "Overdue invoice & WhatsApp inquiry alerts", ar: "تنبيهات الفواتير المتأخرة واستفسارات واتساب" },
            { en: "Low-stock inventory threshold warnings", ar: "تنبيهات انخفاض المخزون عن الحد الأدنى" },
            { en: "Delayed courier & delivery SLA alerts", ar: "تنبيهات تأخر التوصيلات" },
            { en: "Employee leave approval & AI Level-3 queues", ar: "إشعارات اعتماد الإجازات وإجراءات الذكاء الاصطناعي" },
          ].map((item, i) => (
            <div key={i} className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-center justify-between">
              <span className="font-semibold text-white">{isAr ? item.ar : item.en}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[10px]">
                ENABLED
              </span>
            </div>
          ))}
        </div>
      )}

      {section === "settings-security" && (
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4 text-xs">
          <div className="flex items-center gap-2 text-emerald-400 font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>{isAr ? "ضمانات الأمان في بيئة العرض" : "Secrets stay on the Raqimo server — never in your browser"}</span>
          </div>
          <ul className="space-y-2 text-white/70 list-disc ps-5">
            <li>Zero client-side API secrets stored in browser storage.</li>
            <li>Level 4 destructive AI operations are hard-blocked at both policy and UI levels.</li>
            <li>Public Delivery Tracking (TRK-*) redacts employee internal profiles and cost margins.</li>
            <li>Production deployment requires backend JWT auth, server-side RBAC enforcement, and Meta App Review verification.</li>
          </ul>
        </div>
      )}

      {section === "settings-plan" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-cyan-500/30 space-y-3">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
              CURRENT DEMO PLAN
            </span>
            <h3 className="text-lg font-black text-white">{bp.planName}</h3>
            <p className="text-white/60">Renewal Date: {bp.renewalDate} · Seats: {bp.seatsUsed}/{bp.seatsLimit}</p>
            <div className="space-y-1.5 text-white/80">
              <div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Full CRM, Tasks & Finance OS</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Unified Social Inbox & Meta Sandbox</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Multi-warehouse Inventory & Deliveries</div>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/60 text-[10px] font-bold">
              PRODUCTION ENTERPRISE
            </span>
            <h3 className="text-lg font-black text-white">Raqimo Cloud Enterprise</h3>
            <p className="text-white/60">
              {isAr
                ? "يتطلب ربط الخادم، بوابة الدفع، وتوثيق حسابات Meta الرسمية."
                : "Includes dedicated backend, Stripe/Paymob billing, live Meta Cloud API & encrypted AI vault."}
            </p>
            <button
              onClick={() => updateBusinessProfile({ planStatus: "Demo Active" })}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold cursor-pointer"
            >
              {isAr ? "تأكيد وضع العرض النشط" : "Demo Plan Active"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
