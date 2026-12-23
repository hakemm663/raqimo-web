import { chartCursor, ChartTip } from "../../components/ui/chart-kit";
import React, { useState } from "react";
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, CalendarClock, FileText, Handshake, LayoutDashboard, PackageCheck, Plus, Receipt, UserPlus, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "../components/shared/PageHeader";
import { useWorkspace } from "../context/WorkspaceContext";
import { raqimoApi, resolveBusinessId } from "../../lib/api";
import { btnGhost, btnPrimary, card, ErrorBox, fmtDate, Loading, useLoad } from "../hr/ui";
import { hrApi } from "../hr/hrApi";
import { crmApi } from "../crm/crmApi";
import { Stat, useCrm } from "../crm/shared";
import { useVerticalNav } from "../../features/verticals/useVerticalNav";
import { SetupCard } from "./SetupCard";
import { AgentFeed } from "./AgentFeed";
import { ChooseTypeCard } from "../../features/onboarding/ChooseTypeCard";
import { useApp } from "../../context/AppContext";
import { VERTICALS, type WidgetId } from "../../features/verticals/registry";
import { dashboardWidgets, hasModule, homeLabel, isFinanceRole, isManagerRole, widgetSpan } from "../../features/verticals/dashboard";
import {
  AgingPanel, AiPanel, compactMoney, OperationsPanel, plural, SalesPanel, StockPanel, TeamPanel, TopCustomersPanel, TopProductsPanel,
  unwrap, type Period, type WidgetCtx,
} from "./widgets";

const Change: React.FC<{ pct: number | null | undefined; inverse?: boolean }> = ({ pct, inverse }) => {
  if (pct == null) return <span className="text-white/30">—</span>;
  const good = inverse ? pct <= 0 : pct >= 0;
  const I = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex items-center gap-0.5 font-bold ${good ? "text-emerald-400" : "text-rose-400"}`}><I className="w-3 h-3" />{Math.abs(pct).toFixed(1)}%</span>;
};

/** The owner's morning view, shaped by the business type: money, what needs action, and the panels that matter for this kind of business — all real data. */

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

export const BusinessOverviewPage: React.FC = () => {
  const { t, isAr, money, role, currency } = useCrm();
  const { setActiveSection, openQuickCreate, businessType, serverModules, workspaceStatus } = useWorkspace();
  const { vertical } = useVerticalNav();
  const app = useApp();
  const [period, setPeriod] = useState<Period>("month");
  const finance = isFinanceRole(role);
  const canRecord = finance && role !== "viewer"; // a viewer reads the numbers and changes nothing
  const manager = isManagerRole(role);
  const crmRole = role === "owner" || role === "admin" || role === "sales" || role === "accountant" || role === "viewer";
  const has = (...k: Parameters<typeof hasModule>[1][]) => hasModule(serverModules, ...k);
  const widgets = dashboardWidgets({ businessType, role, modules: serverModules });
  const showsOps = has("orders", "deliveries", "inventory");

  const home = useLoad(() => unwrap<any>(raqimoApi.getHome({ period })), [period], finance);
  // `pagination.total` is the server's exact count; the 5 rows are for the "Owed to you" list.
  const overdue = useLoad(async () => {
    const r = await raqimoApi.listInvoices({ status: "overdue", limit: 5 });
    if (!r.success) throw new Error(r.error || "Could not load.");
    const rows: any[] = Array.isArray(r.data) ? r.data : (r.data as any)?.data ?? [];
    return { rows, total: r.pagination?.total ?? rows.length };
  }, [], finance);
  const crm = useLoad(() => crmApi.overview(), [], crmRole && has("crm"));
  const hr = useLoad(() => hrApi.overview(), [], manager);
  const today = useLoad(() => unwrap<any>(raqimoApi.workspaceToday()), [], showsOps);
  const audit = useLoad(() => cachedAudit(), [], finance && widgets.includes("ai"));
  const go = (s: string) => setActiveSection(s as Parameters<typeof setActiveSection>[0]);

  const terms = (vertical ?? VERTICALS.other).terms;
  const ctx: WidgetCtx = { t, isAr, money, currency, terms, period, go };
  const title = homeLabel(vertical);

  const h = home.data;
  type Action = { tone: "rose" | "amber" | "cyan"; icon: React.ElementType; text: string; cta: string; to: string };
  const actions: Action[] = [];
  const od = overdue.data?.total ?? 0;
  if (od > 0) actions.push({ tone: "rose", icon: FileText, text: t(`${plural(od, "invoice is", "invoices are")} overdue — money you should already have`, `فواتير متأخرة: ${od} — أموال كان يجب تحصيلها`), cta: t("Collect", "حصّل"), to: "invoices" });
  if (crm.data?.followUps.overdue) actions.push({ tone: "rose", icon: CalendarClock, text: t(`${plural(crm.data.followUps.overdue, "sales follow-up is", "sales follow-ups are")} overdue`, `متابعات مبيعات متأخرة: ${crm.data.followUps.overdue}`), cta: t("Open", "افتح"), to: "crm-followups" });
  if (has("orders") && today.data?.ordersToFulfil) actions.push({ tone: "amber", icon: PackageCheck, text: t(`${plural(today.data.ordersToFulfil, `${terms.order.en.toLowerCase()} is`, `${terms.orders.en.toLowerCase()} are`)} waiting to be prepared`, `${terms.orders.ar} بانتظار التجهيز: ${today.data.ordersToFulfil}`), cta: t("Prepare", "جهّز"), to: "ops-orders" });
  if (has("inventory") && today.data?.lowStock) actions.push({ tone: "amber", icon: Boxes, text: t(`${plural(today.data.lowStock, "product is", "products are")} at or below the reorder point`, `أصناف وصلت لحد إعادة الطلب: ${today.data.lowStock}`), cta: t("Restock", "أعد الطلب"), to: "products" });
  if (crm.data?.leads.uncontacted) actions.push({ tone: "amber", icon: UserPlus, text: t(`${plural(crm.data.leads.uncontacted, "new lead has", "new leads have")} waited 2+ days for a reply`, `عملاء محتملون بانتظار الرد منذ يومين: ${crm.data.leads.uncontacted}`), cta: t("Call", "اتصل"), to: "crm-leads" });
  if (hr.data?.pendingLeave) actions.push({ tone: "amber", icon: Users, text: t(`${plural(hr.data.pendingLeave, "leave request needs", "leave requests need")} your decision`, `طلبات إجازة بانتظار قرارك: ${hr.data.pendingLeave}`), cta: t("Review", "راجع"), to: "hr-approvals" });
  if (crm.data?.pipeline.overdueClose) actions.push({ tone: "amber", icon: Handshake, text: t(`${plural(crm.data.pipeline.overdueClose, "deal has", "deals have")} passed the close date`, `صفقات تجاوزت موعد الإغلاق: ${crm.data.pipeline.overdueClose}`), cta: t("Update", "حدّث"), to: "crm-deals" });
  if (hr.data?.lateToday) actions.push({ tone: "cyan", icon: Users, text: t(`${plural(hr.data.lateToday, "employee is", "employees are")} late today`, `موظفون متأخرون اليوم: ${hr.data.lateToday}`), cta: t("See", "عرض"), to: "hr-attendance" });

  const chart = (h?.trend ?? []).map((p: any) => ({ label: fmtDate(p.date, isAr).replace(/ \d{4}$/, ""), income: p.income, expenses: p.expenses }));
  const loadingAll = (finance && home.loading && !home.data) || (crm.loading && !crm.data && crmRole && has("crm"));
  const sources = [home, overdue, crm, hr, today];

  const panel = (id: WidgetId) => {
    switch (id) {
      case "sales": return <SalesPanel ctx={ctx} crm={crm} />;
      case "team": return <TeamPanel ctx={ctx} hr={hr} />;
      case "ai": return <AiPanel ctx={ctx} audit={audit} />;
      case "topCustomers": return <TopCustomersPanel ctx={ctx} />;
      case "topProducts": return <TopProductsPanel ctx={ctx} />;
      case "aging": return <AgingPanel ctx={ctx} />;
      case "stock": return <StockPanel ctx={ctx} />;
      case "operations": return <OperationsPanel ctx={ctx} today={today} modules={{ orders: has("orders"), deliveries: has("deliveries") }} />;
    }
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader icon={<LayoutDashboard className="w-5 h-5" />} breadcrumb={t(title.en, title.ar)}
        title={t(title.en, title.ar)}
        subtitle={t("Your money, what needs you today and how the business is doing — live from your Raqimo data.", "أموالك، وما يحتاجك اليوم، وأداء نشاطك — مباشرة من بيانات رقيمو.")}
        actions={<div className="flex flex-wrap gap-2">
          {canRecord && <button className={btnGhost} onClick={() => go("expenses")}><Receipt className="w-3.5 h-3.5" />{t("Add expense", "إضافة مصروف")}</button>}
          {canRecord && <button className={btnPrimary} onClick={() => go("new-invoice")}><Plus className="w-3.5 h-3.5" />{t("New invoice", "فاتورة جديدة")}</button>}
          {!finance && has("crm") && openQuickCreate && <button className={btnPrimary} onClick={() => openQuickCreate({ mode: "lead" })}><Plus className="w-3.5 h-3.5" />{t("Add lead", "إضافة عميل محتمل")}</button>}
        </div>} />

      {manager && workspaceStatus === "ready" && !businessType && <ChooseTypeCard t={t} />}
      {manager && <SetupCard t={t} isAr={isAr} go={go} businessKey={app.business?.id ?? "-"} />}

      {loadingAll ? <Loading /> : (
        <section className={card + " space-y-2"}>
          <h2 className="text-sm font-black text-white flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-400" />{t("Needs you today", "يحتاجك اليوم")}</h2>
          {actions.length === 0 && sources.some((x) => x.error) ? <p className="text-xs text-amber-400">{t("Some of your data didn't load, so this list may be incomplete.", "لم يتم تحميل بعض البيانات، لذا قد تكون القائمة ناقصة.")}</p> : actions.length === 0 ? <p className="text-xs text-emerald-400">{t("Nothing urgent right now.", "لا شيء عاجل الآن.")}</p> : actions.map((a, i) => { const I = a.icon; return (
            <button key={i} onClick={() => go(a.to)} className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-xs text-start cursor-pointer ${a.tone === "rose" ? "bg-rose-500/10 border-rose-500/20 text-rose-200" : a.tone === "amber" ? "bg-amber-500/10 border-amber-500/20 text-amber-200" : "bg-cyan-500/10 border-cyan-500/20 text-cyan-200"}`}>
              <span className="flex items-center gap-2 min-w-0"><I className="w-4 h-4 shrink-0" />{a.text}</span><span className="font-bold flex items-center gap-1 shrink-0">{a.cta}<ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" /></span>
            </button>
          ); })}
        </section>
      )}

      {manager && <AgentFeed t={t} isAr={isAr} go={(s) => setActiveSection(s)} />}

      {finance && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(["month", "30d", "quarter", "ytd"] as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} aria-pressed={period === p} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${period === p ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>
                {{ month: t("This month", "هذا الشهر"), "30d": t("Last 30 days", "آخر 30 يومًا"), quarter: t("This quarter", "هذا الربع"), ytd: t("This year", "هذا العام") }[p]}
              </button>
            ))}
          </div>
          {home.error ? <ErrorBox message={home.error} onRetry={home.reload} /> : !h ? <Loading /> : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Stat label={t("Invoiced", "المفوتر")} value={money(h.invoiced, h.currency_code)} hint={<Change pct={h.invoiced_change_pct} />} />
                <Stat label={t("Collected", "المحصّل")} value={money(h.collected, h.currency_code)} hint={<Change pct={h.collected_change_pct} />} tone="green" />
                <Stat label={t("Expenses", "المصروفات")} value={money(h.expenses, h.currency_code)} hint={<Change pct={h.expenses_change_pct} inverse />} />
                <Stat label={t("Net cash (collected − spent)", "صافي النقد (المحصّل − المصروف)")} value={money(h.net_cash, h.currency_code)} hint={<Change pct={h.net_cash_change_pct} />} tone={h.net_cash < 0 ? "rose" : undefined} />
              </div>
              <div className="grid lg:grid-cols-3 gap-4">
                <section className={card + " lg:col-span-2 flex flex-col gap-3"}>
                  <h2 className="text-sm font-black text-white">{t("Money in vs money out", "الداخل مقابل الخارج")}</h2>
                  {chart.every((c: any) => !c.income && !c.expenses) ? <p className="flex-1 grid place-items-center text-xs text-white/40 py-10 text-center">{t("No payments or expenses in this period yet.", "لا مدفوعات أو مصروفات في هذه الفترة.")}</p> : (
                    <div className="flex-1 min-h-64" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%" minHeight={256}>
                        <BarChart data={chart}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                          <XAxis dataKey="label" tick={{ fill: "rgba(148,163,184,0.9)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={12} />
                          <YAxis tick={{ fill: "rgba(148,163,184,0.9)", fontSize: 10 }} tickLine={false} axisLine={false} width={56}
                            tickFormatter={(v: number) => compactMoney(v, h.currency_code, false).replace(/^[A-Z]{3} /, "")} />
                          <Tooltip cursor={chartCursor} content={<ChartTip format={(v) => money(v, h.currency_code)} />} />
                          <Bar dataKey="income" name={t("Collected", "المحصّل")} fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                          <Bar dataKey="expenses" name={t("Expenses", "المصروفات")} fill="#F43F5E" radius={[4, 4, 0, 0]} maxBarSize={28} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>
                <section className={card + " space-y-3"}>
                  <h2 className="text-sm font-black text-white">{t("Owed to you", "مستحق لك")}</h2>
                  <p className="text-2xl font-black text-amber-400 tabular-nums">{money(h.outstanding, h.currency_code)}</p>
                  <p className="text-[11px] text-white/50">
                    {t(plural(h.outstanding_invoice_count, "open invoice", "open invoices"), `فواتير مفتوحة: ${h.outstanding_invoice_count}`)}
                    {od > 0 && <> · <span className="text-rose-300">{t(`${od} overdue`, `${od} متأخرة`)}</span></>}
                    {" · "}{t("collection rate", "نسبة التحصيل")} {h.collection_rate == null ? "—" : `${h.collection_rate.toFixed(0)}%`}
                  </p>
                  {(overdue.data?.rows ?? []).slice(0, 4).map((i: any) => (
                    <button key={i.id} onClick={() => go("invoices")} className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/5 border border-rose-500/15 text-[11px] text-start cursor-pointer">
                      <span className="min-w-0"><b className="text-white block truncate">{i.customer?.name ?? i.invoice_number}</b><span className="text-white/40">{i.invoice_number} · {t("due", "استحقاق")} {fmtDate(i.due_date, isAr)}</span></span>
                      <span className="font-black text-rose-300 shrink-0 tabular-nums">{money(i.balance_due, i.currency)}</span>
                    </button>
                  ))}
                  <button className={btnGhost + " w-full"} onClick={() => go("invoices")}>{t("All invoices", "كل الفواتير")}</button>
                </section>
              </div>
            </>
          )}
        </>
      )}

      {widgets.length > 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {widgets.map((id, i) => <div key={id} className={`min-w-0 ${widgetSpan(i, widgets.length)}`}>{panel(id)}</div>)}
        </div>
      )}
    </div>
  );
};
