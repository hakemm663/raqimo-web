import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SignOutDialog } from "./components/shared/SignOutDialog";
import "./future.css";
import { FloatingAIAssistant } from "./components/intelligence/FloatingAIAssistant";
import { calm } from "../lib/calm";
import { useApp, type NavTab } from "../context/AppContext";
import { shouldOfferSetup, viewerName } from "../lib/viewer";
import type { Invoice, Expense, Customer } from "../types";
import type { Contact } from "./types/crm";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { CURRENT_USER_ID } from "./services/workspaceSeed";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { SidebarProvider, useSidebar } from "@/src/components/ui/sidebar";
import { DirectionProvider } from "@/src/components/ui/direction";
import { WorkspaceProvider, useWorkspace, type FinanceBridge } from "./context/WorkspaceContext";
import { PlanLockBanner } from "../features/billing/PlanLockBanner";
import type { WorkspaceSeed } from "./services/workspaceSeed";
import { nextWorkspaceIdentity, type WorkspaceIdentity } from "./workspaceKey";
import type { DemoExpense, DemoInvoice, NavSectionId, CurrencyCode } from "./types/shared";
import { GlobalCommandPalette } from "./components/shared/GlobalCommandPalette";
import { AttendancePresence } from "./components/hr/AttendancePresence";
import { ToastHost } from "./components/shared/ToastHost";
import { readTarget } from "./notifications/alerts";
import "./os.css";
import { BusinessSetupProblem, PageNotFound } from "./components/shared/AccountStates";
import { ALL_SECTIONS, SECTION_BY_ID, SHORT_NAMES } from "../features/verticals/sections";
import { canSee } from "../features/verticals/nav";

// ── v2 modules (ported from the Raqimo design reference) ─────────────────────
const ReportsHub = lazy(() => import("./components/finance/ReportsHub").then((m) => ({ default: m.ReportsHub })));
const CommandCenterPage = lazy(() => import("./overview/BusinessOverviewPage").then((m) => ({ default: m.BusinessOverviewPage })));
const SocialInboxPage = lazy(() => import("./social/SocialInboxPage").then((m) => ({ default: m.SocialInboxPage })));
const SocialChannelsPage = lazy(() => import("./social/SocialChannelsPage").then((m) => ({ default: m.SocialChannelsPage })));
const UsagePricingPage = lazy(() => import("./social/UsagePricingPage").then((m) => ({ default: m.UsagePricingPage })));
const SocialPublishingPage = lazy(() => import("./social/PublishingAdsPage").then((m) => ({ default: m.PublishingAdsPage })));
const CRMOverview = lazy(() => import("./crm/CrmOverviewPage").then((m) => ({ default: m.CrmOverviewPage })));
const LeadsPage = lazy(() => import("./crm/CrmPages").then((m) => ({ default: m.LeadsPage })));
const ContactsPage = lazy(() => import("./crm/CrmPages").then((m) => ({ default: m.ContactsPage })));
const CompaniesPage = lazy(() => import("./crm/CrmPages").then((m) => ({ default: m.CompaniesPage })));
const CatalogPage = lazy(() => import("../features/catalog/CatalogPage").then((m) => ({ default: m.CatalogPage })));
const ProposalsPage = lazy(() => import("../features/proposals/ProposalsPage").then((m) => ({ default: m.ProposalsPage })));
const DealsPage = lazy(() => import("./crm/DealsPage").then((m) => ({ default: m.DealsPage })));
const ActivitiesPage = lazy(() => import("./crm/CrmPages").then((m) => ({ default: m.ActivitiesPage })));
const FollowUpsPage = lazy(() => import("./crm/CrmPages").then((m) => ({ default: m.FollowUpsPage })));
const TasksOverview = lazy(() => import("./components/tasks/TasksOverview").then((m) => ({ default: m.TasksOverview })));
const MyTasksPage = lazy(() => import("./components/tasks/MyTasksPage").then((m) => ({ default: m.MyTasksPage })));
const ProjectsPage = lazy(() => import("./components/tasks/ProjectsPage").then((m) => ({ default: m.ProjectsPage })));
const BoardsPage = lazy(() => import("./components/tasks/BoardsPage").then((m) => ({ default: m.BoardsPage })));
const CalendarPage = lazy(() => import("./components/tasks/CalendarPage").then((m) => ({ default: m.CalendarPage })));
const TimelinePage = lazy(() => import("./components/tasks/TimelinePage").then((m) => ({ default: m.TimelinePage })));
const WorkloadPage = lazy(() => import("./components/tasks/WorkloadPage").then((m) => ({ default: m.WorkloadPage })));
const CommercePage = lazy(() => import("./v2/pages/CommercePage").then((m) => ({ default: m.CommercePage })));
const ApprovalsPage = lazy(() => calm(() => import("../features/workflows/ApprovalsPage").then((m) => m.ApprovalsPage)));
const SystemHealthPage = lazy(() => import("../features/ops/SystemHealthPage").then((m) => ({ default: m.SystemHealthPage })));
const AccountsPage = lazy(() => calm(() => import("../features/accounts/AccountsPage").then((m) => m.AccountsPage)));
const LivePage = lazy(() => calm(() => import("../features/live/LivePage").then((m) => m.LivePage)));
const WorkflowsPage = lazy(() => calm(() => import("../features/workflows/WorkflowsPage").then((m) => m.WorkflowsPage)));
const PurchasingPage = lazy(() => import("../features/workflows/PurchasingPage").then((m) => ({ default: m.PurchasingPage })));
const KitchenPage = lazy(() => calm(() => import("../features/workflows/KitchenPage").then((m) => m.KitchenPage)));
const CashierScreen = lazy(() => import("./v2/pages/CashierScreen").then((m) => ({ default: m.CashierScreen })));
const DeliveriesPage = lazy(() => import("./v2/pages/DeliveriesPage").then((m) => ({ default: m.DeliveriesPage })));
const TeamOverviewPage = lazy(() => import("./components/hr/TeamOverviewEmployees").then((m) => ({ default: m.TeamOverviewPage })));
const EmployeesPage = lazy(() => import("./components/hr/TeamOverviewEmployees").then((m) => ({ default: m.EmployeesPage })));
const AttendancePage = lazy(() => import("./components/hr/AttendanceShiftsPage").then((m) => ({ default: m.AttendancePage })));
const ShiftsPage = lazy(() => import("./components/hr/AttendanceShiftsPage").then((m) => ({ default: m.ShiftsPage })));
const LeaveApprovalsPage = lazy(() => import("./components/hr/LeaveRolesPerformancePage").then((m) => ({ default: m.LeaveApprovalsPage })));
const RolesPermissionsPage = lazy(() => import("./components/hr/LeaveRolesPerformancePage").then((m) => ({ default: m.RolesPermissionsPage })));
const PerformancePage = lazy(() => import("./components/hr/LeaveRolesPerformancePage").then((m) => ({ default: m.PerformancePage })));
const IntelligenceHubPage = lazy(() => import("./ai/AgentsHubPage").then((m) => ({ default: m.AgentsHubPage })));
const AutomationsHistoryPage = lazy(() => import("./components/intelligence/AutomationsPages").then((m) => ({ default: m.AutomationsHistoryPage })));
const IntegrationsPage = lazy(() => import("./components/integrations/IntegrationsPage").then((m) => ({ default: m.IntegrationsPage })));
const SecurityPage = lazy(() => import("./components/settings/SecurityPage").then((m) => ({ default: m.SecurityPage })));
const PaymentLinkApprovals = lazy(() => import("./ai/PaymentLinkApprovals").then((m) => ({ default: m.PaymentLinkApprovals })));
const DiscountApprovals = lazy(() => import("./ai/DiscountApprovals").then((m) => ({ default: m.DiscountApprovals })));
const OnboardingTemplatesPage = lazy(() => import("./components/settings/OnboardingTemplatesPage").then((m) => ({ default: m.OnboardingTemplatesPage })));
const BusinessKnowledgePage = lazy(() => import("./components/settings/BusinessKnowledgePage").then((m) => ({ default: m.BusinessKnowledgePage })));
const SettingsPages = lazy(() => import("./components/settings/SettingsPages").then((m) => ({ default: m.SettingsPages })));
const OnboardingWizard = lazy(() => import("../features/onboarding/OnboardingWizard").then((m) => ({ default: m.OnboardingWizard })));
const RaqimoDocsPage = lazy(() => import("./components/docs/RaqimoDocsPage").then((m) => ({ default: m.RaqimoDocsPage })));

// ── existing, API-backed Raqimo screens (finance + account) ──────────────────
const InvoicesTab = lazy(() => import("../components/tabs/InvoicesTab").then((m) => ({ default: m.InvoicesTab })));
const CreateInvoiceTab = lazy(() => import("../components/tabs/CreateInvoiceTab").then((m) => ({ default: m.CreateInvoiceTab })));
const CustomersTab = lazy(() => import("../components/tabs/CustomersTab").then((m) => ({ default: m.CustomersTab })));
const AiAccountantTab = lazy(() => import("../components/tabs/AiAccountantTab").then((m) => ({ default: m.AiAccountantTab })));
const NotificationsTab = lazy(() => import("../components/tabs/NotificationsTab").then((m) => ({ default: m.NotificationsTab })));
const SettingsTab = lazy(() => import("../components/tabs/SettingsTab").then((m) => ({ default: m.SettingsTab })));
const SubscriptionPage = lazy(() => import("../features/billing/SubscriptionPage").then((m) => ({ default: m.SubscriptionPage })));
// Windows that open over the page: downloaded at first use, or when the browser is idle.
const windows = {
  create: () => import("./components/shared/GlobalQuickCreate").then((m) => ({ default: m.GlobalQuickCreate })),
  actions: () => import("../components/QuickActionModal").then((m) => ({ default: m.QuickActionModal })),
  share: () => import("../components/modals/ShareInvoiceModal").then((m) => ({ default: m.ShareInvoiceModal })),
  invoice: () => import("../components/invoices/InvoiceDetailDrawer").then((m) => ({ default: m.InvoiceDetailDrawer })),
};
const GlobalQuickCreate = lazy(windows.create);
const QuickActionModal = lazy(windows.actions);
const ShareInvoiceModal = lazy(windows.share);
const InvoiceDetailDrawer = lazy(windows.invoice);
const ProductTour = lazy(() => import("./components/tour/ProductTour").then((m) => ({ default: m.ProductTour })));

/** Mounts its children the first time `when` is true and keeps them, so closing still animates and keeps its state. */
const Once: React.FC<{ when: boolean; children: React.ReactNode }> = ({ when, children }) => {
  const used = useRef(false);
  if (when) used.current = true;
  return used.current ? <Suspense fallback={null}>{children}</Suspense> : null;
};
const ReceiptScanModal = lazy(() => import("../components/modals/ReceiptScanModal").then((m) => ({ default: m.ReceiptScanModal })));

const Fallback: React.FC = () => (
  <div className="min-h-[40vh] flex items-center justify-center" role="status" aria-live="polite">
    <div className="w-6 h-6 rounded-full border-2 border-white/10 border-t-cyan-400 animate-spin" />
    <span className="sr-only">Loading…</span>
  </div>
);

/** Old tab ids (used by existing screens to navigate) → v2 sections. */
const TAB_TO_SECTION: Record<NavTab, NavSectionId> = {
  dashboard: "home",
  invoices: "invoices",
  expenses: "expenses",
  create: "new-invoice",
  insights: "reports",
  customers: "customers",
  crm: "crm-overview",
  tasks: "tasks-overview",
  products: "products",
  ai: "ai",
  notifications: "settings-notifications",
  settings: "settings-profile",
};

const SECTION_TO_TAB: Partial<Record<NavSectionId, NavTab>> = {
  home: "dashboard",
  invoices: "invoices",
  expenses: "expenses",
  "new-invoice": "create",
  reports: "insights",
  customers: "customers",
  products: "products",
  ai: "ai",
  "settings-notifications": "notifications",
  "settings-profile": "settings",
  "settings-security": "settings",
};

/** Every routed section (one catalogue shared with the sidebar and search). */
const SECTIONS: NavSectionId[] = ALL_SECTIONS;

function pathForSection(s: NavSectionId): string {
  return s === "home" ? "/app" : `/app/${s}`;
}

/** Retired pages whose old links should still land somewhere sensible. */
const RETIRED: Record<string, NavSectionId> = { "finance-analytics": "reports", ...SHORT_NAMES };

function sectionFromPath(pathname: string): NavSectionId {
  const seg = pathname.replace(/^\/app\/?/, "").split("/")[0];
  if (Object.hasOwn(RETIRED, seg)) return RETIRED[seg];
  return SECTIONS.includes(seg as NavSectionId) ? (seg as NavSectionId) : "home";
}

/** An address inside the app that leads nowhere. Outside /app ("/", a sign-in return) is just the way in. */
const isUnknownPath = (pathname: string) => {
  const seg = /^\/app\/([^/]+)/.exec(pathname)?.[1];
  return !!seg && !Object.hasOwn(RETIRED, seg) && !SECTIONS.includes(seg as NavSectionId);
};

function toDemoInvoice(inv: Invoice): DemoInvoice {
  const status: DemoInvoice["status"] = inv.status === "void" ? "cancelled" : inv.status;
  return {
    id: inv.id,
    number: inv.invoiceNumber,
    customerId: inv.customerId,
    title: inv.customerName,
    amount: inv.total,
    paidAmount: inv.amountPaid,
    currency: inv.currency,
    status,
    issuedDate: inv.issueDate,
    dueDate: inv.dueDate || inv.issueDate,
  };
}

function toDemoExpense(e: Expense): DemoExpense {
  return { id: e.id, title: e.title, category: e.category, amount: e.amount, currency: e.currency, date: e.date, vendor: "" };
}

function toContact(c: Customer): Contact {
  return {
    id: c.id,
    name: c.name,
    email: c.email || "",
    phone: c.phone || "",
    position: "",
    customerType: "Client",
    relationshipStatus: c.overdueInvoices > 0 ? "At Risk" : c.openInvoices > 0 ? "Active" : "Warm",
    ownerId: CURRENT_USER_ID,
    tags: c.company ? [c.company] : [],
    notes: c.address || "",
    lastInteractionAt: c.lastInvoiceDate || undefined,
    createdAt: (c.createdAt || "").slice(0, 10),
  };
}

const SIDEBAR_COLLAPSED_KEY = "raqimo_sidebar_collapsed";

/** The header's menu button opens the sidebar drawer (below `lg`). */
const ShellHeader: React.FC<Omit<React.ComponentProps<typeof Header>, "onToggleMobileMenu">> = (props) => {
  const { setOpenMobile } = useSidebar();
  return <Header {...props} onToggleMobileMenu={() => setOpenMobile(true)} />;
};

const Shell: React.FC<{ section: NavSectionId; lost: boolean; go: (s: NavSectionId) => void; tourOpen: boolean; onCloseTour: () => void }> = ({
  section,
  lost,
  go,
  tourOpen,
  onCloseTour,
}) => {
  const app = useApp();
  const { setCommandPaletteOpen, openQuickCreate, quickCreateDefaults, data, serverRole, serverModules, planModules, businessType, workspaceStatus } = useWorkspace();
  // Desktop: expanded or icon rail, remembered per browser.
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) !== "true";
    } catch {
      return true;
    }
  });
  const onSidebarOpenChange = useCallback((open: boolean) => {
    setSidebarOpen(open);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(!open));
    } catch {
      // ignore
    }
  }, []);

  // Some seconds after the page is ready, when the browser rests, fetch the windows people open most, so they open at once.
  useEffect(() => {
    if (workspaceStatus !== "ready" || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const warm = () => { for (const load of Object.values(windows)) void load().catch(() => undefined); };
    const id = setTimeout(() => (typeof requestIdleCallback === "function" ? requestIdleCallback(warm) : warm()), 5000);
    return () => clearTimeout(id);
  }, [workspaceStatus]);

  // Business setup: opens by itself for an owner/admin whose business has no
  // type yet, and on demand. "Set up later" lasts for this browser session
  // only (F-07): the type is required before the full menu, so it comes back.
  const isManager = serverRole === "owner" || serverRole === "admin";
  const laterKey = `raqimo_setup_later:${app.business.id || "default"}`;
  const [wizardOpen, setWizardOpen] = useState(false);
  useEffect(() => {
    // Invited employees never get the owner's setup wizard (C5).
    if (!shouldOfferSetup({ workspaceStatus, serverRole, businessType, invited: app.viewer.invited })) return;
    let later = false;
    try {
      later = sessionStorage.getItem(laterKey) === "1";
    } catch {
      // ignore
    }
    if (!later) setWizardOpen(true);
  }, [workspaceStatus, serverRole, businessType, laterKey, app.viewer.invited]);
  useEffect(() => {
    const open = () => setWizardOpen(true);
    window.addEventListener("raqimo:onboarding:open", open);
    return () => window.removeEventListener("raqimo:onboarding:open", open);
  }, []);
  const closeWizard = useCallback(() => {
    setWizardOpen(false);
    try {
      sessionStorage.setItem(laterKey, "1");
    } catch {
      // ignore
    }
  }, [laterKey]);
  // Employees can't open the business overview: their home is "My HR".
  const isEmployee = !!serverRole && serverRole !== "owner" && serverRole !== "admin";
  // A cashier's whole workspace is the register on the store computer.
  const isCashier = serverRole === "cashier";
  useEffect(() => {
    if (isCashier) { if (section !== "pos") go("pos"); return; }
    // Employees without the business overview start on their own work (tasks assigned to them), else on "My HR".
    const employeeHome: NavSectionId = serverModules?.includes("tasks") ? "tasks-work" : "hr-overview";
    if (isEmployee && section === "home" && serverModules && !serverModules.includes("dashboard")) { go(employeeHome); return; }
    // Deep links: an employee who opens a page their role can't use lands on their own work instead
    // (UX only — every endpoint behind those pages is role-guarded on the server).
    const def = SECTION_BY_ID.get(section);
    if (isEmployee && serverModules && def && section !== employeeHome && !canSee(def, { role: serverRole, modules: serverModules, businessType })) go(employeeHome);
  }, [isCashier, isEmployee, section, serverModules, serverRole, businessType, go]);
  const isDark = app.isDark;

  const render = () => {
    switch (section) {
      case "home": return <CommandCenterPage />;
      case "approvals": return <ApprovalsPage />;
      case "live": return <LivePage onOpen={go} />;
      case "workflows": return <WorkflowsPage />;
      case "system-health": return <SystemHealthPage />;
      case "ops-purchasing": return <PurchasingPage />;
      case "kitchen": return <KitchenPage />;
      case "reports": return <ReportsHub />;
      case "accounts": return <AccountsPage />;
      case "invoices": return <InvoicesTab mode="invoices" />;
      case "expenses": return <InvoicesTab mode="expenses" />;
      case "new-invoice": return <CreateInvoiceTab />;
      case "customers": return <CustomersTab />;
      case "products": return <CatalogPage />;
      case "social-inbox": return <SocialInboxPage />;
      case "social-publishing": return <SocialPublishingPage />;
      case "social-channels": return <SocialChannelsPage />;
      case "social-usage": return <UsagePricingPage />;
      case "crm-overview": return <CRMOverview />;
      case "crm-leads": return <LeadsPage />;
      case "crm-contacts": return <ContactsPage />;
      case "crm-companies": return <CompaniesPage />;
      case "crm-deals": return <DealsPage />;
      case "proposals": return <ProposalsPage />;
      case "crm-activities": return <ActivitiesPage />;
      case "crm-followups": return <FollowUpsPage />;
      case "tasks-overview": return <TasksOverview />;
      case "tasks-my": return <MyTasksPage />;
      case "tasks-work": return <MyTasksPage myWorkOnly />;
      case "tasks-projects": return <ProjectsPage />;
      case "tasks-boards": return <BoardsPage />;
      case "tasks-calendar": return <CalendarPage />;
      case "tasks-timeline": return <TimelinePage />;
      case "tasks-workload": return <WorkloadPage />;
      // Orders, stock and deliveries come from the commerce/deliveries API.
      // Movements, fulfilment and tracking are views of the same pages.
      case "ops-inventory":
      case "ops-movements": return <CommercePage key="stock" initial="stock" />;
      case "ops-orders":
      case "ops-fulfillment": return <CommercePage key="orders" initial="orders" />;
      case "ops-deliveries":
      case "ops-tracking": return <DeliveriesPage />;
      case "hr-overview": return <TeamOverviewPage />;
      case "hr-employees": return <EmployeesPage />;
      case "hr-attendance": return <AttendancePage />;
      case "hr-shifts": return <ShiftsPage />;
      case "hr-leave": return <LeaveApprovalsPage />;
      case "hr-approvals": return <LeaveApprovalsPage approvalsOnly />;
      case "hr-roles": return <RolesPermissionsPage />;
      case "hr-performance": return <PerformancePage />;
      case "ai": return (
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Discounts the AI salesperson asked the owner to approve (hidden when none). */}
          <DiscountApprovals t={(en, ar) => (app.language === "ar" ? ar : en)} isAr={app.language === "ar"} hideWhenEmpty />
          {/* Leads ready to pay: payment links the AI prepared, waiting for the owner (hidden when none). */}
          <PaymentLinkApprovals t={(en, ar) => (app.language === "ar" ? ar : en)} isAr={app.language === "ar"} hideWhenEmpty />
          <div className="h-[calc(100dvh-11rem)] min-h-[30rem]"><AiAccountantTab /></div>
        </div>
      );
      case "ai-automations": return <AutomationsHistoryPage />;
      case "ai-history": return <AutomationsHistoryPage historyOnly />;
      case "conn-integrations": return <IntegrationsPage subView="catalog" />;
      case "conn-webhooks": return <IntegrationsPage subView="webhooks" />;
      case "conn-rest": return <IntegrationsPage subView="rest" />;
      case "conn-sync": return <IntegrationsPage subView="sync" />;
      case "settings-notifications": return <NotificationsTab />;
      case "settings-profile": return <SettingsTab />;
      case "settings-security": return <SecurityPage />;
      case "settings-plan": return <SubscriptionPage />;
      case "settings-ai": return <BusinessKnowledgePage />;
      case "settings-automations": return <OnboardingTemplatesPage />;
      case "settings-workspace": return <SettingsPages section={section} />;
      case "docs": return <RaqimoDocsPage />;
      default: return <IntelligenceHubPage />;
    }
  };

  // Hidden until the real figure loads (never a placeholder 0).
  const netCash = typeof app.home?.net_cash === "number" ? app.home.net_cash : undefined;

  // Pointer / touch glow on glass surfaces (same feel as the landing page).
  useEffect(() => {
    const SEL = ".rqx-glass, .rq-panel";
    let raf = 0;
    let last: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || raf) return;
      const x = e.clientX, y = e.clientY;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = (t.closest ? (t.closest(SEL) as HTMLElement | null) : null);
        if (last && last !== el) { last.style.removeProperty("--mx"); last.style.removeProperty("--my"); }
        if (el) {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${x - r.left}px`);
          el.style.setProperty("--my", `${y - r.top}px`);
        }
        last = el;
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  // The till is full screen: no sidebar, header, AI button, tour or setup wizard.
  if (section === "pos" || isCashier) {
    return (
      <>
        <Suspense fallback={<Fallback />}>
          <CashierScreen canExit={!isCashier} onExit={() => go("ops-orders")} />
        </Suspense>
        <ToastHost />
      </>
    );
  }

  return (
    <DirectionProvider direction={app.language === "ar" ? "rtl" : "ltr"}>
    <SidebarProvider
      open={sidebarOpen}
      onOpenChange={onSidebarOpenChange}
      className="rq-app min-h-screen transition-colors duration-200"
    >
      <Sidebar
        language={app.language}
        activeSection={section}
        invoiceCount={data.invoices.filter((i) => i.status === "overdue").length}
        onSelectSection={go}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <ShellHeader
          isDark={isDark}
          onToggleTheme={() => app.setIsDark(!isDark)}
          language={app.language}
          onToggleLanguage={() => app.setLanguage(app.language === "en" ? "ar" : "en")}
          netCashAmount={netCash}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenQuickCreate={() => openQuickCreate({ mode: "task" })}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-28 sm:pb-28 lg:pb-28 overflow-y-auto" data-tour="main">
          <div key={section} className="rq-view max-w-[1600px] mx-auto">
            <PlanLockBanner section={section} planModules={planModules} isAr={app.language === "ar"} onUpgrade={() => go("settings-plan")} />
            <ErrorBoundary key={section} language={app.language}>
              <Suspense fallback={<Fallback />}>{lost ? <PageNotFound isAr={app.language === "ar"} onHome={() => go("home")} /> : render()}</Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>
      <GlobalCommandPalette />
      {serverModules?.includes("attendance") && <AttendancePresence isAr={app.language === "ar"} />}
      <Once when={!!quickCreateDefaults}><GlobalQuickCreate /></Once>
      <ToastHost />
      <ErrorBoundary language={app.language}><FloatingAIAssistant /></ErrorBoundary>
      <Once when={tourOpen && !wizardOpen}><ProductTour open={tourOpen && !wizardOpen} isAr={app.language === "ar"} section={section} go={go} onClose={onCloseTour} /></Once>
      <Suspense fallback={null}>
        {isManager && !app.viewer.invited && wizardOpen && (
          <OnboardingWizard
            open
            onClose={closeWizard}
            onGo={(s) => {
              closeWizard();
              go(s);
            }}
          />
        )}
      </Suspense>
      <Once when={app.quickActionOpen}><QuickActionModal /></Once>
      <Once when={!!app.shareModalInvoice}><ShareInvoiceModal /></Once>
      <Once when={!!app.detailInvoiceId}><InvoiceDetailDrawer /></Once>
      <Once when={app.isReceiptScanModalOpen}><ReceiptScanModal isOpen={app.isReceiptScanModalOpen} onClose={() => app.setIsReceiptScanModalOpen(false)} /></Once>
    </SidebarProvider>
    </DirectionProvider>
  );
};

/**
 * Raqimo v2 "Business OS" shell. Wraps the ported v2 modules around the real
 * signed-in account: identity, business, currency, invoices, payments,
 * expenses, customers, products, reports, AI and notifications all come from
 * the Raqimo API through AppContext.
 */
export const OsApp: React.FC = () => {
  const app = useApp();
  const [section, setSection] = useState<NavSectionId>(() => sectionFromPath(window.location.pathname));
  const [lost, setLost] = useState(() => isUnknownPath(window.location.pathname));
  const [tourOpen, setTourOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const stay = useCallback(() => setLeaving(false), []);
  const tourKey = `raqimo_tour_v2_done:${app.user?.id ?? "anon"}`;

  /** Navigate inside the workspace. Every page gets its own URL so the
   *  browser's Back / Forward buttons and deep links work. */
  const go = useCallback(
    (s: NavSectionId, opts?: { replace?: boolean }) => {
      setSection(s);
      setLost(false);
      const path = pathForSection(s);
      if (window.location.pathname !== path) {
        if (opts?.replace) window.history.replaceState({ section: s }, "", path);
        else window.history.pushState({ section: s }, "", path);
      }
      const tab = SECTION_TO_TAB[s];
      if (tab && tab !== app.activeTab) app.setActiveTab(tab);
      window.scrollTo({ top: 0 });
    },
    [app]
  );

  // Anything that still asks for the old plans modal (notifications, older
  // buttons) opens the subscription page instead.
  useEffect(() => {
    if (!app.isSubscriptionModalOpen) return;
    app.setIsSubscriptionModalOpen(false);
    go("settings-plan");
  }, [app.isSubscriptionModalOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // A tapped push notification: "/app/invoices?invoice=…" opens that invoice. The first
  // load reads it from the address; an open tab gets it from the service worker.
  const openTarget = useCallback((url: unknown) => {
    const target = readTarget(url);
    if (!target) return;
    go(sectionFromPath(target.path));
    if (target.invoiceId) app.setDetailInvoiceId(target.invoiceId);
  }, [app, go]);
  const openRef = useRef(openTarget);
  openRef.current = openTarget;
  useEffect(() => {
    const first = window.location.pathname + window.location.search;
    if (readTarget(first)?.invoiceId) {
      openRef.current(first);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    const onMessage = (e: MessageEvent) => { if (e.data?.type === "raqimo:open") openRef.current(e.data.url); };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, []);

  // Browser Back / Forward.
  useEffect(() => {
    const onPop = () => {
      const s = sectionFromPath(window.location.pathname);
      setSection(s);
      setLost(isUnknownPath(window.location.pathname));
      const tab = SECTION_TO_TAB[s];
      if (tab) app.setActiveTab(tab);
    };
    window.addEventListener("popstate", onPop);
    // Normalise the first URL (e.g. "/" or an unknown path → /app).
    if (!lost && window.location.pathname !== pathForSection(section)) {
      window.history.replaceState({ section }, "", pathForSection(section));
    }
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Existing screens navigate with setActiveTab (e.g. after creating an invoice).
  // On first load the URL wins: align the old tab with it instead of letting
  // the default tab ("dashboard") send a deep link / refresh back home.
  const lastTab = useRef(app.activeTab);
  useEffect(() => {
    const tab = SECTION_TO_TAB[section];
    if (tab && tab !== app.activeTab) app.setActiveTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Only a real change of tab navigates (effects re-run in dev StrictMode).
    if (lastTab.current === app.activeTab) return;
    lastTab.current = app.activeTab;
    const target = TAB_TO_SECTION[app.activeTab];
    if (target && SECTION_TO_TAB[section] !== app.activeTab) go(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.activeTab]);

  // Intro tour: once per user after the v2 upgrade, and on demand.
  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(tourKey) === "1";
    } catch {
      // ignore
    }
    const timer = seen ? 0 : window.setTimeout(() => setTourOpen(true), 900);
    const replay = () => setTourOpen(true);
    window.addEventListener("raqimo:tour:start", replay);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("raqimo:tour:start", replay);
    };
  }, [tourKey]);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    try {
      localStorage.setItem(tourKey, "1");
    } catch {
      // ignore
    }
  }, [tourKey]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", app.isDark ? "dark" : "light");
    document.documentElement.dir = app.language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = app.language;
  }, [app.isDark, app.language]);

  const businessId = app.business.id || app.user?.id || "default";
  // Remount the workspace only on a REAL change of account or business. The
  // business id arrives a moment after sign-in (GET /me, then /businesses/:id);
  // keying on it remounted the whole shell then and wiped a half-filled
  // invoice, the AI chat and the dock. That first resolution keeps the key;
  // the provider swaps its local store to the business in place.
  const userId = app.user?.id ?? null;
  const resolvedBiz = app.business.id || null;
  const wsKey = useRef<WorkspaceIdentity | null>(null);
  wsKey.current = nextWorkspaceIdentity(wsKey.current, userId, resolvedBiz);
  const workspaceKey = wsKey.current.key;
  const seed = useMemo<WorkspaceSeed>(
    () => ({
      // The signed-in person, not the business's owner: an invited employee sees their own name.
      ownerName: viewerName({
        role: app.viewer.role, ownerName: app.business.ownerName, meFullName: app.viewer.fullName,
        metaFullName: typeof app.user?.user_metadata?.full_name === "string" ? app.user.user_metadata.full_name : null, email: app.user?.email,
      }),
      email: app.user?.email ?? app.business.email ?? "",
      businessName: app.business.businessName || "My business",
      businessNameAr: app.business.businessNameAr || undefined,
      currency: (app.business.defaultCurrency || app.currency || "EGP") as CurrencyCode,
      phone: app.business.phone,
    }),
    [app.business, app.user?.email, app.user?.user_metadata?.full_name, app.viewer.role, app.viewer.fullName, app.currency]
  );

  const finance = useMemo(
    () => ({
      invoices: app.invoices.map(toDemoInvoice),
      expenses: app.expenses.map(toDemoExpense),
      contacts: app.customers.map(toContact),
    }),
    [app.invoices, app.expenses, app.customers]
  );

  const bridge = useMemo<FinanceBridge>(
    () => ({
      createInvoiceFromDeal: ({ customerId, title, amount }) => {
        app.setDraftInvoicePreFill({
          customerId,
          notes: title,
          items: [{ name: title, quantity: 1, price: amount }],
        });
        go("new-invoice");
      },
      recordPayment: async (invoiceId, amount, note) => {
        const r = await app.recordPayment(invoiceId, { amount, method: "cash", reference: note });
        return { ok: r.ok, error: r.ok ? undefined : r.error };
      },
      createCustomer: async ({ name, email, phone, company }) => {
        const r = await app.addCustomer({ name, email, phone, company });
        return r.ok ? { ok: true, id: r.data.id } : { ok: false, error: r.error };
      },
      voidInvoice: async (invoiceId) => {
        const r = await app.voidInvoice(invoiceId);
        return { ok: r.ok, error: r.ok ? undefined : r.error };
      },
    }),
    [app, go]
  );

  if (app.setupError) return <BusinessSetupProblem reason={app.setupError} busy={app.isDataLoading} isAr={app.language === "ar"} onRetry={app.retryDataLoad} onSignOut={() => void app.signOut()} />;

  return (
      <WorkspaceProvider
        key={workspaceKey}
        activeSection={section}
        setActiveSection={go}
        language={app.language}
        isDark={app.isDark}
        businessId={businessId}
        seed={seed}
        finance={finance}
        bridge={bridge}
        onSignOut={() => setLeaving(true)}
      >
        <SignOutDialog open={leaving} isAr={app.language === "ar"} onStay={stay} onLeave={() => { setLeaving(false); void app.signOut(); }} />
        <Shell section={section} lost={lost} go={go} tourOpen={tourOpen} onCloseTour={closeTour} />
      </WorkspaceProvider>
  );
};

export default OsApp;
