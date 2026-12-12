import React, { lazy, Suspense, useState } from "react";
import { BarChart3 } from "lucide-react";
import { Chips, PageHeader } from "../../../components/v2/ui";
import { useWorkspace } from "../../context/WorkspaceContext";

const InsightsTab = lazy(() => import("../../../components/tabs/InsightsTab").then((m) => ({ default: m.InsightsTab })));
const BusinessAnalyticsPage = lazy(() => import("./BusinessAnalyticsPage").then((m) => ({ default: m.BusinessAnalyticsPage })));

/**
 * Reports hub: one place for every report.
 *  • Finance — live numbers from the backend (invoices, payments, expenses).
 *  • Business OS — CRM, social, team, operations and projects analytics.
 *    These modules still keep their data in this browser until their
 *    backend endpoints ship (see docs/RAQIMO_V2_VISION.md §8), so the tab
 *    says so instead of pretending the numbers are synced.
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
      {tab === "os" && (
        <p className="rqx-sub">
          {isAr ? "بيانات هذه الوحدات محفوظة على هذا الجهاز حتى يتم ربطها بالخادم قريباً." : "These modules keep their data on this device until their server sync ships."}
        </p>
      )}
      <Suspense fallback={<div className="rqx-glass h-40 animate-pulse" />}>
        {tab === "finance" ? <InsightsTab /> : <BusinessAnalyticsPage />}
      </Suspense>
    </div>
  );
};
