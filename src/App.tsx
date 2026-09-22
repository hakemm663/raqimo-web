import React, { useState, useEffect } from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { AppProvider, useApp } from "./context/AppContext";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { AiCopilotPanel } from "./components/AiCopilotPanel";
import { LandingPage } from "./components/LandingPage";
import { PublicInvoiceView } from "./components/PublicInvoiceView";
import { DashboardTab } from "./components/tabs/DashboardTab";
import { InvoicesTab } from "./components/tabs/InvoicesTab";
import { CreateInvoiceTab } from "./components/tabs/CreateInvoiceTab";
import { InsightsTab } from "./components/tabs/InsightsTab";
import { CustomersTab } from "./components/tabs/CustomersTab";
import { ProductsTab } from "./components/tabs/ProductsTab";
import { AiAccountantTab } from "./components/tabs/AiAccountantTab";
import { NotificationsTab } from "./components/tabs/NotificationsTab";
import { SettingsTab } from "./components/tabs/SettingsTab";
import { QuickActionModal } from "./components/QuickActionModal";
import { ShareInvoiceModal } from "./components/modals/ShareInvoiceModal";
import { PublicInvoiceModal } from "./components/modals/PublicInvoiceModal";
import { MobileAppModal } from "./components/modals/MobileAppModal";
import { AuthScreen } from "./components/auth/AuthScreen";
import { AuthCallback } from "./components/auth/AuthCallback";
import { SubscriptionModal } from "./components/modals/SubscriptionModal";
import { ReceiptScanModal } from "./components/modals/ReceiptScanModal";
import { PaymobCheckoutModal } from "./components/modals/PaymobCheckoutModal";
import { currentPath } from "./lib/navigation";
import { X } from "lucide-react";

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

const MainApp: React.FC = () => {
  const {
    user,
    activeTab,
    isLoadingAuth,
    demoMode,
    showLandingPage,
    setShowLandingPage,
    isSubscriptionModalOpen,
    setIsSubscriptionModalOpen,
    isReceiptScanModalOpen,
    setIsReceiptScanModalOpen,
    isPaymobModalOpen,
    setIsPaymobModalOpen,
    business,
  } = useApp();
  const [showMobileAppModal, setShowMobileAppModal] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [publicToken, setPublicToken] = useState<string | null>(getPublicTokenFromUrl());
  const [path, setPath] = useState<string>(currentPath());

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

  const isAuthPath = path.startsWith("/auth");
  const isCallback = path.startsWith("/auth/callback");

  // 0. OAuth / email-link return — complete the session, then route home.
  if (isCallback) {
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
          <p className="text-xs text-white/50">Initializing Raqimo SaaS Workspace...</p>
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
  if (!import.meta.env.PROD && path === "/" && showLandingPage && !user && !demoMode) {
    return <LandingPage onExploreDemo={() => setShowLandingPage(false)} />;
  }

  // 5. Route guard: no session and not in the demo → force the auth screen
  //    instead of leaking the (empty) dashboard shell.
  if (!user && !demoMode) {
    return <AuthScreen initialMode="signin" />;
  }

  // 4. Authenticated / Live SaaS Dashboard Layout
  return (
    <div className="min-h-screen bg-[#050505] text-[#F0F0F0] flex font-sans selection:bg-emerald-500/30 selection:text-emerald-200 antialiased overflow-x-hidden">
      {/* Desktop Sidebar (hidden on < lg) */}
      <div className="hidden lg:block shrink-0">
        <Sidebar
          onOpenMobileApp={() => setShowMobileAppModal(true)}
          onOpenLanding={() => setShowLandingPage(true)}
        />
      </div>

      {/* Mobile Drawer Navigation (< lg) */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-black/80"
          />

          {/* Sliding Sidebar */}
          <div className="relative z-10 w-[280px] bg-[#0A0A0A] h-full flex flex-col shadow-2xl border-r border-white/10">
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

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          onOpenFlutterArch={() => setShowMobileAppModal(true)}
          onOpenLanding={() => setShowLandingPage(true)}
          onToggleMobileMenu={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto no-scrollbar">
          <div className="max-w-[1600px] mx-auto">
            {activeTab === "ai" ? (
              <div className="max-w-4xl mx-auto h-[82vh]">
                <AiAccountantTab />
              </div>
            ) : (
              <div className="grid grid-cols-12 gap-6 items-start">
                {/* Primary Content View */}
                <div className="col-span-12 xl:col-span-8 space-y-6">
                  {activeTab === "dashboard" && <DashboardTab />}
                  {activeTab === "invoices" && <InvoicesTab mode="invoices" />}
                  {activeTab === "expenses" && <InvoicesTab mode="expenses" />}
                  {activeTab === "create" && <CreateInvoiceTab />}
                  {activeTab === "insights" && <InsightsTab />}
                  {activeTab === "customers" && <CustomersTab />}
                  {activeTab === "products" && <ProductsTab />}
                  {activeTab === "notifications" && <NotificationsTab />}
                  {activeTab === "settings" && <SettingsTab />}
                </div>

                {/* Right Column: Live AI Copilot Panel */}
                <div className="col-span-12 xl:col-span-4 sticky top-6 hidden xl:block h-[calc(100vh-140px)]">
                  <AiCopilotPanel />
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Global Modals */}
      <QuickActionModal />
      <ShareInvoiceModal />
      <PublicInvoiceModal />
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
      <PaymobCheckoutModal
        isOpen={isPaymobModalOpen}
        onClose={() => setIsPaymobModalOpen(false)}
        tier={business.subscriptionTier === "business" ? "business" : "pro"}
        billingCycle="monthly"
      />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainApp />
      <Analytics />
      <SpeedInsights />
    </AppProvider>
  );
}
