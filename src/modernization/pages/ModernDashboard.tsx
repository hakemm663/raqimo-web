import { Activity, ArrowDownLeft, ArrowUpRight, Banknote, FileText, Wallet } from "lucide-react";
import type { HomeReport } from "../../types";
import { FinancialTrendChart } from "../charts/FinancialTrendChart";
import { MetricCard } from "../components/MetricCard";
import { AlertFlag } from "../components/StatusFlag";

type Alert = { id: string; severity: "warning" | "critical"; title: string; description: string };

type Props = {
  report: HomeReport | null;
  loading?: boolean;
  language?: "en" | "ar";
  formatMoney: (amount: number, currency: string) => string;
  alerts?: Alert[];
  onOpenInvoices?: () => void;
  onOpenExpenses?: () => void;
};

export function ModernDashboard({
  report, loading = false, language = "en", formatMoney, alerts = [],
  onOpenInvoices, onOpenExpenses,
}: Props) {
  const isAr = language === "ar";
  if (loading) return <div className="rq-page grid min-h-[360px] place-items-center"><p className="text-sm rq-muted">{isAr ? "جارٍ تحميل بياناتك…" : "Loading your business data…"}</p></div>;
  if (!report) return <div className="rq-page rq-surface rq-empty"><div><p className="font-bold">{isAr ? "تعذّر تحميل التقرير" : "Your report is unavailable"}</p><p className="mt-2 text-xs rq-muted">{isAr ? "حاول تحديث البيانات." : "Try refreshing your data."}</p></div></div>;

  return (
    <section className="rq-page space-y-6" dir={isAr ? "rtl" : "ltr"}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.18em] rq-gradient-text">{isAr ? "نظرة عامة" : "Business overview"}</p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">{isAr ? "أعمالك، بوضوح." : "Your business, clearly."}</h1>
          <p className="mt-2 text-sm rq-muted">{isAr ? "صورة دقيقة مبنية على بيانات حسابك." : "A clear picture built from your account data."}</p>
        </div>
        <div className="rq-status rq-status-neutral">{isAr ? "بيانات مباشرة من حسابك" : "Live account data"}</div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <MetricCard label={isAr ? "الفواتير الصادرة" : "Invoiced"} value={formatMoney(report.invoiced, report.currency_code)} hint={isAr ? `${report.invoice_count} فاتورة` : `${report.invoice_count} invoices`} icon={FileText} accent="blue" />
        <MetricCard label={isAr ? "الأموال المحصّلة" : "Money received"} value={formatMoney(report.collected, report.currency_code)} hint={isAr ? "المدفوعات المسجلة خلال الفترة" : "Payments recorded in this period"} icon={ArrowDownLeft} accent="green" />
        <MetricCard label={isAr ? "المصروفات" : "Expenses"} value={formatMoney(report.expenses, report.currency_code)} hint={isAr ? "المصروفات المسجلة خلال الفترة" : "Expenses recorded in this period"} icon={ArrowUpRight} accent="red" />
        <MetricCard label={isAr ? "صافي التدفق النقدي" : "Net cash flow"} value={formatMoney(report.net_cash, report.currency_code)} hint={isAr ? "المتحصلات ناقص المصروفات" : "Money received minus expenses"} icon={Wallet} accent="cyan" />
      </div>

      {alerts.length > 0 && (
        <section className="space-y-3" aria-label={isAr ? "التنبيهات" : "Alerts"}>
          <div className="flex items-center gap-2"><Activity size={16} className="text-[#f5c542]" /><h2 className="text-sm font-bold">{isAr ? "ما يحتاج انتباهك" : "Needs your attention"}</h2></div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {alerts.map((alert) => <AlertFlag key={alert.id} tone={alert.severity} title={alert.title} description={alert.description} />)}
          </div>
        </section>
      )}

      <section className="rq-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div><h2 className="font-bold">{isAr ? "حركة الأموال" : "Money movement"}</h2><p className="mt-1 text-xs rq-muted">{isAr ? "المتحصلات والمصروفات حسب بيانات التقرير" : "Collected payments and expenses from the report"}</p></div>
          <span className="rq-status rq-status-neutral">{report.period.kind}</span>
        </div>
        <FinancialTrendChart report={report} formatMoney={formatMoney} language={language} />
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button onClick={onOpenInvoices} className="rq-surface p-5 text-start hover:border-[#2680eb]/40 transition-colors" type="button">
          <div className="flex items-center justify-between"><span className="text-sm font-bold">{isAr ? "الفواتير المستحقة" : "Outstanding invoices"}</span><FileText size={18} className="text-[#66aaff]" /></div>
          <p className="mt-3 text-2xl font-black">{formatMoney(report.outstanding, report.currency_code)}</p>
          <p className="mt-1 text-xs rq-muted">{isAr ? `${report.outstanding_invoice_count} فاتورة مفتوحة` : `${report.outstanding_invoice_count} open invoices`}</p>
        </button>
        <button onClick={onOpenExpenses} className="rq-surface p-5 text-start hover:border-[#1fa6c9]/40 transition-colors" type="button">
          <div className="flex items-center justify-between"><span className="text-sm font-bold">{isAr ? "معدل التحصيل" : "Collection rate"}</span><Banknote size={18} className="text-[#5ed5e8]" /></div>
          <p className="mt-3 text-2xl font-black">{report.collection_rate == null ? "—" : `${report.collection_rate.toFixed(1)}%`}</p>
          <p className="mt-1 text-xs rq-muted">{isAr ? "من قيمة الفواتير القابلة للتحصيل" : "Of collectible invoiced value"}</p>
        </button>
      </div>
    </section>
  );
}
