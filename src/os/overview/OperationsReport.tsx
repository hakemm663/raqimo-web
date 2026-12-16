import React from "react";
import { raqimoApi } from "../../lib/api";
import { hasModule, isFinanceRole, isManagerRole } from "../../features/verticals/dashboard";
import { useTerms } from "../../features/verticals/useTerms";
import { useWorkspace } from "../context/WorkspaceContext";
import { crmApi } from "../crm/crmApi";
import { useCrm } from "../crm/shared";
import { hrApi } from "../hr/hrApi";
import { useLoad } from "../hr/ui";
import {
  AgingPanel, OperationsPanel, SalesPanel, StockPanel, TeamPanel, TopCustomersPanel, TopProductsPanel, unwrap, WidgetCtx, WorkPanel,
} from "./widgets";

/**
 * Reports → "Sales, team & operations": the same server-computed panels as the
 * overview, for every module this business uses and this role may see.
 */
export const OperationsReport: React.FC = () => {
  const { t, isAr, money, role, currency } = useCrm();
  const { setActiveSection, serverModules } = useWorkspace();
  const terms = useTerms();
  const has = (...k: Parameters<typeof hasModule>[1][]) => hasModule(serverModules, ...k);
  const finance = isFinanceRole(role);
  const manager = isManagerRole(role);
  const crmRole = role === "owner" || role === "admin" || role === "sales" || role === "accountant" || role === "viewer";
  const showsOps = has("orders", "deliveries");

  const crm = useLoad(() => crmApi.overview(), [], crmRole && has("crm"));
  const hr = useLoad(() => hrApi.overview(), [], manager);
  const today = useLoad(() => unwrap<any>(raqimoApi.workspaceToday()), [], showsOps);

  const ctx: WidgetCtx = { t, isAr, money, currency, terms, period: "month", go: (s) => setActiveSection(s as Parameters<typeof setActiveSection>[0]) };
  const panels: React.ReactNode[] = [];
  if (crmRole && has("crm")) panels.push(<SalesPanel key="sales" ctx={ctx} crm={crm} />);
  if (has("projects", "tasks")) panels.push(<WorkPanel key="work" ctx={ctx} />);
  if (showsOps) panels.push(<OperationsPanel key="ops" ctx={ctx} today={today} modules={{ orders: has("orders"), deliveries: has("deliveries") }} />);
  if (has("inventory")) panels.push(<StockPanel key="stock" ctx={ctx} />);
  if (manager) panels.push(<TeamPanel key="team" ctx={ctx} hr={hr} />);
  if (finance) {
    panels.push(<TopCustomersPanel key="customers" ctx={ctx} />);
    panels.push(<TopProductsPanel key="products" ctx={ctx} />);
    panels.push(<AgingPanel key="aging" ctx={ctx} />);
  }

  if (!panels.length) {
    return <p className="rqx-sub">{t("Nothing to report for your role yet.", "لا توجد تقارير متاحة لدورك بعد.")}</p>;
  }
  return <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">{panels}</div>;
};
