import React from "react";
import { ArrowRight, Boxes, Crown, FolderKanban, Handshake, Hourglass, PackageCheck, Sparkles, TrendingUp, Users } from "lucide-react";
import { apiRequest } from "../../lib/api";
import type { Terminology } from "../../features/verticals/registry";
import { raqimoApi } from "../../lib/api";
import { GlassCard } from "../../components/v2/ui";
import { Avatar } from "../../components/v2/Avatar";
import { ErrorBox, Loading, useLoad } from "../hr/ui";
import { VerdictBadge } from "../../components/ai/VerdictBadge";

export type Period = "month" | "30d" | "quarter" | "ytd";
type Load<T> = { data: T | null; loading: boolean; error: string | null; reload: () => void };

export const unwrap = async <T,>(p: Promise<{ success: boolean; data?: T; error?: string }>) => {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not load.");
  return r.data as T;
};

/** "EGP 80K" — short enough for a stat tile; the exact figure goes in the tooltip. */
export function compactMoney(n: number | null | undefined, currency: string, isAr: boolean) {
  const v = Number(n ?? 0);
  const num = new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
  if (currency === "USD") return isAr ? `${num} $` : `$${num}`;
  return isAr ? `${num} ${currency === "EGP" ? "ج.م" : currency}` : `${currency} ${num}`;
}

/** English count noun: 1 invoice / 3 invoices. */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface WidgetCtx {
  t: (en: string, ar: string) => string;
  isAr: boolean;
  money: (n: number | null | undefined, cur?: string) => string;
  currency: string;
  terms: Terminology;
  period: Period;
  go: (section: string) => void;
}

/** One overview panel: the shared report panel, full height, with a link to the page behind it. */
export const Panel: React.FC<{
  icon: React.ElementType; title: string; aside?: React.ReactNode; footer?: { label: string; onClick: () => void };
  className?: string; children: React.ReactNode;
}> = ({ icon: I, title, aside, footer, className = "", children }) => (
  <GlassCard as="section" className={`h-full flex flex-col gap-4 min-w-0 ${className}`}>
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0"><span className="rqx-chip-icon shrink-0" aria-hidden="true"><I /></span><h2 className="text-sm font-bold rqx-strong truncate">{title}</h2></div>
      {aside && <span className="text-xs rqx-muted shrink-0">{aside}</span>}
    </div>
    <div className="flex-1 min-h-0 space-y-2">{children}</div>
    {footer && <button className="self-start inline-flex items-center gap-1.5 min-h-9 text-xs font-bold text-cyan-400 cursor-pointer" onClick={footer.onClick}>{footer.label}<ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" /></button>}
  </GlassCard>
);

/** One number inside a panel. */
const Stat: React.FC<{ label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "rose" | "amber" | "green" }> = ({ label, value, hint, tone }) => (
  <div className="p-3 rounded-2xl rq-inset border min-w-0">
    <p className="text-xs rqx-muted">{label}</p>
    <p className={`mt-1 text-lg font-bold leading-tight tabular-nums ${tone === "rose" ? "rqx-negative" : tone === "amber" ? "rqx-warning" : "rqx-strong"}`}>{typeof value === "number" ? value.toLocaleString(document.documentElement.dir === "rtl" ? "ar-EG" : "en-US") : value}</p>
    {hint && <p className="mt-0.5 text-xs rqx-muted">{hint}</p>}
  </div>
);

const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-sm rqx-muted py-6 text-center leading-relaxed">{children}</p>
);

/** Shared loading / error frame for panels that fetch their own data. */
function Body<T>({ load, children }: { load: Load<T>; children: (d: T) => React.ReactNode }) {
  if (load.error) return <ErrorBox message={load.error} onRetry={load.reload} />;
  if (load.loading && load.data == null) return <Loading />;
  return <>{load.data != null ? children(load.data) : null}</>;
}

export const Row: React.FC<{ title: string; sub?: React.ReactNode; value: React.ReactNode; tone?: "rose" | "amber"; lead?: React.ReactNode; onClick?: () => void }> = ({ title, sub, value, tone, lead, onClick }) => (
  <button type="button" onClick={onClick} className="w-full flex items-center gap-3 p-2.5 rounded-2xl rq-inset border text-start cursor-pointer">
    {lead}
    <span className="min-w-0 flex-1"><b className="text-[13px] font-semibold rqx-strong block truncate">{title}</b>{sub != null && <span className="text-xs rqx-muted block truncate">{sub}</span>}</span>
    <span className={`text-[13px] font-bold shrink-0 tabular-nums ${tone === "rose" ? "rqx-negative" : tone === "amber" ? "rqx-warning" : "rqx-strong"}`}>{value}</span>
  </button>
);

const PERIOD_LABEL: Record<Period, [string, string]> = {
  month: ["This month", "هذا الشهر"], "30d": ["Last 30 days", "آخر 30 يومًا"], quarter: ["This quarter", "هذا الربع"], ytd: ["This year", "هذا العام"],
};
const clientsWord = (terms: Terminology) => terms.customers.en === "Clients";

// ── Panels on data the page already loads ────────────────────────────────────

export const SalesPanel: React.FC<{ ctx: WidgetCtx; crm: Load<any> }> = ({ ctx, crm }) => {
  const { t, money, currency, isAr, go } = ctx;
  return (
    <Panel icon={Handshake} title={t("Sales", "المبيعات")} footer={{ label: t("Sales overview", "نظرة المبيعات"), onClick: () => go("crm-overview") }}>
      <Body load={crm}>{(d) => (
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t("Won this month", "مكسوب هذا الشهر")} value={<span title={money(d.pipeline.wonValueThisMonth)}>{compactMoney(d.pipeline.wonValueThisMonth, currency, isAr)}</span>} tone="green" />
          <Stat label={t("Open pipeline", "صفقات مفتوحة")} value={<span title={money(d.pipeline.openValue)}>{compactMoney(d.pipeline.openValue, currency, isAr)}</span>}
            hint={t(plural(d.pipeline.openCount, "deal", "deals"), `${d.pipeline.openCount} صفقة`)} />
          <Stat label={t("Active leads", "عملاء محتملون")} value={d.leads.open} />
          <Stat label={t("Follow-ups today", "متابعات اليوم")} value={d.followUps.today} tone={d.followUps.overdue ? "rose" : undefined}
            hint={d.followUps.overdue ? t(`${d.followUps.overdue} overdue`, `${d.followUps.overdue} متأخرة`) : undefined} />
        </div>
      )}</Body>
    </Panel>
  );
};

export const TeamPanel: React.FC<{ ctx: WidgetCtx; hr: Load<any> }> = ({ ctx, hr }) => {
  const { t, go } = ctx;
  return (
    <Panel icon={Users} title={t("Team today", "الفريق اليوم")} footer={{ label: t("Team & HR", "الفريق"), onClick: () => go("hr-overview") }}>
      <Body load={hr}>{(d) => d.activeEmployees === 0 ? (
        <Empty>{t("No one on the team yet. Add employees to track attendance, shifts and leave.", "لا يوجد موظفون بعد. أضف موظفيك لمتابعة الحضور والورديات والإجازات.")}</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t("Present", "حاضر")} value={t(`${d.presentToday} of ${d.activeEmployees}`, `${d.presentToday} من ${d.activeEmployees}`)} tone="green" />
          <Stat label={t("Late", "متأخر")} value={d.lateToday} tone={d.lateToday ? "amber" : undefined} />
          <Stat label={t("On leave", "في إجازة")} value={d.onLeaveToday} />
          <Stat label={t("Leave to approve", "إجازات للموافقة")} value={d.pendingLeave} tone={d.pendingLeave ? "amber" : undefined} />
        </div>
      )}</Body>
    </Panel>
  );
};

export const AiPanel: React.FC<{ ctx: WidgetCtx; audit: Load<any>; className?: string }> = ({ ctx, audit, className }) => {
  const { t, isAr, go } = ctx;
  return (
    <Panel icon={Sparkles} title={t("Raqimo AI summary", "ملخص رقيمو الذكي")} className={className}
      footer={{ label: t("Ask Raqimo", "اسأل رقيمو"), onClick: () => go("ai") }}>
      <Body load={audit}>{(d) => (
        <div className="space-y-2">
          <VerdictBadge verdict={d.verdict} reasons={d.reasons} isAr={isAr} />
          <p className="text-sm font-black text-white">{isAr ? d.headline.ar : d.headline.en}</p>
          <p className="text-xs text-white/60 leading-relaxed">{isAr ? d.summary.ar : d.summary.en}</p>
          {(d.actions ?? []).slice(0, 3).length > 0 && (
            <ul className="space-y-1.5">
              {(d.actions ?? []).slice(0, 3).map((a: any, i: number) => (
                <li key={i} className="flex gap-2 text-[11px] text-white/75"><span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />{isAr ? a.ar : a.en}</li>
              ))}
            </ul>
          )}
        </div>
      )}</Body>
    </Panel>
  );
};

/** Orders / deliveries / low stock counts from `/workspace/today` (backend records). */
export const OperationsPanel: React.FC<{ ctx: WidgetCtx; today: Load<any>; modules: { orders: boolean; deliveries: boolean } }> = ({ ctx, today, modules }) => {
  const { t, terms, go } = ctx;
  return (
    <Panel icon={PackageCheck} title={t("Operations today", "العمليات اليوم")}
      footer={modules.orders ? { label: t(`Open ${terms.orders.en.toLowerCase()}`, `افتح ${terms.orders.ar}`), onClick: () => go("ops-orders") } : modules.deliveries ? { label: t("Open deliveries", "افتح التوصيل"), onClick: () => go("ops-deliveries") } : undefined}>
      <Body load={today}>{(d) => (
        <div className="grid grid-cols-2 gap-2">
          {modules.orders && d.ordersToFulfil != null && <Stat label={t(`${terms.orders.en} to prepare`, `${terms.orders.ar} للتجهيز`)} value={d.ordersToFulfil} tone={d.ordersToFulfil ? "amber" : undefined} />}
          {modules.deliveries && d.activeDeliveries != null && <Stat label={t("Deliveries on the way", "توصيلات جارية")} value={d.activeDeliveries} />}
        </div>
      )}</Body>
    </Panel>
  );
};

// ── Panels that fetch their own data ─────────────────────────────────────────

export const TopCustomersPanel: React.FC<{ ctx: WidgetCtx; className?: string }> = ({ ctx, className }) => {
  const { t, money, period, go, terms } = ctx;
  const load = useLoad(() => unwrap<any[]>(raqimoApi.getTopCustomers({ period, limit: 5 })), [period]);
  const clients = clientsWord(terms);
  return (
    <Panel icon={Crown} title={clients ? t("Top clients", "أهم العملاء") : t("Top customers", "أهم العملاء")} className={className}
      aside={t(...PERIOD_LABEL[period])} footer={{ label: t(`All ${terms.customers.en.toLowerCase()}`, `كل ${terms.customers.ar}`), onClick: () => go("customers") }}>
      <Body load={load}>{(rows) => rows.length === 0 ? (
        <Empty>{t("No invoices issued in this period yet. Your biggest customers by amount invoiced show here.", "لا فواتير صادرة في هذه الفترة بعد. سيظهر هنا أكبر عملائك حسب قيمة الفواتير.")}</Empty>
      ) : rows.slice(0, 5).map((c: any) => (
        <Row key={c.customer_id ?? c.name} lead={<Avatar name={c.name} size={34} />} title={c.name} value={money(c.invoiced)} onClick={() => go("customers")}
          sub={Number(c.outstanding) > 0 ? t(`${money(c.outstanding)} unpaid`, `${money(c.outstanding)} غير مدفوع`) + (c.oldest_overdue_days > 0 ? t(` · oldest ${c.oldest_overdue_days} days late`, ` · أقدمها متأخر ${c.oldest_overdue_days} يومًا`) : "") : t("Fully paid", "مدفوع بالكامل")} />
      ))}</Body>
    </Panel>
  );
};

export const TopProductsPanel: React.FC<{ ctx: WidgetCtx; className?: string }> = ({ ctx, className }) => {
  const { t, money, period, go, terms } = ctx;
  const load = useLoad(() => unwrap<any[]>(raqimoApi.getTopProducts({ period })), [period]);
  const services = terms.products.en === "Services";
  return (
    <Panel icon={TrendingUp} title={services ? t("Top services", "أكثر الخدمات مبيعًا") : t("Best sellers", "الأكثر مبيعًا")} className={className}
      aside={t(...PERIOD_LABEL[period])} footer={{ label: t(`All ${terms.products.en.toLowerCase()}`, `كل ${terms.products.ar}`), onClick: () => go("products") }}>
      <Body load={load}>{(rows) => rows.length === 0 ? (
        <Empty>{services
          ? t("Nothing invoiced in this period yet. Add your services to invoice lines to see which ones earn the most.", "لا شيء مفوتر في هذه الفترة بعد. أضف خدماتك إلى بنود الفواتير لترى أيها يحقق أكثر.")
          : t("Nothing sold in this period yet. Products on your invoices show here, ranked by revenue.", "لم يُبع شيء في هذه الفترة بعد. تظهر هنا المنتجات المفوترة مرتبة حسب الإيراد.")}</Empty>
      ) : rows.slice(0, 5).map((p: any) => (
        <Row key={p.product_id ?? p.name} title={p.name} value={money(p.revenue)} onClick={() => go("products")}
          sub={t(`${Number(p.quantity)} sold · ${plural(p.invoice_count, "invoice", "invoices")}`, `${Number(p.quantity)} مُباع · ${p.invoice_count} فاتورة`)} />
      ))}</Body>
    </Panel>
  );
};

const AGING_ORDER = ["not_due", "no_due_date", "1_30", "31_60", "61_90", "90_plus"] as const;
const AGING_LABEL: Record<string, [string, string]> = {
  not_due: ["Not due yet", "لم يستحق بعد"], no_due_date: ["No due date", "بلا تاريخ استحقاق"],
  "1_30": ["1–30 days late", "متأخر 1–30 يومًا"], "31_60": ["31–60 days late", "متأخر 31–60 يومًا"],
  "61_90": ["61–90 days late", "متأخر 61–90 يومًا"], "90_plus": ["Over 90 days late", "متأخر أكثر من 90 يومًا"],
};

/** Unpaid invoices by how late they are (`/reports/receivables-aging`, today, business currency). */
export const AgingPanel: React.FC<{ ctx: WidgetCtx; className?: string }> = ({ ctx, className }) => {
  const { t, money, go } = ctx;
  const load = useLoad(() => unwrap<any[]>(raqimoApi.getReceivablesAging()), []);
  return (
    <Panel icon={Hourglass} title={t("Who owes you, by age", "المستحقات حسب التأخير")} className={className} aside={t("Today", "اليوم")}
      footer={{ label: t("Unpaid invoices", "الفواتير غير المدفوعة"), onClick: () => go("invoices") }}>
      <Body load={load}>{(rows) => {
        const list = AGING_ORDER.map((k) => rows.find((r: any) => r.bucket === k)).filter((r): r is any => !!r && Number(r.invoice_count) > 0);
        if (list.length === 0) return <Empty>{t("Nothing owed to you right now.", "لا مستحقات لك الآن.")}</Empty>;
        const max = Math.max(...list.map((r) => Number(r.amount) || 0), 1);
        return list.map((r) => {
          const late = r.bucket !== "not_due" && r.bucket !== "no_due_date";
          const [en, ar] = AGING_LABEL[r.bucket] ?? [r.bucket, r.bucket];
          return (
            <button key={r.bucket} type="button" onClick={() => go("invoices")} className="w-full text-start text-[11px] space-y-1 cursor-pointer">
              <span className="flex items-center justify-between gap-2">
                <span className="text-white/70">{t(en, ar)} <span className="text-white/40">· {t(plural(r.invoice_count, "invoice", "invoices"), `${r.invoice_count} فاتورة`)}</span></span>
                <b className={`tabular-nums ${late ? "text-rose-300" : "text-white"}`}>{money(r.amount)}</b>
              </span>
              <span className="block h-1.5 rounded-full bg-white/5 overflow-hidden">
                <span className={`block h-full rounded-full ${late ? "bg-rose-400/70" : "bg-cyan-400/70"}`} style={{ width: `${Math.max(3, (Number(r.amount) / max) * 100)}%` }} />
              </span>
            </button>
          );
        });
      }}</Body>
    </Panel>
  );
};

/** Stock-tracked products at or below their reorder point (`/commerce/stock/low`). */
export const StockPanel: React.FC<{ ctx: WidgetCtx; className?: string }> = ({ ctx, className }) => {
  const { t, go, terms } = ctx;
  const load = useLoad(() => unwrap<any[]>(raqimoApi.lowStock()), []);
  return (
    <Panel icon={Boxes} title={t("Running low", "مخزون على وشك النفاد")} className={className}
      aside={load.data && load.data.length > 0 ? t(plural(load.data.length, "item", "items"), `${load.data.length} صنف`) : undefined}
      footer={{ label: t(`Manage ${terms.products.en.toLowerCase()}`, `إدارة ${terms.products.ar}`), onClick: () => go("products") }}>
      <Body load={load}>{(rows) => rows.length === 0 ? (
        <Empty>{t("Nothing is running low. Turn on stock tracking for a product and set its reorder point to get warned here.", "لا شيء على وشك النفاد. فعّل تتبع المخزون للمنتج وحدد حد إعادة الطلب ليظهر التنبيه هنا.")}</Empty>
      ) : rows.slice(0, 5).map((p: any) => (
        <Row key={p.id} title={p.name} onClick={() => go("products")} tone={Number(p.stock_qty) <= 0 ? "rose" : "amber"}
          sub={p.sku ? `SKU ${p.sku}` : undefined}
          value={Number(p.stock_qty) <= 0 ? t("Out of stock", "نفد") : t(`${Number(p.stock_qty)} left · reorder at ${p.low_stock_threshold ?? 5}`, `متبقٍ ${Number(p.stock_qty)} · حد الطلب ${p.low_stock_threshold ?? 5}`)} />
      ))}</Body>
    </Panel>
  );
};


/** Projects and tasks from `/work/overview` (counts come from the server). */
export const WorkPanel: React.FC<{ ctx: WidgetCtx; className?: string }> = ({ ctx, className }) => {
  const { t, go } = ctx;
  const work = useLoad(() => unwrap<any>(apiRequest<any>("/work/overview")), []);
  return (
    <Panel icon={FolderKanban} title={t("Projects & tasks", "المشاريع والمهام")} className={className}
      footer={{ label: t("Open projects", "فتح المشاريع"), onClick: () => go("tasks-projects") }}>
      <Body load={work}>{(d) => d.total === 0 && !d.projects?.active ? (
        <Empty>{t("No projects or tasks yet.", "لا توجد مشاريع أو مهام بعد.")}</Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t("Open tasks", "مهام مفتوحة")} value={d.open} />
            <Stat label={t("Overdue", "متأخرة")} value={d.overdue} tone={d.overdue ? "rose" : undefined} />
            <Stat label={t("Due this week", "مستحقة هذا الأسبوع")} value={d.dueThisWeek} />
            <Stat label={t("Done this week", "أُنجزت هذا الأسبوع")} value={d.completedThisWeek} tone="green" />
          </div>
          {(d.projects?.top ?? []).slice(0, 4).map((p: any) => (
            <Row key={p.id} title={p.name} onClick={() => go("tasks-projects")}
              sub={t(`${p.doneCount}/${p.taskCount} tasks done${p.overdueCount ? ` · ${p.overdueCount} overdue` : ""}`, `${p.doneCount}/${p.taskCount} مهام منجزة${p.overdueCount ? ` · ${p.overdueCount} متأخرة` : ""}`)}
              value={t(`${p.progress}%`, `${p.progress}%`)} tone={p.overdueCount ? "amber" : undefined} />
          ))}
        </>
      )}</Body>
    </Panel>
  );
};
