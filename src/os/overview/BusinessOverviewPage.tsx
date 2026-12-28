import React, { useState } from "react";
import { HandCoins, LayoutDashboard, Plus, Receipt, TrendingUp } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { useWorkspace } from "../context/WorkspaceContext";
import { raqimoApi, resolveBusinessId } from "../../lib/api";
import { btnGhost, btnPrimary, ErrorBox, useLoad } from "../hr/ui";
import { hrApi } from "../hr/hrApi";
import { crmApi } from "../crm/crmApi";
import { useCrm } from "../crm/shared";
import { useVerticalNav } from "../../features/verticals/useVerticalNav";
import { ChooseTypeCard } from "../../features/onboarding/ChooseTypeCard";
import { useApp } from "../../context/AppContext";
import { VERTICALS, type WidgetId } from "../../features/verticals/registry";
import { dashboardWidgets, hasModule, homeLabel, isFinanceRole, isManagerRole, todayTiles, widgetSpan, type TodayTile } from "../../features/verticals/dashboard";
import { GlassCard } from "../../components/v2/ui";
import { FLOW } from "../../components/ui/chart-kit";
import { LATE, MoneyChart, MoneyLegend, None, wholeMoney } from "../reports/kit";
import { SetupCard } from "./SetupCard";
import { DoNext, Happened } from "./AgentFeed";
import { WaitingStrip } from "../../features/workflows/ApprovalsPage";
import { TodayStrip, type TileData } from "./TodayStrip";
import { AgingPanel, AiPanel, OperationsPanel, Panel, Row, SalesPanel, StockPanel, TeamPanel, TopCustomersPanel, TopProductsPanel, unwrap, type Period, type WidgetCtx } from "./widgets";

/**
 * The owner's morning page. Reads top to bottom: how is today, what do I do next, where does the
 * money stand, and then the panels that matter for this kind of business. Every number comes from
 * the backend, and each problem shows once.
 */

/** The AI summary changes slowly; reuse it for 30 min (5 min if it fell back) instead of asking on every visit. */
let auditInflight: Promise<any> | null = null;
function cachedAudit(): Promise<any> {
  // One request at a time, then reuse the answer (the page mounts several times while the role loads).
  auditInflight ??= loadAudit().finally(() => { auditInflight = null; });
  return auditInflight;
}
async function loadAudit(): Promise<any> {
  const key = `raqimo:audit:${(await resolveBusinessId()) ?? "-"}`;
  try {
    const c = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (c && Date.now() < c.until) return c.data;
  } catch { /* storage unavailable */ }
  const data = await unwrap<any>(raqimoApi.getAiAudit());
  try { sessionStorage.setItem(key, JSON.stringify({ data, until: Date.now() + (data?.source === "ai" ? 30 : 5) * 60_000 })); } catch { /* ignore */ }
  return data;
}

const PERIODS: [Period, string, string][] = [["month", "Month", "الشهر"], ["30d", "30 days", "30 يومًا"], ["quarter", "Quarter", "الربع"], ["ytd", "Year", "العام"]];
const daysLate = (due: string | null | undefined) => (due ? Math.max(0, Math.floor((Date.now() - Date.parse(`${due.slice(0, 10)}T00:00:00+02:00`)) / 864e5)) : 0);

export const BusinessOverviewPage: React.FC = () => {
  const { t, isAr, money: full, role, currency } = useCrm();
  const { setActiveSection, openQuickCreate, businessType, serverModules, workspaceStatus } = useWorkspace();
  const { vertical } = useVerticalNav();
  const app = useApp();
  const [period, setPeriod] = useState<Period>("month");
  const finance = isFinanceRole(role), manager = isManagerRole(role);
  const canRecord = finance && role !== "viewer"; // a viewer reads the numbers and changes nothing
  const crmRole = role === "owner" || role === "admin" || role === "sales" || role === "accountant" || role === "viewer";
  const has = (...k: Parameters<typeof hasModule>[1][]) => hasModule(serverModules, ...k);
  const shape = { businessType, role, modules: serverModules };
  const tiles = todayTiles(shape);
  const widgets = dashboardWidgets(shape);
  // Owed money has its own panel beside the chart, and the AI summary closes the page.
  const cards = widgets.filter((id) => id !== "ai" && !(id === "aging" && finance));

  const day = useLoad(() => unwrap<any>(raqimoApi.getHome({ period: "today" })), [], finance);
  const home = useLoad(() => unwrap<any>(raqimoApi.getHome({ period })), [period], finance);
  const counts = useLoad(() => unwrap<any>(raqimoApi.workspaceToday()), []);
  const crm = useLoad(() => crmApi.overview(), [], crmRole && has("crm"));
  const hr = useLoad(() => hrApi.overview(), [], manager);
  const audit = useLoad(() => cachedAudit(), [], finance && widgets.includes("ai"));
  const go = (s: string) => setActiveSection(s as Parameters<typeof setActiveSection>[0]);

  const terms = (vertical ?? VERTICALS.other).terms;
  const h = home.data, d = day.data, c = counts.data, cur = h?.currency_code ?? d?.currency_code ?? currency;
  const money = wholeMoney(full, cur);
  const ctx: WidgetCtx = { t, isAr, money, currency: cur, terms, period, go };
  const title = homeLabel(vertical);
  const num = (n: unknown) => Number(n ?? 0).toLocaleString(isAr ? "ar-EG" : "en-US");

  const LABEL: Record<TodayTile, string> = {
    sales: t("Sales", "المبيعات"), received: t("Money received", "المبالغ المستلمة"), spent: t("Costs", "المصروفات"),
    orders: t(`${terms.orders.en} to prepare`, `${terms.orders.ar} للتجهيز`), deliveries: t("Out for delivery", "توصيلات جارية"), stock: t("Low stock", "مخزون منخفض"),
    followups: t("Follow-ups due", "متابعات مستحقة"), deals: t("Open deals", "صفقات مفتوحة"), tasks: t("Your open tasks", "مهامك المفتوحة"), team: t("Team at work", "الفريق الحاضر"),
  };
  /** The day is not over, so "less than last week" would be unfair until midnight: say it only once today is ahead. */
  const ahead = (pct: number | null | undefined) => (pct != null && pct > 0 ? pct : null);
  /** null while loading; a source that failed says so instead of showing a zero. */
  const tile = (id: TodayTile): TileData | null => {
    const load = id === "sales" || id === "received" || id === "spent" ? day : id === "team" ? hr : counts;
    if (load.error) return { value: "—", hint: t("Could not load", "تعذّر التحميل"), to: "home" };
    if (!load.data) return null;
    const count = (n: unknown, hint: string, to: string, tone?: TileData["tone"]): TileData => ({ value: num(n), hint: Number(n) ? hint : t("Nothing waiting", "لا شيء بالانتظار"), tone: Number(n) ? tone : undefined, to });
    switch (id) {
      case "sales": return { value: money(d.invoiced), change: ahead(d.invoiced_change_pct), hint: d.invoice_count ? t(`${d.invoice_count} ${d.invoice_count === 1 ? "invoice" : "invoices"} issued`, `${d.invoice_count} فاتورة صدرت`) : t("None yet today", "لا شيء اليوم بعد"), to: "invoices" };
      case "received": return { value: money(d.collected), change: ahead(d.collected_change_pct), hint: d.collected ? t("Paid to you today", "دُفعت لك اليوم") : t("None yet today", "لا شيء اليوم بعد"), to: "invoices" };
      case "spent": return { value: money(d.expenses), hint: d.expenses ? t("Recorded today", "مسجلة اليوم") : t("None yet today", "لا شيء اليوم بعد"), to: "expenses" };
      case "orders": return count(c.ordersToFulfil, t("Waiting now", "بالانتظار الآن"), "ops-orders", "warn");
      case "deliveries": return count(c.activeDeliveries, t("On the road or assigned", "في الطريق أو مُسندة"), "ops-deliveries");
      case "stock": return count(c.lowStock, t("At the reorder point", "وصلت لحد الطلب"), "products", "warn");
      case "followups": return count(c.followUpsDue, t("Customers waiting", "عملاء بانتظارك"), "crm-followups", "warn");
      case "deals": return count(c.openDeals, t("In your pipeline", "قيد التفاوض"), "crm-deals");
      case "tasks": return count(c.myOpenTasks, c.myOverdueTasks ? t(`${c.myOverdueTasks} overdue`, `${c.myOverdueTasks} متأخرة`) : t("On time", "في موعدها"), "tasks-my", c.myOverdueTasks ? "bad" : undefined);
      case "team": return { value: t(`${hr.data!.presentToday} of ${hr.data!.activeEmployees}`, `${hr.data!.presentToday} من ${hr.data!.activeEmployees}`), hint: hr.data!.lateToday ? t(`${hr.data!.lateToday} late`, `${hr.data!.lateToday} متأخر`) : hr.data!.onLeaveToday ? t(`${hr.data!.onLeaveToday} on leave`, `${hr.data!.onLeaveToday} في إجازة`) : t("Checked in today", "سجلوا الحضور اليوم"), to: "hr-attendance" };
    }
  };

  const panel = (id: WidgetId) => {
    switch (id) {
      case "sales": return <SalesPanel ctx={ctx} crm={crm} />;
      case "team": return <TeamPanel ctx={ctx} hr={hr} />;
      case "ai": return <AiPanel ctx={ctx} audit={audit} />;
      case "topCustomers": return <TopCustomersPanel ctx={ctx} />;
      case "topProducts": return <TopProductsPanel ctx={ctx} />;
      case "aging": return <AgingPanel ctx={ctx} />;
      case "stock": return <StockPanel ctx={ctx} />;
      case "operations": return <OperationsPanel ctx={ctx} today={counts} modules={{ orders: has("orders"), deliveries: has("deliveries") }} />;
    }
  };
  const monthly = h?.period?.granularity === "month";

  return (
    <div className="space-y-5 pb-12">
      <PageHeader icon={<LayoutDashboard className="w-5 h-5" />} breadcrumb={t(title.en, title.ar)} title={t(title.en, title.ar)}
        subtitle={t("How today is going, what to do next and where your money stands.", "كيف يسير يومك، وما تبدأ به، وأين تقف أموالك.")}
        actions={<div className="flex flex-wrap gap-2">
          {canRecord && <button className={btnGhost} onClick={() => go("expenses")}><Receipt className="w-3.5 h-3.5" />{t("Add expense", "إضافة مصروف")}</button>}
          {canRecord && <button className={btnPrimary} onClick={() => go("new-invoice")}><Plus className="w-3.5 h-3.5" />{t("New invoice", "فاتورة جديدة")}</button>}
          {!finance && has("crm") && openQuickCreate && <button className={btnPrimary} onClick={() => openQuickCreate({ mode: "lead" })}><Plus className="w-3.5 h-3.5" />{t("Add lead", "إضافة عميل محتمل")}</button>}
        </div>} />

      {manager && workspaceStatus === "ready" && !businessType && <ChooseTypeCard t={t} />}
      {manager && <SetupCard t={t} isAr={isAr} go={go} businessKey={app.business?.id ?? "-"} />}

      <WaitingStrip onAll={() => go("approvals")} />

      {tiles.length > 0 && <TodayStrip title={t("Today", "اليوم")} isAr={isAr} go={go}
        date={new Date().toLocaleDateString(isAr ? "ar-EG" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Cairo" })}
        tiles={tiles.map((id) => ({ id, label: LABEL[id], data: tile(id) }))} />}

      {finance && <DoNext t={t} isAr={isAr} money={(n, k) => wholeMoney(full, k)(n)} go={(s) => setActiveSection(s)} />}

      {finance && (home.error ? <ErrorBox message={home.error} onRetry={home.reload} /> : (
        <div className="grid xl:grid-cols-3 gap-4">
          <GlassCard as="section" className="xl:col-span-2 flex flex-col gap-4 min-w-0" aria-busy={home.loading}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3"><span className="rqx-chip-icon" aria-hidden="true"><TrendingUp /></span><h2 className="text-sm font-bold rqx-strong">{t("Your money", "أموالك")}</h2></div>
              <div className="rqx-seg" role="group" aria-label={t("Period", "الفترة")}>{PERIODS.map(([id, en, ar]) => <button key={id} aria-pressed={period === id} className={period === id ? "is-on" : ""} onClick={() => setPeriod(id)}>{t(en, ar)}</button>)}</div>
            </div>
            {!h ? <div className="h-80 rounded-2xl animate-pulse" aria-hidden="true" /> : <>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
                <Total label={t("Received", "المستلم")} value={money(h.collected)} change={h.collected_change_pct} color={FLOW.in} t={t} isAr={isAr} />
                <Total label={t("Costs", "المصروفات")} value={money(h.expenses)} change={h.expenses_change_pct} color={FLOW.out} invert t={t} isAr={isAr} />
                <Total label={t("Cash left", "صافي النقد")} value={money(h.net_cash)} change={h.net_cash_change_pct} bad={h.net_cash < 0} t={t} isAr={isAr} />
              </dl>
              <MoneyChart points={h.trend} monthly={monthly} money={money} isAr={isAr} className="h-64" />
              <MoneyLegend monthly={monthly} isAr={isAr} />
            </>}
          </GlassCard>
          <OwedPanel ctx={ctx} />
        </div>
      ))}

      {cards.length > 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {cards.map((id, i) => <div key={id} className={`min-w-0 ${widgetSpan(i, cards.length)}`}>{panel(id)}</div>)}
        </div>
      )}
      {(manager || widgets.includes("ai")) && (
        <div className={`grid gap-4 ${manager && widgets.includes("ai") ? "lg:grid-cols-2" : ""}`}>
          {widgets.includes("ai") && panel("ai")}
          {manager && <Happened t={t} isAr={isAr} go={(s) => setActiveSection(s)} />}
        </div>
      )}
    </div>
  );
};

const Total: React.FC<{ label: string; value: string; change?: number | null; invert?: boolean; bad?: boolean; color?: string; t: (en: string, ar: string) => string; isAr: boolean }> = ({ label, value, change, invert, bad, color, t }) => (
  <div className="min-w-0">
    <dt className="flex items-center gap-1.5 text-xs rqx-muted">{color && <span className="size-2.5 rounded-sm" style={{ background: color }} aria-hidden="true" />}{label}</dt>
    <dd key={value} className={`rqx-tick mt-1 text-xl sm:text-2xl font-bold tabular-nums truncate ${bad ? "rqx-negative" : "rqx-strong"}`}>{value}</dd>
    {change != null && <dd className={`text-xs font-semibold ${(invert ? change <= 0 : change >= 0) ? "rqx-positive" : "rqx-negative"}`}>{change >= 0 ? t(`${Math.abs(Math.round(change))}% more than before`, `أكثر من السابق بـ ${Math.abs(Math.round(change))}%`) : t(`${Math.abs(Math.round(change))}% less than before`, `أقل من السابق بـ ${Math.abs(Math.round(change))}%`)}</dd>}
  </div>
);

/** Who owes the business: the total, how late it is, and the invoices to chase first. */
const OwedPanel: React.FC<{ ctx: WidgetCtx }> = ({ ctx }) => {
  const { t, isAr, money, go } = ctx;
  const app = useApp();
  const aging = useLoad(() => unwrap<any[]>(raqimoApi.getReceivablesAging()), []);
  const late = useLoad(() => unwrap<any>(raqimoApi.listInvoices({ status: "overdue", limit: 100 })), []);
  const rows = ["not_due", "no_due_date", "1_30", "31_60", "61_90", "90_plus"].map((k) => aging.data?.find((r) => r.bucket === k)).filter((r) => Number(r?.amount) > 0);
  const total = rows.reduce((s, r) => s + Number(r.amount), 0);
  const overdue = rows.filter((r) => !["not_due", "no_due_date"].includes(r.bucket)).reduce((s, r) => s + Number(r.amount), 0);
  const tone = (b: string) => LATE[{ "1_30": 1, "31_60": 2, "61_90": 3, "90_plus": 4 }[b] ?? 0];
  // Biggest amount first: that is the call worth making today.
  const list: any[] = [...(Array.isArray(late.data) ? late.data : late.data?.data ?? [])].sort((a, b) => Number(b.balance_due) - Number(a.balance_due));
  return (
    <Panel icon={HandCoins} title={t("Owed to you", "مستحق لك")} footer={{ label: t("All invoices", "كل الفواتير"), onClick: () => go("invoices") }}>
      {aging.error ? <ErrorBox message={aging.error} onRetry={aging.reload} /> : !aging.data ? <div className="h-40 rounded-2xl rq-inset border animate-pulse" aria-hidden="true" /> : !total ? <None good>{t("Everything is collected.", "كل المبالغ محصّلة.")}</None> : <>
        <p className="text-2xl font-bold rqx-strong tabular-nums">{money(total)}</p>
        <p className="text-xs rqx-muted">{overdue ? <span className="rqx-warning font-semibold">{t(`${money(overdue)} is late`, `${money(overdue)} متأخرة`)}</span> : t("Nothing is late", "لا شيء متأخر")}</p>
        <div className="flex h-2.5 gap-0.5 my-3" aria-hidden="true">{rows.map((r) => <span key={r.bucket} className="rounded-full" style={{ flex: Number(r.amount) / total, background: tone(r.bucket) }} />)}</div>
        <div className="space-y-2">{list.slice(0, 4).map((i) => {
          const n = daysLate(i.due_date);
          return <Row key={i.id} title={(isAr && i.customer?.name_ar) || i.customer?.name || i.invoice_number} value={money(i.balance_due)} onClick={() => app.setDetailInvoiceId(i.id)}
            sub={`${i.invoice_number} · ${n === 1 ? t("1 day late", "متأخرة يومًا") : t(`${n} days late`, `متأخرة ${n} يومًا`)}`} />;
        })}</div>
      </>}
    </Panel>
  );
};
