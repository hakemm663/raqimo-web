import React, { useState, useEffect, lazy, Suspense } from "react";
import { AppProvider, useApp } from "./context/AppContext";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { InvoicesTab } from "./components/tabs/InvoicesTab";
import { QuickActionModal } from "./components/QuickActionModal";
import { ShareInvoiceModal } from "./components/modals/ShareInvoiceModal";
import { InvoiceDetailDrawer } from "./components/invoices/InvoiceDetailDrawer";
import { currentPath } from "./lib/navigation";
import { PageTransition } from "./components/ui/PageTransition";
import { X } from "lucide-react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

// Screens load on demand so the first paint only downloads what it needs.
// DashboardTab is lazy too: it owns the recharts bundle (~125 KB gzip), which
// would otherwise sit in the initial download even before the user sees a chart.
const DashboardTab = lazy(() => import("./components/tabs/DashboardTab").then((m) => ({ default: m.DashboardTab })));
const LandingPage = lazy(() => import("./components/LandingPage").then((m) => ({ default: m.LandingPage })));
const PublicInvoiceView = lazy(() => import("./components/PublicInvoiceView").then((m) => ({ default: m.PublicInvoiceView })));
const CreateInvoiceTab = lazy(() => import("./components/tabs/CreateInvoiceTab").then((m) => ({ default: m.CreateInvoiceTab })));
const InsightsTab = lazy(() => import("./components/tabs/InsightsTab").then((m) => ({ default: m.InsightsTab })));
const CustomersTab = lazy(() => import("./components/tabs/CustomersTab").then((m) => ({ default: m.CustomersTab })));
const ProductsTab = lazy(() => import("./components/tabs/ProductsTab").then((m) => ({ default: m.ProductsTab })));
const AiAccountantTab = lazy(() => import("./components/tabs/AiAccountantTab").then((m) => ({ default: m.AiAccountantTab })));
// Lazy so the AI chat + its markdown renderer stay out of the initial bundle.
const AiCopilotPanel = lazy(() => import("./components/AiCopilotPanel").then((m) => ({ default: m.AiCopilotPanel })));
const NotificationsTab = lazy(() => import("./components/tabs/NotificationsTab").then((m) => ({ default: m.NotificationsTab })));
const SettingsTab = lazy(() => import("./components/tabs/SettingsTab").then((m) => ({ default: m.SettingsTab })));
const AuthScreen = lazy(() => import("./components/auth/AuthScreen").then((m) => ({ default: m.AuthScreen })));
const AuthCallback = lazy(() => import("./components/auth/AuthCallback").then((m) => ({ default: m.AuthCallback })));
const SubscriptionModal = lazy(() => import("./components/modals/SubscriptionModal").then((m) => ({ default: m.SubscriptionModal })));
const ReceiptScanModal = lazy(() => import("./components/modals/ReceiptScanModal").then((m) => ({ default: m.ReceiptScanModal })));
const MobileAppModal = lazy(() => import("./components/modals/MobileAppModal").then((m) => ({ default: m.MobileAppModal })));
const CrmPage = lazy(() =>  import("./modernization/pages/CrmPage").then((m) => ({  default: m.CrmPage,  })));
const TasksPage = lazy(() =>  import("./modernization/pages/TasksPage").then((m) => ({  default: m.TasksPage,  })));

const ScreenFallback: React.FC = () => (
  <div className="min-h-[40vh] flex items-center justify-center" role="status" aria-live="polite">
    <div className="w-6 h-6 rounded-full border-2 border-white/10 border-t-emerald-400 animate-spin" />
    <span className="sr-only">Loading…</span>
  </div>
);

function getPublicTokenFromUrl(): string | null {
  if (typeof window === "undefined") return null;

  // 1. Path: /i/:token (canonical share URL) or legacy /pay/:token
  const path = window.location.pathname;
  if (path.startsWith("/i/")) {
    const segment = path.replace("/i/", "").trim();
    if (segment) return segment;
  }
  if (path.startsWith("/pay/")) {
    const segment = path.replace("/pay/", "").trim();
    if (segment) return segment;
  }

  // 2. Hash: #pay/:token or #/pay/:token
  const hash = window.location.hash;
  if (hash.includes("pay/")) {
    const parts = hash.split("pay/");
    if (parts[1]) return parts[1].split("?")[0].split("&")[0];
  }

  // 3. Search query: ?token=... or ?pay=...
  const urlParams = new URLSearchParams(window.location.search);
  const qToken = urlParams.get("token") || urlParams.get("pay");
  if (qToken) return qToken;

  return null;
}

/**
 * True when the URL carries an OAuth / email-link / recovery return, no matter
 * where it lands. Supabase falls back to the project's Site URL (the site root)
 * when `/auth/callback` isn't in the allow-list, so a Google sign-in can arrive
 * at `/#access_token=…` instead of `/auth/callback`. Detecting it here lets
 * AuthCallback finish the sign-in rather than briefly showing the landing page.
 */
function isAuthRedirect(): boolean {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash || "";
  const search = window.location.search || "";
  return (
    /(?:access_token|refresh_token|provider_token|type=recovery|error_description|error_code)/.test(hash) ||
    /[?&](code|error_description|error_code)=/.test(search)
  );
}

const MainApp: React.FC = () => {
  const {
    user,
    language,
    activeTab,
    isLoadingAuth,
    showLandingPage,
    setShowLandingPage,
    isSubscriptionModalOpen,
    setIsSubscriptionModalOpen,
    isReceiptScanModalOpen,
    setIsReceiptScanModalOpen,
    business,
  } = useApp();
  const [showMobileAppModal, setShowMobileAppModal] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [publicToken, setPublicToken] = useState<string | null>(getPublicTokenFromUrl());
  const [path, setPath] = useState<string>(currentPath());

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarPreferenceLoaded, setSidebarPreferenceLoaded] = useState(false);


  useEffect(() => {
    const handleHashOrPop = () => {
      setPublicToken(getPublicTokenFromUrl());
      setPath(currentPath());
    };
    window.addEventListener("popstate", handleHashOrPop);
    window.addEventListener("hashchange", handleHashOrPop);
    return () => {
      window.removeEventListener("popstate", handleHashOrPop);
      window.removeEventListener("hashchange", handleHashOrPop);
    };
  }, []);


// Restore the user's sidebar preference when the app loads.
useEffect(() => {
  try {
    const saved = localStorage.getItem("raqimo-sidebar-collapsed");

    if (saved === "true" || saved === "false") {
      setSidebarCollapsed(saved === "true");
    }
  } catch {
    // localStorage may be unavailable.
  } finally {
    setSidebarPreferenceLoaded(true);
  }
}, []);

// Save the preference whenever the sidebar changes.
useEffect(() => {
  if (!sidebarPreferenceLoaded) return;

  try {
    localStorage.setItem(
      "raqimo-sidebar-collapsed",
      String(sidebarCollapsed)
    );
  } catch {
    // Ignore storage errors without breaking navigation.
  }
}, [sidebarCollapsed, sidebarPreferenceLoaded]);


  // Back from Paymob checkout (PAYMOB_REDIRECT_URL …?billing=done): show the
  // plans screen, which reads the subscription the webhook just updated.
  useEffect(() => {
    if (!user) return;
    const q = new URLSearchParams(window.location.search);
    if (!q.has("billing")) return;
    q.delete("billing");
    window.history.replaceState({}, "", `${window.location.pathname}${q.toString() ? `?${q}` : ""}`);
    setIsSubscriptionModalOpen(true);
  }, [user?.id]);

  const isAuthPath = path.startsWith("/auth");
  const isCallback = path.startsWith("/auth/callback");

  // 0. OAuth / email-link return — complete the session, then route home. Also
  //    catches redirects that land on the site root (when /auth/callback isn't
  //    allow-listed in Supabase) so the first Google sign-in never flashes the
  //    landing page before signing in.
  if (isCallback || isAuthRedirect()) {
    return <AuthCallback />;
  }

  // 1. If public invoice link is requested
  if (publicToken) {
    return (
      <PublicInvoiceView
        token={publicToken}
        onBackToApp={() => {
          setPublicToken(null);
          window.history.pushState({}, "", "/");
        }}
      />
    );
  }

  // 2. Show loading spinner during initial session lookup
  if (isLoadingAuth) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white font-mono">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-white/65">{language === "ar" ? "جارٍ فتح رقيمو…" : "Opening Raqimo…"}</p>
        </div>
      </div>
    );
  }

  // 2b. Marketing routes (/, /en, /ar and their sub-pages) are served as static,
  //     crawlable HTML in production. If we ever land on one inside the SPA
  //     (only via client-side navigation), hand off to the static site.
  if (
    import.meta.env.PROD &&
    (path === "/" || path === "/en" || path === "/ar" ||
      path.startsWith("/en/") || path.startsWith("/ar/"))
  ) {
    if (typeof window !== "undefined") {
      window.location.replace(path === "/" ? "/en" : path);
    }
    return null;
  }

  // 3. Dedicated auth experience at /auth (sign in / sign up / reset). Rendered
  //    even mid password-recovery (a verified OTP briefly signs the user in
  //    before they set a new password), so it is not gated on `!user`.
  if (isAuthPath) {
    const mode = new URLSearchParams(window.location.search).get("mode");
    return <AuthScreen initialMode={mode === "signup" ? "signup" : "signin"} />;
  }

  // 4. Marketing landing page — dev only. In production the crawlable static
  //    site at /en owns "/", so this in-app landing renders only under `vite dev`.
  if (!import.meta.env.PROD && path === "/" && showLandingPage && !user) {
    return <LandingPage onExploreDemo={() => setShowLandingPage(false)} />;
  }

  // 5. Route guard: no session and not in the demo → force the auth screen
  //    instead of leaking the (empty) dashboard shell.
  if (!user) {
    return <AuthScreen initialMode="signin" />;
  }

  // 4. Authenticated / Live SaaS Dashboard Layout
  return (
    <div className="rq-app min-h-screen text-[#F0F0F0] flex font-sans selection:bg-emerald-500/30 selection:text-emerald-200 antialiased overflow-x-hidden">
      {/* Desktop Sidebar (hidden on < lg) — fixed full-height so it always fills
          the screen edge regardless of scroll / content length. */}
        <div
         className={`hidden lg:block fixed inset-y-0 start-0 z-40 transition-[width] duration-300 ease-in-out ${
          sidebarCollapsed ? "w-[72px]" : "w-[260px]"
     }`}
     >
     <Sidebar
       onOpenMobileApp={() => setShowMobileAppModal(true)}
       onOpenLanding={() => setShowLandingPage(true)}
       isCollapsed={sidebarCollapsed}
       onToggleCollapsed={() => {
        setSidebarCollapsed((previous) => !previous);
      }}
  />
</div>


      {/* Mobile Drawer Navigation (< lg) */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            onClick={() => setMobileNavOpen(false)}
            className="rq-overlay fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Sliding Sidebar */}
          <div className="rq-slide-panel rq-glass-side relative z-10 w-[280px] h-full flex flex-col shadow-2xl border-e border-white/10">
            <div className="absolute top-4 right-4 rtl:left-4 rtl:right-auto z-20">
              <button
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-full text-white/60 hover:text-white bg-white/5 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <Sidebar
              onOpenMobileApp={() => {
                setShowMobileAppModal(true);
                setMobileNavOpen(false);
              }}
              onOpenLanding={() => {
                setShowLandingPage(true);
                setMobileNavOpen(false);
              }}
              onCloseMobileNav={() => setMobileNavOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Content Area (offset by the fixed sidebar on desktop) */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-300 ease-in-out ${
          sidebarCollapsed ? "lg:ps-[72px]" : "lg:ps-[260px]"
     }`}
     >
        <Header
          onOpenFlutterArch={() => setShowMobileAppModal(true)}
          onOpenLanding={() => setShowLandingPage(true)}
          onToggleMobileMenu={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="max-w-[1600px] mx-auto">
            <Suspense fallback={<ScreenFallback />}>
            {activeTab === "ai" ? (
              <div className="max-w-4xl mx-auto h-[82vh]">
                <AiAccountantTab />
              </div>
            ) : (
              <div className="grid grid-cols-12 gap-6 items-start">
                {/* Primary Content View */}
                <PageTransition id={activeTab} className="col-span-12 xl:col-span-8 space-y-6">
                  {activeTab === "dashboard" && <DashboardTab />}
                  {activeTab === "invoices" && <InvoicesTab mode="invoices" />}
                  {activeTab === "expenses" && <InvoicesTab mode="expenses" />}
                  {activeTab === "create" && <CreateInvoiceTab />}
                  {activeTab === "insights" && <InsightsTab />}
                  {activeTab === "customers" && <CustomersTab />}
                  {activeTab === "crm" && <CrmPage customers={[]} />}
                  {activeTab === "tasks" && <TasksPage tasks={[]} />}
                  {activeTab === "products" && <ProductsTab />}
                  {activeTab === "notifications" && <NotificationsTab />}
                  {activeTab === "settings" && <SettingsTab />}
                </PageTransition>

                {/* Right Column: Live AI Copilot Panel */}
                <div className="col-span-12 xl:col-span-4 sticky top-6 hidden xl:block h-[calc(100vh-140px)]">
                  <AiCopilotPanel />
                </div>
              </div>
            )}
            </Suspense>
          </div>
        </main>
      </div>

      {/* Global Modals */}
      <Suspense fallback={null}>
      <QuickActionModal />
      <ShareInvoiceModal />
      <InvoiceDetailDrawer />
      <MobileAppModal
        isOpen={showMobileAppModal}
        onClose={() => setShowMobileAppModal(false)}
      />
      <SubscriptionModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
      />
      <ReceiptScanModal
        isOpen={isReceiptScanModalOpen}
        onClose={() => setIsReceiptScanModalOpen(false)}
      />
      </Suspense>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <Suspense fallback={<div className="min-h-screen bg-[#050505]"><ScreenFallback /></div>}>
        <MainApp />
      </Suspense>
      <Analytics />
      <SpeedInsights />
    </AppProvider>
  );
}
