import React from "react";
import { AlertTriangle, Boxes, PackageX, Percent, TrendingUp, Wallet } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisTick, CHART, chartCursor, ChartTip, SERIES } from "../../components/ui/chart-kit";
import { Skeleton } from "../../components/ui/skeleton";
import { raqimoApi, type ProductInsight, type ProductInsights } from "../../lib/api";
import { useCrm } from "../../os/crm/shared";
import { card, ErrorBox, useLoad } from "../../os/hr/ui";

type T = (en: string, ar: string) => string;
export const useProductInsights = (key: number) => useLoad(async () => {
  const r = await raqimoApi.getProductInsights();
  if (!r.success || !r.data) throw new Error(r.error || "Could not load.");
  return r.data;
}, [key]);

const label = (p: Pick<ProductInsight, "name" | "name_ar" | "variant_label">, isAr: boolean) =>
  `${(isAr && p.name_ar) || p.name}${p.variant_label ? ` · ${p.variant_label}` : ""}`;
const short = (s: string, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const compact = (v: number, isAr: boolean) => new Intl.NumberFormat(isAr ? "ar-EG" : "en", { notation: "compact", maximumFractionDigits: 1 }).format(v);

const Kpi: React.FC<{ icon: React.ReactNode; label: string; value: string; hint?: string; tone?: "amber" | "rose"; onClick?: () => void }> = ({ icon, label: l, value, hint, tone, onClick }) => {
  const body = <>
    <span className="flex items-center gap-2 text-[11px] font-semibold text-white/55">{icon}{l}</span>
    <span className={`mt-1.5 block text-xl font-black tabular-nums ${tone === "rose" ? "text-rose-400" : tone === "amber" ? "text-amber-400" : "text-white"}`}>{value}</span>
    {hint && <span className="mt-0.5 block text-[11px] text-white/45">{hint}</span>}
  </>;
  const cls = "rq-card block rounded-3xl border border-white/5 bg-[#0F0F0F] p-4 text-start";
  return onClick ? <button type="button" onClick={onClick} className={`${cls} cursor-pointer hover:border-cyan-500/40`}>{body}</button> : <div className={cls}>{body}</div>;
};

/** The four numbers a shop owner checks first. */
export const ProductKpis: React.FC<{ data: ProductInsights | null; loading: boolean; services: boolean; onFilter: (f: "low" | "out") => void }> = ({ data, loading, services, onFilter }) => {
  const { t, isAr, money } = useCrm();
  if (loading && !data) return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-3xl" />)}</div>;
  if (!data) return null;
  const n = (v: number) => new Intl.NumberFormat(isAr ? "ar-EG" : "en").format(v);
  const s = data.stock;
  const revenue = <Kpi icon={<TrendingUp className="size-3.5 text-emerald-400" />} label={t("Sold so far", "المبيعات حتى الآن")} value={money(data.totals.revenue)}
    hint={t(`${n(data.totals.units ?? 0)} units from issued invoices`, `${n(data.totals.units ?? 0)} وحدة من الفواتير الصادرة`)} />;
  if (services || !s || s.tracked === 0) return data.totals.sold > 0 ? (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <Kpi icon={<Boxes className="size-3.5 text-cyan-400" />} label={t("Items", "الأصناف")} value={n(data.totals.products)} />{revenue}
      <Kpi icon={<Percent className="size-3.5 text-cyan-400" />} label={t("Items that sold", "أصناف بيعت")} value={n(data.totals.sold)} />
    </div>
  ) : null;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi icon={<Wallet className="size-3.5 text-cyan-400" />} label={t("Stock value (at sale price)", "قيمة المخزون (بسعر البيع)")} value={money(s.saleValue)}
        hint={s.withoutCost > 0 ? t(`${n(s.withoutCost)} items have no cost yet`, `${n(s.withoutCost)} صنف بدون تكلفة`) : t(`Cost you ${money(s.costValue)}`, `كلّفك ${money(s.costValue)}`)} />
      {revenue}
      <Kpi icon={<AlertTriangle className="size-3.5 text-amber-400" />} label={t("Running low", "أوشك على النفاد")} value={n(s.lowCount)} tone={s.lowCount ? "amber" : undefined}
        hint={t("At or under the reorder level", "عند حد إعادة الطلب أو أقل")} onClick={s.lowCount ? () => onFilter("low") : undefined} />
      <Kpi icon={<PackageX className="size-3.5 text-rose-400" />} label={t("Out of stock", "نفد من المخزون")} value={n(s.outCount)} tone={s.outCount ? "rose" : undefined}
        hint={t(`of ${n(s.tracked)} counted items`, `من ${n(s.tracked)} صنف محسوب`)} onClick={s.outCount ? () => onFilter("out") : undefined} />
    </div>
  );
};

const Panel: React.FC<{ title: string; hint?: string; empty?: string | false; children: React.ReactNode }> = ({ title, hint, empty, children }) => (
  <section className={`${card} rq-card min-w-0 space-y-3`}>
    <div><h3 className="text-sm font-black text-white">{title}</h3>{hint && <p className="text-[11px] text-white/45">{hint}</p>}</div>
    {empty ? <p className="grid min-h-40 place-items-center px-6 text-center text-xs text-white/50">{empty}</p> : children}
  </section>
);

/** Horizontal bars with readable names on the reading side: left in English, right in Arabic. */
const NameBars: React.FC<{ rows: { name: string; value: number }[]; format: (v: number) => string; valueName: string; isAr: boolean }> = ({ rows, format, valueName, isAr }) => (
  <div dir="ltr" style={{ height: Math.max(150, rows.length * 38 + 10) }}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: isAr ? 0 : 12, left: isAr ? 12 : 0, bottom: 0 }}>
        <XAxis type="number" hide reversed={isAr} />
        <YAxis type="category" dataKey="name" orientation={isAr ? "right" : "left"} width={164} axisLine={false} tickLine={false} interval={0}
          // In RTL "end" is the left edge, so the name runs away from the bar in both languages.
          tick={({ x, y, payload }: any) => (
            <text x={Number(x) + (isAr ? 4 : -4)} y={y} dy={4} direction={isAr ? "rtl" : "ltr"} textAnchor="end" style={axisTick}>{short(String(payload.value), 26)}</text>
          )} />
        <Tooltip cursor={chartCursor} content={<ChartTip format={(v) => format(v)} nameOf={() => valueName} />} />
        <Bar dataKey="value" barSize={16} radius={isAr ? [6, 0, 0, 6] : [0, 6, 6, 0]}>
          {rows.map((_, i) => <Cell key={i} fill={SERIES[i % SERIES.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>
);

const Row: React.FC<{ name: string; end: React.ReactNode }> = ({ name, end }) => (
  <li className="flex items-center justify-between gap-3 py-2 text-xs"><span className="min-w-0 truncate font-semibold text-white">{name}</span><span className="shrink-0 tabular-nums text-white/65">{end}</span></li>
);

function StockHealth({ s, t, isAr }: { s: ProductInsights["stock"]; t: T; isAr: boolean }) {
  const parts = [
    { name: t("Enough", "كافٍ"), value: s.okCount, fill: CHART.green }, { name: t("Running low", "أوشك على النفاد"), value: s.lowCount, fill: CHART.amber },
    { name: t("Out", "نفد"), value: s.outCount, fill: CHART.rose },
  ];
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div dir="ltr" className="relative size-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={parts.filter((p) => p.value > 0)} dataKey="value" nameKey="name" innerRadius={46} outerRadius={66} paddingAngle={2} stroke="none" />
            <Tooltip content={<ChartTip title={() => null} />} />
          </PieChart>
        </ResponsiveContainer>
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-center"><span><b className="block text-lg font-black text-white">{compact(s.tracked, isAr)}</b><span className="text-[10px] text-white/50">{t("items", "صنف")}</span></span></span>
      </div>
      <ul className="min-w-40 flex-1 divide-y divide-white/5">
        {parts.map((p) => <li key={p.name} className="flex items-center gap-2 py-2 text-xs"><span className="size-2.5 rounded-full" style={{ background: p.fill }} /><span className="flex-1 text-white/75">{p.name}</span><b className="tabular-nums text-white">{compact(p.value, isAr)}</b></li>)}
      </ul>
    </div>
  );
}

/** Stock and sales in charts. Every number comes from `/products/insights`. */
export const ProductsDashboard: React.FC<{ data: ProductInsights | null; loading: boolean; error: string | null; reload: () => void; services: boolean }> = ({ data, loading, error, reload, services }) => {
  const { t, isAr, money } = useCrm();
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <div className="grid gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>;
  if (!data) return null;
  const s = data.stock;
  const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short" });
  const counted = !services && s && s.tracked > 0;
  const moved = (data.movement ?? []).some((m) => m.in || m.out);
  const noSales = t("Nothing sold yet. This fills in when an invoice is issued.", "لا مبيعات بعد. تظهر هنا عند إصدار فاتورة.");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title={t("Top products by revenue", "أعلى المنتجات إيرادًا")} hint={t("From issued invoices", "من الفواتير الصادرة")} empty={data.bestSellers.length === 0 && noSales}>
        <NameBars isAr={isAr} format={(v) => money(v)} valueName={t("Revenue", "الإيراد")} rows={data.bestSellers.map((p) => ({ name: label(p, isAr), value: Number(p.total_revenue) || 0 }))} />
      </Panel>
      {counted && <Panel title={t("Stock health", "حالة المخزون")} hint={t("Items by how much is left", "الأصناف حسب الكمية المتبقية")}><StockHealth s={s} t={t} isAr={isAr} /></Panel>}
      {counted && <Panel title={t("Stock in and out", "حركة المخزون")} hint={t("Last 30 days, all items", "آخر 30 يومًا، كل الأصناف")} empty={!moved && t("No stock movement in the last 30 days.", "لا حركة مخزون في آخر 30 يومًا.")}>
        <div className="h-56" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.movement} margin={{ top: 6, right: isAr ? 0 : 8, left: isAr ? 8 : 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="date" reversed={isAr} tick={axisTick} tickFormatter={day} axisLine={false} tickLine={false} minTickGap={28} />
              <YAxis orientation={isAr ? "right" : "left"} width={40} tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(v: number) => compact(v, isAr)} />
              <Tooltip content={<ChartTip title={(l) => day(String(l))} />} />
              <Area type="monotone" dataKey="in" name={t("In", "داخل")} stroke={CHART.green} fill={CHART.green} fillOpacity={0.18} strokeWidth={2} />
              <Area type="monotone" dataKey="out" name={t("Out", "خارج")} stroke={CHART.blue} fill={CHART.blue} fillOpacity={0.18} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>}
      {counted && <Panel title={t("Stock value by collection", "قيمة المخزون حسب المجموعة")} hint={t("What is on the shelf, at your sale price", "الموجود لديك بسعر البيع")} empty={s.saleValue === 0 && t("Add stock counts to see its value.", "أضف الكميات لترى قيمتها.")}>
        <NameBars isAr={isAr} format={(v) => money(v)} valueName={t("Value", "القيمة")} rows={s.byCollection.filter((c) => c.saleValue > 0).map((c) => ({ name: c.collection || t("No collection", "بدون مجموعة"), value: c.saleValue }))} />
      </Panel>}
      {counted && (s.low.length > 0 || s.out.length > 0) && <Panel title={t("Reorder next", "اطلب هذه أولًا")} hint={t("Out of stock first, then the lowest", "النافد أولًا ثم الأقل")}>
        <ul className="divide-y divide-white/5">{[...s.out, ...s.low].slice(0, 8).map((p) => (
          <Row key={p.id} name={label(p, isAr)} end={<span className={p.stock_qty <= 0 ? "font-bold text-rose-400" : "font-bold text-amber-400"}>{p.stock_qty <= 0 ? t("Out", "نفد") : t(`${p.stock_qty} left`, `متبقي ${compact(p.stock_qty, isAr)}`)}</span>} />
        ))}</ul>
      </Panel>}
      <Panel title={t("Highest margin", "الأعلى ربحًا")} hint={t("Only you see this", "يظهر لك فقط")} empty={data.marginLeaders.length === 0 && t("Add what items cost you to see your real profit.", "أضف تكلفة الأصناف لترى ربحك الحقيقي.")}>
        <ul className="divide-y divide-white/5">{data.marginLeaders.map((p) => (
          <Row key={p.id} name={label(p, isAr)} end={`${compact(Math.round(p.margin_pct ?? 0), isAr)}% · ${money(p.unit_margin ?? 0)}`} />
        ))}</ul>
      </Panel>
      {data.slowMovers.length > 0 && <Panel title={t("Not selling lately", "لا تُباع مؤخرًا")} hint={t("No sale in 60 days", "بدون بيع منذ 60 يومًا")}>
        <ul className="divide-y divide-white/5">{data.slowMovers.map((p) => <Row key={p.id} name={label(p, isAr)} end={p.last_sold_at ? day(p.last_sold_at.slice(0, 10)) : "—"} />)}</ul>
      </Panel>}
      {data.missingCost.length > 0 && <Panel title={t("Add a cost to see real profit", "أضف التكلفة لترى الربح الحقيقي")} hint={t("Sold, but you haven't said what they cost you", "بيعت لكن بدون تكلفة مسجلة")}>
        <ul className="divide-y divide-white/5">{data.missingCost.slice(0, 6).map((p) => <Row key={p.id} name={label(p, isAr)} end={money(p.unit_price)} />)}</ul>
      </Panel>}
    </div>
  );
};
