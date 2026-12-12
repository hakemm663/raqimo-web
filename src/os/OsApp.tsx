import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import "./future.css";
import { AiDock } from "../components/ai/AiDock";
import { MotionConfig } from "motion/react";
import { useApp, type NavTab } from "../context/AppContext";
import type { Invoice, Expense, Customer } from "../types";
import type { Contact } from "./types/crm";
import { CURRENT_USER_ID } from "./services/workspaceSeed";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { WorkspaceProvider, useWorkspace, type FinanceBridge } from "./context/WorkspaceContext";
import type { WorkspaceSeed } from "./services/workspaceSeed";
import type { DemoExpense, DemoInvoice, NavSectionId, CurrencyCode } from "./types/shared";
import { GlobalCommandPalette } from "./components/shared/GlobalCommandPalette";
import { GlobalQuickCreate } from "./components/shared/GlobalQuickCreate";
import { ToastHost } from "./components/shared/ToastHost";
import { ProductTour } from "./components/tour/ProductTour";
import { QuickActionModal } from "../components/QuickActionModal";
import { ShareInvoiceModal } from "../components/modals/ShareInvoiceModal";
import { InvoiceDetailDrawer } from "../components/invoices/InvoiceDetailDrawer";
import "./os.css";
import { useAccess } from "./v2/shared";

// ── v2 modules (ported from the Raqimo design reference) ─────────────────────
const CrmPage = lazy(() => import("./v2/pages/CrmPage").then((m) => ({ default: m.CrmPage })));
const TasksPage = lazy(() => import("./v2/pages/TasksPage").then((m) => ({ default: m.TasksPage })));
const CommercePage = lazy(() => import("./v2/pages/CommercePage").then((m) => ({ default: m.CommercePage })));
const DeliveriesV2 = lazy(() => import("./v2/pages/DeliveriesPage").then((m) => ({ default: m.DeliveriesPage })));
const TeamPage = lazy(() => import("./v2/pages/TeamPage").then((m) => ({ default: m.TeamPage })));
const MyDayPage = lazy(() => import("./v2/pages/MyDayPage").then((m) => ({ default: m.MyDayPage })));
const WorkspaceSetupPage = lazy(() => import("./v2/pages/MyDayPage").then((m) => ({ default: m.WorkspaceSetupPage })));
const ReportsHub = lazy(() => import("./components/finance/ReportsHub").then((m) => ({ default: m.ReportsHub })));
const IntelligenceHubPage = lazy(() => import("./components/intelligence/IntelligencePages").then((m) => ({ default: m.IntelligenceHubPage })));
const AutomationsHistoryPage = lazy(() => import("./components/intelligence/IntelligencePages").then((m) => ({ default: m.AutomationsHistoryPage })));
const RaqimoDocsPage = lazy(() => import("./components/docs/RaqimoDocsPage").then((m) => ({ default: m.RaqimoDocsPage })));

// ── existing, API-backed Raqimo screens (finance + account) ──────────────────
const DashboardTab = lazy(() => import("../components/tabs/DashboardTab").then((m) => ({ default: m.DashboardTab })));
const InvoicesTab = lazy(() => import("../components/tabs/InvoicesTab").then((m) => ({ default: m.InvoicesTab })));
const CreateInvoiceTab = lazy(() => import("../components/tabs/CreateInvoiceTab").then((m) => ({ default: m.CreateInvoiceTab })));
const CustomersTab = lazy(() => import("../components/tabs/CustomersTab").then((m) => ({ default: m.CustomersTab })));
const ProductsTab = lazy(() => import("../components/tabs/ProductsTab").then((m) => ({ default: m.ProductsTab })));
const AiAccountantTab = lazy(() => import("../components/tabs/AiAccountantTab").then((m) => ({ default: m.AiAccountantTab })));
const NotificationsTab = lazy(() => import("../components/tabs/NotificationsTab").then((m) => ({ default: m.NotificationsTab })));
const SettingsTab = lazy(() => import("../components/tabs/SettingsTab").then((m) => ({ default: m.SettingsTab })));
const SubscriptionModal = lazy(() => import("../components/modals/SubscriptionModal").then((m) => ({ default: m.SubscriptionModal })));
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

const SECTIONS: NavSectionId[] = [
  "home", "crm-overview", "crm-leads", "crm-contacts", "crm-companies", "crm-deals", "crm-activities", "crm-followups",
  "social-inbox", "social-publishing", "tasks-overview", "tasks-my", "tasks-projects", "tasks-work", "tasks-boards",
  "tasks-calendar", "tasks-timeline", "tasks-workload", "products", "ops-inventory", "ops-movements", "ops-orders",
  "ops-fulfillment", "ops-deliveries", "ops-tracking", "hr-overview", "hr-employees", "hr-attendance", "hr-shifts",
  "hr-leave", "hr-approvals", "hr-roles", "hr-performance", "invoices", "new-invoice", "expenses", "customers",
  "reports", "finance-analytics", "ai", "ai-automations", "ai-history", "conn-integrations", "conn-webhooks",
  "settings-profile", "settings-workspace", "settings-notifications", "settings-security", "settings-plan", "docs",
];

function pathForSection(s: NavSectionId): string {
  return s === "home" ? "/app" : `/app/${s}`;
}

function sectionFromPath(pathname: string): NavSectionId {
  const seg = pathname.replace(/^\/app\/?/, "").split("/")[0] as NavSectionId;
  return SECTIONS.includes(seg) ? seg : "home";
}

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

/** Home: "my day" for everyone; owners/finance roles also get the live money dashboard. */
const HomeV2: React.FC<{ go: (s: NavSectionId) => void }> = ({ go }) => {
  const access = useAccess();
  return (
    <div className="space-y-8">
      <MyDayPage go={(s) => go(s as NavSectionId)} />
      {!access.isEmployee && access.can("reports") && <DashboardTab />}
    </div>
  );
};

const Shell: React.FC<{ section: NavSectionId; go: (s: NavSectionId) => void; tourOpen: boolean; onCloseTour: () => void }> = ({
  section,
  go,
  tourOpen,
  onCloseTour,
}) => {
  const app = useApp();
  const { setCommandPaletteOpen, openQuickCreate, data } = useWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isDark = app.isDark;

  const render = () => {
    switch (section) {
      case "home": return <HomeV2 go={go} />;
      case "social-inbox": case "social-publishing": case "conn-integrations": case "conn-webhooks": case "ai-automations": return <HomeV2 go={go} />;
      case "finance-analytics": return <DashboardTab />;
      case "reports": return <ReportsHub />;
      case "invoices": return <InvoicesTab mode="invoices" />;
      case "expenses": return <InvoicesTab mode="expenses" />;
      case "new-invoice": return <CreateInvoiceTab />;
      case "customers": return <CustomersTab />;
      case "products": return <ProductsTab />;
      case "crm-overview": return <CrmPage initial="pipeline" />;
      case "crm-leads": return <CrmPage initial="leads" />;
      case "crm-contacts": return <CrmPage initial="leads" />;
      case "crm-companies": return <CrmPage initial="leads" />;
      case "crm-deals": return <CrmPage key="deals" initial="pipeline" />;
      case "crm-activities": return <CrmPage initial="followups" />;
      case "crm-followups": return <CrmPage key="followups" initial="followups" />;
      case "tasks-overview": return <TasksPage initial="mine" />;
      case "tasks-my": return <TasksPage key="mine" initial="mine" />;
      case "tasks-work": return <TasksPage initial="mine" />;
      case "tasks-projects": return <TasksPage key="projects" initial="projects" />;
      case "tasks-boards": return <TasksPage initial="all" />;
      case "tasks-calendar": return <TasksPage initial="all" />;
      case "tasks-timeline": return <TasksPage initial="all" />;
      case "tasks-workload": return <TasksPage initial="all" />;
      case "ops-inventory": return <CommercePage key="stock" initial="stock" />;
      case "ops-movements": return <CommercePage initial="stock" />;
      case "ops-orders": return <CommercePage key="orders" initial="orders" />;
      case "ops-fulfillment": return <CommercePage key="pos" initial="pos" />;
      case "ops-deliveries": return <DeliveriesV2 />;
      case "ops-tracking": return <DeliveriesV2 />;
      case "hr-overview": return <TeamPage initial="team" />;
      case "hr-employees": return <TeamPage key="team" initial="team" />;
      case "hr-attendance": return <TeamPage key="att" initial="attendance" />;
      case "hr-shifts": return <TeamPage initial="attendance" />;
      case "hr-leave": return <TeamPage key="leave" initial="leave" />;
      case "hr-approvals": return <TeamPage initial="leave" />;
      case "hr-roles": return <TeamPage initial="team" />;
      case "hr-performance": return <TeamPage initial="team" />;
      case "ai": return <div className="max-w-4xl mx-auto h-[82vh]"><AiAccountantTab /></div>;
      case "ai-history": return <AutomationsHistoryPage historyOnly />;
      case "settings-notifications": return <NotificationsTab />;
      case "settings-profile":
      case "settings-security": return <SettingsTab />;
      case "settings-plan": return <SettingsTab />;
      case "settings-workspace": return <WorkspaceSetupPage />;
      case "docs": return <RaqimoDocsPage />;
      default: return <IntelligenceHubPage />;
    }
  };

  const netCash = app.home?.net_cash ?? 0;

  // Pointer / touch glow on glass surfaces (same feel as the landing page).
  useEffect(() => {
    const SEL = ".rqx-glass, .bg-\\[\\#0F0F0F\\], .bg-\\[\\#0A0A0A\\], .bg-\\[\\#141414\\]";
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

  return (
    <div className="rq-app min-h-screen flex transition-colors duration-200">
      <Sidebar
        language={app.language}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        activeSection={section}
        invoiceCount={app.listTotals?.invoices ?? data.invoices.length}
        onSelectSection={(s) => {
          go(s);
          setMobileMenuOpen(false);
        }}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Header
          isDark={isDark}
          onToggleTheme={() => app.setIsDark(!isDark)}
          language={app.language}
          onToggleLanguage={() => app.setLanguage(app.language === "en" ? "ar" : "en")}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          netCashAmount={netCash}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenQuickCreate={() => openQuickCreate({ mode: "task" })}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto" data-tour="main">
          <div key={section} className="rq-view max-w-[1600px] mx-auto">
            <Suspense fallback={<Fallback />}>{render()}</Suspense>
          </div>
        </main>
      </div>
      <GlobalCommandPalette />
      <GlobalQuickCreate />
      <ToastHost />
      <AiDock isAr={app.language === "ar"} hidden={section === "ai"} onExpand={() => go("ai")} />
      <ProductTour open={tourOpen} isAr={app.language === "ar"} section={section} go={go} onClose={onCloseTour} />
      <Suspense fallback={null}>
        <QuickActionModal />
        <ShareInvoiceModal />
        <InvoiceDetailDrawer />
        <SubscriptionModal isOpen={app.isSubscriptionModalOpen} onClose={() => app.setIsSubscriptionModalOpen(false)} />
        <ReceiptScanModal isOpen={app.isReceiptScanModalOpen} onClose={() => app.setIsReceiptScanModalOpen(false)} />
      </Suspense>
    </div>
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
  const [tourOpen, setTourOpen] = useState(false);
  const tourKey = `raqimo_tour_v2_done:${app.user?.id ?? "anon"}`;

  /** Navigate inside the workspace. Every page gets its own URL so the
   *  browser's Back / Forward buttons and deep links work. */
  const go = useCallback(
    (s: NavSectionId, opts?: { replace?: boolean }) => {
      setSection(s);
      const path = pathForSection(s);
      if (window.location.pathname !== path) {
        if (opts?.replace) window.history.replaceState({ section: s }, "", path);
        else window.history.pushState({ section: s }, "", path);
      }
      if (s === "settings-plan") app.setIsSubscriptionModalOpen(true);
      const tab = SECTION_TO_TAB[s];
      if (tab && tab !== app.activeTab) app.setActiveTab(tab);
      window.scrollTo({ top: 0 });
    },
    [app]
  );

  // Browser Back / Forward.
  useEffect(() => {
    const onPop = () => {
      const s = sectionFromPath(window.location.pathname);
      setSection(s);
      const tab = SECTION_TO_TAB[s];
      if (tab) app.setActiveTab(tab);
    };
    window.addEventListener("popstate", onPop);
    // Normalise the first URL (e.g. "/" or an unknown path → /app).
    if (window.location.pathname !== pathForSection(section)) {
      window.history.replaceState({ section }, "", pathForSection(section));
    }
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Existing screens navigate with setActiveTab (e.g. after creating an invoice).
  useEffect(() => {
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
  const seed = useMemo<WorkspaceSeed>(
    () => ({
      ownerName: app.business.ownerName || (app.user?.email ?? "").split("@")[0] || "Owner",
      email: app.user?.email ?? app.business.email ?? "",
      businessName: app.business.businessName || "My business",
      businessNameAr: app.business.businessNameAr || undefined,
      currency: (app.business.defaultCurrency || app.currency || "EGP") as CurrencyCode,
      phone: app.business.phone,
    }),
    [app.business, app.user?.email, app.currency]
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

  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceProvider
        key={businessId}
        activeSection={section}
        setActiveSection={go}
        language={app.language}
        isDark={app.isDark}
        businessId={businessId}
        seed={seed}
        finance={finance}
        bridge={bridge}
        onSignOut={() => void app.signOut()}
      >
        <Shell section={section} go={go} tourOpen={tourOpen} onCloseTour={closeTour} />
      </WorkspaceProvider>
    </MotionConfig>
  );
};

export default OsApp;
