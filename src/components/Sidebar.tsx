import React, { useEffect, useState } from "react";
import { raqimoApi } from "../lib/api";
import { InvoiceQuota } from "../types";
import { useApp, NavTab } from "../context/AppContext";
import { navigate } from "../lib/navigation";
import { RaqimoLogo } from "./RaqimoLogo";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  LayoutDashboard,
  FileText,
  Users,
  Sparkles,
  PlusCircle,
  Smartphone,
  Building2,
  LogOut,
  Settings,
  Bell,
  CreditCard,
  Wallet,
  Package,
  BarChart3,
  HelpCircle,
} from "lucide-react";

export const Sidebar: React.FC<{
  onOpenMobileApp: () => void;
  onOpenLanding?: () => void;
  onCloseMobileNav?: () => void;
}> = ({ onOpenMobileApp, onOpenLanding, onCloseMobileNav }) => {
  const {
    activeTab,
    setActiveTab,
    language,
    invoices,
    business,
    user,
    signOut,
    dataVersion,
    isSupabaseOnline,
    unreadNotificationsCount,
    setIsSubscriptionModalOpen,
  } = useApp();
  const isAr = language === "ar";
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  // The real plan + this month's invoice allowance, from the backend.
  const [quota, setQuota] = useState<InvoiceQuota | null>(null);
  useEffect(() => {
    if (!user) return;
    raqimoApi.getInvoiceQuota().then((r) => { if (r.success && r.data) setQuota(r.data as InvoiceQuota); });
  }, [user?.id, dataVersion]);
  const planName = (p?: string) =>
    p === "business" ? (isAr ? "أعمال" : "Business") : p === "pro" ? (isAr ? "برو" : "Pro") : isAr ? "مجاني" : "Free";

  const navItems = [
    {
      id: "dashboard" as NavTab,
      label: isAr ? "الرئيسية" : "Home",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: "invoices" as NavTab,
      label: isAr ? "الفواتير" : "Invoices",
      icon: FileText,
      badge: invoices.length > 0 ? invoices.length : null,
    },
    {
      id: "expenses" as NavTab,
      label: isAr ? "المصروفات" : "Expenses",
      icon: Wallet,
      badge: null,
    },
    {
      id: "create" as NavTab,
      label: isAr ? "فاتورة جديدة" : "New invoice",
      icon: PlusCircle,
      badge: null,
    },
    {
      id: "customers" as NavTab,
      label: isAr ? "العملاء" : "Customers",
      icon: Users,
      badge: null,
    },
    {
      id: "products" as NavTab,
      label: isAr ? "المنتجات والخدمات" : "Products & services",
      icon: Package,
      badge: null,
    },
    {
      id: "insights" as NavTab,
      label: isAr ? "التقارير" : "Reports",
      icon: BarChart3,
      badge: null,
    },
    {
      id: "ai" as NavTab,
      label: isAr ? "رقيمو AI" : "Raqimo AI",
      icon: Sparkles,
      badge: null,
    },
    {
      id: "notifications" as NavTab,
      label: isAr ? "الإشعارات" : "Notifications",
      icon: Bell,
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : null,
    },
    {
      id: "settings" as NavTab,
      label: isAr ? "الإعدادات" : "Settings",
      icon: Settings,
      badge: null,
    },
  ];

  const handleNavClick = (tab: NavTab) => {
    setActiveTab(tab);
    if (onCloseMobileNav) onCloseMobileNav();
  };

  const navGroups: { label: string; ids: NavTab[] }[] = [
    { label: isAr ? "نظرة عامة" : "Overview", ids: ["dashboard"] },
    { label: isAr ? "الأعمال" : "Business", ids: ["invoices", "create", "expenses", "customers", "products"] },
    { label: isAr ? "التحليلات" : "Insights", ids: ["insights", "ai"] },
    { label: isAr ? "الحساب" : "Account", ids: ["notifications", "settings"] },
  ];
  const itemsById = new Map(navItems.map((item) => [item.id, item]));

  const ownerFirstName =
    (isAr ? business.ownerNameAr || business.ownerName : business.ownerName)?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "";

  const sectionLabelCls = "text-xs text-white/45 font-medium px-3 mb-2";

  return (
    <aside className="w-[272px] bg-surface-sunken border-e border-line flex flex-col shrink-0 h-full select-none relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -start-24 w-80 h-80 rounded-full blur-3xl opacity-50"
        style={{ background: "radial-gradient(circle, rgba(38,128,235,0.22), transparent 65%)" }}
      />

      {/* Brand */}
      <div className="relative px-5 pt-6 pb-5 border-b border-line">
        <div className="flex items-center gap-3">
          <RaqimoLogo className="w-10 h-10" />
          <div className="min-w-0">
            <p className="text-base font-extrabold tracking-wide text-brand-gradient leading-tight">RAQIMO</p>
            <p className="text-xs text-white/50 mt-0.5 truncate">
              {isAr ? "عملك، بوضوح." : "Your Business, Clearly."}
            </p>
          </div>
        </div>
      </div>

      {/* Welcome */}
      <div className="relative px-5 py-5 border-b border-line">
        <p className="text-xl font-bold leading-tight text-balance">
          {isAr ? "مرحبًا بعودتك" : "Welcome back"}
          {ownerFirstName ? (
            <>
              {isAr ? "، " : ", "}
              <span className="text-white">{ownerFirstName}</span>
            </>
          ) : null}
        </p>
        <div className="flex items-center gap-1.5 mt-2">
          <span className={`w-1.5 h-1.5 rounded-full ${isSupabaseOnline ? "bg-emerald-400" : "bg-amber-400"}`} aria-hidden="true" />
          <span className={`text-xs ${isSupabaseOnline ? "text-white/55" : "text-amber-400"}`}>
            {isSupabaseOnline ? (isAr ? "كل شيء محدّث" : "Everything is up to date") : (isAr ? "غير متصل" : "Offline")}
          </span>
        </div>
      </div>

      {/* Nav */}
      <nav aria-label={isAr ? "التنقل الرئيسي" : "Main navigation"} className="relative flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className={sectionLabelCls}>{group.label}</p>
            <ul className="space-y-0.5">
              {group.ids.map((id) => {
                const item = itemsById.get(id);
                if (!item) return null;
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={`relative w-full flex items-center justify-between gap-2 h-11 px-3 rounded-xl text-sm text-start transition-colors group ${
                        isActive
                          ? "nav-active text-white font-semibold"
                          : "text-white/60 hover:text-white hover:bg-white/[0.04]"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 transition-colors ${isActive ? "text-white" : "text-white/50 group-hover:text-white/80"}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>

                      {item.badge ? (
                        <span
                          className={`min-w-6 h-6 px-1.5 rounded-lg text-xs font-semibold flex items-center justify-center tabular-nums ${
                            item.id === "notifications"
                              ? "bg-brand-blue/20 text-brand-blue border border-brand-blue/30"
                              : "bg-white/[0.06] text-white/70 border border-line"
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : isActive ? (
                        <span className="w-0.5 h-4 rounded-full bg-white/90" aria-hidden="true" />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        <div>
          <p className={sectionLabelCls}>{isAr ? "المزيد" : "More"}</p>
          <ul className="space-y-0.5">
            <li>
              <button
                onClick={() => {
                  onOpenMobileApp();
                  if (onCloseMobileNav) onCloseMobileNav();
                }}
                className="w-full flex items-center justify-between gap-2 h-11 px-3 rounded-xl text-sm text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors group"
              >
                <span className="flex items-center gap-3">
                  <Smartphone className="w-[18px] h-[18px] text-white/50 group-hover:text-white/80 transition-colors" aria-hidden="true" />
                  <span>{isAr ? "تطبيق الموبايل" : "Mobile app"}</span>
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                  iOS · Android
                </span>
              </button>
            </li>
            <li>
              <a
                href="https://app.raqmio.com/en/help"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => { if (onCloseMobileNav) onCloseMobileNav(); }}
                className="w-full flex items-center gap-3 h-11 px-3 rounded-xl text-sm text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors group"
              >
                <HelpCircle className="w-[18px] h-[18px] text-white/50 group-hover:text-white/80 transition-colors" aria-hidden="true" />
                <span>{isAr ? "المساعدة والأسئلة الشائعة" : "Help & FAQ"}</span>
              </a>
            </li>
          </ul>
        </div>
      </nav>

      {/* Plan & account */}
      <div className="relative mt-auto p-4 border-t border-line space-y-3">
        {/* Plan + this month's invoice allowance (real, from /invoices/quota) */}
        <button
          onClick={() => setIsSubscriptionModalOpen(true)}
          className="w-full text-start glass-card p-3.5 rounded-2xl hover:border-brand-blue/40 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">
              {isAr ? `باقة ${planName(quota?.plan)}` : `${planName(quota?.plan)} plan`}
            </span>
            <span className="text-xs text-brand-blue group-hover:text-brand-teal font-semibold flex items-center gap-1 transition-colors">
              <CreditCard className="w-3 h-3" aria-hidden="true" />
              {quota?.limit != null ? (isAr ? "ترقية" : "Upgrade") : isAr ? "الباقات" : "Plans"}
            </span>
          </div>
          {quota && quota.limit != null ? (
            <>
              <p className="text-xs text-white/60 mt-1 tabular-nums">
                {isAr ? `${quota.used} من ${quota.limit} فواتير هذا الشهر` : `${quota.used} of ${quota.limit} invoices this month`}
              </p>
              <div className="h-1.5 mt-2.5 rounded-full bg-white/10 overflow-hidden">
                <div className={`h-full rounded-full ${quota.used >= quota.limit ? "bg-rose-500" : quota.used >= quota.limit * 0.8 ? "bg-amber-400" : "bg-emerald-500"}`}
                  style={{ width: `${Math.min(100, Math.round((quota.used / quota.limit) * 100))}%` }} />
              </div>
            </>
          ) : quota ? (
            <p className="text-xs text-white/60 mt-1">{isAr ? "فواتير بلا حد" : "Unlimited invoices"}</p>
          ) : null}
        </button>

        {/* User Account / Sign In / Sign Out Row */}
        <div className="flex items-center justify-between gap-2 text-white/65">
          <button
            onClick={() => {
              if (user) {
                handleNavClick("settings");
              } else {
                navigate("/auth");
              }
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 p-1.5 -m-1.5 rounded-xl hover:bg-white/[0.04] transition-colors text-start"
          >
            <span className="w-8 h-8 shrink-0 rounded-full bg-brand-gradient flex items-center justify-center text-xs font-bold text-white" aria-hidden="true">
              {(business.ownerName || user?.email || "R").charAt(0).toUpperCase()}
            </span>
            <span className="text-sm text-white/80 truncate">
              {user?.email || business.ownerName || (isAr ? "الحساب" : "Account")}
            </span>
          </button>
          {user ? (
            <button
              onClick={() => setConfirmSignOut(true)}
              title={isAr ? "تسجيل الخروج" : "Sign Out"}
              aria-label={isAr ? "تسجيل الخروج" : "Sign Out"}
              className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center hover:bg-rose-500/10 hover:text-rose-400 text-white/55 transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              onClick={() => navigate("/auth")}
              className="text-xs text-brand-blue hover:text-brand-teal font-semibold transition-colors"
            >
              {isAr ? "دخول" : "Sign In"}
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmSignOut}
        title={isAr ? "تسجيل الخروج؟" : "Sign out?"}
        message={isAr ? "ستحتاج إلى تسجيل الدخول مرة أخرى للوصول إلى عملك." : "You'll need to sign in again to get back to your work."}
        confirmLabel={isAr ? "تسجيل الخروج" : "Sign out"}
        cancelLabel={isAr ? "إلغاء" : "Cancel"}
        onConfirm={() => { setConfirmSignOut(false); if (onCloseMobileNav) onCloseMobileNav(); signOut(); }}
        onCancel={() => setConfirmSignOut(false)}
      />
    </aside>
  );
};
