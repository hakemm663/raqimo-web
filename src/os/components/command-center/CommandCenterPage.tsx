import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  LayoutDashboard,
  TrendingUp,
  Handshake,
  ShoppingBag,
  MessageSquare,
  UsersRound,
  AlertTriangle,
  Sparkles,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Truck,
  Boxes,
  CalendarRange,
  FileText,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { computeCRMKpis } from "../../utils/crmMetrics";
import { computeTaskKpis } from "../../utils/taskMetrics";
import { computeHRMetrics } from "../../utils/hrMetrics";
import { computeOperationsMetrics } from "../../utils/operationsMetrics";
import { convertFromUSD } from "../../utils/currency";

type PeriodFilter = "today" | "7d" | "30d" | "quarter";

export const CommandCenterPage: React.FC = () => {
  const {
    data,
    todayISO,
    currentUserId,
    language,
    isDark,
    formatMoney,
    setActiveSection,
    openEntity,
    setAssistantOpen,
    sendAssistantPrompt,
  } = useWorkspace();

  const isAr = language === "ar";
  const reduceMotion = useReducedMotion();
  const [period, setPeriod] = useState<PeriodFilter>("30d");

  const crmKpis = useMemo(
    () => computeCRMKpis(data.leads, data.contacts, data.deals, data.activities, todayISO),
    [data.activities, data.contacts, data.deals, data.leads, todayISO]
  );
  const taskKpis = useMemo(
    () => computeTaskKpis(data.tasks, currentUserId, todayISO),
    [currentUserId, data.tasks, todayISO]
  );
  const hrMetrics = useMemo(
    () => computeHRMetrics(data.employees, data.attendanceRecords, data.leaveRequests, todayISO),
    [data.attendanceRecords, data.employees, data.leaveRequests, todayISO]
  );
  const opsMetrics = useMemo(
    () => computeOperationsMetrics(data.catalog, data.inventory, data.orders, data.deliveries),
    [data.catalog, data.deliveries, data.inventory, data.orders]
  );

  const totalCollectedUSD = data.invoices.reduce((s, i) => s + i.paidAmount, 0);
  const totalInvoicedUSD = data.invoices.reduce((s, i) => s + i.amount, 0);
  const totalExpensesUSD = data.expenses.reduce((s, e) => s + e.amount, 0);
  const netCashUSD = totalCollectedUSD - totalExpensesUSD;
  const openReceivablesUSD = Math.max(0, totalInvoicedUSD - totalCollectedUSD);
  const unreadConversations = data.conversations.reduce((s, c) => s + c.unreadCount, 0);

  const periodFactor = period === "today" ? 0.25 : period === "7d" ? 0.6 : period === "30d" ? 1 : 1.35;

  const cashflowSeries = useMemo(() => {
    const cur = data.businessProfile.defaultCurrency;
    const base = [
      { label: isAr ? "أسبوع 1" : "W1", rev: 4200, exp: 650 },
      { label: isAr ? "أسبوع 2" : "W2", rev: 6800, exp: 920 },
      { label: isAr ? "أسبوع 3" : "W3", rev: 9400, exp: 1180 },
      { label: isAr ? "أسبوع 4" : "W4", rev: Math.max(12000, totalCollectedUSD), exp: Math.max(400, totalExpensesUSD) },
    ];
    return base.map((b) => ({
      label: b.label,
      revenue: Math.round(convertFromUSD(b.rev * periodFactor, cur)),
      expenses: Math.round(convertFromUSD(b.exp * periodFactor, cur)),
    }));
  }, [data.businessProfile.defaultCurrency, isAr, periodFactor, totalCollectedUSD, totalExpensesUSD]);

  const opsPipelineBars = useMemo(() => {
    return [
      {
        name: isAr ? "عملاء جدد" : "Leads",
        count: data.leads.filter((l) => !l.archived).length,
      },
      {
        name: isAr ? "صفقات مفتوحة" : "Open Deals",
        count: crmKpis.openDeals,
      },
      {
        name: isAr ? "الطلبات النشطة" : "Active Orders",
        count: opsMetrics.activeOrders,
      },
      {
        name: isAr ? "الشحنات" : "Deliveries",
        count: data.deliveries.length,
      },
      {
        name: isAr ? "مهام مفتوحة" : "Open Tasks",
        count: Math.max(0, taskKpis.totalTasks - taskKpis.completed),
      },
    ];
  }, [crmKpis.openDeals, data.deliveries.length, data.leads, isAr, opsMetrics.activeOrders, taskKpis.completed, taskKpis.totalTasks]);

  const attentionQueue = useMemo(() => {
    const items: Array<{
      id: string;
      severity: "urgent" | "warning" | "info";
      icon: React.ReactNode;
      title: string;
      meta: string;
      actionLabel: string;
      onClick: () => void;
    }> = [];

    const unpaid = data.invoices.find((i) => i.amount > i.paidAmount);
    if (unpaid) {
      items.push({
        id: "att_inv",
        severity: "urgent",
        icon: <FileText className="w-4 h-4 text-rose-400" />,
        title: isAr
          ? `فاتورة مستحقة ${unpaid.number} (${formatMoney(unpaid.amount - unpaid.paidAmount)})`
          : `Overdue receivable ${unpaid.number} (${formatMoney(unpaid.amount - unpaid.paidAmount)})`,
        meta: isAr ? "المالية والتحصيل" : "Finance · Pending collection",
        actionLabel: isAr ? "مراجعة الفواتير" : "Open Invoices",
        onClick: () => setActiveSection("invoices"),
      });
    }

    if (opsMetrics.lowStockCount > 0) {
      items.push({
        id: "att_stock",
        severity: "warning",
        icon: <Boxes className="w-4 h-4 text-amber-400" />,
        title: isAr
          ? `${opsMetrics.lowStockCount} منتجات وصلت لحد إعادة الطلب`
          : `${opsMetrics.lowStockCount} physical SKU(s) at or below reorder threshold`,
        meta: opsMetrics.lowStockProducts.map((p) => p.product.name).join(", "),
        actionLabel: isAr ? "تزويد المخزون" : "Manage Inventory",
        onClick: () => setActiveSection("ops-inventory"),
      });
    }

    const delayedDel = data.deliveries.find((d) => d.status === "Delayed");
    if (delayedDel) {
      items.push({
        id: "att_del",
        severity: "urgent",
        icon: <Truck className="w-4 h-4 text-rose-400" />,
        title: isAr
          ? `شحنة متأخرة ${delayedDel.trackingCode} (${delayedDel.etaLabel})`
          : `Delayed delivery ${delayedDel.trackingCode} (${delayedDel.etaLabel})`,
        meta: delayedDel.address,
        actionLabel: isAr ? "فتح الخريطة" : "Track Route",
        onClick: () => openEntity("delivery", delayedDel.id),
      });
    }

    if (hrMetrics.pendingLeaveApprovals > 0) {
      items.push({
        id: "att_leave",
        severity: "info",
        icon: <CalendarRange className="w-4 h-4 text-cyan-400" />,
        title: isAr
          ? `${hrMetrics.pendingLeaveApprovals} طلب إجازة بانتظار الاعتماد`
          : `${hrMetrics.pendingLeaveApprovals} employee leave request(s) awaiting approval`,
        meta: isAr ? "الموارد البشرية" : "Team & HRMS",
        actionLabel: isAr ? "مراجعة الطلبات" : "Review Leave",
        onClick: () => setActiveSection("hr-leave"),
      });
    }

    if (unreadConversations > 0) {
      items.push({
        id: "att_social",
        severity: "info",
        icon: <MessageSquare className="w-4 h-4 text-emerald-400" />,
        title: isAr
          ? `${unreadConversations} رسائل عملاء غير مقروءة في الصندوق الموحد`
          : `${unreadConversations} unread customer message(s) in Social Inbox`,
        meta: "WhatsApp · Instagram · Messenger",
        actionLabel: isAr ? "فتح الصندوق" : "Reply Now",
        onClick: () => setActiveSection("social-inbox"),
      });
    }

    return items;
  }, [
    data.deliveries,
    data.invoices,
    formatMoney,
    hrMetrics.pendingLeaveApprovals,
    isAr,
    openEntity,
    opsMetrics.lowStockCount,
    opsMetrics.lowStockProducts,
    setActiveSection,
    unreadConversations,
  ]);

  const axisColor = isDark ? "#94A3B8" : "#475569";
  const gridColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.08)";

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6 pb-14 max-w-7xl mx-auto"
    >
      <PageHeader
        icon={<LayoutDashboard className="w-5 h-5" />}
        breadcrumb={isAr ? "رقيمو / مركز القيادة" : "Raqimo / Command Center"}
        title={isAr ? "مركز القيادة التنفيذي للأعمال" : "Business Command Center"}
        subtitle={
          isAr
            ? "نظرة موحدة لحظية عبر المالية، المبيعات، التواصل الاجتماعي، المخزون والتوصيل، والفريق."
            : "Live unified pulse across Finance, CRM Pipeline, Social Inbox, Inventory & Deliveries, and Team Operations."
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-[#0F0F0F] border border-white/10 rounded-xl p-1 text-xs">
              {(
                [
                  { id: "today", en: "Today", ar: "اليوم" },
                  { id: "7d", en: "7D", ar: "7 أيام" },
                  { id: "30d", en: "30D", ar: "30 يوم" },
                  { id: "quarter", en: "Quarter", ar: "الربع" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriod(p.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                    period === p.id ? "bg-brand-gradient text-white" : "text-white/60 hover:text-white"
                  }`}
                >
                  {isAr ? p.ar : p.en}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                setAssistantOpen(true);
                sendAssistantPrompt(
                  isAr
                    ? "ما أهم الفواتير المتأخرة والمخزون المنخفض اليوم؟"
                    : "What are the urgent overdue invoices & low stock alerts?"
                );
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer hover:opacity-95"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? "ملخص تنفيذي بالذكاء" : "AI Executive Brief"}</span>
            </button>
          </div>
        }
      />

      {/* 6 Cross-OS KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          onClick={() => setActiveSection("reports")}
          className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 hover:border-white/20 text-start transition-all cursor-pointer space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">
              {isAr ? "صافي النقد والمستحقات" : "Net Cash & Receivables"}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-white">{formatMoney(netCashUSD)}</p>
          <p className="text-[11px] text-white/50">
            {isAr ? "مستحق التحصيل:" : "Open receivables:"}{" "}
            <span className="text-amber-400 font-mono font-bold">{formatMoney(openReceivablesUSD)}</span>
          </p>
        </button>

        <button
          onClick={() => setActiveSection("crm-deals")}
          className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 hover:border-white/20 text-start transition-all cursor-pointer space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">
              {isAr ? "قيمة الصفقات المفتوحة" : "CRM Open Pipeline"}
            </span>
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
              <Handshake className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-white">{formatMoney(crmKpis.pipelineValue)}</p>
          <p className="text-[11px] text-white/50">
            {crmKpis.openDeals} {isAr ? "صفقة مفتوحة" : "open deals"} · {crmKpis.activeLeads}{" "}
            {isAr ? "عميل محتمل" : "active leads"}
          </p>
        </button>

        <button
          onClick={() => setActiveSection("ops-orders")}
          className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 hover:border-white/20 text-start transition-all cursor-pointer space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">
              {isAr ? "الطلبات والمخزون" : "Orders & Stock Health"}
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-white">{opsMetrics.activeOrders}</p>
          <p className="text-[11px] text-white/50">
            {opsMetrics.lowStockCount} {isAr ? "تنبيه مخزون منخفض" : "low-stock SKU(s)"} ·{" "}
            {opsMetrics.delayedDeliveries} {isAr ? "توصيل متأخر" : "delayed delivery"}
          </p>
        </button>

        <button
          onClick={() => setActiveSection("social-inbox")}
          className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 hover:border-white/20 text-start transition-all cursor-pointer space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">
              {isAr ? "صندوق التواصل الموحد" : "Social Inbox Pulse"}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-white">{unreadConversations}</p>
          <p className="text-[11px] text-white/50">
            {data.conversations.length} {isAr ? "محادثات نشطة (واتساب / IG / FB)" : "active threads (WA / IG / FB)"}
          </p>
        </button>

        <button
          onClick={() => setActiveSection("hr-attendance")}
          className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 hover:border-white/20 text-start transition-all cursor-pointer space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">
              {isAr ? "حضور الفريق والإجازات" : "Team Presence & HR"}
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <UsersRound className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-white">
            {hrMetrics.presentToday} / {hrMetrics.totalEmployees}
          </p>
          <p className="text-[11px] text-white/50">
            {hrMetrics.lateArrivals} {isAr ? "تأخير" : "late"} · {hrMetrics.pendingLeaveApprovals}{" "}
            {isAr ? "طلب إجازة معلق" : "pending leave"}
          </p>
        </button>

        <button
          onClick={() => setActiveSection("tasks-my")}
          className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 hover:border-white/20 text-start transition-all cursor-pointer space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">
              {isAr ? "المهام والتنفيذ" : "Tasks & Execution"}
            </span>
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-white">
            {Math.max(0, taskKpis.totalTasks - taskKpis.completed)}
          </p>
          <p className="text-[11px] text-white/50">
            {taskKpis.overdue} {isAr ? "متأخرة" : "overdue"} · {taskKpis.completed}{" "}
            {isAr ? "مكتملة" : "completed"}
          </p>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                {isAr ? "الإيرادات المحصلة مقابل المصروفات" : "Collected Revenue vs. Expenses"}
              </h3>
            </div>
            <button
              onClick={() => setActiveSection("reports")}
              className="text-xs font-bold text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? "تقرير مفصل" : "Full Reports"}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashflowSeries}>
                <defs>
                  <linearGradient id="cmdRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="cmdExpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#0A0A0A" : "#FFFFFF",
                    borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                    color: isDark ? "#FFFFFF" : "#0B1220",
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#10B981" strokeWidth={2.5} fill="url(#cmdRevGrad)" />
                <Area type="monotone" dataKey="expenses" stroke="#F43F5E" strokeWidth={2} fill="url(#cmdExpGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">
                {isAr ? "توزيع العمليات والعمل النشط" : "Cross-OS Active Workload"}
              </h3>
            </div>
            <button
              onClick={() => setActiveSection("finance-analytics")}
              className="text-xs font-bold text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? "تحليلات BI" : "BI Analytics"}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={opsPipelineBars}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#0A0A0A" : "#FFFFFF",
                    borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                    color: isDark ? "#FFFFFF" : "#0B1220",
                  }}
                />
                <Bar dataKey="count" fill="#1FA6C9" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Priority Attention Queue */}
      <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">
              {isAr ? "أولويات تحتاج تدخل اليوم" : "What Needs Your Attention Today"}
            </h3>
          </div>
          <span className="text-[11px] text-white/50 font-mono">
            {attentionQueue.length} {isAr ? "تنبيهات" : "items"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {attentionQueue.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{item.title}</p>
                  <p className="text-[11px] text-white/50 truncate mt-0.5">{item.meta}</p>
                </div>
              </div>
              <button
                onClick={item.onClick}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-400 text-[11px] font-bold shrink-0 cursor-pointer flex items-center gap-1"
              >
                <span>{item.actionLabel}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};
