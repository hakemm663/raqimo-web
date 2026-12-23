import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Coins, HandCoins, Package, PackageX, PieChart, Receipt, SlidersHorizontal, Tag, TrendingDown, TrendingUp, UserRound, Users, Wallet,
} from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Avatar } from "../../components/v2/Avatar";
import { EmptyState, GlassCard, LoadError } from "../../components/v2/ui";
import { axisTick, chartCursor, ChartTip, FLOW } from "../../components/ui/chart-kit";
import { buildTrend, hasMovement } from "../../components/lib/reportTrend";
import { homeCollectedChange, homeExpensesChange, homeInvoiced, homeInvoicedChange, homeNetCash, homeNetCashChange } from "../../components/lib/homeMetrics";
import { raqimoApi } from "../../lib/api";
import { useLive } from "../../lib/useLive";
import { tidyText } from "../../utils/tidyText";
import type { HomeReport } from "../../types";
import { useWorkspace } from "../context/WorkspaceContext";
import { useCrm } from "../crm/shared";
import type { NavSectionId } from "../types/shared";
import { BudgetBar } from "./BudgetBar";
import { changePct, Decision, DecisionsReport, running, sparkPath, whatIf } from "./model";

/**
 * Reports → Money. Reads top to bottom the way an owner decides: what needs a decision, how the
 * period went, where profit and money come from, and what would change if I acted.
 * Every figure comes from the backend; only the what-if card calculates, and it says so.
 */
type Period = "month" | "quarter" | "ytd" | "all";
const PERIODS: { id: Period; en: string; ar: string }[] = [
  { id: "month", en: "This month", ar: "هذا الشهر" }, { id: "quarter", en: "This quarter", ar: "هذا الربع" },
  { id: "ytd", en: "This year", ar: "هذا العام" }, { id: "all", en: "All time", ar: "كل الفترات" },
];
const AGING = [
  { id: "not_due", en: "Not due yet", ar: "لم يحن موعده", tone: 0 }, { id: "no_due_date", en: "No due date", ar: "بدون تاريخ", tone: 0 },
  { id: "1_30", en: "1–30 days late", ar: "متأخر ١–٣٠ يومًا", tone: 1 }, { id: "31_60", en: "31–60 days late", ar: "متأخر ٣١–٦٠ يومًا", tone: 2 },
  { id: "61_90", en: "61–90 days late", ar: "متأخر ٦١–٩٠ يومًا", tone: 3 }, { id: "90_plus", en: "Over 90 days late", ar: "متأخر أكثر من ٩٠ يومًا", tone: 4 },
];
/** One hue, darker the later it is: lateness is an order, not a set of names. */
const LATE = ["#2680EB", "#FBBF24", "#F59E0B", "#D97706", "#B45309"];
const ICON: Record<string, React.ReactNode> = {
  collect_overdue: <HandCoins />, spent_more: <TrendingDown />, cash_gap: <CalendarClock />, restock_seller: <PackageX />,
  low_margin: <Tag />, cost_jump: <TrendingUp />, one_customer: <UserRound />, missing_cost: <Package />,
};
interface Data { home: HomeReport; report: DecisionsReport | null; customers: any[] | null; costs: any[] | null; aging: any[] | null; speed: any }

export const FinanceReport: React.FC = () => {
  const { setActiveSection } = useWorkspace();
  const { t, isAr, money: full, currency } = useCrm();
  const [period, setPeriod] = useState<Period>("month");
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  useLive(["reports", "products"], () => setRetry((n) => n + 1));
  const [budget, setBudget] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    setState("loading");
    Promise.all([
      raqimoApi.getHome({ period }), raqimoApi.getDecisions(period), raqimoApi.getTopCustomers({ period, limit: 6 }),
      raqimoApi.getExpensesByCategory({ period }), raqimoApi.getReceivablesAging(), raqimoApi.getCollectionSpeed({ period }),
    ]).then(([home, report, customers, costs, aging, speed]) => {
      if (!alive) return;
      if (!home.success || !home.data) return setState("error");
      /** null = could not be read. That must never look like "you have none". */
      const list = (r: { success: boolean; data?: unknown }) => (r.success && Array.isArray(r.data) ? r.data : null);
      setData({ home: home.data as HomeReport, report: report.success ? report.data ?? null : null, customers: list(customers), costs: list(costs), aging: list(aging), speed: speed.success ? speed.data : null });
      setState("ready");
    });
    return () => { alive = false; };
  }, [period, retry]);
  useEffect(() => {
    raqimoApi.getFiscalSettings().then((r) => setBudget(r.success && r.data ? (r.data.monthly_budget != null ? Number(r.data.monthly_budget) : null) : undefined));
  }, []);

  const home = data?.home;
  const cur = home?.currency_code ?? currency;
  /** Reports talk in whole pounds; the invoice pages keep the piastres. */
  const money = (n: number) => { const v = Math.round(Number(n || 0)); return (v < 0 ? "−" : "") + full(Math.abs(v), cur).replace(/[.٫][0٠]{2}(?=\D|$)/, ""); };
  const go = (section: string) => setActiveSection(section as NavSectionId);
  const trend = useMemo(() => running(buildTrend(home?.trend, home?.period.granularity === "month" ? "month" : "day", isAr ? "ar-EG" : "en-GB")), [home, isAr]);
  const name = PERIODS.find((p) => p.id === period)!;

  if (state === "error") return <LoadError isAr={isAr} onRetry={() => setRetry((n) => n + 1)} />;
  const picker = <div className="rqx-seg" role="tablist" aria-label={t("Period", "الفترة")}>{PERIODS.map((p) => (
    <button key={p.id} role="tab" aria-selected={period === p.id} className={period === p.id ? "is-on" : ""} onClick={() => setPeriod(p.id)}>{isAr ? p.ar : p.en}</button>))}</div>;
  if (!home || !data) return <div className="space-y-4">{picker}<div className="rqx-glass h-40 animate-pulse" /><div className="rqx-glass h-64 animate-pulse" /></div>;

  const aging = AGING.map((a) => { const r = data.aging?.find((x) => x.bucket === a.id); return { ...a, amount: Number(r?.amount ?? 0), count: Number(r?.invoice_count ?? 0) }; }).filter((a) => a.amount > 0);
  const owed = aging.reduce((s, a) => s + a.amount, 0);
  const overdue = aging.filter((a) => a.tone > 0).reduce((s, a) => s + a.amount, 0);
  const net = homeNetCash(home) ?? 0;
  const failed = <p role="alert" className="py-8 text-center text-sm rqx-warning">{t("This part could not be loaded.", "تعذّر تحميل هذا الجزء.")} <button className="font-bold underline" onClick={() => setRetry((n) => n + 1)}>{t("Try again", "أعد المحاولة")}</button></p>;
  const products = data.report?.products ?? [];
  const known = products.filter((p) => p.profit != null);
  const before = new Map((data.report?.previousCosts ?? []).map((c) => [c.category, c.amount]));

  return (
    <div className={`space-y-5 transition-opacity ${state === "loading" ? "opacity-60" : ""}`} aria-busy={state === "loading"}>
      {picker}
      <Decisions items={data.report?.decisions ?? null} money={money} isAr={isAr} go={go} />

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi icon={<Receipt />} label={t("Sales", "المبيعات")} hint={t(`${home.invoice_count} invoices issued`, `${home.invoice_count} فاتورة صدرت`)} value={money(homeInvoiced(home) ?? 0)} change={homeInvoicedChange(home)} isAr={isAr} />
        <Kpi icon={<Coins />} label={t("Money received", "المبالغ المستلمة")} hint={t("All payments, old invoices too", "كل المدفوعات، حتى لفواتير قديمة")} value={money(home.collected)} change={homeCollectedChange(home)} line={trend.map((b) => b.income)} color={FLOW.in} isAr={isAr} />
        <Kpi icon={<Wallet />} label={t("Costs", "المصروفات")} hint={t("What you spent", "ما صرفته")} value={money(home.expenses)} change={homeExpensesChange(home)} invert line={trend.map((b) => b.expenses)} color={FLOW.out} isAr={isAr} />
        <Kpi icon={net < 0 ? <TrendingDown /> : <TrendingUp />} label={t("Cash left", "صافي النقد")} hint={t("Received minus costs", "المستلم ناقص المصروفات")} value={money(net)} negative={net < 0} change={homeNetCashChange(home)} line={trend.map((b) => b.balance)} color={FLOW.balance} isAr={isAr} />
      </section>
      {home.other_currency_invoice_count > 0 && <p className="rqx-sub">{t(`${home.other_currency_invoice_count} invoices in other currencies are not counted here.`, `${home.other_currency_invoice_count} فاتورة بعملات أخرى غير محسوبة هنا.`)}</p>}

      <Panel icon={<TrendingUp />} title={t("Money in, money out", "الداخل والخارج")} sub={isAr ? name.ar : name.en}
        right={<div className="flex flex-wrap gap-x-4 gap-y-1 text-xs rqx-muted">
          <Key color={FLOW.in}>{t("Received", "مستلم")}</Key><Key color={FLOW.out}>{t("Costs", "مصروفات")}</Key><Key color="var(--foreground)" line>{t("Cash left so far", "النقد المتبقي")}</Key>
        </div>}>
        {!hasMovement(trend) ? <None>{t("No money moved in this period yet.", "لا حركة في هذه الفترة بعد.")}</None> : (
          <div className="h-72" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trend} margin={{ top: 8, right: 8, left: -6, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                <XAxis dataKey="name" reversed={isAr} padding={{ left: 14, right: 14 }} tick={axisTick} axisLine={false} tickLine={false} minTickGap={20} />
                <YAxis orientation={isAr ? "right" : "left"} tick={axisTick} axisLine={false} tickLine={false} width={52} tickFormatter={compact} />
                <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
                <Tooltip cursor={chartCursor} content={<ChartTip format={(v) => money(v)} title={(l, p) => p?.fullLabel ?? l}
                  nameOf={(i) => i.dataKey === "income" ? t("Received", "مستلم") : i.dataKey === "expenses" ? t("Costs", "مصروفات") : t("Cash left so far", "النقد المتبقي")} />} />
                <Bar dataKey="income" fill={FLOW.in} radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="expenses" fill={FLOW.out} radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Line dataKey="balance" type="monotone" stroke="var(--foreground)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Panel icon={<HandCoins />} title={t("Owed to you now", "المستحق لك الآن")} sub={owed ? t(`${money(overdue)} of ${money(owed)} is late`, `${money(overdue)} من ${money(owed)} متأخرة`) : undefined}
          right={overdue > 0 ? <button className="rqx-chip" onClick={() => go("invoices")}>{t("Collect", "حصّل")}</button> : undefined}>
          {!data.aging ? failed : !aging.length ? <None good>{t("Everything is collected.", "كل المبالغ محصّلة.")}</None> : <>
            <div className="flex h-3 gap-0.5 mb-4" aria-hidden="true">{aging.map((a) => <span key={a.id} className="rounded-sm first:rounded-s-full last:rounded-e-full" style={{ flex: a.amount / owed, background: LATE[a.tone] }} />)}</div>
            <ul className="space-y-2.5">{aging.map((a) => (
              <li key={a.id} className="flex items-center gap-2 text-sm">
                <span className="size-2.5 rounded-full shrink-0" style={{ background: LATE[a.tone] }} aria-hidden="true" />
                <span className="flex-1 rqx-muted">{isAr ? a.ar : a.en} · {t(`${a.count} invoices`, `${a.count} فاتورة`)}</span>
                <b className="rqx-strong tabular-nums">{money(a.amount)}</b>
              </li>))}</ul>
          </>}
          <dl className="grid grid-cols-3 gap-2 mt-5">
            <Fact label={t("Average days to pay", "متوسط أيام السداد")} value={data.speed?.avg_days != null ? String(Math.round(Number(data.speed.avg_days))) : "—"} />
            <Fact label={t("Paid on time", "سُددت في موعدها")} value={data.speed?.paid_invoice_count > 0 ? `${data.speed.on_time_count}/${data.speed.paid_invoice_count}` : "—"} />
            <Fact label={t("This period's invoices paid", "المدفوع من فواتير الفترة")} value={home.collection_rate != null ? `${Math.round(home.collection_rate)}%` : "—"} />
          </dl>
        </Panel>
        <WhatIf key={period} now={{ received: home.collected, costs: home.expenses, overdue }} money={money} t={t} />
      </div>

      <Panel icon={<Package />} title={t("What makes you money", "ما يحقق لك الربح")} sub={t("Profit uses today's cost of each product", "الربح محسوب بتكلفة المنتج الحالية")}
        right={known.length > 0 ? <span className="text-sm rqx-muted">{t("Product profit", "ربح المنتجات")} <b className="rqx-strong">{money(known.reduce((s, p) => s + p.profit!, 0))}</b></span> : undefined}>
        {!data.report ? failed : !products.length ? <None>{t("No sales in this period yet.", "لا مبيعات في هذه الفترة بعد.")}</None> : (
          <div className="overflow-x-auto -mx-1"><table className="w-full text-sm sm:min-w-[560px]">
            <thead><tr className="text-xs rqx-muted">{[t("Product", "المنتج"), t("Sales", "المبيعات"), t("Profit", "الربح"), t("Margin", "الهامش"), t("Stock", "المخزون")].map((h, i) => <th key={h} className={`font-semibold px-1 pb-2 ${i ? "text-end" : "text-start"} ${i === 1 || i === 4 ? "hidden sm:table-cell" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>{products.slice(0, 8).map((p, i) => (
              <tr key={p.id ?? p.name + i} className="border-t border-border">
                <td className="px-1 py-2.5 w-[44%]"><span className="font-semibold rqx-strong">{p.name}</span>
                  <span className="block h-1.5 mt-1.5 rounded-full rq-inset overflow-hidden" aria-hidden="true"><span className="rqx-grow block h-full rounded-full" style={{ width: `${(p.revenue / products[0].revenue) * 100}%`, background: FLOW.in }} /></span></td>
                <td className="hidden sm:table-cell px-1 text-end tabular-nums rqx-strong">{money(p.revenue)}</td>
                <td className="px-1 text-end tabular-nums rqx-strong">{p.profit == null ? <button className="text-cyan-400 font-semibold" onClick={() => go("products")}>{t("Add cost", "أضف التكلفة")}</button> : money(p.profit)}</td>
                <td className="px-1 text-end tabular-nums">{p.marginPct == null ? "—" : <span className={`rqx-badge ${p.marginPct < 15 ? "rqx-negative" : p.marginPct < 25 ? "rqx-warning" : "rqx-positive"}`}>{Math.round(p.marginPct)}%</span>}</td>
                <td className="hidden sm:table-cell px-1 text-end tabular-nums">{p.stock == null ? <span className="rqx-muted">{t("Not counted", "غير محسوب")}</span> : <span className={p.stock <= p.reorderLevel ? "rqx-negative font-semibold" : "rqx-strong"}>{p.stock.toLocaleString(isAr ? "ar-EG" : "en-US")}</span>}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Panel icon={<Users />} title={t("Your best customers", "أفضل عملائك")} sub={isAr ? name.ar : name.en} right={<button className="rqx-chip" onClick={() => go("customers")}>{t("All customers", "كل العملاء")}</button>}>
          {!data.customers ? failed : !data.customers.length ? <None>{t("No invoices issued in this period.", "لا فواتير صادرة في هذه الفترة.")}</None> : (
            <ul className="space-y-3">{data.customers.map((c) => (
              <li key={c.customer_id} className="flex items-center gap-3">
                <Avatar name={c.name} kind="company" />
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold rqx-strong truncate">{c.name}</p>
                  <p className={`text-xs ${Number(c.outstanding) > 0 ? "rqx-warning" : "rqx-muted"}`}>{Number(c.outstanding) > 0
                    ? t(`Owes ${money(c.outstanding)}`, `عليه ${money(c.outstanding)}`) + (c.oldest_overdue_days > 0 ? t(` · ${c.oldest_overdue_days} ${c.oldest_overdue_days === 1 ? "day" : "days"} late`, ` · متأخر ${c.oldest_overdue_days} يوم`) : "")
                    : t("Fully paid", "مسدد بالكامل")}</p></div>
                <b className="text-sm rqx-strong tabular-nums">{money(c.invoiced)}</b>
              </li>))}</ul>
          )}
        </Panel>
        <Panel icon={<PieChart />} title={t("Where your money goes", "أين تذهب أموالك")} sub={before.size ? t("Compared with the period before", "مقارنة بالفترة السابقة") : isAr ? name.ar : name.en} right={<b className="text-sm rqx-strong tabular-nums">{money(home.expenses)}</b>}>
          {period === "month" && budget !== undefined && <div className="mb-4"><BudgetBar spent={home.expenses} budget={budget} money={money} isAr={isAr} onSave={async (v) => {
            const r = await raqimoApi.updateFiscalSettings({ monthlyBudget: v });
            if (r.success) setBudget(v);
            return r.success ? null : r.error || t("Not saved.", "لم يتم الحفظ.");
          }} /></div>}
          {!data.costs ? failed : !data.costs.length ? <None>{t("No costs recorded in this period.", "لا مصروفات مسجلة في هذه الفترة.")}</None> : (
            <ul className="space-y-3">{data.costs.slice(0, 7).map((c) => {
              const change = changePct(Number(c.amount), before.get(c.category));
              return (
                <li key={c.category} className="text-sm">
                  <div className="flex items-baseline gap-2"><span className="flex-1 truncate rqx-strong">{c.category || t("Other", "أخرى")}</span>
                    {change != null && change !== 0 && <span className={`text-xs ${change > 30 ? "rqx-negative" : "rqx-muted"}`} dir="ltr">{change > 0 ? "+" : ""}{change}%</span>}
                    <b className="rqx-strong tabular-nums">{money(c.amount)}</b></div>
                  <span className="block h-1.5 mt-1.5 rounded-full rq-inset overflow-hidden" aria-hidden="true"><span className="rqx-grow block h-full rounded-full" style={{ width: `${(Number(c.amount) / Number(data.costs![0].amount)) * 100}%`, background: FLOW.out }} /></span>
                </li>);
            })}</ul>
          )}
        </Panel>
      </div>
    </div>
  );
};

// ── Pieces ───────────────────────────────────────────────────────────────────
type T = (en: string, ar: string) => string;
const compact = (v: number) => (Math.abs(v) >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v));

const Decisions: React.FC<{ items: Decision[] | null; money: (n: number) => string; isAr: boolean; go: (s: string) => void }> = ({ items, money, isAr, go }) => {
  const t: T = (en, ar) => (isAr ? ar : en);
  if (!items) return null;
  if (!items.length) return <EmptyState icon={<CheckCircle2 className="w-6 h-6" />} title={t("Nothing needs a decision", "لا شيء يحتاج قرارًا")} body={t("No late money, no losses and no empty shelves in this period.", "لا مبالغ متأخرة ولا خسائر ولا نقص مخزون في هذه الفترة.")} />;
  return (
    <section aria-label={t("Decisions", "قرارات")} className="space-y-3">
      <div><h2 className="text-lg font-bold rqx-strong">{items.length === 1 ? t("1 thing to decide", "قرار واحد مطلوب") : t(`${items.length} things to decide`, `${items.length} قرارات مطلوبة`)}</h2>
        <p className="rqx-sub">{t("Found in your own numbers, most important first.", "من أرقامك الفعلية، الأهم أولًا.")}</p></div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map((d, i) => (
          <GlassCard key={d.code + i} className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <span className={`rqx-chip-icon [&>svg]:size-4 ${d.severity === "high" ? "rqx-negative" : d.severity === "medium" ? "rqx-warning" : "rqx-default"}`} aria-hidden="true">{ICON[d.code] ?? <AlertTriangle />}</span>
              <div className="min-w-0"><h3 className="text-sm font-bold rqx-strong leading-snug">{tidyText(isAr ? d.title.ar : d.title.en, isAr)}</h3>
                <p className="rqx-sub mt-1">{tidyText(isAr ? d.why.ar : d.why.en, isAr)}</p></div>
            </div>
            <div className="mt-auto flex items-end justify-between gap-3">
              <p className="min-w-0"><b key={d.amount} className="rqx-tick block text-lg rqx-strong tabular-nums">{money(d.amount)}</b><span className="text-xs rqx-muted">{isAr ? d.amountMeans.ar : d.amountMeans.en}</span></p>
              <button className={`rqx-chip shrink-0 ${i === 0 ? "is-on" : ""}`} onClick={() => go(d.to.section)}>{isAr ? d.action.ar : d.action.en}<ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" /></button>
            </div>
          </GlassCard>
        ))}
      </div>
    </section>
  );
};

const Kpi: React.FC<{ icon: React.ReactNode; label: string; hint: string; value: string; change?: number | null; invert?: boolean; negative?: boolean; line?: number[]; color?: string; isAr: boolean }> = ({ icon, label, hint, value, change, invert, negative, line, color, isAr }) => {
  const path = line ? sparkPath(line, 100, 28) : "";
  const good = change == null ? null : invert ? change <= 0 : change >= 0;
  return (
    <GlassCard className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2"><span className="rqx-label">{label}</span><span className="rqx-chip-icon rqx-default [&>svg]:size-4" aria-hidden="true">{icon}</span></div>
      <div key={value} className={`rqx-tick text-lg sm:text-2xl font-bold tabular-nums truncate ${negative ? "rqx-negative" : "rqx-strong"}`}>{value}</div>
      <p className="text-xs rqx-muted">{hint}</p>
      <div className="mt-auto pt-1 flex items-end justify-between gap-3 min-h-8">
        {change != null ? <span className={`inline-flex items-center gap-1 text-xs font-semibold ${good ? "rqx-positive" : "rqx-negative"}`}>
          {change >= 0 ? <TrendingUp className="size-3.5" aria-hidden="true" /> : <TrendingDown className="size-3.5" aria-hidden="true" />}
          <span dir="ltr">{change > 0 ? "+" : ""}{change}%</span><span className="rqx-muted font-normal">{isAr ? "عن السابق" : "vs before"}</span></span> : <span />}
        {path && <svg viewBox="0 0 100 28" className="w-20 h-7 hidden sm:block rtl:-scale-x-100" aria-hidden="true"><path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>}
      </div>
    </GlassCard>
  );
};

const Panel: React.FC<{ icon: React.ReactNode; title: string; sub?: string; right?: React.ReactNode; children: React.ReactNode }> = ({ icon, title, sub, right, children }) => (
  <GlassCard as="section">
    <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
      <div className="flex items-center gap-3 min-w-0"><span className="rqx-chip-icon rqx-default [&>svg]:size-4" aria-hidden="true">{icon}</span>
        <div className="min-w-0"><h3 className="text-sm font-bold rqx-strong">{title}</h3>{sub && <p className="text-xs rqx-muted">{sub}</p>}</div></div>
      {right}
    </div>
    {children}
  </GlassCard>
);

const SLIDERS = [
  { key: "collect", max: 100, step: 10, en: "Late money you collect", ar: "المتأخرات التي تحصّلها" },
  { key: "price", max: 20, step: 1, en: "Raise prices by", ar: "ارفع الأسعار بنسبة" },
  { key: "costs", max: 30, step: 1, en: "Cut costs by", ar: "خفّض المصروفات بنسبة" },
] as const;
const WhatIf: React.FC<{ now: { received: number; costs: number; overdue: number }; money: (n: number) => string; t: T }> = ({ now, money, t }) => {
  const [change, setChange] = useState({ collect: now.overdue > 0 ? 50 : 0, price: 0, costs: 0 });
  const r = whatIf(now, change);
  return (
    <Panel icon={<SlidersHorizontal />} title={t("What if I act?", "ماذا لو تحركت؟")} sub={t("An estimate from this period's numbers", "تقدير من أرقام هذه الفترة")}>
      <div className="grid grid-cols-2 gap-2 mb-5">
        <Fact label={t("Cash left now", "صافي النقد الآن")} value={money(r.before)} />
        <Fact label={t("Cash left if you do this", "صافي النقد لو فعلت")} value={money(r.after)} strong />
      </div>
      <div className="space-y-4">{SLIDERS.map((s) => (
        <label key={s.key} className={`block text-sm ${s.key === "collect" && !now.overdue ? "opacity-50" : ""}`}>
          <span className="flex justify-between gap-3 mb-1.5"><span className="rqx-muted">{t(s.en, s.ar)} <b className="rqx-strong">{change[s.key]}%</b></span>
            <b className={r.extra[s.key] ? "rqx-positive" : "rqx-muted"}>+{money(r.extra[s.key])}</b></span>
          <input type="range" min={0} max={s.max} step={s.step} value={change[s.key]} disabled={s.key === "collect" && !now.overdue}
            style={{ "--fill": `${(change[s.key] / s.max) * 100}%` } as React.CSSProperties} onChange={(e) => setChange({ ...change, [s.key]: Number(e.target.value) })} />
        </label>))}</div>
      <p className="text-xs rqx-muted mt-4">{t("Assumes you sell the same amount at the new price.", "بافتراض ثبات الكمية المباعة بعد تغيير السعر.")}</p>
    </Panel>
  );
};

const Fact: React.FC<{ label: string; value: string; strong?: boolean }> = ({ label, value, strong }) => (
  <div className={`p-3 rounded-2xl rq-inset border ${strong ? "border-cyan-500/40!" : ""}`}><dd className="text-base font-bold rqx-strong tabular-nums">{value}</dd><dt className="text-xs rqx-muted mt-0.5">{label}</dt></div>
);
const Key: React.FC<{ color: string; line?: boolean; children: React.ReactNode }> = ({ color, line, children }) => (
  <span className="inline-flex items-center gap-1.5"><span className={line ? "w-3.5 h-0.5 rounded" : "size-2.5 rounded-sm"} style={{ background: color }} aria-hidden="true" />{children}</span>
);
const None: React.FC<{ children: React.ReactNode; good?: boolean }> = ({ children, good }) => (
  <p className={`py-8 text-center text-sm ${good ? "rqx-positive" : "rqx-muted"}`}>{children}</p>
);
