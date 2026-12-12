import React, { useState } from "react";
import {
  Settings,
  Sliders,
  Bell,
  Lock,
  CreditCard,
  Save,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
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
  const { data, language, updateBusinessProfile, resetDemoData, setActiveSection, setCurrency } =
    useWorkspace();
  const isAr = language === "ar";
  const bp = data.businessProfile;

  const [name, setName] = useState(bp.name);
  const [city, setCity] = useState(bp.city);
  const [taxRate, setTaxRate] = useState(String(bp.taxRatePercent));

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateBusinessProfile({
      name: name.trim() || bp.name,
      city: city.trim() || bp.city,
      taxRatePercent: Number(taxRate) || 0,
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
              ? "العملة والضرائب وقواعد المخزون"
              : "Currency, Tax & Stock Rules"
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
            <label className="font-bold text-white block">{isAr ? "العملة الافتراضية" : "Display Currency"}</label>
            <div className="flex flex-wrap gap-2">
              {(["USD", "EGP", "SAR", "AED"] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setCurrency(c)}
                  className={`px-4 py-2 rounded-xl font-mono font-bold cursor-pointer border ${
                    bp.defaultCurrency === c
                      ? "bg-brand-gradient text-white border-transparent"
                      : "bg-[#0A0A0A] border-white/10 text-white/70"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-[#0A0A0A] border border-white/5">
            <div>
              <p className="font-bold text-white">{isAr ? "منع المخزون السالب" : "Enforce Non-Negative Inventory"}</p>
              <p className="text-white/50 text-[11px]">
                {isAr ? "يمنع تأكيد أو خصم كميات غير متوفرة في المستودع." : "Blocks stock movements or order reservations below 0 available."}
              </p>
            </div>
            <button
              onClick={() => updateBusinessProfile({ allowNegativeStock: !bp.allowNegativeStock })}
              className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                !bp.allowNegativeStock ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"
              }`}
            >
              {!bp.allowNegativeStock ? "STRICT GUARD ON" : "ALLOW NEGATIVE"}
            </button>
          </div>

          <form onSubmit={saveProfile} className="flex items-end gap-3">
            <div className="space-y-1">
              <label className="text-white/60">{isAr ? "نسبة الضريبة (%)" : "Default VAT / Tax (%)"}</label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-32 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold cursor-pointer">
              {isAr ? "تحديث الضريبة" : "Update Tax"}
            </button>
          </form>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            <span className="text-white/60">{isAr ? "مسح سجلات CRM والمهام والعمليات والموارد البشرية المحفوظة على هذا الجهاز" : "Clear the CRM, tasks, operations and HR records saved on this device"}</span>
            <button
              onClick={resetDemoData}
              className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? "إعادة تعيين الكل" : "Clear local records"}</span>
            </button>
          </div>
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
