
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
  ContactRound,
  ClipboardCheck,
  Sparkles,
  PlusCircle,
  Smartphone,
  LogOut,
  Settings,
  Bell,
  CreditCard,
  Wallet,
  Package,
  BarChart3,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  ChevronLeft,
  Crown,
} from "lucide-react";

interface SidebarProps {
  onOpenMobileApp: () => void;
  onOpenLanding?: () => void;
  onCloseMobileNav?: () => void;
  isCollapsed?: boolean;
  onToggleCollapsed?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onOpenMobileApp,
  onOpenLanding,
  onCloseMobileNav,
  isCollapsed = false,
  onToggleCollapsed,
}) => {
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
  const [quota, setQuota] = useState<InvoiceQuota | null>(null);

  useEffect(() => {
    if (!user) {
      setQuota(null);
      return;
    }

    let cancelled = false;

    raqimoApi
      .getInvoiceQuota()
      .then((response) => {
        if (!cancelled && response.success && response.data) {
          setQuota(response.data as InvoiceQuota);
        }
      })
      .catch(() => {
        // Keep the sidebar usable if quota information is unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, dataVersion]);

  const planName = (plan?: string) => {
    if (plan === "business") return isAr ? "أعمال" : "Business";
    if (plan === "pro") return isAr ? "برو" : "Pro";
    return isAr ? "مجاني" : "Free";
  };

  const sections: {
    title: string;
    items: {
      id: NavTab;
      label: string;
      icon: React.ElementType;
      badge?: number | null;
      highlight?: boolean;
    }[];
  }[] = [
    {
      title: isAr ? "مساحة العمل" : "WORKSPACE",
      items: [
        {
          id: "dashboard",
          label: isAr ? "الرئيسية" : "Dashboard",
          icon: LayoutDashboard,
        },
        {
          id: "invoices",
          label: isAr ? "الفواتير" : "Invoices",
          icon: FileText,
          badge: invoices.length || null,
        },
        {
          id: "expenses",
          label: isAr ? "المصروفات" : "Expenses",
          icon: Wallet,
        },
        {
          id: "create",
          label: isAr ? "فاتورة جديدة" : "New invoice",
          icon: PlusCircle,
          highlight: true,
        },
        {
          id: "customers",
          label: isAr ? "العملاء" : "Customers",
          icon: Users,
        },

        // TODO: Frontend-only for now.
        // Refactor CRM to use backend API endpoints once they are implemented.
        {
          id: "crm",
          label: "CRM",
          icon: ContactRound,
        },

        // TODO: Frontend-only for now.
        // Refactor Tasks to use backend API endpoints once they are implemented.
        {
          id: "tasks",
          label: isAr ? "المهام" : "Tasks",
          icon: ClipboardCheck,
        },
      ],
    },
    {
      title: isAr ? "إدارة الأعمال" : "BUSINESS",
      items: [
        {
          id: "products",
          label: isAr ? "المنتجات والخدمات" : "Products & Services",
          icon: Package,
        },
        {
          id: "insights",
          label: isAr ? "التقارير والتحليلات" : "Reports & Analytics",
          icon: BarChart3,
        },
        {
          id: "ai",
          label: isAr ? "رقيمو AI" : "Raqimo AI",
          icon: Sparkles,
        },
        {
          id: "notifications",
          label: isAr ? "الإشعارات" : "Notifications",
          icon: Bell,
          badge: unreadNotificationsCount || null,
        },
      ],
    },
    {
      title: isAr ? "التفضيلات" : "PREFERENCES",
      items: [
        {
          id: "settings",
          label: isAr ? "الإعدادات" : "Settings",
          icon: Settings,
        },
      ],
    },
  ];

  const handleNavClick = (tab: NavTab) => {
    setActiveTab(tab);
    onCloseMobileNav?.();
  };

  const percentage =
    quota?.limit && quota.limit > 0
      ? Math.min(100, Math.round((quota.used / quota.limit) * 100))
      : 0;

  const collapsed = isCollapsed;

  return (
    <aside
      dir={isAr ? "rtl" : "ltr"}
      className={`
        raqimo-sidebar relative flex h-full shrink-0 flex-col
        select-none overflow-hidden border-e
        bg-[#080A0D] text-white
        transition-[width] duration-300 ease-in-out
        ${collapsed ? "w-[72px]" : "w-[260px]"}
      `}
    >
      {/* Theme-specific overrides.
          The app theme is controlled by html[data-theme]. */}
      <style>{`
        :root[data-theme="light"] .raqimo-sidebar {
          background-color: #FFFFFF !important;
          color: #0B1220 !important;
          border-color: rgba(11, 18, 32, 0.09) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-divider {
          border-color: rgba(11, 18, 32, 0.09) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-muted {
          color: rgba(11, 18, 32, 0.48) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-hover:hover {
          color: #0B1220 !important;
          background-color: rgba(11, 18, 32, 0.045) !important;
          border-color: rgba(11, 18, 32, 0.07) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-inactive {
          color: rgba(11, 18, 32, 0.62) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-inactive-icon {
          color: rgba(11, 18, 32, 0.48) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-surface {
          background-color: rgba(11, 18, 32, 0.035) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-border {
          border-color: rgba(11, 18, 32, 0.10) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-account-text {
          color: rgba(11, 18, 32, 0.82) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-account-muted {
          color: rgba(11, 18, 32, 0.48) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar [aria-current="page"] .sidebar-active-text {
          color: #FFFFFF !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-avatar-initial {
          color: #FFFFFF !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-signout {
          color: rgba(11, 18, 32, 0.55) !important;
        }

        :root[data-theme="light"] .raqimo-sidebar .sidebar-signout:hover {
          color: #F43F5E !important;
          background-color: rgba(244, 63, 94, 0.08) !important;
        }
      `}</style>

      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 start-0 h-64 w-64 rounded-full bg-[#2680EB]/[0.055] blur-[100px]" />
        <div className="absolute bottom-20 end-0 h-52 w-52 rounded-full bg-[#10B981]/[0.035] blur-[100px]" />
      </div>

      {/* Brand */}
      <div
        className={`relative flex h-[82px] shrink-0 items-center border-b border-white/[0.06] sidebar-divider ${
          collapsed ? "justify-center px-2" : "justify-between px-5"
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick("dashboard")}
          title="Raqimo Dashboard"
          className="flex min-w-0 items-center gap-3 rounded-xl text-start"
        >
          <RaqimoLogo className="h-10 w-10 shrink-0" />

          {!collapsed && (
            <div className="min-w-0">
              <h1 className="bg-gradient-to-r from-[#2680EB] via-[#1FA6C9] to-[#10B981] bg-clip-text text-[17px] font-black tracking-[0.13em] text-transparent">
                RAQIMO
              </h1>

              <div className="mt-1 flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isSupabaseOnline ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />

                <span
                  className={`text-[9px] font-semibold tracking-wider ${
                    isSupabaseOnline
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }`}
                >
                  {isSupabaseOnline
                    ? isAr
                      ? "متصل"
                      : "SYSTEM ONLINE"
                    : isAr
                      ? "غير متصل"
                      : "OFFLINE"}
                </span>
              </div>
            </div>
          )}
        </button>

        {collapsed && (
          <span
            className={`absolute bottom-3 h-1.5 w-1.5 rounded-full ${
              isSupabaseOnline ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
        )}
      </div>

      {/* Desktop collapse control */}
      {onToggleCollapsed && (
        <div
          className={`relative flex shrink-0 px-3 pt-4 ${
            collapsed ? "justify-center" : "justify-end"
          }`}
        >
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={
              collapsed
                ? isAr
                  ? "توسيع القائمة"
                  : "Expand sidebar"
                : isAr
                  ? "طي القائمة"
                  : "Collapse sidebar"
            }
            title={
              collapsed
                ? isAr
                  ? "توسيع القائمة"
                  : "Expand sidebar"
                : isAr
                  ? "طي القائمة"
                  : "Collapse sidebar"
            }
            className="sidebar-muted sidebar-hover flex h-8 w-8 items-center justify-center rounded-lg text-white/40 transition-all hover:bg-white/[0.07] hover:text-white"
          >
            {collapsed ? (
              isAr ? (
                <ChevronLeft size={16} />
              ) : (
                <PanelLeftOpen size={16} />
              )
            ) : isAr ? (
              <ChevronRight size={16} />
            ) : (
              <PanelLeftClose size={16} />
            )}
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="relative flex-1 space-y-7 overflow-y-auto px-3 pb-5 pt-5 no-scrollbar">
        {sections.map((section) => (
          <div key={section.title} className="space-y-2">
            {!collapsed && (
              <div className="px-3 pb-1">
                <p className="sidebar-muted text-[9px] font-bold tracking-[0.18em] text-white/35">
                  {section.title}
                </p>
              </div>
            )}

            {collapsed && (
              <div className="sidebar-divider mx-auto mb-3 h-px w-7 bg-white/[0.09]" />
            )}

            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    title={collapsed ? item.label : undefined}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    className={`
                      group relative flex w-full items-center rounded-xl
                      transition-all duration-200
                      ${collapsed ? "h-11 justify-center px-0" : "min-h-[44px] gap-3 px-3"}
                      ${
                        isActive
                          ? "border border-[#2680EB]/25 bg-gradient-to-r from-[#2680EB]/20 via-[#1FA6C9]/10 to-[#10B981]/[0.08] text-white shadow-[0_4px_20px_rgba(38,128,235,0.06)]"
                          : "sidebar-inactive sidebar-hover border border-transparent text-white/55 hover:border-white/[0.06] hover:bg-white/[0.045] hover:text-white"
                      }
                    `}
                  >
                    {isActive && (
                      <span className="absolute bottom-2 start-0 top-2 w-[3px] rounded-e-full bg-gradient-to-b from-[#2680EB] via-[#1FA6C9] to-[#10B981]" />
                    )}

                    <span
                      className={`
                        flex h-8 w-8 shrink-0 items-center justify-center rounded-lg
                        transition-all duration-200
                        ${
                          isActive
                            ? "bg-gradient-to-br from-[#2680EB] via-[#1FA6C9] to-[#10B981] text-white shadow-lg shadow-[#2680EB]/20"
                            : "sidebar-inactive-icon text-white/45 group-hover:bg-white/[0.06] group-hover:text-white"
                        }
                      `}
                    >
                      <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
                    </span>

                    {!collapsed && (
                      <>
                        <span
                          className={`sidebar-active-text min-w-0 flex-1 truncate text-start text-[12px] ${
                            isActive
                              ? "font-semibold text-white"
                              : "font-medium"
                          }`}
                        >
                          {item.label}
                        </span>

                        {item.badge != null && item.badge > 0 && (
                          <span
                            className={`
                              flex h-5 min-w-5 items-center justify-center
                              rounded-md px-1.5 text-[9px] font-bold
                              ${
                                item.id === "notifications"
                                  ? "bg-gradient-to-r from-[#2680EB] to-[#10B981] text-white"
                                  : "bg-white/[0.08] text-white/65"
                              }
                            `}
                          >
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        )}
                      </>
                    )}

                    {collapsed && item.badge != null && item.badge > 0 && (
                      <span className="absolute end-1 top-1 h-2 w-2 rounded-full border border-[#080A0D] bg-[#10B981] sidebar-badge-dot" />
                    )}

                    {item.highlight && !collapsed && (
                      <span className="rounded-md bg-gradient-to-r from-[#2680EB]/15 to-[#10B981]/15 px-1.5 py-1 text-[8px] font-bold text-[#55C5D6]">
                        NEW
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Additional links */}
        <div className="sidebar-divider space-y-1 border-t border-white/[0.07] pt-5">
          {!collapsed && (
            <p className="sidebar-muted px-3 pb-2 text-[9px] font-bold tracking-[0.18em] text-white/35">
              {isAr ? "المزيد" : "MORE"}
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenMobileApp();
              onCloseMobileNav?.();
            }}
            title={collapsed ? (isAr ? "تطبيق الموبايل" : "Mobile App") : undefined}
            className={`
              sidebar-inactive sidebar-hover group flex w-full items-center rounded-xl
              text-white/55 transition-all hover:bg-white/[0.045] hover:text-white
              ${collapsed ? "h-11 justify-center" : "gap-3 px-3 py-3"}
            `}
          >
            <Smartphone
              size={17}
              className="shrink-0 text-[#10B981]/75 transition-colors group-hover:text-[#10B981]"
            />

            {!collapsed && (
              <>
                <span className="flex-1 text-start text-[11px] font-medium">
                  {isAr ? "تطبيق الموبايل" : "Mobile App"}
                </span>

                <span className="text-[8px] font-bold text-[#10B981]">
                  iOS / Android
                </span>
              </>
            )}
          </button>

          <a
            href="https://app.raqmio.com/en/help"
            target="_blank"
            rel="noopener noreferrer"
            title={collapsed ? (isAr ? "المساعدة" : "Help & FAQ") : undefined}
            onClick={() => onCloseMobileNav?.()}
            className={`
              sidebar-inactive sidebar-hover flex items-center rounded-xl
              text-white/55 transition-all hover:bg-white/[0.045] hover:text-white
              ${collapsed ? "h-11 justify-center" : "gap-3 px-3 py-3"}
            `}
          >
            <HelpCircle size={17} className="shrink-0" />

            {!collapsed && (
              <span className="text-[11px] font-medium">
                {isAr ? "المساعدة والأسئلة الشائعة" : "Help & FAQ"}
              </span>
            )}
          </a>
        </div>
      </nav>

      {/* Footer */}
      <div className="sidebar-divider relative shrink-0 border-t border-white/[0.07] p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-3">
            {/* Subscription */}
            <button
              type="button"
              onClick={() => setIsSubscriptionModalOpen(true)}
              title={isAr ? "الباقة والاشتراك" : "Plan & Subscription"}
              aria-label={isAr ? "الباقة والاشتراك" : "Plan & Subscription"}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#10B981]/20 bg-[#10B981]/[0.07] text-[#10B981] transition-all hover:border-[#10B981]/40 hover:bg-[#10B981]/15"
            >
              <Crown size={17} />
            </button>

            {/* Profile */}
            <button
              type="button"
              onClick={() => {
                if (user) {
                  setActiveTab("settings");
                } else {
                  navigate("/auth");
                }
              }}
              title={user?.email || business.ownerName || "Account"}
              aria-label={isAr ? "الحساب" : "Account"}
              className="sidebar-border sidebar-surface flex h-10 w-10 items-center justify-center rounded-xl border text-white transition-all hover:bg-white/10"
            >
              <span className="sidebar-avatar-initial flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#2680EB] to-[#10B981] text-[11px] font-bold text-white">
                {(user?.email || business.ownerName || "A")
                  .charAt(0)
                  .toUpperCase()}
              </span>
            </button>

            {/* Sign out */}
            {user ? (
              <button
                type="button"
                onClick={() => setConfirmSignOut(true)}
                title={isAr ? "تسجيل الخروج" : "Sign out"}
                aria-label={isAr ? "تسجيل الخروج" : "Sign out"}
                className="sidebar-signout flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.07] text-white/50 transition-all hover:border-rose-500/20 hover:bg-rose-500/10 hover:text-rose-400"
              >
                <LogOut size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/auth")}
                title={isAr ? "تسجيل الدخول" : "Sign in"}
                aria-label={isAr ? "تسجيل الدخول" : "Sign in"}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#10B981] hover:bg-white/[0.05]"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Subscription */}
            <button
              type="button"
              onClick={() => setIsSubscriptionModalOpen(true)}
              className="group mb-3 w-full overflow-hidden rounded-xl border border-[#10B981]/20 bg-gradient-to-br from-[#2680EB]/[0.10] via-[#1FA6C9]/[0.06] to-[#10B981]/[0.08] p-3 transition-all hover:border-[#10B981]/40"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#10B981]/10 text-[#10B981]">
                    <Crown size={14} />
                  </span>

                  <div className="text-start">
                    <p className="sidebar-account-text text-[11px] font-bold text-white">
                      {isAr
                        ? `باقة ${planName(quota?.plan)}`
                        : `${planName(quota?.plan)} Plan`}
                    </p>

                    <p className="sidebar-account-muted mt-0.5 text-[9px] text-white/45">
                      {isAr ? "إدارة الاشتراك" : "Manage subscription"}
                    </p>
                  </div>
                </div>

                <CreditCard size={14} className="text-[#10B981]" />
              </div>

              {quota?.limit != null && quota.limit > 0 ? (
                <div className="mt-3">
                  <div className="sidebar-account-muted mb-1.5 flex justify-between text-[9px] text-white/55">
                    <span>
                      {isAr
                        ? `${quota.used} من ${quota.limit} فاتورة`
                        : `${quota.used} of ${quota.limit} invoices`}
                    </span>

                    <span className="sidebar-account-text font-bold text-white/75">
                      {percentage}%
                    </span>
                  </div>

                  <div className="h-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${
                        percentage >= 100
                          ? "bg-rose-500"
                          : percentage >= 80
                            ? "bg-amber-400"
                            : "bg-gradient-to-r from-[#2680EB] via-[#1FA6C9] to-[#10B981]"
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              ) : quota ? (
                <p className="mt-2 text-[9px] text-[#10B981]">
                  {isAr ? "فواتير بلا حد" : "Unlimited invoices"}
                </p>
              ) : null}
            </button>

            {/* Account */}
            <div className="sidebar-surface flex items-center justify-between gap-2 rounded-xl bg-white/[0.035] p-2.5">
              <button
                type="button"
                onClick={() => {
                  if (user) {
                    setActiveTab("settings");
                  } else {
                    navigate("/auth");
                  }
                }}
                className="flex min-w-0 items-center gap-2.5 text-start"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-gradient-to-br from-[#2680EB]/20 to-[#10B981]/15 text-[11px] font-bold text-white">
                  {(user?.email || business.ownerName || "A")
                    .charAt(0)
                    .toUpperCase()}
                </span>

                <span className="min-w-0">
                  <span className="sidebar-account-text block max-w-[145px] truncate text-[10px] font-semibold text-white/85">
                    {user?.email || business.ownerName || "Account"}
                  </span>

                  <span className="sidebar-account-muted mt-0.5 block text-[9px] text-white/35">
                    {isAr ? "إعدادات الحساب" : "Account settings"}
                  </span>
                </span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(true)}
                  title={isAr ? "تسجيل الخروج" : "Sign out"}
                  aria-label={isAr ? "تسجيل الخروج" : "Sign out"}
                  className="sidebar-signout flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/35 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <LogOut size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/auth")}
                  className="text-[9px] font-bold text-[#10B981]"
                >
                  {isAr ? "دخول" : "Sign in"}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmSignOut}
        title={isAr ? "تسجيل الخروج؟" : "Sign out?"}
        message={
          isAr
            ? "ستحتاج إلى تسجيل الدخول مرة أخرى للوصول إلى عملك."
            : "You'll need to sign in again to get back to your work."
        }
        confirmLabel={isAr ? "تسجيل الخروج" : "Sign out"}
        cancelLabel={isAr ? "إلغاء" : "Cancel"}
        onConfirm={() => {
          setConfirmSignOut(false);
          onCloseMobileNav?.();
          signOut();
        }}
        onCancel={() => setConfirmSignOut(false)}
      />
    </aside>
  );
};
