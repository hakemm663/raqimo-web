import React, { useState, useEffect, lazy, Suspense } from "react";
import { ConfirmHost } from "./components/ConfirmHost";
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
import { CookieConsent, useConsent } from "./components/CookieConsent";
import { captureSignupIntent } from "./features/billing/signupIntent";

// Screens load on demand so the first paint only downloads what it needs.
const PublicTrackingPage = lazy(() => import("./os/v2/pages/PublicTrackingPage").then((m) => ({ default: m.PublicTrackingPage })));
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
const FirstPasswordScreen = lazy(() => import("./components/auth/FirstPasswordScreen").then((m) => ({ default: m.FirstPasswordScreen })));
const AuthCallback = lazy(() => import("./components/auth/AuthCallback").then((m) => ({ default: m.AuthCallback })));
/** Where App.tsx leaves Paymob's return parameters for the subscription page. */
const BILLING_RETURN_KEY = "raqimo.billing.return";
// A sign-up link that names a plan/add-on (`/auth?mode=signup&plan=pro&addon=social_setup`):
// remember it before any redirect so the plans page can pre-select it later.
if (typeof window !== "undefined") captureSignupIntent();
const ReceiptScanModal = lazy(() => import("./components/modals/ReceiptScanModal").then((m) => ({ default: m.ReceiptScanModal })));
const MobileAppModal = lazy(() => import("./components/modals/MobileAppModal").then((m) => ({ default: m.MobileAppModal })));
const OsApp = lazy(() => import("./os/OsApp").then((m) => ({ default: m.OsApp })));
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


  // Back from Paymob checkout (PAYMOB_REDIRECT_URL …?billing=done, plus the
  // parameters Paymob appends): keep them for the subscription page, which
  // asks our server — never the URL — whether the payment was confirmed.
  useEffect(() => {
    if (!user) return;
    const q = new URLSearchParams(window.location.search);
    if (!q.has("billing") && !q.has("merchant_order_id")) return;
    const keep: Record<string, string> = { at: String(Date.now()) };
    for (const k of ["merchant_order_id", "success", "pending", "id"]) { const v = q.get(k); if (v) keep[k] = v; }
    try { sessionStorage.setItem(BILLING_RETURN_KEY, JSON.stringify(keep)); } catch { /* ignore */ }
    window.history.replaceState({}, "", "/app/settings-plan");
    window.dispatchEvent(new PopStateEvent("popstate"));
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

  // 0. Customer delivery tracking link (/t/:token) — no sign-in.
  const trackMatch = typeof window !== "undefined" ? window.location.pathname.match(/^\/t\/([A-Za-z0-9]{24,64})\/?$/) : null;
  if (trackMatch) {
    return <PublicTrackingPage token={trackMatch[1]} />;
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

  // 2b. Marketing routes (/, /en, /ar and their sub-pages) are the static,
  //     crawlable site — never rendered by the React app. If the SPA lands on
  //     one (client-side navigation), hand off to the static page once.
  if (path === "/" || path === "/en" || path === "/ar" || path.startsWith("/en/") || path.startsWith("/ar/")) {
    const target = path === "/" ? "/en" : path;
    const guardKey = `rq_site_handoff:${target}`;
    let looped = false;
    try {
      looped = sessionStorage.getItem(guardKey) === "1";
      if (!looped) sessionStorage.setItem(guardKey, "1");
      window.setTimeout(() => sessionStorage.removeItem(guardKey), 4000);
    } catch {
      // ignore
    }
    if (!looped) {
      window.location.replace(target);
      return null;
    }
    return (
      <div className="min-h-screen bg-[#050505] text-white/70 flex items-center justify-center p-6 text-center text-sm">
        The Raqimo website is served as static pages. Restart the dev server (npm run dev) to load it.
      </div>
    );
  }

  // 3. Dedicated auth experience at /auth (sign in / sign up / reset). Rendered
  //    even mid password-recovery (a verified OTP briefly signs the user in
  //    before they set a new password), so it is not gated on `!user`.
  if (isAuthPath) {
    const mode = new URLSearchParams(window.location.search).get("mode");
    return <AuthScreen initialMode={mode === "signup" ? "signup" : "signin"} />;
  }

  // 5. Route guard: no session and not in the demo → force the auth screen
  //    instead of leaking the (empty) dashboard shell.
  if (!user) {
    return <AuthScreen initialMode="signin" />;
  }

  // 5b. Employees created by their employer must replace the temporary password.
  if (user.user_metadata?.must_change_password === true) {
    return (
      <Suspense fallback={<ScreenFallback />}>
        <FirstPasswordScreen />
      </Suspense>
    );
  }

  // 6. Authenticated workspace — Raqimo v2 Business OS shell.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <OsApp />
    </Suspense>
  );
};

/** Anonymous analytics load only after the visitor chose "Accept all". */
function ConsentedAnalytics() {
  const consent = useConsent();
  if (!consent?.analytics) return null;
  return (<><Analytics /><SpeedInsights /></>);
}

export default function App() {
  return (
    <AppProvider>
      <Suspense fallback={<div className="min-h-screen bg-[#050505]"><ScreenFallback /></div>}>
        <MainApp />
      </Suspense>
      <CookieConsent />
      <ConsentedAnalytics />
      <ConfirmHost />
    </AppProvider>
  );
}
