import React, { lazy, Suspense, useState } from "react";
import { BarChart3 } from "lucide-react";
import { Chips, PageHeader } from "../../../components/v2/ui";
import { useWorkspace } from "../../context/WorkspaceContext";

const InsightsTab = lazy(() => import("../../../components/tabs/InsightsTab").then((m) => ({ default: m.InsightsTab })));
const OperationsReport = lazy(() => import("../../overview/OperationsReport").then((m) => ({ default: m.OperationsReport })));

/**
 * Reports hub: one place for every report.
 *  • Finance — live numbers from the backend (invoices, payments, expenses).
 *  • Sales, team & operations — the server-computed panels (CRM, projects,
 *    orders, stock, team, receivables) for the modules this business uses.
 */
export const ReportsHub: React.FC = () => {
  const { language } = useWorkspace();
  const isAr = language === "ar";
  const [tab, setTab] = useState("finance");
  return (
    <div className="space-y-5">
      <PageHeader
        icon={<BarChart3 />}
        breadcrumb={isAr ? "التقارير" : "Reports"}
        title={isAr ? "تقارير وذكاء الأعمال" : "Reports & Intelligence"}
        subtitle={isAr ? "كل أرقام عملك في مكان واحد — المالية والمبيعات والفريق والعمليات." : "Every number in your business in one place — money, sales, team and operations."}
      />
      <Chips
        value={tab}
        onChange={setTab}
        label={isAr ? "نوع التقرير" : "Report type"}
        items={[
          { id: "finance", label: isAr ? "المالية (مباشر)" : "Finance (live)" },
          { id: "os", label: isAr ? "المبيعات والفريق والعمليات" : "Sales, team & operations" },
        ]}
      />
      <Suspense fallback={<div className="rqx-glass h-40 animate-pulse" />}>
        {tab === "finance" ? <InsightsTab /> : <OperationsReport />}
      </Suspense>
    </div>
  );
};
