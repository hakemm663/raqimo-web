import React, { useEffect, useMemo, useState } from "react";
import { useApp, HomePeriod } from "../../context/AppContext";
import { raqimoApi } from "../../lib/api";
import {
  TrendingUp,
  TrendingDown,
  Receipt,
  Sparkles,
  Plus,
  ChevronRight,
  FileText,
  AlertCircle,
  UploadCloud,
  Paperclip,
  MessageCircle,
  Users,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatDate, getStatusBadge, generateWhatsAppLink, businessToday } from "../../utils/formatters";
import { CfoSnapshot } from "../dashboard/CfoSnapshot";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Expense, Invoice } from "../../types";
import { ReceiptViewerModal } from "../modals/ReceiptViewerModal";
import {
  homeInvoiced, homeInvoicedChange, homeCollected, homeCollectedChange,
  homeExpenses, homeExpensesChange, homeNetCash, homeNetCashChange,
  homeOutstanding, homeCollectionRateLabel,
} from "../lib/homeMetrics";

const PERIODS: Array<{ id: HomePeriod; en: string; ar: string }> = [
  { id: "month", en: "This month", ar: "هذا الشهر" },
  { id: "30d", en: "Last 30 days", ar: "آخر 30 يومًا" },
  { id: "quarter", en: "This quarter", ar: "هذا الربع" },
  { id: "ytd", en: "This year", ar: "هذا العام" },
  { id: "all", en: "All time", ar: "كل الوقت" },
];

/** A KPI tile: the number, what it means in one line, and the real change vs the
 *  previous period (hidden when there is no basis for comparison). */
const Kpi: React.FC<{
  label: string;
  hint: string;
  value: string;
  change?: number | null;
  goodWhenDown?: boolean;
  tone?: "default" | "positive" | "negative" | "warning";
  footer?: React.ReactNode;
  loading?: boolean;
}> = ({ label, hint, value, change, goodWhenDown, tone = "default", footer, loading }) => {
  const toneClass =
    tone === "positive" ? "text-emerald-400" : tone === "negative" ? "text-rose-400" : tone === "warning" ? "text-amber-300" : "text-white";
  const showChange = change !== null && change !== undefined && !Number.isNaN(change);
  const good = showChange ? (goodWhenDown ? (change as number) <= 0 : (change as number) >= 0) : true;
  const Icon = showChange && (change as number) < 0 ? TrendingDown : TrendingUp;
  const [selected, setSelected] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => setSelected((s) => !s)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected((s) => !s); } }}
      className={`p-4 rounded-3xl bg-[#0F0F0F] border shadow-lg min-w-0 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${selected ? "border-brand ring-2 ring-emerald-400/70 shadow-brand/20" : "border-white/5 hover:border-white/15"}`}>
      <div className="text-[11px] font-semibold text-white/65">{label}</div>
      {loading ? (
        <div className="h-6 mt-2 w-24 rounded-lg bg-white/5 animate-pulse" />
      ) : (
        <div className={`text-lg lg:text-xl font-bold font-mono mt-1 truncate ${toneClass}`} title={value}>{value}</div>
      )}
      <div className="text-[10.5px] text-white/60 mt-1 leading-snug">{hint}</div>
      {showChange && !loading && (
        <div className={`inline-flex items-center gap-1 text-[11px] font-bold mt-2 font-mono ${good ? "text-emerald-400" : "text-rose-400"}`}>
          <Icon className="w-3 h-3" aria-hidden="true" />
          <span>{(change as number) > 0 ? "+" : ""}{change}%</span>
        </div>
      )}
      {footer}
    </div>
  );
};

export const DashboardTab: React.FC = () => {
  const {
    language,
    currency,
    home,
    homeLoading,
    homeError,
    homePeriod,
    setHomePeriod,
    invoices,
    expenses,
    customers,
    business,
    setActiveTab,
    setDetailInvoiceId,
    setIsReceiptScanModalOpen,
    setQuickActionOpen,
    dataError,
    retryDataLoad,
    isDataLoading,
    dataVersion,
  } = useApp();

  const isAr = language === "ar";
  const [selectedExpenseForReceipt, setSelectedExpenseForReceipt] = useState<Expense | null>(null);

  // Real intelligence from the backend (debtors, setup gaps, money coming in…).
  const [insights, setInsights] = useState<any[]>([]);
  useEffect(() => {
    let alive = true;
    raqimoApi.getInsights().then((res) => {
      if (alive && res.success && res.data) setInsights(res.data.insights ?? []);
    });
    return () => { alive = false; };
  }, [dataVersion]);

  const cur = home?.currency_code ?? currency;
  const money = (n: number) => formatCurrency(n, cur, isAr);

  const chartData = (home?.trend ?? []).map((t) => ({
    name: home?.period.granularity === "month"
      ? new Date(`${t.date}T12:00:00Z`).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { month: "short", timeZone: "UTC" })
      : t.date.slice(8, 10),
    income: t.income,
    expenses: t.expenses,
  }));
  const hasActivity = chartData.some((d) => d.income > 0 || d.expenses > 0);

  const today = businessToday();
  const needsAttention = useMemo(
    () =>
      invoices
        .filter((i) => i.status === "overdue" || ((i.status === "sent" || i.status === "partial") && i.dueDate && i.dueDate <= today))
        .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
        .slice(0, 5),
    [invoices, today]
  );
  const recentInvoices = invoices.slice(0, 5);
  const recentExpenses = expenses.slice(0, 4);
  const isNewAccount = !isDataLoading && !dataError && invoices.length === 0 && expenses.length === 0;

  const reminderLink = (inv: Invoice) => {
    const url = `${window.location.origin}/i/${inv.publicShareToken}`;
    const bizName = (isAr ? business.businessNameAr || business.businessName : business.businessName) || "";
    const text = isAr
      ? `مرحبًا ${inv.customerName}، تذكير ودّي بالفاتورة ${inv.invoiceNumber} والمتبقي منها ${formatCurrency(inv.balanceDue, inv.currency, true)}. يمكنك الاطلاع عليها هنا: ${url}\nشكرًا لك — ${bizName}`
      : `Hi ${inv.customerName}, a friendly reminder about invoice ${inv.invoiceNumber} — ${formatCurrency(inv.balanceDue, inv.currency, false)} is still due. You can view it here: ${url}\nThank you — ${bizName}`;
    return generateWhatsAppLink(inv.customerPhone, text);
  };

  const topInsight = insights.find((i) => i.severity === "high") ?? insights[0];

  return (
    <div className="rq-stagger space-y-6">
      {dataError && (
        <div role="alert" className="p-4 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-white">{isAr ? "تعذّر الوصول إلى بياناتك" : "We couldn't reach your data"}</p>
              <p className="text-xs text-white/60 mt-0.5">
                {isAr
                  ? "تأكد من اتصالك بالإنترنت ثم أعد المحاولة. لا نعرض أي أرقام حتى تصل بياناتك الحقيقية."
                  : "Check your internet connection and try again. No figures are shown until your real data loads."}
              </p>
            </div>
          </div>
          <button
            onClick={() => retryDataLoad()}
            disabled={isDataLoading}
            className="shrink-0 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-all disabled:opacity-60"
          >
            {isDataLoading ? (isAr ? "جارٍ المحاولة..." : "Retrying…") : isAr ? "إعادة المحاولة" : "Try again"}
          </button>
        </div>
      )}

      {/* First-run guide: what to do here, in order. */}
      {isNewAccount && (
        <div className="p-6 rounded-3xl rq-card bg-[#0F0F0F] border border-emerald-500/20">
          <h2 className="text-lg font-bold text-white">{isAr ? "أهلاً بك في رقيمو 👋" : "Welcome to Raqimo 👋"}</h2>
          <p className="text-sm text-white/60 mt-1">
            {isAr ? "ثلاث خطوات وتبدأ — كل رقم هنا يُحسب من بياناتك الحقيقية فقط." : "Three steps to get going — every number here comes only from your real data."}
          </p>
          <div className="grid sm:grid-cols-3 gap-3 mt-5">
            {[
              { icon: Users, en: "Add a customer", ar: "أضف عميلًا", onClick: () => setActiveTab("customers") },
              { icon: FileText, en: "Create your first invoice", ar: "أنشئ أول فاتورة", onClick: () => setActiveTab("create") },
              { icon: Receipt, en: "Record an expense", ar: "سجّل مصروفًا", onClick: () => setQuickActionOpen(true) },
            ].map((s, i) => (
              <button key={i} onClick={s.onClick} className="text-start p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 transition-colors">
                <s.icon className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                <div className="text-sm font-bold text-white mt-2">{i + 1}. {isAr ? s.ar : s.en}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {!isNewAccount && <CfoSnapshot />}

      {/* Operational net profit — what you billed minus what you spent (accrual,
          a distinct metric from cash-basis "Net cash"). Restored as a headline
          card with a trend sparkline, grounded in the canonical home figures. */}
      {!isNewAccount && home && (
        <section className="p-5 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 shadow-xl flex items-center justify-between gap-4">
          {(() => {
            const op = (homeInvoiced(home) ?? 0) - (homeExpenses(home) ?? 0);
            return (
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-brand-teal uppercase tracking-widest font-mono">
                  {isAr ? "صافي الأرباح التشغيلية" : "Operational Net Profit"}
                </div>
                <div className={`text-3xl font-black font-mono mt-1 truncate ${op >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {op >= 0 ? "+" : ""}{money(op)}
                </div>
                <div className="text-[11px] text-white/60 mt-1">
                  {isAr ? "ما أصدرته من فواتير − مصروفاتك هذا الشهر" : "What you billed minus what you spent, this month"}
                </div>
              </div>
            );
          })()}
          {chartData.length > 1 && (
            <div className="w-40 h-16 shrink-0 hidden sm:block" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                  <Area type="monotone" dataKey="income" stroke="#10B981" fill="#10B981" fillOpacity={0.15} strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {/* Raqimo Intelligence — the single most useful thing to know right now. */}
      {topInsight && (
        <button
          onClick={() => {
            if (topInsight.action?.type === "invoice" && topInsight.action.target_id) setDetailInvoiceId(topInsight.action.target_id);
            else if (topInsight.action?.type === "customer") setActiveTab("customers");
            else if (topInsight.action?.type === "profile") setActiveTab("settings");
            else setActiveTab("ai");
          }}
          className="w-full text-start p-4 rounded-3xl bg-brand/10 border border-brand/20 flex items-center justify-between gap-3 hover:border-brand/40 transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{isAr ? topInsight.title?.ar : topInsight.title?.en}</div>
              <p className="text-xs text-white/60 line-clamp-2 mt-0.5">{isAr ? topInsight.body?.ar : topInsight.body?.en}</p>
            </div>
          </div>
          <ChevronRight className={`w-4 h-4 text-emerald-400 shrink-0 ${isAr ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      )}

      {/* Period + KPIs */}
      <section aria-labelledby="kpi-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="kpi-heading" className="text-xs font-bold text-white/60 uppercase tracking-widest font-mono">
            {isAr ? "أرقامك" : "Your numbers"}
          </h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={isAr ? "الفترة" : "Period"}>
            {PERIODS.map((p) => (
              <button
                key={p.id}
                onClick={() => setHomePeriod(p.id)}
                aria-pressed={homePeriod === p.id}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                  homePeriod === p.id ? "bg-emerald-500 text-black border-emerald-500" : "bg-white/5 text-white/60 border-white/10 hover:text-white"
                }`}
              >
                {isAr ? p.ar : p.en}
              </button>
            ))}
          </div>
        </div>

        {homeError && !home && (
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-sm text-white/70 flex items-center justify-between gap-3">
            <span>{isAr ? "تعذّر تحميل أرقامك الآن." : "Your numbers couldn't load right now."}</span>
            <button onClick={() => setHomePeriod(homePeriod)} className="text-xs font-bold text-emerald-400 flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> {isAr ? "إعادة" : "Retry"}
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <Kpi
            loading={homeLoading && !home}
            label={isAr ? "المبيعات" : "Sales"}
            hint={isAr ? "قيمة الفواتير التي أصدرتها" : "Value of invoices you issued"}
            value={money(homeInvoiced(home) ?? 0)}
            change={homeInvoicedChange(home)}
          />
          <Kpi
            loading={homeLoading && !home}
            label={isAr ? "المبالغ المستلمة" : "Money received"}
            hint={isAr ? "ما دفعه عملاؤك فعلًا" : "What customers actually paid you"}
            value={money(homeCollected(home) ?? 0)}
            change={homeCollectedChange(home)}
            tone="positive"
          />
          <Kpi
            loading={homeLoading && !home}
            label={isAr ? "المصروفات" : "Expenses"}
            hint={isAr ? "ما صرفته على العمل" : "What you spent on the business"}
            value={money(homeExpenses(home) ?? 0)}
            change={homeExpensesChange(home)}
            goodWhenDown
          />
          <Kpi
            loading={homeLoading && !home}
            label={isAr ? "صافي النقد" : "Net cash"}
            hint={isAr ? "المستلم ناقص المصروفات" : "Money received minus expenses"}
            value={money(homeNetCash(home) ?? 0)}
            change={homeNetCashChange(home)}
            tone={(homeNetCash(home) ?? 0) < 0 ? "negative" : "positive"}
          />
          <Kpi
            loading={homeLoading && !home}
            label={isAr ? "مستحق لك" : "Owed to you"}
            hint={isAr ? "المتبقي على الفواتير المفتوحة الآن" : "Unpaid balance on open invoices right now"}
            value={money(homeOutstanding(home) ?? 0)}
            tone={(homeOutstanding(home) ?? 0) > 0 ? "warning" : "default"}
            footer={
              <button onClick={() => setActiveTab("invoices")} className="text-[11px] font-bold text-amber-300 mt-2 hover:underline">
                {home?.outstanding_invoice_count ?? 0} {isAr ? "فاتورة مفتوحة" : "open invoices"} →
              </button>
            }
          />
          <Kpi
            loading={homeLoading && !home}
            label={isAr ? "نسبة التحصيل" : "Collected so far"}
            hint={isAr ? "من فواتير هذه الفترة، كم دُفع منها" : "Share of this period's invoices already paid"}
            value={homeCollectionRateLabel(home)}
          />
        </div>
        {(home?.other_currency_invoice_count ?? 0) > 0 && (
          <p className="text-[11px] text-white/60">
            {isAr
              ? `لا تشمل الأرقام ${home!.other_currency_invoice_count} فاتورة بعملة غير ${cur} — لا نجمع العملات المختلفة معًا.`
              : `${home!.other_currency_invoice_count} invoice(s) in a currency other than ${cur} are not included — different currencies are never added together.`}
          </p>
        )}
      </section>

      {/* Money in vs money out */}
      <section className="p-6 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 shadow-2xl" aria-labelledby="trend-heading">
        <div className="flex items-center justify-between mb-4 gap-3">
          <h2 id="trend-heading" className="text-sm font-bold text-white">
            {isAr ? "المال الداخل مقابل الخارج" : "Money in vs money out"}
          </h2>
          <div className="flex items-center gap-4 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-white/70"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />{isAr ? "مستلم" : "Received"}</span>
            <span className="flex items-center gap-1.5 text-white/70"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" />{isAr ? "مصروفات" : "Expenses"}</span>
          </div>
        </div>
        <div className="h-52 w-full" dir="ltr">
          {hasActivity ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" opacity={0.6} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#777" }} axisLine={false} tickLine={false} minTickGap={12} />
                <YAxis tick={{ fontSize: 9, fill: "#777" }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0A0A0A", borderColor: "rgba(255,255,255,0.1)", borderRadius: "16px", fontSize: "11px", color: "#fff" }}
                  formatter={(val: any, key: any) => [money(Number(val)), key === "income" ? (isAr ? "مستلم" : "Received") : isAr ? "مصروفات" : "Expenses"]}
                />
                <Area type="monotone" dataKey="income" stroke="#10b981" strokeWidth={2.5} fillOpacity={0.15} fill="#10b981" />
                <Area type="monotone" dataKey="expenses" stroke="#f43f5e" strokeWidth={2.5} fillOpacity={0.1} fill="#f43f5e" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-white/60 text-center px-6">
              {homeLoading
                ? (isAr ? "جارٍ التحميل…" : "Loading…")
                : isAr ? "لا توجد مدفوعات أو مصروفات في هذه الفترة بعد." : "No payments or expenses in this period yet."}
            </div>
          )}
        </div>
      </section>

      {/* Needs attention: overdue / due today */}
      {needsAttention.length > 0 && (
        <section className="space-y-3" aria-labelledby="attention-heading">
          <h2 id="attention-heading" className="text-xs font-bold text-rose-300 uppercase tracking-widest font-mono">
            {isAr ? "تحتاج متابعة" : "Needs your attention"}
          </h2>
          <div className="space-y-2.5">
            {needsAttention.map((inv) => (
              <div key={inv.id} className="p-4 rounded-2xl bg-rose-500/[0.04] border border-rose-500/15 flex items-center justify-between gap-3">
                <button className="text-start min-w-0 flex-1" onClick={() => setDetailInvoiceId(inv.id)}>
                  <div className="text-sm font-bold text-white truncate">{inv.customerName || (isAr ? "بدون عميل" : "No customer")}</div>
                  <div className="text-[11px] text-white/65 mt-0.5 font-mono">
                    {inv.invoiceNumber} · {isAr ? "استحقت" : "due"} {formatDate(inv.dueDate, isAr)}
                  </div>
                </button>
                <div className="text-end shrink-0">
                  <div className="text-sm font-bold font-mono text-rose-300">{formatCurrency(inv.balanceDue, inv.currency, isAr)}</div>
                  {inv.customerPhone ? (
                    <a href={reminderLink(inv)} target="_blank" rel="noopener noreferrer"
                      onClick={() => raqimoApi.recordInvoiceShared(inv.id, "whatsapp")}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 mt-1 hover:underline">
                      <MessageCircle className="w-3 h-3" aria-hidden="true" /> {isAr ? "تذكير واتساب" : "WhatsApp reminder"}
                    </a>
                  ) : (
                    <span className="text-[10.5px] text-white/60">{isAr ? "لا يوجد رقم هاتف" : "No phone on file"}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent invoices */}
      {recentInvoices.length > 0 && (
        <section className="space-y-3" aria-labelledby="recent-inv-heading">
          <div className="flex items-center justify-between">
            <h2 id="recent-inv-heading" className="text-xs font-bold text-white/60 uppercase tracking-widest font-mono">
              {isAr ? "أحدث الفواتير" : "Recent invoices"}
            </h2>
            <button onClick={() => setActiveTab("invoices")} className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
              <span>{isAr ? "عرض الكل" : "View all"}</span>
              <ChevronRight className={`w-3.5 h-3.5 ${isAr ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-2.5">
            {recentInvoices.map((inv) => {
              const badge = getStatusBadge(inv.status, isAr);
              return (
                <button
                  key={inv.id}
                  onClick={() => setDetailInvoiceId(inv.id)}
                  className="w-full text-start p-4 rounded-2xl rq-card bg-[#0F0F0F] border border-white/5 flex items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-white/60 shrink-0">
                      <FileText className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-xs text-white truncate">{inv.customerName || (isAr ? "بدون عميل" : "No customer")}</span>
                        <span className="text-[10px] text-white/60 font-mono shrink-0">{inv.invoiceNumber}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] text-white/60">{formatDate(inv.issueDate, isAr)}</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.bg}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                          {badge.label}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="font-bold text-xs text-white font-mono">{formatCurrency(inv.total, inv.currency, isAr)}</div>
                    {inv.amountPaid > 0 && inv.balanceDue > 0 && (
                      <div className="text-[10px] text-amber-300 font-mono">{isAr ? "متبقي" : "due"} {formatCurrency(inv.balanceDue, inv.currency, isAr)}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent expenses */}
      <section className="space-y-3" aria-labelledby="recent-exp-heading">
        <div className="flex items-center justify-between">
          <h2 id="recent-exp-heading" className="text-xs font-bold text-white/60 uppercase tracking-widest font-mono">
            {isAr ? "أحدث المصروفات" : "Recent expenses"}
          </h2>
          <div className="flex items-center gap-3">
            <button onClick={() => setIsReceiptScanModalOpen(true)} className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
              <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAr ? "مسح إيصال" : "Scan receipt"}</span>
            </button>
            <button onClick={() => setQuickActionOpen(true)} className="text-xs font-bold text-white/60 hover:text-white flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAr ? "مصروف" : "Expense"}</span>
            </button>
          </div>
        </div>
        {recentExpenses.length === 0 ? (
          <div className="p-5 rounded-2xl bg-white/[0.02] border border-dashed border-white/10 text-xs text-white/45 text-center">
            {isAr ? "لم تسجّل أي مصروفات بعد." : "You haven't recorded any expenses yet."}
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentExpenses.map((exp) => (
              <div key={exp.id} className="p-4 rounded-2xl rq-card bg-[#0F0F0F] border border-white/5 flex items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center shrink-0">
                    <Receipt className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-white truncate">{exp.title}</div>
                    <div className="text-[11px] text-white/60 mt-0.5">{exp.category} · {formatDate(exp.date, isAr)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="font-bold text-xs text-rose-400 font-mono">-{formatCurrency(exp.amount, exp.currency, isAr)}</div>
                  {exp.hasReceipt && (
                    <button
                      onClick={() => setSelectedExpenseForReceipt(exp)}
                      className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-emerald-400"
                      title={isAr ? "عرض الإيصال" : "View receipt"}
                      aria-label={isAr ? "عرض الإيصال" : "View receipt"}
                    >
                      <Paperclip className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {customers.length === 0 && !isNewAccount && (
        <p className="text-[11px] text-white/60">{isAr ? "نصيحة: أضف عملاءك لتعرف من يدين لك." : "Tip: add your customers to see who owes you."}</p>
      )}

      <ReceiptViewerModal
        isOpen={Boolean(selectedExpenseForReceipt)}
        expense={selectedExpenseForReceipt}
        onClose={() => setSelectedExpenseForReceipt(null)}
      />
    </div>
  );
};
