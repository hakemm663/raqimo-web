import React, { useState } from "react";
import {
  Bell,
  Globe,
  CheckCircle2,
  Smartphone,
  Menu,
  CreditCard,
  Sun,
  Moon,
  X,
  Search,
  Plus,
  ChevronDown,
  Shield,
  LogOut,
  Settings,
  Coins,
  Sparkles,
  CheckCheck,
  ArrowUpRight,
  BookOpen,
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import { CurrencyCode } from "../types/shared";
import { RoleId } from "../types/hr";

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  language: "en" | "ar";
  onToggleLanguage: () => void;
  onToggleMobileMenu: () => void;
  netCashAmount?: number;
  onOpenCommandPalette?: () => void;
  onOpenQuickCreate?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isDark,
  onToggleTheme,
  language,
  onToggleLanguage,
  onToggleMobileMenu,
  netCashAmount = 11600,
  onOpenCommandPalette,
  onOpenQuickCreate,
}) => {
  const isAr = language === "ar";
  const {
    data,
    activeRoleId,
    setActiveRoleId,
    activeRole,
    setCurrency,
    formatMoney,
    activeSection,
    setActiveSection,
    openEntity,
    markNotificationRead,
    markAllNotificationsRead,
    signOutDemo,
  } = useWorkspace();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);

  const unreadCount = data.notifications.filter((n) => n.unread).length;
  const currencies: CurrencyCode[] = ["USD", "EGP", "SAR", "AED"];

  return (
    <>
      <header className="rq-topbar h-16 sm:h-[72px] flex items-center justify-between px-3 sm:px-5 sticky z-30 transition-colors gap-2 sm:gap-3">
        {/* Left: Mobile Menu Button + Profile Menu Trigger */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 transition-colors cursor-pointer shrink-0"
            title={isAr ? "القائمة" : "Open menu"}
            aria-label={isAr ? "فتح القائمة" : "Open menu"}
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative min-w-0 flex-1 max-w-full">
            <button
              data-tour="profile"
              onClick={() => {
                setProfileMenuOpen((v) => !v);
                setNotificationsOpen(false);
              }}
              className="max-w-full flex items-center gap-2 sm:gap-3 p-1 sm:p-1.5 rounded-2xl hover:bg-white/5 transition-colors cursor-pointer text-start min-w-0"
              aria-label={isAr ? "قائمة الملف الشخصي والدور" : "Profile and role switcher menu"}
            >
              <div className="relative shrink-0 hidden sm:block">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-bold shadow-sm text-sm sm:text-base">
                  {(data.team[0]?.name ?? "").trim().charAt(0).toUpperCase() || "•"}
                </div>
                <div className="absolute -bottom-0.5 -end-0.5 w-3 h-3 bg-emerald-500 border-2 border-[#050505] rounded-full" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <h2 className="text-xs sm:text-sm lg:text-base font-light text-white/90 truncate">
                    <span className="hidden sm:inline">{isAr ? "أهلاً، " : "Hello, "}</span>
                    <span className="font-semibold text-white">{data.team[0]?.name}</span>
                  </h2>
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 shrink-0" />
                </div>
                <p className="text-[11px] text-white/60 flex items-center gap-1.5 mt-0.5 font-mono truncate">
                  <span className="hidden sm:inline truncate max-w-[160px]">
                    {isAr ? activeRole?.nameAr : activeRole?.nameEn}
                  </span>
                  <span className="hidden sm:inline">•</span>
                  <span className="text-cyan-400 font-medium flex items-center gap-1 shrink-0">
                    <CheckCircle2 className="w-3 h-3 inline text-cyan-400" aria-hidden="true" />
                    {data.businessProfile.defaultCurrency}
                  </span>
                </p>
              </div>
            </button>

            {profileMenuOpen && (
              <div className="absolute start-0 mt-2 w-72 p-3 rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl z-50 text-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{data.team[0]?.name}</p>
                    <p className="text-[10px] font-mono text-white/50 truncate">{data.team[0]?.email}</p>
                  </div>
                  <button
                    onClick={() => setProfileMenuOpen(false)}
                    className="p-1 text-white/50 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-1">
                  <button
                    onClick={() => {
                      setProfileMenuOpen(false);
                      window.dispatchEvent(new CustomEvent("raqimo:tour:start"));
                    }}
                    className="w-full text-start px-2.5 py-2 rounded-xl text-xs text-white/80 hover:bg-white/5 cursor-pointer"
                  >
                    {isAr ? "إعادة تشغيل الجولة التعريفية" : "Replay the intro tour"}
                  </button>
                  <button
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setActiveSection("settings-profile");
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-white/5 text-white/80 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isAr ? "إعدادات المنشأة والحساب" : "Business & Profile Settings"}</span>
                  </button>
                  <button
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setSignOutConfirmOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-500/10 text-rose-400 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isAr ? "تسجيل الخروج" : "Sign out"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Net Cash Flow & Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 shrink-0">
          {onOpenCommandPalette && (
            <button
              onClick={onOpenCommandPalette}
              data-tour="search"
              className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white text-xs flex items-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              title={isAr ? "بحث سريع (Ctrl+K)" : "Global Search (Cmd/Ctrl + K)"}
              aria-label="Open global command palette"
            >
              <Search className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden xl:inline whitespace-nowrap">{isAr ? "بحث" : "Search"}</span>
              <kbd className="hidden xl:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-white/50 shrink-0">
                ⌘K
              </kbd>
            </button>
          )}

          {onOpenQuickCreate && (
            <button
              onClick={onOpenQuickCreate}
              data-tour="new"
              className="px-2.5 py-1.5 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1 shadow-sm hover:opacity-95 cursor-pointer shrink-0 whitespace-nowrap"
              title={isAr ? "إنشاء سريع" : "Quick Create"}
              aria-label="Quick create"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline whitespace-nowrap">{isAr ? "إنشاء" : "New"}</span>
            </button>
          )}

          <div className="text-end hidden xl:block" data-tour="netcash">
            <p className="text-[10px] text-white/60 uppercase tracking-widest font-mono">
              {isAr ? "صافي النقد هذا الشهر" : "Net cash this month"}
            </p>
            <p className="text-sm font-mono font-bold text-emerald-400">
              +{formatMoney(netCashAmount)}
            </p>
          </div>

          <button
            onClick={onToggleTheme}
              data-tour="theme"
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title={isDark ? (isAr ? "الوضع الفاتح" : "Switch to light mode") : (isAr ? "الوضع الداكن" : "Switch to dark mode")}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
            ) : (
              <Moon className="w-4 h-4 text-blue-600 transition-transform hover:-rotate-12" />
            )}
          </button>

          <button
            onClick={onToggleLanguage}
              data-tour="language"
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-[11px] font-bold flex items-center gap-1.5 transition-colors font-mono cursor-pointer shrink-0"
            title={language === "en" ? "التبديل إلى العربية" : "Switch to English"}
            aria-label={language === "en" ? "Switch to Arabic" : "Switch to English"}
          >
            <Globe className="w-3.5 h-3.5 text-white/60" />
            <span>{language === "en" ? "العربية" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("docs")}
              data-tour="docs"
            aria-current={activeSection === "docs" ? "page" : undefined}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              activeSection === "docs"
                ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-400"
                : "bg-white/5 hover:bg-white/10 border-white/10 text-white/80 hover:text-white"
            }`}
            title={isAr ? "توثيق رقيمو" : "Raqimo Docs"}
            aria-label={isAr ? "توثيق رقيمو" : "Raqimo Docs"}
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="hidden md:inline whitespace-nowrap">{isAr ? "توثيق رقيمو" : "Raqimo Docs"}</span>
          </button>

          <button
            onClick={() => setPlanModalOpen(true)}
              data-tour="plans"
            className="px-3 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 text-[11px] font-bold font-mono transition-all hidden xl:flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            title={isAr ? "إدارة الاشتراك" : "Manage subscription"}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{isAr ? "الخطط" : "Plans"}</span>
          </button>

          <button
            onClick={() => setMobileModalOpen(true)}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hidden sm:flex items-center justify-center text-cyan-400 transition-colors cursor-pointer shrink-0"
            title={isAr ? "تطبيق الهاتف" : "Mobile App"}
            aria-label="Mobile App"
          >
            <Smartphone className="w-4 h-4" />
          </button>

          {/* Notification bell */}
          <div className="relative shrink-0" data-tour="notifications">
            <button
              onClick={() => {
                setNotificationsOpen(!notificationsOpen);
                setProfileMenuOpen(false);
              }}
              className="relative w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/80 transition-colors cursor-pointer"
              title={isAr ? "الإشعارات" : "Notifications"}
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 px-1.5 py-0.2 bg-rose-500 text-white text-[9px] font-bold rounded-full font-mono">
                  {unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute end-0 mt-2 w-80 sm:w-96 p-3 rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl z-50 text-xs">
                <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-cyan-400" />
                    {isAr ? "الإشعارات" : "Notifications"} ({unreadCount})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-[10px] text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3 h-3" />
                      {isAr ? "تحديد كمقروء" : "Mark read"}
                    </button>
                    <button
                      onClick={() => setNotificationsOpen(false)}
                      className="text-white/60 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="py-2 space-y-2 max-h-80 overflow-y-auto">
                  {data.notifications.map((ntf) => (
                    <button
                      key={ntf.id}
                      onClick={() => {
                        markNotificationRead(ntf.id);
                        setNotificationsOpen(false);
                        if (ntf.entityType && ntf.entityId) {
                          openEntity(ntf.entityType, ntf.entityId);
                        } else {
                          setActiveSection(ntf.targetSection);
                        }
                      }}
                      className={`w-full text-start p-2.5 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                        ntf.unread
                          ? "bg-cyan-500/10 border-cyan-500/20 text-white"
                          : "bg-white/5 border-white/5 text-white/70 hover:bg-white/10"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold flex items-center gap-1.5">
                          {ntf.unread && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />}
                          <span className="truncate">{isAr ? ntf.titleAr : ntf.titleEn}</span>
                        </div>
                        <p className="text-[10px] text-white/60 mt-0.5 line-clamp-2">
                          {isAr ? ntf.descriptionAr : ntf.descriptionEn}
                        </p>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-white/40 shrink-0 mt-0.5" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Plan Modal */}
      {planModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={data.businessProfile.planName}
          onKeyDown={(e) => {
            if (e.key === "Escape") setPlanModalOpen(false);
          }}
        >
          <div className="w-full max-w-md p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-white text-base">
                <CreditCard className="w-5 h-5 text-cyan-400" />
                <span>{data.businessProfile.planName}</span>
              </div>
              <button onClick={() => setPlanModalOpen(false)} aria-label="Close plan modal" className="p-1 rounded-lg text-white/60 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center justify-between">
              <span>{isAr ? "الحالة" : "Status"}: {data.businessProfile.planStatus}</span>
              <span className="font-mono">{isAr ? "التجديد" : "Renews"}: {data.businessProfile.renewalDate}</span>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-white/70 mb-1">
                  <span>{isAr ? "مقاعد الفريق" : "Team Seats"}</span>
                  <span className="font-mono">{data.businessProfile.seatsUsed} / {data.businessProfile.seatsLimit}</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 rounded-full"
                    style={{ width: `${Math.min(100, (data.businessProfile.seatsUsed / data.businessProfile.seatsLimit) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-white/70 mb-1">
                  <span>{isAr ? "رصيد الذكاء الاصطناعي التجريبي" : "Demo AI Credits"}</span>
                  <span className="font-mono">{data.businessProfile.aiCreditsUsed.toLocaleString()} / {data.businessProfile.aiCreditsLimit.toLocaleString()}</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 rounded-full"
                    style={{ width: `${Math.min(100, (data.businessProfile.aiCreditsUsed / data.businessProfile.aiCreditsLimit) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-white/50">
              {isAr
                ? "ملاحظة: الفوترة الفعلية وتغيير الخطة يتطلبان بوابة دفع على الخادم في بيئة الإنتاج."
                : "Demo disclosure: Live billing & checkout require server-side payment gateway integration."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setPlanModalOpen(false);
                  setActiveSection("settings-plan");
                }}
                className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? "مقارنة الخطط" : "Open Plan Settings"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile App Modal */}
      {mobileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? "تطبيق رقيمو" : "Raqimo Mobile"}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMobileModalOpen(false);
          }}
        >
          <div className="w-full max-w-sm p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-white text-base">
                <Smartphone className="w-5 h-5 text-cyan-400" />
                <span>{isAr ? "تطبيق رقيمو" : "Raqimo Mobile"}</span>
              </div>
              <button onClick={() => setMobileModalOpen(false)} aria-label="Close mobile app modal" className="p-1 rounded-lg text-white/60 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-white/70 leading-relaxed">
              {isAr
                ? "إدارة الفواتير، حضور الفريق الجغرافي، وصندوق رسائل العملاء لحظياً عبر هاتفك الذكي."
                : "Manage invoices, geofenced attendance, orders, and unified social inbox on iOS & Android."}
            </p>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-center">
              <span className="text-xs font-mono text-cyan-400 font-bold">App Store & Google Play</span>
            </div>
          </div>
        </div>
      )}

      {/* Sign out confirmation modal */}
      {signOutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? "تأكيد تسجيل الخروج" : "Sign out confirmation"}
          onKeyDown={(e) => {
            if (e.key === "Escape") setSignOutConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-white font-bold text-sm">
              <LogOut className="w-5 h-5 text-rose-400" />
              <span>{isAr ? "تأكيد تسجيل الخروج" : "Sign out of demo workspace?"}</span>
            </div>
            <p className="text-xs text-white/60">
              {isAr
                ? "تظل التعديلات التجريبية محفوظة في متصفحك ويمكنك العودة فوراً."
                : "Your simulated workspace data stays saved locally and you can sign right back in."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSignOutConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                onClick={() => {
                  setSignOutConfirmOpen(false);
                  signOutDemo();
                }}
                className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                {isAr ? "تسجيل الخروج" : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
