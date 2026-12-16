import React, { useState } from "react";
import { Sun, CheckSquare, Truck, Handshake, ShoppingBag, Boxes, CalendarRange, Store, MapPin, Lock } from "lucide-react";
import { PageHeader, GlassCard, StatCard } from "../../../components/v2/ui";
import { osApi, ModuleKey } from "../../../lib/osApi";
import { Body, Field, ActionError, inputCls, label, currentPosition, invalidateAccess, useAccess, useAction, useLang, useLoad } from "../shared";

/** Home for employees (and a "today" strip for owners): only what this person should act on now. */
export const MyDayPage: React.FC<{ go: (section: string) => void }> = ({ go }) => {
  const { t, isAr } = useLang();
  const { ctx } = useAccess();
  const today = useLoad(() => osApi.workspace.today());
  const d = today.data ?? {};
  const cards: { key: keyof typeof d; en: string; ar: string; icon: React.ReactNode; to: string; tone?: "warning" | "negative" }[] = [
    { key: "myOpenTasks", en: "My open tasks", ar: "مهامي المفتوحة", icon: <CheckSquare className="w-4 h-4" />, to: "tasks-my" },
    { key: "myOverdueTasks", en: "Overdue", ar: "متأخرة", icon: <CheckSquare className="w-4 h-4" />, to: "tasks-my", tone: "negative" },
    { key: "activeDeliveries", en: "Active deliveries", ar: "توصيلات نشطة", icon: <Truck className="w-4 h-4" />, to: "ops-deliveries" },
    { key: "followUpsDue", en: "Follow-ups due", ar: "متابعات مستحقة", icon: <Handshake className="w-4 h-4" />, to: "crm-followups", tone: "warning" },
    { key: "openDeals", en: "Open deals", ar: "صفقات مفتوحة", icon: <Handshake className="w-4 h-4" />, to: "crm-deals" },
    { key: "ordersToFulfil", en: "Orders to fulfil", ar: "طلبات للتجهيز", icon: <ShoppingBag className="w-4 h-4" />, to: "ops-orders", tone: "warning" },
    { key: "lowStock", en: "Running low", ar: "على وشك النفاد", icon: <Boxes className="w-4 h-4" />, to: "ops-inventory", tone: "warning" },
    { key: "pendingLeave", en: "Leave to approve", ar: "إجازات للموافقة", icon: <CalendarRange className="w-4 h-4" />, to: "hr-leave", tone: "warning" },
  ];
  const name = ctx?.me.displayName?.split(" ")[0];
  return (
    <div className="space-y-6">
      <PageHeader breadcrumb={ctx ? `${ctx.business.name ?? ""} · ${label(isAr, ctx.me.role)}` : undefined}
        title={name ? t(`Good to see you, ${name}`, `أهلًا ${name}`) : t("Your day", "يومك")}
        subtitle={t("Everything that needs you today, in one place.", "كل ما يحتاجك اليوم في مكان واحد.")} icon={<Sun className="w-5 h-5" />} />
      <Body loading={today.loading} error={today.error} onRetry={today.reload}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards.filter((c) => d[c.key] !== undefined).map((c) => (
            <button key={c.key} className="text-start" onClick={() => go(c.to)}>
              <StatCard label={t(c.en, c.ar)} value={d[c.key] ?? 0} icon={c.icon} tone={(d[c.key] ?? 0) > 0 ? c.tone ?? "default" : "default"} />
            </button>
          ))}
        </div>
      </Body>
    </div>
  );
};

const TYPES: [string, string, string][] = [
  ["freelancer", "Freelancer", "عمل حر"], ["agency", "Agency / studio", "وكالة / استوديو"], ["services", "Services", "خدمات"],
  ["retail", "Retail shop", "محل تجزئة"], ["pharmacy", "Pharmacy", "صيدلية"], ["furniture", "Furniture", "أثاث"],
  ["restaurant", "Restaurant / café", "مطعم / كافيه"], ["ecommerce", "Online store", "متجر إلكتروني"], ["other", "Other", "أخرى"],
];
const MODULE_LABEL: Record<ModuleKey, [string, string]> = {
  dashboard: ["Dashboard", "لوحة التحكم"], invoices: ["Invoices", "الفواتير"], expenses: ["Expenses", "المصروفات"], customers: ["Customers", "العملاء"],
  products: ["Products", "المنتجات"], crm: ["Sales pipeline", "مسار المبيعات"], orders: ["Orders", "الطلبات"], pos: ["Counter sales (POS)", "الكاشير"],
  inventory: ["Stock", "المخزون"], deliveries: ["Deliveries", "التوصيل"], projects: ["Projects", "المشاريع"], tasks: ["Tasks", "المهام"],
  team: ["Team", "الفريق"], attendance: ["Attendance & leave", "الحضور والإجازات"], reports: ["Reports", "التقارير"], ai: ["Raqimo AI", "رقيمو AI"], settings: ["Settings", "الإعدادات"],
};

/** Owner: what kind of business is this → Raqimo switches on the right modules; shop location for attendance. */
export const WorkspaceSetupPage: React.FC = () => {
  const { t, isAr } = useLang();
  const { ctx } = useAccess();
  const presets = useLoad(() => osApi.workspace.presets());
  const [type, setType] = useState<string | null>(null);
  const [mods, setMods] = useState<ModuleKey[] | null>(null);
  const [geo, setGeo] = useState<{ lat: string; lng: string; r: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const act = useAction();
  const curType = type ?? ctx?.business.type ?? "";
  const curMods = mods ?? ctx?.enabledModules ?? [];
  const g = geo ?? { lat: ctx?.business.geofence?.lat?.toString() ?? "", lng: ctx?.business.geofence?.lng?.toString() ?? "", r: ctx?.business.geofence?.radiusM?.toString() ?? "150" };
  // An account runs one kind of business: once chosen, only the tools can change (Raqimo's own accounts excepted).
  const typeLocked = !!ctx?.business.type && ctx.business.canSwitchType === false;
  const pickType = (v: string) => { if (typeLocked) return; setType(v); setMods(presets.data?.typePresets[v] ?? null); };
  const toggle = (m: ModuleKey) => setMods(curMods.includes(m) ? curMods.filter((x) => x !== m) : [...curMods, m]);
  const useHere = async () => { const p = await currentPosition(); if (p) setGeo({ lat: p.lat.toFixed(6), lng: p.lng.toFixed(6), r: g.r }); };
  const save = async () => {
    setSaved(false);
    const r = await act.run(() => osApi.workspace.update({
      businessType: (!typeLocked && curType) || undefined, enabledModules: curMods,
      ...(g.lat && g.lng ? { geofenceLat: Number(g.lat), geofenceLng: Number(g.lng), geofenceRadiusM: Number(g.r) || 150 } : {}),
    }));
    if (r.success) { invalidateAccess(); setSaved(true); setTimeout(() => window.location.reload(), 600); }
  };
  return (
    <div className="space-y-6">
      <PageHeader breadcrumb={t("SETTINGS", "الإعدادات")} title={t("Your business setup", "إعداد نشاطك")}
        subtitle={t("Tell Raqimo what you do — it switches on the tools you need and hides the rest.", "أخبر رقيمو بطبيعة نشاطك — وسيفعّل الأدوات التي تحتاجها ويخفي الباقي.")} icon={<Store className="w-5 h-5" />} />
      <Body loading={presets.loading} error={presets.error} onRetry={presets.reload}>
        <GlassCard className="space-y-3">
          <h2 className="font-bold rqx-strong flex items-center gap-2">{typeLocked && <Lock className="w-4 h-4" />}{t("Business type", "نوع النشاط")}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {TYPES.map(([v, en, ar]) => {
              const locked = typeLocked && curType !== v;
              return (
                <button key={v} onClick={() => pickType(v)} disabled={locked} aria-pressed={curType === v}
                  className={`rqx-chip justify-center !py-3 ${curType === v ? "is-on" : ""} ${locked ? "opacity-40 cursor-not-allowed" : ""}`}>{isAr ? ar : en}</button>
              );
            })}
          </div>
          {typeLocked && (
            <p className="rqx-sub text-sm">{t(
              "Set when you signed up. An account runs one kind of business; to run another kind, create a separate Raqimo account. You can still turn tools on and off below.",
              "تم تحديده عند التسجيل. كل حساب يدير نوع نشاط واحدًا؛ لإدارة نوع آخر أنشئ حسابًا منفصلًا في رقيمو. يمكنك تفعيل الأدوات أو إيقافها بالأسفل.",
            )}</p>
          )}
        </GlassCard>
        <GlassCard className="space-y-3">
          <h2 className="font-bold rqx-strong">{t("Modules", "الأدوات")}</h2>
          <div className="flex flex-wrap gap-2">
            {(presets.data?.modules ?? []).filter((m) => m !== "settings" && m !== "dashboard").map((m) => (
              <button key={m} onClick={() => toggle(m)} className={`rqx-chip ${curMods.includes(m) ? "is-on" : ""}`} aria-pressed={curMods.includes(m)}>{MODULE_LABEL[m]?.[isAr ? 1 : 0] ?? m}</button>
            ))}
          </div>
        </GlassCard>
        <GlassCard className="space-y-3">
          <h2 className="font-bold rqx-strong flex items-center gap-2"><MapPin className="w-4 h-4" />{t("Workplace location (attendance)", "موقع العمل (للحضور)")}</h2>
          <p className="rqx-sub text-sm">{t("Clock-ins within this radius count as on site.", "الحضور داخل هذا النطاق يُحسب في الموقع.")}</p>
          <div className="grid sm:grid-cols-[1fr_1fr_120px_auto] gap-2 items-end">
            <Field label={t("Latitude", "خط العرض")}><input className={inputCls} value={g.lat} onChange={(e) => setGeo({ ...g, lat: e.target.value })} /></Field>
            <Field label={t("Longitude", "خط الطول")}><input className={inputCls} value={g.lng} onChange={(e) => setGeo({ ...g, lng: e.target.value })} /></Field>
            <Field label={t("Radius (m)", "النطاق (م)")}><input className={inputCls} inputMode="numeric" value={g.r} onChange={(e) => setGeo({ ...g, r: e.target.value.replace(/\D/g, "") })} /></Field>
            <button className="rqx-chip" onClick={useHere}>{t("Use my location", "استخدم موقعي")}</button>
          </div>
        </GlassCard>
        <ActionError error={act.error} />
        <div className="flex justify-end gap-2 items-center">
          {saved && <span className="rqx-sub text-sm">{t("Saved — updating your workspace…", "تم الحفظ — جارٍ تحديث مساحة العمل…")}</span>}
          <button className="rqx-btn" disabled={act.busy} onClick={save}>{t("Save setup", "حفظ الإعداد")}</button>
        </div>
      </Body>
    </div>
  );
};
