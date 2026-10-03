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

  return (
    <aside className="w-[260px] bg-[#0A0A0A] border-r rtl:border-r-0 rtl:border-l border-white/5 flex flex-col p-6 shrink-0 h-screen sticky top-0 select-none">
      {/* Brand Logo Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2.5">
          {/* Raqimo brand mark — one shared source (matches the mobile app icon). */}
          <RaqimoLogo className="w-9 h-9" />
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white font-mono">
              RAQIMO
            </h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isSupabaseOnline ? "bg-emerald-400" : "bg-amber-400"}`} aria-hidden="true" />
              <span className={`text-[10px] font-mono font-bold uppercase ${isSupabaseOnline ? "text-emerald-400" : "text-amber-400"}`}>
                {isSupabaseOnline ? (isAr ? "محدّث" : "Up to date") : (isAr ? "غير متصل" : "Offline")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Nav Menu */}
      <div className="space-y-6 flex-1 overflow-y-auto no-scrollbar">
        <div className="space-y-1.5">
          <p className="text-[10px] text-white/60 uppercase tracking-widest font-semibold ml-2 rtl:mr-2 mb-2 font-mono">
            {isAr ? "إدارة الأعمال" : "Management"}
          </p>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all text-xs font-medium text-left rtl:text-right group ${
                  isActive
                    ? "bg-brand/10 text-white border border-brand/25 shadow-sm"
                    : "text-white/60 hover:text-white hover:bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center gap-3">
                  {isActive ? (
                    <div className="w-1.5 h-4 bg-brand-gradient rounded-full" />
                  ) : (
                    <Icon className="w-4 h-4 text-white/60 group-hover:text-white/60 transition-colors" />
                  )}
                  <span className={isActive ? "font-semibold text-white" : ""}>
                    {item.label}
                  </span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold font-mono ${
                      item.id === "ai"
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : item.id === "notifications"
                        ? "bg-emerald-500 text-black font-extrabold"
                        : "bg-white/10 text-white/60"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Mobile App & SaaS Navigation */}
        <div className="pt-2 border-t border-white/5 space-y-1 font-mono">
          <p className="text-[10px] text-white/60 uppercase tracking-widest font-semibold ml-2 rtl:mr-2 mb-1">
            {isAr ? "المزيد" : "More"}
          </p>
          <button
            onClick={() => {
              onOpenMobileApp();
              if (onCloseMobileNav) onCloseMobileNav();
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl text-white/65 hover:text-emerald-400 hover:bg-emerald-500/5 transition-colors text-xs font-medium group"
          >
            <div className="flex items-center gap-3">
              <Smartphone className="w-4 h-4 text-emerald-500/60 group-hover:text-emerald-400 transition-colors" />
              <span>{isAr ? "تطبيق الموبايل" : "Mobile App"}</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
              iOS / Android
            </span>
          </button>
          {onOpenLanding && (
            <button
              onClick={() => {
                onOpenLanding();
                if (onCloseMobileNav) onCloseMobileNav();
              }}
              className="w-full flex items-center gap-3 p-3 rounded-xl text-white/60 hover:text-white hover:bg-white/[0.02] transition-colors text-xs font-medium"
            >
              <Sparkles className="w-4 h-4 text-white/60" />
              <span>{isAr ? "موقع رقيمو" : "Raqimo website"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Subscription Tier & User Footer Card */}
      <div className="mt-auto pt-4 border-t border-white/5 space-y-3 font-mono">
        {/* Plan + this month's invoice allowance (real, from /invoices/quota) */}
        <button
          onClick={() => setIsSubscriptionModalOpen(true)}
          className="w-full text-start bg-emerald-500/5 p-3.5 rounded-2xl border border-emerald-500/30 hover:border-emerald-500/60 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {isAr ? `باقة ${planName(quota?.plan)}` : `${planName(quota?.plan)} plan`}
            </span>
            <span className="text-[10px] text-emerald-400 group-hover:text-emerald-300 font-bold flex items-center gap-1">
              <CreditCard className="w-3 h-3" aria-hidden="true" />
              {quota?.limit != null ? (isAr ? "ترقية" : "Upgrade") : isAr ? "الباقات" : "Plans"}
            </span>
          </div>
          {quota && quota.limit != null ? (
            <>
              <p className="text-[10px] text-white/65 mt-1 font-sans">
                {isAr ? `${quota.used} من ${quota.limit} فواتير هذا الشهر` : `${quota.used} of ${quota.limit} invoices this month`}
              </p>
              <div className="h-1 mt-2 rounded-full bg-white/10 overflow-hidden">
                <div className={`h-full rounded-full ${quota.used >= quota.limit ? "bg-rose-500" : quota.used >= quota.limit * 0.8 ? "bg-amber-400" : "bg-emerald-500"}`}
                  style={{ width: `${Math.min(100, Math.round((quota.used / quota.limit) * 100))}%` }} />
              </div>
            </>
          ) : quota ? (
            <p className="text-[10px] text-white/65 mt-1 font-sans">{isAr ? "فواتير بلا حد" : "Unlimited invoices"}</p>
          ) : null}
        </button>

        {/* User Account / Sign In / Sign Out Row */}
        <div className="flex items-center justify-between text-xs text-white/65 px-1">
          <div
            onClick={() => {
              if (user) {
                setActiveTab("settings");
              } else {
                navigate("/auth");
              }
            }}
            className="truncate max-w-[150px] cursor-pointer hover:text-white transition-colors"
          >
            <span className="text-[11px] text-white/80 block truncate">
              {user?.email || business.ownerName || (isAr ? "الحساب" : "Account")}
            </span>
          </div>
          {user ? (
            <button
              onClick={() => setConfirmSignOut(true)}
              title={isAr ? "تسجيل الخروج" : "Sign Out"}
              aria-label={isAr ? "تسجيل الخروج" : "Sign Out"}
              className="p-1.5 rounded-lg hover:bg-rose-500/10 hover:text-rose-400 text-white/60 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => navigate("/auth")}
              className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold"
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
