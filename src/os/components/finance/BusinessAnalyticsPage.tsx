import React, { useMemo, useState } from "react";
import {
  PieChart,
  Download,
  BarChart3,
  Handshake,
  MessageSquare,
  UsersRound,
  Boxes,
  FolderKanban,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { computeCRMKpis } from "../../utils/crmMetrics";
import { computeHRMetrics } from "../../utils/hrMetrics";
import { computeOperationsMetrics } from "../../utils/operationsMetrics";
import { computeTaskKpis } from "../../utils/taskMetrics";

type BICategory = "financial" | "crm" | "social" | "team" | "ops" | "projects";

export const BusinessAnalyticsPage: React.FC = () => {
  const { data, todayISO, currentUserId, language, isDark, formatMoney, pushToast } = useWorkspace();
  const isAr = language === "ar";
  const [category, setCategory] = useState<BICategory>("financial");

  const crmKpis = useMemo(
    () => computeCRMKpis(data.leads, data.contacts, data.deals, data.activities, todayISO),
    [data.activities, data.contacts, data.deals, data.leads, todayISO]
  );
  const hrMetrics = useMemo(
    () => computeHRMetrics(data.employees, data.attendanceRecords, data.leaveRequests, todayISO),
    [data.attendanceRecords, data.employees, data.leaveRequests, todayISO]
  );
  const opsMetrics = useMemo(
    () => computeOperationsMetrics(data.catalog, data.inventory, data.orders, data.deliveries),
    [data.catalog, data.deliveries, data.inventory, data.orders]
  );
  const taskKpis = useMemo(
    () => computeTaskKpis(data.tasks, currentUserId, todayISO),
    [currentUserId, data.tasks, todayISO]
  );

  const chartData = useMemo(() => {
    if (category === "financial") {
      return data.invoices.map((i) => ({ name: i.number, value: i.amount }));
    }
    if (category === "crm") {
      return data.deals.map((d) => ({ name: d.title.slice(0, 16), value: d.value }));
    }
    if (category === "social") {
      return data.socialCampaigns.map((c) => ({ name: c.name.slice(0, 18), value: c.revenueAttributedUSD }));
    }
    if (category === "team") {
      return data.employees
        .filter((e) => e.employmentStatus !== "Archived")
        .map((e) => ({ name: e.name.split(" ")[0], value: e.performanceSummary.goalCompletionPercent }));
    }
    if (category === "ops") {
      return data.orders.map((o) => ({ name: o.orderNumber, value: o.totalUSD }));
    }
    return data.projects.map((p) => ({ name: p.name.slice(0, 18), value: p.budget }));
  }, [category, data]);

  const handleExportCSV = () => {
    const csvRows = ["Label,Value", ...chartData.map((r) => `"${r.name}",${r.value}`)];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `raqimo-${category}-analytics.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(isAr ? "تم تصدير التقرير CSV" : "Analytics CSV exported");
  };

  const axisColor = isDark ? "#94A3B8" : "#475569";

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<PieChart className="w-5 h-5" />}
        breadcrumb={isAr ? "المالية / تحليلات الأعمال الشاملة" : "Finance / Business Intelligence"}
        title={isAr ? "ذكاء الأعمال والتقارير المتكاملة" : "Cross-OS Business Intelligence Analytics"}
        subtitle={
          isAr
            ? "تقارير تحليلية تغطي المالية وCRM والتواصل الاجتماعي والموارد البشرية والمخزون والمشاريع."
            : "Unified BI drilldowns across Financial, CRM Pipeline, Social Attribution, Team Performance, Operations & Projects."
        }
        actions={
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
          </button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "financial", en: "Financial", ar: "المالية", icon: BarChart3 },
            { id: "crm", en: "CRM & Sales", ar: "المبيعات CRM", icon: Handshake },
            { id: "social", en: "Social Campaigns", ar: "التواصل والحملات", icon: MessageSquare },
            { id: "team", en: "Team & HR", ar: "الفريق والأداء", icon: UsersRound },
            { id: "ops", en: "Operations & Stock", ar: "العمليات والمخزون", icon: Boxes },
            { id: "projects", en: "Projects", ar: "المشاريع", icon: FolderKanban },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setCategory(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                category === tab.id
                  ? "bg-brand-gradient text-white"
                  : "bg-[#0F0F0F] border border-white/10 text-white/70 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? tab.ar : tab.en}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="p-4 rounded-3xl bg-[#0F0F0F] border border-white/5">
          <span className="text-white/50">{isAr ? "قيمة الصفقات الفائزة" : "Won CRM Value"}</span>
          <p className="text-xl font-black font-mono text-emerald-400 mt-1">{formatMoney(crmKpis.wonRevenue)}</p>
        </div>
        <div className="p-4 rounded-3xl bg-[#0F0F0F] border border-white/5">
          <span className="text-white/50">{isAr ? "قيمة المخزون" : "Inventory Cost"}</span>
          <p className="text-xl font-black font-mono text-cyan-400 mt-1">{formatMoney(opsMetrics.inventoryValuationUSD)}</p>
        </div>
        <div className="p-4 rounded-3xl bg-[#0F0F0F] border border-white/5">
          <span className="text-white/50">{isAr ? "حضور اليوم" : "Present Today"}</span>
          <p className="text-xl font-black font-mono text-white mt-1">{hrMetrics.presentToday}/{hrMetrics.totalEmployees}</p>
        </div>
        <div className="p-4 rounded-3xl bg-[#0F0F0F] border border-white/5">
          <span className="text-white/50">{isAr ? "مهام مكتملة" : "Tasks Completed"}</span>
          <p className="text-xl font-black font-mono text-blue-400 mt-1">{taskKpis.completed}</p>
        </div>
      </div>

      <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
        <h3 className="text-sm font-bold text-white capitalize">
          {category} {isAr ? "— التحليل البصري" : "Breakdown"}
        </h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.08)"} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? "#0A0A0A" : "#FFFFFF",
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)",
                  borderRadius: 12,
                  color: isDark ? "#FFFFFF" : "#0B1220",
                }}
              />
              <Bar dataKey="value" fill="#10B981" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
