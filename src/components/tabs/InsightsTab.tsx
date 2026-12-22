import React, { useEffect, useMemo, useState } from "react";
import { useApp, HomePeriod } from "../../context/AppContext";
import {
  Sparkles, RefreshCw, TrendingUp, TrendingDown, Target, AlertTriangle, Package, Timer, Wallet, AlertCircle, Pencil, Check, X,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from "recharts";
import { formatCurrency } from "../../utils/formatters";
import { raqimoApi } from "../../lib/api";
import { HomeReport } from "../../types";
import {
  homeInvoiced, homeInvoicedChange, homeCollectedChange, homeExpensesChange,
  homeNetCash, homeNetCashChange, homeCollectionRateLabel,
} from "../lib/homeMetrics";
import { buildTrend, hasMovement } from "../lib/reportTrend.ts";
import { VerdictBadge } from "../ai/VerdictBadge";
import type { Verdict, VerdictReason } from "../../lib/ai/verdict";

/**
 * Reports — every number on this screen is computed by the backend
 * (/reports/*), with the same definitions as Home and the mobile app:
 *   Sales = invoices issued (not drafts/void) · Money received = real payments
 *   · Net cash = received − expenses. Business currency only.
 */

type Period = Exclude<HomePeriod, "30d">;
const PERIODS: { key: Period; en: string; ar: string }[] = [
  { key: "month", en: "This month", ar: "هذا الشهر" },
  { key: "quarter", en: "This quarter", ar: "هذا الربع" },
  { key: "ytd", en: "This year", ar: "هذا العام" },
  { key: "all", en: "All time", ar: "كل الفترات" },
];

const CAT_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#ef4444", "#64748b"];

const AGING: Record<string, { en: string; ar: string; bar: string; text: string }> = {
  not_due: { en: "Not due yet", ar: "لم يحن موعده", bar: "bg-emerald-400", text: "text-emerald-400" },
  no_due_date: { en: "No due date", ar: "بدون تاريخ استحقاق", bar: "bg-white/40", text: "text-white/60" },
  "1_30": { en: "1–30 days late", ar: "متأخر ١–٣٠ يومًا", bar: "bg-amber-400", text: "text-amber-400" },
  "31_60": { en: "31–60 days late", ar: "متأخر ٣١–٦٠ يومًا", bar: "bg-orange-400", text: "text-orange-400" },
  "61_90": { en: "61–90 days late", ar: "متأخر ٦١–٩٠ يومًا", bar: "bg-rose-400", text: "text-rose-400" },
  "90_plus": { en: "Over 90 days late", ar: "متأخر أكثر من ٩٠ يومًا", bar: "bg-red-500", text: "text-red-400" },
};
const AGING_ORDER = ["90_plus", "61_90", "31_60", "1_30", "not_due", "no_due_date"];

interface Audit { source: string; headline: { en: string; ar: string }; summary: { en: string; ar: string }; actions: { en: string; ar: string }[]; verdict?: Verdict; reasons?: VerdictReason[] }

interface Data {
  home: HomeReport | null;
  products: any[];
  customers: any[];
  categories: any[];
  aging: any[];
  speed: { paid_invoice_count: number; avg_days: number | null; median_days: number | null; on_time_count: number } | null;
  forecast: { expected_total: number; overdue_amount: number } | null;
  failed: boolean;
}

export const InsightsTab: React.FC = () => {
  const { language, currency, dataVersion, setActiveTab } = useApp();
  const isAr = language === "ar";
  const [period, setPeriod] = useState<Period>("month");
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [audit, setAudit] = useState<Audit | null>(null);
  const [auditState, setAuditState] = useState<"loading" | "ready" | "error">("loading");

  const [budget, setBudget] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      raqimoApi.getHome({ period }),
      raqimoApi.getTopProducts({ period }),
      raqimoApi.getTopCustomers({ period, limit: 5 }),
      raqimoApi.getExpensesByCategory({ period }),
      raqimoApi.getReceivablesAging(),
      raqimoApi.getCollectionSpeed({ period }),
      raqimoApi.getCashFlowForecast(90),
    ]).then(([home, products, customers, categories, aging, speed, forecast]) => {
      if (!alive) return;
      setData({
        home: home.success ? (home.data as HomeReport) : null,
        products: products.success && Array.isArray(products.data) ? products.data : [],
        customers: customers.success && Array.isArray(customers.data) ? customers.data : [],
        categories: categories.success && Array.isArray(categories.data) ? categories.data : [],
        aging: aging.success && Array.isArray(aging.data) ? aging.data : [],
        speed: speed.success ? speed.data ?? null : null,
        forecast: forecast.success ? forecast.data ?? null : null,
        failed: !home.success,
      });
      setLoading(false);
    });
    return () => { alive = false; };
  }, [period, dataVersion, reloadKey]);

  const loadAudit = () => {
    setAuditState("loading");
    raqimoApi.getAiAudit().then((r) => {
      if (r.success && r.data) { setAudit(r.data); setAuditState("ready"); }
      else setAuditState("error");
    });
  };
  useEffect(loadAudit, [dataVersion]);

  useEffect(() => {
    raqimoApi.getFiscalSettings().then((r) => setBudget(r.success && r.data ? (r.data.monthly_budget != null ? Number(r.data.monthly_budget) : null) : undefined));
  }, []);

  const home = data?.home ?? null;
  const cur = home?.currency_code ?? currency;
  const money = (n: number) => formatCurrency(Number(n || 0), cur, isAr);

  const trend = useMemo(
    () => buildTrend(home?.trend, home?.period.granularity === "month" ? "month" : "day", isAr ? "ar-EG" : "en-GB"),
    [home, isAr],
  );
  const hasTrend = hasMovement(trend);

  const agingRows = (data?.aging ?? [])
    .map((a) => ({ bucket: a.bucket as string, amount: Number(a.amount || 0), count: Number(a.invoice_count || 0) }))
    .filter((a) => a.amount > 0)
    .sort((a, b) => AGING_ORDER.indexOf(a.bucket) - AGING_ORDER.indexOf(b.bucket));
  const owedTotal = agingRows.reduce((s, a) => s + a.amount, 0);
  const lateTotal = agingRows.filter((a) => !["not_due", "no_due_date"].includes(a.bucket)).reduce((s, a) => s + a.amount, 0);

  const cats = (data?.categories ?? []).map((c, i) => ({
    name: c.category || (isAr ? "أخرى" : "Other"),
    amount: Number(c.amount || 0),
    share: Number(c.share || 0),
    color: CAT_COLORS[i % CAT_COLORS.length],
  }));

  const periodLabel = PERIODS.find((p) => p.key === period)!;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-white">{isAr ? "التقارير" : "Reports"}</h2>
          <span className="text-[11px] text-white/60">{isAr ? "كيف يسير عملك — بالأرقام الحقيقية" : "How your business is doing — from your real numbers"}</span>
        </div>
        <div className="flex gap-1.5 flex-wrap" role="tablist" aria-label={isAr ? "الفترة" : "Period"}>
          {PERIODS.map((p) => (
            <button key={p.key} role="tab" aria-selected={period === p.key} onClick={() => setPeriod(p.key)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${period === p.key ? "bg-emerald-500 text-black border-emerald-500" : "bg-white/5 text-white/60 border-white/10 hover:text-white"}`}>
              {isAr ? p.ar : p.en}
            </button>
          ))}
        </div>
      </div>

      {/* Executive summary */}
      <section className="p-4 rounded-3xl rq-card bg-[#0F0F0F] border border-emerald-500/20 space-y-3" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center"><Sparkles className="w-4 h-4" aria-hidden="true" /></div>
            <div>
              <h3 className="text-xs font-bold text-emerald-400">{isAr ? "ملخص هذا الشهر" : "This month in brief"}</h3>
              <span className="text-[10px] text-white/60">
                {audit?.source === "ai" ? (isAr ? "كتبه رقيمو AI من أرقامك" : "Written by Raqimo AI from your numbers") : (isAr ? "من أرقامك الفعلية" : "From your actual numbers")}
              </span>
            </div>
          </div>
          <button onClick={loadAudit} disabled={auditState === "loading"} aria-label={isAr ? "تحديث الملخص" : "Refresh summary"}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${auditState === "loading" ? "animate-spin" : ""}`} />
          </button>
        </div>
        {auditState === "loading" && !audit ? (
          <div className="space-y-2 animate-pulse" aria-hidden="true">
            <div className="h-4 bg-white/5 rounded w-2/3" /><div className="h-3 bg-white/5 rounded w-full" /><div className="h-3 bg-white/5 rounded w-5/6" />
          </div>
        ) : auditState === "error" && !audit ? (
          <p className="text-xs text-white/65">{isAr ? "تعذّر تحميل الملخص الآن." : "The summary couldn't be loaded right now."} <button onClick={loadAudit} className="text-emerald-400 font-bold underline">{isAr ? "إعادة المحاولة" : "Try again"}</button></p>
        ) : audit ? (
          <>
            <VerdictBadge verdict={audit.verdict} reasons={audit.reasons} isAr={isAr} />
            <p className="text-sm font-bold text-white">{isAr ? audit.headline.ar : audit.headline.en}</p>
            <p className="text-xs text-white/70 leading-relaxed">{isAr ? audit.summary.ar : audit.summary.en}</p>
            {audit.actions.length > 0 && (
              <ol className="space-y-1.5 pt-1">
                {audit.actions.map((a, i) => (
                  <li key={i} className="flex gap-2 text-xs text-white/80">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-[10px] flex items-center justify-center shrink-0">{i + 1}</span>
                    <span>{isAr ? a.ar : a.en}</span>
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : null}
      </section>

      {data?.failed && (
        <div role="alert" className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{isAr ? "تعذّر تحميل التقارير." : "Reports couldn't be loaded."}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-bold underline">{isAr ? "إعادة المحاولة" : "Retry"}</button>
        </div>
      )}

      {/* Headline numbers */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-busy={loading}>
        <Kpi label={isAr ? "المبيعات" : "Sales"} hint={isAr ? "فواتير صدرت" : "Invoices issued"} value={home ? money(homeInvoiced(home) ?? 0) : null} change={homeInvoicedChange(home)} isAr={isAr} />
        <Kpi label={isAr ? "المبالغ المحصلة" : "Money received"} hint={isAr ? "مدفوعات فعلية" : "Actual payments"} value={home ? money(home.collected) : null} change={homeCollectedChange(home)} isAr={isAr} />
        <Kpi label={isAr ? "المصروفات" : "Expenses"} hint={isAr ? "ما أنفقته" : "What you spent"} value={home ? money(home.expenses) : null} change={homeExpensesChange(home)} invert isAr={isAr} />
        <Kpi label={isAr ? "صافي النقد" : "Net cash"} hint={isAr ? "المحصل − المصروفات" : "Received − expenses"} value={home ? money(homeNetCash(home) ?? 0) : null} change={homeNetCashChange(home)} negative={!!home && (homeNetCash(home) ?? 0) < 0} isAr={isAr} />
      </section>
      {home && home.other_currency_invoice_count > 0 && (
        <p className="text-[11px] text-white/60 -mt-3">
          {isAr
            ? `الأرقام بعملة ${cur} فقط. ${home.other_currency_invoice_count} فاتورة بعملات أخرى غير محسوبة هنا.`
            : `Figures are in ${cur} only. ${home.other_currency_invoice_count} invoice(s) in other currencies aren't included.`}
        </p>
      )}

      {/* Trend */}
      <section className="p-4 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 space-y-3">
        <h3 className="text-xs font-bold text-white/60">{isAr ? "الداخل والخارج" : "Money in vs. money out"} · <span className="text-white/60">{isAr ? periodLabel.ar : periodLabel.en}</span></h3>
        {loading && !data ? <div className="h-48 bg-white/5 rounded-2xl animate-pulse" /> : hasTrend ? (
          <div className="h-52" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis tick={{ fontSize: 9, fill: "rgba(255,255,255,0.4)" }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  labelFormatter={(label, items) => (items?.[0]?.payload as { fullLabel?: string } | undefined)?.fullLabel ?? String(label)}
                  itemSorter={(item) => (item.dataKey === "income" ? 0 : 1)}
                  contentStyle={{ backgroundColor: "#0A0A0A", borderColor: "rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 11, color: "#fff" }}
                  formatter={(v: any, k: any) => [money(Number(v)), k === "income" ? (isAr ? "محصّل" : "Received") : isAr ? "مصروفات" : "Expenses"]} />
                <Legend formatter={(k) => (k === "income" ? (isAr ? "محصّل" : "Received") : isAr ? "مصروفات" : "Expenses")} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty text={isAr ? "لا حركة في هذه الفترة بعد." : "No money moved in this period yet."} />}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Getting paid */}
        <Card icon={<Timer className="w-4 h-4" />} title={isAr ? "سرعة التحصيل" : "Getting paid"} subtitle={isAr ? periodLabel.ar : periodLabel.en}>
          <div className="grid grid-cols-3 gap-3 text-center">
            <Metric label={isAr ? "نسبة التحصيل" : "Collected of billed"} value={homeCollectionRateLabel(home)} />
            <Metric label={isAr ? "متوسط أيام السداد" : "Avg. days to pay"}
              value={data?.speed?.avg_days != null ? `${Math.round(Number(data.speed.avg_days))} ${isAr ? "يوم" : "d"}` : "—"} />
            <Metric label={isAr ? "سُددت في موعدها" : "Paid on time"}
              value={data?.speed && data.speed.paid_invoice_count > 0 ? `${data.speed.on_time_count}/${data.speed.paid_invoice_count}` : "—"} />
          </div>
          <p className="text-[11px] text-white/60 mt-3">
            {data?.speed && data.speed.paid_invoice_count > 0
              ? isAr ? `محسوبة من ${data.speed.paid_invoice_count} فاتورة سُددت بالكامل في هذه الفترة.` : `Based on ${data.speed.paid_invoice_count} invoice(s) fully paid in this period.`
              : isAr ? "ستظهر سرعة السداد عندما تُسدَّد فواتير بالكامل في هذه الفترة." : "Payment speed appears once invoices are fully paid in this period."}
          </p>
        </Card>

        {/* Money owed */}
        <Card icon={<AlertTriangle className="w-4 h-4" />} tone="amber" title={isAr ? "المستحق لك الآن" : "Owed to you right now"}
          right={owedTotal > 0 ? <span className="text-sm font-black text-white">{money(owedTotal)}</span> : undefined}>
          {loading && !data ? <Skeleton /> : agingRows.length === 0 ? (
            <Empty text={isAr ? "لا توجد مبالغ مستحقة — كل شيء محصّل." : "Nothing outstanding — everything's collected."} good />
          ) : (
            <div className="space-y-2.5">
              {agingRows.map((a) => {
                const m = AGING[a.bucket] ?? { en: a.bucket, ar: a.bucket, bar: "bg-white/40", text: "text-white/60" };
                const pct = owedTotal ? Math.round((a.amount / owedTotal) * 100) : 0;
                return (
                  <div key={a.bucket} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-bold ${m.text}`}>{isAr ? m.ar : m.en}</span>
                      <span className="font-bold text-white">{money(a.amount)} <span className="text-white/60 font-normal">· {a.count}</span></span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/5 overflow-hidden"><div className={`h-full rounded-full ${m.bar}`} style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
              {lateTotal > 0 && (
                <button onClick={() => setActiveTab("invoices")} className="w-full mt-2 py-2 rounded-2xl bg-amber-500/10 text-amber-300 text-xs font-bold hover:bg-amber-500/20">
                  {isAr ? `${money(lateTotal)} متأخرة — اعرض الفواتير` : `${money(lateTotal)} is late — see invoices`}
                </button>
              )}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Products & services */}
        <Card icon={<Package className="w-4 h-4" />} title={isAr ? "ما يحقق لك أكثر دخل" : "What earns you the most"} subtitle={isAr ? periodLabel.ar : periodLabel.en}>
          {loading && !data ? <Skeleton /> : (data?.products.length ?? 0) === 0 ? (
            <Empty text={isAr ? "لا مبيعات في هذه الفترة بعد." : "No sales in this period yet."} />
          ) : (
            <Ranked rows={data!.products.slice(0, 5).map((p) => ({
              key: p.product_id || p.name, name: p.name,
              sub: isAr ? `الكمية ${Number(p.quantity)} · ${p.invoice_count} فاتورة` : `Qty ${Number(p.quantity)} · ${p.invoice_count} invoice(s)`,
              value: money(Number(p.revenue)), pct: Number(p.revenue),
            }))} />
          )}
        </Card>

        {/* Customers */}
        <Card icon={<Target className="w-4 h-4" />} title={isAr ? "أفضل عملائك" : "Your best customers"} subtitle={isAr ? periodLabel.ar : periodLabel.en}>
          {loading && !data ? <Skeleton /> : (data?.customers.length ?? 0) === 0 ? (
            <Empty text={isAr ? "لا فواتير صادرة في هذه الفترة." : "No invoices issued in this period."} />
          ) : (
            <Ranked rows={data!.customers.map((c) => ({
              key: c.customer_id, name: c.name,
              sub: Number(c.outstanding) > 0
                ? (isAr ? `متبقٍ ${money(Number(c.outstanding))}` : `Still owes ${money(Number(c.outstanding))}`) + (c.oldest_overdue_days > 0 ? (isAr ? ` · متأخر ${c.oldest_overdue_days} يوم` : ` · ${c.oldest_overdue_days}d late`) : "")
                : isAr ? "مسدد بالكامل" : "Fully paid",
              warn: Number(c.outstanding) > 0,
              value: money(Number(c.invoiced)), pct: Number(c.invoiced),
            }))} />
          )}
        </Card>
      </div>

      {/* Expenses */}
      <section className="p-4 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center"><Wallet className="w-4 h-4" aria-hidden="true" /></div>
            <div>
              <h3 className="text-sm font-bold text-white">{isAr ? "أين تذهب أموالك" : "Where your money goes"}</h3>
              <span className="text-[11px] text-white/60">{isAr ? periodLabel.ar : periodLabel.en}</span>
            </div>
          </div>
          {home && <span className="text-sm font-black text-white">{money(home.expenses)}</span>}
        </div>

        {period === "month" && budget !== undefined && home && (
          <BudgetBar spent={home.expenses} budget={budget} money={money} isAr={isAr} onSave={async (v) => {
            const r = await raqimoApi.updateFiscalSettings({ monthlyBudget: v });
            if (r.success) setBudget(v);
            return r.success ? null : r.error || (isAr ? "لم يتم الحفظ." : "Not saved.");
          }} />
        )}

        {loading && !data ? <Skeleton /> : cats.length === 0 ? (
          <Empty text={isAr ? "لا مصروفات مسجلة في هذه الفترة." : "No expenses recorded in this period."} />
        ) : (
          <div className="grid grid-cols-12 gap-4 items-center">
            <div className="col-span-12 sm:col-span-5 h-40" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={cats} dataKey="amount" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={62} paddingAngle={2}>
                    {cats.map((c, i) => <Cell key={i} fill={c.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "#0A0A0A", borderColor: "rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 11, color: "#fff" }}
                    formatter={(v: any) => money(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="col-span-12 sm:col-span-7 space-y-2 text-xs">
              {cats.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} aria-hidden="true" /><span className="text-white/70 truncate">{c.name}</span></span>
                  <span className="font-bold text-white shrink-0">{money(c.amount)} <span className="text-white/60 font-normal">· {c.share}%</span></span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};

// ── Pieces ────────────────────────────────────────────────────────────────────

const Kpi: React.FC<{ label: string; hint: string; value: string | null; change?: number | null; invert?: boolean; negative?: boolean; isAr: boolean }> =
  ({ label, hint, value, change, invert, negative, isAr }) => {
    const good = change == null ? null : invert ? change <= 0 : change >= 0;
    return (
      <div className="p-4 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5">
        <div className="text-[11px] font-bold text-white/60">{label}</div>
        <div className="text-[10px] text-white/60">{hint}</div>
        {value == null ? <div className="h-6 mt-2 bg-white/5 rounded animate-pulse" /> : (
          <div className={`mt-2 text-lg font-black ${negative ? "text-rose-300" : "text-white"}`}>{value}</div>
        )}
        {change != null && (
          <div className={`mt-1 inline-flex items-center gap-1 text-[10px] font-bold ${good ? "text-emerald-400" : "text-rose-400"}`}>
            {change >= 0 ? <TrendingUp className="w-3 h-3" aria-hidden="true" /> : <TrendingDown className="w-3 h-3" aria-hidden="true" />}
            <span dir="ltr">{change > 0 ? "+" : ""}{change}%</span>
            <span className="text-white/60 font-normal">{isAr ? "عن الفترة السابقة" : "vs previous"}</span>
          </div>
        )}
      </div>
    );
  };

const Card: React.FC<{ icon: React.ReactNode; title: string; subtitle?: string; right?: React.ReactNode; tone?: "amber"; children: React.ReactNode }> =
  ({ icon, title, subtitle, right, tone, children }) => (
    <section className="p-4 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${tone === "amber" ? "bg-amber-500/10 text-amber-400" : "bg-emerald-500/10 text-emerald-400"}`} aria-hidden="true">{icon}</div>
          <div>
            <h3 className="text-sm font-bold text-white">{title}</h3>
            {subtitle && <span className="text-[11px] text-white/60">{subtitle}</span>}
          </div>
        </div>
        {right}
      </div>
      {children}
    </section>
  );

const Metric: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5">
    <div className="text-lg font-black text-white">{value}</div>
    <div className="text-[10px] text-white/60 mt-0.5">{label}</div>
  </div>
);

const Ranked: React.FC<{ rows: { key: string; name: string; sub: string; value: string; pct: number; warn?: boolean }[] }> = ({ rows }) => {
  const max = Math.max(...rows.map((r) => r.pct), 1);
  return (
    <ol className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.key || i} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5">
          <div className="flex items-center gap-3">
            <span className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{r.name}</p>
              <p className={`text-[10px] ${r.warn ? "text-amber-400" : "text-white/60"}`}>{r.sub}</p>
            </div>
            <span className="text-xs font-bold text-emerald-300 shrink-0">{r.value}</span>
          </div>
          <div className="h-1 mt-2 rounded-full bg-white/5 overflow-hidden"><div className="h-full bg-emerald-500/60 rounded-full" style={{ width: `${Math.round((r.pct / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ol>
  );
};

const BudgetBar: React.FC<{ spent: number; budget: number | null; money: (n: number) => string; isAr: boolean; onSave: (v: number | null) => Promise<string | null> }> =
  ({ spent, budget, money, isAr, onSave }) => {
    const [editing, setEditing] = useState(false);
    const [val, setVal] = useState(budget != null ? String(budget) : "");
    const [err, setErr] = useState<string | null>(null);
    const save = async () => {
      const t = val.trim();
      const n = t === "" ? null : Number(t);
      if (n != null && (!isFinite(n) || n < 0)) { setErr(isAr ? "أدخل مبلغًا صحيحًا." : "Enter a valid amount."); return; }
      const e = await onSave(n);
      if (e) setErr(e); else { setErr(null); setEditing(false); }
    };
    if (editing) {
      return (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#0A0A0A] border border-white/10">
          <label htmlFor="budget" className="text-xs text-white/60 shrink-0">{isAr ? "ميزانية المصروفات الشهرية" : "Monthly spending budget"}</label>
          <input id="budget" type="number" min={0} step="0.01" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} dir="ltr"
            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#0F0F0F] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500/50" placeholder={isAr ? "اتركه فارغًا للإلغاء" : "Leave empty to remove"} />
          <button onClick={save} aria-label={isAr ? "حفظ" : "Save"} className="p-2 rounded-xl bg-emerald-500 text-black"><Check className="w-3.5 h-3.5" /></button>
          <button onClick={() => { setEditing(false); setErr(null); }} aria-label={isAr ? "إلغاء" : "Cancel"} className="p-2 rounded-xl bg-white/5 text-white/60"><X className="w-3.5 h-3.5" /></button>
          {err && <span role="alert" className="text-[11px] text-rose-300">{err}</span>}
        </div>
      );
    }
    if (budget == null) {
      return (
        <button onClick={() => setEditing(true)} className="w-full p-3 rounded-2xl border border-dashed border-white/10 text-xs text-white/65 hover:text-white hover:border-white/20">
          {isAr ? "حدّد ميزانية شهرية لمصروفاتك لتعرف متى تقترب منها" : "Set a monthly spending budget to see when you're getting close"}
        </button>
      );
    }
    const pct = budget > 0 ? Math.round((spent / budget) * 100) : 100;
    const over = spent > budget;
    return (
      <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-white/60">{isAr ? "من ميزانية الشهر" : "of this month's budget"} <span className="font-bold text-white">{money(budget)}</span></span>
          <span className="flex items-center gap-2">
            <span className={`font-bold ${over ? "text-rose-400" : pct >= 80 ? "text-amber-400" : "text-emerald-400"}`} dir="ltr">{pct}%</span>
            <button onClick={() => setEditing(true)} aria-label={isAr ? "تعديل الميزانية" : "Edit budget"} className="p-1 rounded-lg text-white/60 hover:text-white"><Pencil className="w-3 h-3" /></button>
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/5 overflow-hidden"><div className={`h-full rounded-full ${over ? "bg-rose-500" : pct >= 80 ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
        {over && <p className="text-[11px] text-rose-300">{isAr ? `تجاوزت الميزانية بـ ${money(spent - budget)}.` : `You're ${money(spent - budget)} over budget.`}</p>}
      </div>
    );
  };

const Empty: React.FC<{ text: string; good?: boolean }> = ({ text, good }) => (
  <p className={`text-xs py-6 text-center ${good ? "text-emerald-400" : "text-white/60"}`}>{text}</p>
);
const Skeleton = () => (
  <div className="space-y-2 animate-pulse" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="h-10 bg-white/5 rounded-2xl" />)}</div>
);
