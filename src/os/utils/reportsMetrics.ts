import {
  HomeReport,
  TrendPoint,
  PeriodKey,
  ProductReportItem,
  CustomerReportItem,
  ExpenseCategoryItem,
  AgingBucket,
  SpeedReport,
  AiAudit,
} from "../types";
import { WorkspaceSnapshot } from "../services/workspaceSeed";
import { CurrencyCode } from "../types/shared";
import { FX_RATES_FROM_USD, convertFromUSD } from "./currency";
import { computeReceivablesAging } from "./operationsMetrics";

/**
 * Fixes column misalignment and the 323 empty months bug in "All time" view.
 * The backend returns monthly buckets starting from year 2000 even if business was created recently.
 * We trim leading zero-activity months while keeping the relevant active window.
 */
export function alignTrendData(
  trend: TrendPoint[],
  period: PeriodKey,
  granularity: "day" | "month",
  isAr: boolean = false
): Array<{ name: string; date: string; income: number; expenses: number; net: number }> {
  if (!trend || trend.length === 0) return [];

  let filtered = [...trend];

  if (period === "all" && filtered.length > 24) {
    const firstActiveIndex = filtered.findIndex((t) => (t.income || 0) > 0 || (t.expenses || 0) > 0);
    if (firstActiveIndex > 0) {
      const startIndex = Math.max(0, firstActiveIndex - 5);
      filtered = filtered.slice(startIndex);
    } else {
      filtered = filtered.slice(-12);
    }
  }

  return filtered.map((t) => {
    let label = t.date;
    try {
      if (granularity === "month") {
        const d = new Date(`${t.date}T12:00:00Z`);
        label = d.toLocaleDateString(isAr ? "ar-EG" : "en-US", {
          month: "short",
          year: period === "all" ? "2-digit" : undefined,
          timeZone: "UTC",
        });
      } else {
        const dayNum = Number(t.date.slice(8, 10));
        label = String(isNaN(dayNum) ? t.date : dayNum);
      }
    } catch {
      label = t.date;
    }

    const income = Number(t.income || 0);
    const expenses = Number(t.expenses || 0);

    return {
      name: label,
      date: t.date,
      income,
      expenses,
      net: income - expenses,
    };
  });
}

/**
 * Get contrast-safe colors for chart text (X & Y axis ticks, legends, tooltips)
 * In dark mode: high-contrast slate/white (#CBD5E1)
 * In light mode: deep slate (#334155), preventing the hidden-text bug
 */
export function getChartThemeColors(isDark: boolean) {
  return {
    axisText: isDark ? "#CBD5E1" : "#334155",
    axisSubtle: isDark ? "#94A3B8" : "#64748B",
    gridLine: isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(15, 23, 42, 0.08)",
    cardBg: isDark ? "#0F0F0F" : "#FFFFFF",
    tooltipBg: isDark ? "#0A0A0A" : "#FFFFFF",
    tooltipText: isDark ? "#F8FAFC" : "#0F172A",
    tooltipBorder: isDark ? "rgba(255, 255, 255, 0.15)" : "rgba(15, 23, 42, 0.15)",
    incomeBar: "#10B981", // Emerald
    expenseBar: "#F43F5E", // Rose
    netLine: "#38BDF8", // Cyan / sky
  };
}

/**
 * Format currency with proper symbols and locale
 */
export function formatMoney(amount: number, currency: string = "USD", isAr: boolean = false): string {
  const num = Number(amount || 0);
  const formatted = new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);

  if (currency === "USD") {
    return isAr ? `${formatted} $` : `$${formatted}`;
  }
  return `${currency} ${formatted}`;
}

/**
 * Format KPI change label
 */
export function formatChange(changePct: number | null | undefined): string {
  if (changePct == null || isNaN(changePct)) return "";
  const sign = changePct > 0 ? "+" : "";
  return `${sign}${changePct}%`;
}

function toUSDBase(amount: number, sourceCurrency: string): number {
  const rate = FX_RATES_FROM_USD[(sourceCurrency || "USD") as CurrencyCode] ?? 1;
  return rate > 0 ? amount / rate : amount;
}

export function getPeriodBounds(
  period: PeriodKey,
  todayISO: string
): { from: string; to: string; granularity: "day" | "month" } {
  const year = Number(todayISO.slice(0, 4));
  const month = Number(todayISO.slice(5, 7));

  if (period === "month") {
    const mm = String(month).padStart(2, "0");
    return { from: `${year}-${mm}-01`, to: todayISO, granularity: "day" };
  }
  if (period === "quarter") {
    const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
    const mm = String(qStartMonth).padStart(2, "0");
    return { from: `${year}-${mm}-01`, to: todayISO, granularity: "month" };
  }
  if (period === "ytd") {
    return { from: `${year}-01-01`, to: todayISO, granularity: "month" };
  }
  return { from: "2026-01-01", to: todayISO, granularity: "month" };
}

export interface LiveFinancialReportBundle {
  homeReport: HomeReport;
  products: ProductReportItem[];
  customers: CustomerReportItem[];
  categories: ExpenseCategoryItem[];
  aging: AgingBucket[];
  speed: SpeedReport;
  audit: AiAudit;
  fxDisclosure: {
    reportingCurrency: CurrencyCode;
    fxRateFromUSD: number;
    convertedNonReportingCount: number;
  };
}

/**
 * Single source of truth for Financial Reports derived directly from live WorkspaceSnapshot.
 * Ensures Invoices, Orders, Expenses, Contacts, Catalog, and Display Currency stay 100% in sync.
 */
export function computeLiveFinancialReport(
  snapshot: WorkspaceSnapshot,
  period: PeriodKey,
  todayISO: string
): LiveFinancialReportBundle {
  const reportingCurrency = snapshot.businessProfile.defaultCurrency || "USD";
  const fxRateFromUSD = FX_RATES_FROM_USD[reportingCurrency] ?? 1;
  const bounds = getPeriodBounds(period, todayISO);

  const inBounds = (dateISO: string | undefined) => {
    if (!dateISO) return period === "all";
    const d = dateISO.slice(0, 10);
    if (period === "all") return true;
    return d >= bounds.from && d <= bounds.to;
  };

  const activeInvoicesAll = snapshot.invoices.filter((i) => i.status !== "cancelled");
  const periodInvoices = activeInvoicesAll.filter((i) => inBounds(i.issuedDate));
  const periodExpenses = snapshot.expenses.filter((e) => inBounds(e.date));
  const periodOrders = snapshot.orders.filter(
    (o) => !["Cancelled", "Returned"].includes(o.status) && inBounds(o.createdAt)
  );

  let invoicedUSD = 0;
  let collectedUSD = 0;
  let convertedNonReportingCount = 0;

  for (const inv of periodInvoices) {
    if ((inv.currency || "USD") !== reportingCurrency) {
      convertedNonReportingCount += 1;
    }
    invoicedUSD += toUSDBase(Number(inv.amount || 0), inv.currency || "USD");
    collectedUSD += toUSDBase(Number(inv.paidAmount || 0), inv.currency || "USD");
  }

  let expensesUSD = 0;
  for (const exp of periodExpenses) {
    expensesUSD += toUSDBase(Number(exp.amount || 0), exp.currency || "USD");
  }

  const netCashUSD = collectedUSD - expensesUSD;
  const collectionRate = invoicedUSD > 0 ? Math.round((collectedUSD / invoicedUSD) * 100) : 0;

  // All-time receivables for "Owed right now"
  const outstandingUSD = activeInvoicesAll.reduce(
    (s, i) => s + Math.max(0, toUSDBase(Number(i.amount || 0) - Number(i.paidAmount || 0), i.currency || "USD")),
    0
  );
  const outstandingCount = activeInvoicesAll.filter((i) => i.amount > i.paidAmount).length;

  // Build Trend points
  const trendMap = new Map<string, { income: number; expenses: number }>();
  if (bounds.granularity === "month") {
    const startYear = Number(bounds.from.slice(0, 4));
    const startMonth = Number(bounds.from.slice(5, 7));
    const endYear = Number(todayISO.slice(0, 4));
    const endMonth = Number(todayISO.slice(5, 7));
    // For "all", only render from 6 months prior or earliest active month so we don't emit dead decades
    const earliestInv = periodInvoices.map((i) => i.issuedDate).sort()[0];
    const earliestExp = periodExpenses.map((e) => e.date).sort()[0];
    const earliest = [earliestInv, earliestExp].filter(Boolean).sort()[0];
    let curY = period === "all" && earliest ? Number(earliest.slice(0, 4)) : startYear;
    let curM = period === "all" && earliest ? Math.max(1, Number(earliest.slice(5, 7)) - 1) : startMonth;
    while (curY < endYear || (curY === endYear && curM <= endMonth)) {
      const key = `${curY}-${String(curM).padStart(2, "0")}-01`;
      trendMap.set(key, { income: 0, expenses: 0 });
      curM += 1;
      if (curM > 12) {
        curM = 1;
        curY += 1;
      }
    }
  } else {
    // Daily buckets for the month up to todayISO
    const endDay = Number(todayISO.slice(8, 10));
    const ym = todayISO.slice(0, 7);
    for (let day = 1; day <= endDay; day++) {
      const key = `${ym}-${String(day).padStart(2, "0")}`;
      trendMap.set(key, { income: 0, expenses: 0 });
    }
  }

  for (const inv of periodInvoices) {
    if (inv.paidAmount <= 0) continue;
    const paidRefDate = (inv.paidDate || inv.issuedDate).slice(0, 10);
    const bucketKey = bounds.granularity === "month" ? `${paidRefDate.slice(0, 7)}-01` : paidRefDate;
    const prev = trendMap.get(bucketKey) || { income: 0, expenses: 0 };
    prev.income += convertFromUSD(toUSDBase(inv.paidAmount, inv.currency || "USD"), reportingCurrency);
    trendMap.set(bucketKey, prev);
  }

  for (const exp of periodExpenses) {
    const expDate = exp.date.slice(0, 10);
    const bucketKey = bounds.granularity === "month" ? `${expDate.slice(0, 7)}-01` : expDate;
    const prev = trendMap.get(bucketKey) || { income: 0, expenses: 0 };
    prev.expenses += convertFromUSD(toUSDBase(exp.amount, exp.currency || "USD"), reportingCurrency);
    trendMap.set(bucketKey, prev);
  }

  const trend: TrendPoint[] = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({
      date,
      income: Math.round(val.income * 100) / 100,
      expenses: Math.round(val.expenses * 100) / 100,
    }));

  // Top products from live active orders + catalog items
  const productAgg = new Map<string, { name: string; quantity: number; revenueUSD: number; orderIds: Set<string> }>();
  for (const ord of periodOrders) {
    for (const line of ord.items) {
      const netLine = Math.max(0, line.unitPriceUSD * line.quantity - line.discountUSD) * (1 + line.taxPercent / 100);
      const existing = productAgg.get(line.productId) || {
        name: line.title,
        quantity: 0,
        revenueUSD: 0,
        orderIds: new Set<string>(),
      };
      existing.quantity += line.quantity;
      existing.revenueUSD += netLine;
      existing.orderIds.add(ord.id);
      productAgg.set(line.productId, existing);
    }
  }

  const products: ProductReportItem[] = Array.from(productAgg.entries())
    .map(([product_id, agg]) => ({
      product_id,
      name: agg.name,
      quantity: agg.quantity,
      revenue: convertFromUSD(agg.revenueUSD, reportingCurrency),
      invoice_count: agg.orderIds.size,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // Top customers from period invoices
  const customerAgg = new Map<string, { name: string; invoicedUSD: number; outstandingUSD: number; oldestOverdueDays: number }>();
  const todayMs = Date.parse(`${todayISO}T12:00:00Z`);
  for (const inv of periodInvoices) {
    const cust = snapshot.contacts.find((c) => c.id === inv.customerId);
    const invUSD = toUSDBase(inv.amount, inv.currency || "USD");
    const outUSD = Math.max(0, toUSDBase(inv.amount - inv.paidAmount, inv.currency || "USD"));
    let lateDays = 0;
    if (outUSD > 0 && inv.dueDate) {
      lateDays = Math.max(0, Math.floor((todayMs - Date.parse(`${inv.dueDate}T12:00:00Z`)) / (1000 * 60 * 60 * 24)));
    }
    const prev = customerAgg.get(inv.customerId) || {
      name: cust?.name || "Customer",
      invoicedUSD: 0,
      outstandingUSD: 0,
      oldestOverdueDays: 0,
    };
    prev.invoicedUSD += invUSD;
    prev.outstandingUSD += outUSD;
    prev.oldestOverdueDays = Math.max(prev.oldestOverdueDays, lateDays);
    customerAgg.set(inv.customerId, prev);
  }

  const customers: CustomerReportItem[] = Array.from(customerAgg.entries())
    .map(([customer_id, agg]) => ({
      customer_id,
      name: agg.name,
      invoiced: convertFromUSD(agg.invoicedUSD, reportingCurrency),
      outstanding: convertFromUSD(agg.outstandingUSD, reportingCurrency),
      oldest_overdue_days: agg.oldestOverdueDays,
    }))
    .sort((a, b) => b.invoiced - a.invoiced)
    .slice(0, 6);

  // Expense categories
  const catAgg = new Map<string, number>();
  for (const exp of periodExpenses) {
    const usd = toUSDBase(exp.amount, exp.currency || "USD");
    catAgg.set(exp.category, (catAgg.get(exp.category) || 0) + usd);
  }
  const categories: ExpenseCategoryItem[] = Array.from(catAgg.entries())
    .map(([category, usd]) => ({
      category,
      amount: convertFromUSD(usd, reportingCurrency),
      share: expensesUSD > 0 ? Math.round((usd / expensesUSD) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Aging buckets converted to reporting currency
  const agingUSD = computeReceivablesAging(activeInvoicesAll, todayISO);
  const aging: AgingBucket[] = agingUSD.map((b) => ({
    bucket: b.bucket,
    amount: convertFromUSD(b.amount, reportingCurrency),
    invoice_count: b.invoice_count,
  }));

  // Speed report
  const paidInvoices = periodInvoices.filter((i) => i.status === "paid" || i.paidAmount >= i.amount);
  const paymentDaySpans: number[] = paidInvoices.map((i) => {
    const issuedMs = Date.parse(`${i.issuedDate}T12:00:00Z`);
    const settledMs = Date.parse(`${(i.paidDate || i.dueDate || i.issuedDate)}T12:00:00Z`);
    return Math.max(0, Math.round((settledMs - issuedMs) / (1000 * 60 * 60 * 24)));
  });
  const avgDays =
    paymentDaySpans.length > 0
      ? Math.round((paymentDaySpans.reduce((s, d) => s + d, 0) / paymentDaySpans.length) * 10) / 10
      : null;
  const sortedSpans = [...paymentDaySpans].sort((a, b) => a - b);
  const medianDays =
    sortedSpans.length > 0 ? sortedSpans[Math.floor(sortedSpans.length / 2)] : null;
  const onTimeCount = paidInvoices.filter((i) => !i.dueDate || (i.paidDate || i.issuedDate) <= i.dueDate).length;

  const speed: SpeedReport = {
    paid_invoice_count: paidInvoices.length,
    avg_days: avgDays,
    median_days: medianDays,
    on_time_count: onTimeCount,
  };

  const convertedInvoiced = convertFromUSD(invoicedUSD, reportingCurrency);
  const convertedCollected = convertFromUSD(collectedUSD, reportingCurrency);
  const convertedExpenses = convertFromUSD(expensesUSD, reportingCurrency);
  const convertedNetCash = convertFromUSD(netCashUSD, reportingCurrency);
  const convertedOutstanding = convertFromUSD(outstandingUSD, reportingCurrency);

  const topDebtor = [...customers].sort((a, b) => b.outstanding - a.outstanding)[0];
  const openDealsValueUSD = snapshot.deals
    .filter((d) => d.stage !== "Won" && d.stage !== "Lost")
    .reduce((s, d) => s + d.value, 0);

  const audit: AiAudit = {
    source: "live_workspace_repository",
    headline: {
      en: `Net cash is ${formatMoney(convertedNetCash, reportingCurrency, false)} (${collectionRate}% collected)`,
      ar: `صافي النقد الحالي ${formatMoney(convertedNetCash, reportingCurrency, true)} (نسبة التحصيل ${collectionRate}%)`,
    },
    summary: {
      en:
        outstandingCount > 0
          ? `Collected ${formatMoney(convertedCollected, reportingCurrency, false)} of ${formatMoney(convertedInvoiced, reportingCurrency, false)} billed, with ${formatMoney(convertedOutstanding, reportingCurrency, false)} open across ${outstandingCount} invoice(s).`
          : `All issued invoices in this period are settled (${formatMoney(convertedCollected, reportingCurrency, false)} collected).`,
      ar:
        outstandingCount > 0
          ? `تم تحصيل ${formatMoney(convertedCollected, reportingCurrency, true)} من أصل ${formatMoney(convertedInvoiced, reportingCurrency, true)}، مع رصيد مفتوح ${formatMoney(convertedOutstanding, reportingCurrency, true)} عبر ${outstandingCount} فاتورة.`
          : `تم سداد جميع الفواتير المصدرة بالكامل (${formatMoney(convertedCollected, reportingCurrency, true)}).`,
    },
    actions: [
      topDebtor && topDebtor.outstanding > 0
        ? {
            en: `${topDebtor.name} owes ${formatMoney(topDebtor.outstanding, reportingCurrency, false)} (${topDebtor.oldest_overdue_days > 0 ? `${topDebtor.oldest_overdue_days}d overdue` : "within terms"})`,
            ar: `${topDebtor.name} مستحق عليه ${formatMoney(topDebtor.outstanding, reportingCurrency, true)}`,
          }
        : {
            en: "Receivables aging is clean across active client accounts",
            ar: "تقادم الذمم المدينة منتظم عبر حسابات العملاء",
          },
      {
        en: `${periodOrders.length} active order(s) linked with ${snapshot.deliveries.filter((d) => d.status === "Delayed").length} delayed delivery alert(s)`,
        ar: `${periodOrders.length} طلبات نشطة مرتبطة مع ${snapshot.deliveries.filter((d) => d.status === "Delayed").length} تنبيه تأخير توصيل`,
      },
      {
        en: `Open CRM pipeline adds ${formatMoney(convertFromUSD(openDealsValueUSD, reportingCurrency), reportingCurrency, false)} in upcoming revenue potential`,
        ar: `خط مبيعات CRM المفتوح يضم فرصاً بقيمة ${formatMoney(convertFromUSD(openDealsValueUSD, reportingCurrency), reportingCurrency, true)}`,
      },
    ],
  };

  const homeReport: HomeReport = {
    period: {
      kind: period,
      from: bounds.from,
      to: bounds.to,
      granularity: bounds.granularity,
    },
    currency_code: reportingCurrency,
    invoiced: convertedInvoiced,
    invoiced_change_pct: null,
    collected: convertedCollected,
    collected_change_pct: null,
    expenses: convertedExpenses,
    expenses_change_pct: null,
    net_cash: convertedNetCash,
    net_cash_change_pct: null,
    collection_rate: collectionRate,
    invoice_count: periodInvoices.length,
    other_currency_invoice_count: convertedNonReportingCount,
    outstanding: convertedOutstanding,
    outstanding_invoice_count: outstandingCount,
    trend,
    revenue: convertedInvoiced,
    revenue_change_pct: null,
    net_profit: convertedNetCash,
    net_profit_change_pct: null,
  };

  return {
    homeReport,
    products,
    customers,
    categories,
    aging,
    speed,
    audit,
    fxDisclosure: {
      reportingCurrency,
      fxRateFromUSD,
      convertedNonReportingCount,
    },
  };
}
