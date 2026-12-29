import { Avatar } from "../../components/v2/Avatar";
import React, { useEffect, useRef, useState } from "react";
import { CURRENT_USER_ID } from "../services/workspaceSeed";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Building2,
  BookOpen,
  CheckCheck,
  ChevronDown,
  CreditCard,
  Globe,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import { Volume2, VolumeX, BellRing, MessageCircle, Wallet, Users, Briefcase, Package, Sparkles } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import { useApp } from "../../context/AppContext";
import { setSound, soundOn, chime } from "../notifications/alerts";
import type { WorkspaceNotification } from "../types/shared";

const CAT_ICON: Record<WorkspaceNotification["category"], { icon: React.ElementType; tone: string }> = {
  social: { icon: MessageCircle, tone: "text-pink-400 bg-pink-500/10" },
  finance: { icon: Wallet, tone: "text-emerald-400 bg-emerald-500/10" },
  crm: { icon: Users, tone: "text-cyan-400 bg-cyan-500/10" },
  hr: { icon: Briefcase, tone: "text-amber-400 bg-amber-500/10" },
  ops: { icon: Package, tone: "text-sky-400 bg-sky-500/10" },
  ai: { icon: Sparkles, tone: "text-violet-400 bg-violet-500/10" },
};
import { ROLE_LABEL } from "../hr/ui";
import { verticalFor } from "../../features/verticals/registry";
import { openOnboarding } from "../../features/onboarding/openOnboarding";

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  language: "en" | "ar";
  onToggleLanguage: () => void;
  onToggleMobileMenu: () => void;
  /** This month's net cash from /reports; undefined while it loads (hidden). */
  netCashAmount?: number;
  onOpenCommandPalette?: () => void;
  onOpenQuickCreate?: () => void;
}

/** Square icon button: 44 px on phones (tap target), 36 px from `sm`. */
const ICON_BTN =
  "w-11 h-11 sm:w-9 sm:h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white items-center justify-center transition-colors cursor-pointer shrink-0";
/** Labelled pill button, same heights (add padding/width per use). */
const PILL_BASE =
  "h-11 sm:h-9 rounded-xl border text-xs font-bold items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap";
const PILL_BTN = `${PILL_BASE} px-3 sm:px-2.5`;
const MENU_ITEM =
  "w-full flex items-center gap-2 px-2.5 py-2.5 rounded-xl hover:bg-white/5 text-white/80 hover:text-white cursor-pointer text-start";

/** Close a popover on outside click or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

export const Header: React.FC<HeaderProps> = ({
  isDark,
  onToggleTheme,
  language,
  onToggleLanguage,
  onToggleMobileMenu,
  netCashAmount,
  onOpenCommandPalette,
  onOpenQuickCreate,
}) => {
  const isAr = language === "ar";
  const {
    data,
    formatMoney,
    activeSection,
    setActiveSection,
    openEntity,
    markNotificationRead,
    markAllNotificationsRead,
    signOutDemo,
    serverRole,
    platformOwner,
    businessType,
  } = useWorkspace();
  const { enableWebPush } = useApp();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sound, setSoundState] = useState(soundOn);
  const [desktopPerm, setDesktopPerm] = useState<string>(() => (typeof Notification === "undefined" ? "unsupported" : Notification.permission));
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const profileRef = useDismiss(profileMenuOpen, () => setProfileMenuOpen(false));
  const notificationsRef = useDismiss(notificationsOpen, () => setNotificationsOpen(false));

  // The signed-in person ("me" row), not whoever happens to be first on the team.
  const me = data.team.find((m) => m.id === CURRENT_USER_ID) ?? data.team[0];
  const name = me?.name?.trim() || "";
  const unreadCount = data.notifications.filter((n) => n.unread).length;
  const role = serverRole ? ROLE_LABEL[serverRole] : undefined;
  const vertical = verticalFor(businessType);
  const identityBits = [
    role ? (isAr ? role.ar : role.en) : null,
    vertical && vertical.id !== "other" ? (isAr ? vertical.name.ar : vertical.name.en) : null,
  ].filter(Boolean) as string[];

  const go = (s: Parameters<typeof setActiveSection>[0]) => {
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
    setActiveSection(s);
  };

  return (
    <>
      <header className="rq-topbar h-16 sm:h-[72px] flex items-center justify-between px-3 sm:px-5 sticky z-30 transition-colors gap-2 sm:gap-3">
        {/* Start: mobile menu + who am I */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className={`flex lg:hidden ${ICON_BTN}`}
            title={isAr ? "القائمة" : "Open menu"}
            aria-label={isAr ? "فتح القائمة" : "Open menu"}
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative min-w-0 sm:flex-1 max-w-full" ref={profileRef}>
            <button
              type="button"
              data-tour="profile"
              onClick={() => {
                setProfileMenuOpen((v) => !v);
                setNotificationsOpen(false);
              }}
              className="max-w-full min-h-11 sm:min-h-0 flex items-center gap-1.5 sm:gap-3 p-1 sm:p-1.5 rounded-2xl hover:bg-white/5 transition-colors cursor-pointer text-start min-w-0"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label={isAr ? "قائمة الحساب" : "Account menu"}
            >
              <div className="relative shrink-0">
                <Avatar kind="person" name={name} />
                <div className="absolute -bottom-0.5 -end-0.5 w-3 h-3 bg-emerald-500 border-2 border-background rounded-full" />
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-white/50 shrink-0 sm:hidden" />

              <div className="min-w-0 flex-1 hidden sm:block">
                <div className="flex items-center gap-1 min-w-0">
                  <h2 className="text-sm lg:text-base font-light text-white/90 truncate">
                    <span>{isAr ? "أهلاً، " : "Hello, "}</span>
                    <span className="font-semibold text-white">{name}</span>
                  </h2>
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 shrink-0" />
                </div>
                <p className="text-[11px] text-white/60 flex items-center gap-1.5 mt-0.5 min-w-0">
                  {identityBits.length > 0 && <span className="truncate max-w-[240px]">{identityBits.join(" · ")}</span>}
                  {identityBits.length > 0 && <span aria-hidden="true">·</span>}
                  <span className="text-cyan-400 font-mono font-medium shrink-0">{data.businessProfile.defaultCurrency}</span>
                </p>
              </div>
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                className="absolute start-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] p-3 rounded-3xl rq-panel border border-white/10 shadow-2xl z-50 text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{name}</p>
                    <p className="text-[10px] font-mono text-white/50 truncate">{me?.email}</p>
                    {identityBits.length > 0 && (
                      <p className="text-[10px] text-white/60 truncate mt-1">{identityBits.join(" · ")}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen(false)}
                    className="p-1 text-white/50 hover:text-white cursor-pointer"
                    aria-label={isAr ? "إغلاق" : "Close"}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-0.5">
                  <button type="button" role="menuitem" onClick={() => go("settings-profile")} className={MENU_ITEM}>
                    <Settings className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isAr ? "إعدادات المنشأة والحساب" : "Business & profile settings"}</span>
                  </button>
                  {(serverRole === "owner" || serverRole === "admin") && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openOnboarding();
                      }}
                      className={MENU_ITEM}
                    >
                      <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{vertical ? (isAr ? "نوع النشاط والإعداد" : "Business type & setup") : (isAr ? "أكمل إعداد نشاطك" : "Finish setting up your business")}</span>
                    </button>
                  )}
                  <button type="button" role="menuitem" onClick={() => go("settings-plan")} className={MENU_ITEM}>
                    <CreditCard className="w-3.5 h-3.5 text-blue-400" />
                    <span>{isAr ? "الاشتراك والخطة" : "Subscription & plan"}</span>
                  </button>
                  {platformOwner && (
                    <button type="button" role="menuitem" onClick={() => go("system-health")} className={MENU_ITEM}>
                      <Activity className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{isAr ? "حالة النظام" : "System health"}</span>
                    </button>
                  )}
                  {/* Phone-only copies of header buttons that hide on small screens. */}
                  <button type="button" role="menuitem" onClick={() => go("docs")} className={`${MENU_ITEM} md:hidden`}>
                    <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isAr ? "توثيق رقيمو" : "Raqimo Docs"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onToggleLanguage();
                    }}
                    className={`${MENU_ITEM} sm:hidden`}
                  >
                    <Globe className="w-3.5 h-3.5 text-white/60" />
                    <span>{language === "en" ? "العربية" : "English"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setMobileModalOpen(true);
                    }}
                    className={`${MENU_ITEM} sm:hidden`}
                  >
                    <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isAr ? "تطبيق رقيمو للهاتف" : "Raqimo mobile app"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      window.dispatchEvent(new CustomEvent("raqimo:tour:start"));
                    }}
                    className={MENU_ITEM}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 text-white/60" />
                    <span>{isAr ? "إعادة تشغيل الجولة التعريفية" : "Replay the intro tour"}</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setSignOutConfirmOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2.5 rounded-xl hover:bg-rose-500/10 text-rose-400 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isAr ? "تسجيل الخروج" : "Sign out"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* End: actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              data-tour="search"
              className={`flex ${PILL_BASE} w-11 sm:w-auto sm:px-2.5 bg-white/5 hover:bg-white/10 border-white/10 text-white/70 hover:text-white font-normal`}
              title={isAr ? "بحث سريع (Ctrl+K)" : "Search (Ctrl/⌘ + K)"}
              aria-label={isAr ? "بحث سريع" : "Search"}
            >
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden xl:inline">{isAr ? "بحث" : "Search"}</span>
              <kbd className="hidden xl:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-white/50">⌘K</kbd>
            </button>
          )}

          {onOpenQuickCreate && (
            <button
              type="button"
              onClick={onOpenQuickCreate}
              data-tour="new"
              className={`flex ${PILL_BASE} w-11 sm:w-auto sm:px-2.5 border-transparent bg-brand-gradient text-white shadow-sm hover:opacity-95`}
              title={isAr ? "إنشاء سريع" : "Quick create"}
              aria-label={isAr ? "إنشاء سريع" : "Quick create"}
            >
              <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="hidden md:inline">{isAr ? "إنشاء" : "New"}</span>
            </button>
          )}

          {netCashAmount !== undefined && (
            <div className="text-end hidden xl:block px-1" data-tour="netcash">
              {/* Letter-spacing and mono break Arabic letter joining: English only. */}
              <p className={`text-[10px] text-white/60 ${isAr ? "" : "uppercase tracking-widest font-mono"}`}>
                {isAr ? "صافي النقد هذا الشهر" : "Net cash this month"}
              </p>
              <p className={`text-sm font-bold ${isAr ? "" : "font-mono"} ${netCashAmount < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                {netCashAmount > 0 ? "+" : ""}
                {formatMoney(netCashAmount)}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            data-tour="theme"
            className={`flex ${ICON_BTN}`}
            title={isDark ? (isAr ? "الوضع الفاتح" : "Switch to light mode") : (isAr ? "الوضع الداكن" : "Switch to dark mode")}
            aria-label={isDark ? (isAr ? "الوضع الفاتح" : "Switch to light mode") : (isAr ? "الوضع الداكن" : "Switch to dark mode")}
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            data-tour="language"
            className={`hidden sm:flex ${PILL_BTN} bg-white/5 hover:bg-white/10 border-white/10 text-white/80 text-[11px]`}
            title={language === "en" ? "التبديل إلى العربية" : "Switch to English"}
            aria-label={language === "en" ? "Switch to Arabic" : "التبديل إلى الإنجليزية"}
          >
            <Globe className="w-3.5 h-3.5 text-white/60" />
            <span>{language === "en" ? "العربية" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={() => go("docs")}
            data-tour="docs"
            aria-current={activeSection === "docs" ? "page" : undefined}
            className={`hidden md:flex ${PILL_BTN} ${
              activeSection === "docs"
                ? "bg-white/5 border-cyan-500/50 text-cyan-400"
                : "bg-white/5 hover:bg-white/10 border-white/10 text-white/80 hover:text-white"
            }`}
            title={isAr ? "توثيق رقيمو" : "Raqimo Docs"}
            aria-label={isAr ? "توثيق رقيمو" : "Raqimo Docs"}
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="hidden lg:inline">{isAr ? "توثيق رقيمو" : "Raqimo Docs"}</span>
          </button>

          {(serverRole === "owner" || serverRole === "admin") && <button
            type="button"
            onClick={() => go("settings-plan")}
            data-tour="plans"
            className={`hidden xl:flex ${PILL_BTN} bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/30 text-blue-400 text-[11px]`}
            title={isAr ? "إدارة الاشتراك" : "Manage subscription"}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{isAr ? "الخطط" : "Plans"}</span>
          </button>}

          <button
            type="button"
            onClick={() => setMobileModalOpen(true)}
            className={`hidden sm:flex ${ICON_BTN} text-cyan-400`}
            title={isAr ? "تطبيق الهاتف" : "Mobile app"}
            aria-label={isAr ? "تطبيق الهاتف" : "Mobile app"}
          >
            <Smartphone className="w-4 h-4" />
          </button>

          {/* Notifications (real, from the backend) */}
          <div className="relative shrink-0" data-tour="notifications" ref={notificationsRef}>
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((v) => !v);
                setProfileMenuOpen(false);
              }}
              className={`relative flex ${ICON_BTN}`}
              title={isAr ? "الإشعارات" : "Notifications"}
              aria-label={
                unreadCount > 0
                  ? isAr ? `الإشعارات، ${unreadCount} غير مقروءة` : `Notifications, ${unreadCount} unread`
                  : isAr ? "الإشعارات" : "Notifications"
              }
              aria-haspopup="dialog"
              aria-expanded={notificationsOpen}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[9px] font-bold rounded-full font-mono flex items-center justify-center">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute end-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] p-3 rounded-3xl rq-panel border border-white/10 shadow-2xl z-50 text-xs">
                <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-cyan-400" />
                    {isAr ? "الإشعارات" : "Notifications"}
                    {unreadCount > 0 && <span className="font-mono text-white/60">({unreadCount})</span>}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => { const on = !sound; setSound(on); setSoundState(on); if (on) chime(); }}
                      className="p-1 text-white/60 hover:text-white cursor-pointer"
                      aria-label={sound ? (isAr ? "كتم صوت الإشعارات" : "Mute notification sound") : (isAr ? "تشغيل صوت الإشعارات" : "Turn notification sound on")}
                      title={sound ? (isAr ? "الصوت مفعّل" : "Sound on") : (isAr ? "الصوت مكتوم" : "Sound off")}
                    >
                      {sound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[10px] text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3 h-3" />
                        {isAr ? "تحديد الكل كمقروء" : "Mark all read"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="p-1 text-white/60 hover:text-white cursor-pointer"
                      aria-label={isAr ? "إغلاق" : "Close"}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {desktopPerm === "default" && (
                  <button
                    type="button"
                    onClick={() => { void Notification.requestPermission().then((perm) => { setDesktopPerm(perm); if (perm === "granted") void enableWebPush(); }); }}
                    className="mt-2 w-full p-2 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    {isAr ? "فعّل تنبيهات سطح المكتب لتصلك الرسائل والطلبات حتى والنافذة في الخلفية" : "Turn on desktop alerts for new messages and orders, even when this tab is in the background"}
                  </button>
                )}
                {data.notifications.length === 0 ? (
                  <div className="py-8 text-center">
                    <Bell className="w-6 h-6 text-white/20 mx-auto mb-2" />
                    <p className="text-white/70 font-bold">{isAr ? "لا توجد إشعارات" : "You're all caught up"}</p>
                    <p className="text-[11px] text-white/50 mt-1">
                      {isAr
                        ? "ستظهر هنا الفواتير المتأخرة والمدفوعات وتحديثات الفريق."
                        : "Overdue invoices, payments and team updates will show up here."}
                    </p>
                  </div>
                ) : (
                  <div className="py-2 space-y-2 max-h-80 overflow-y-auto">
                    {data.notifications.map((ntf) => (
                      <button
                        type="button"
                        key={ntf.id}
                        onClick={() => {
                          markNotificationRead(ntf.id);
                          setNotificationsOpen(false);
                          if (ntf.entityType && ntf.entityId) openEntity(ntf.entityType, ntf.entityId);
                          else setActiveSection(ntf.targetSection);
                        }}
                        className={`w-full text-start p-2.5 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                          ntf.unread
                            ? "bg-cyan-500/10 border-cyan-500/20 text-white"
                            : "bg-white/5 border-white/5 text-white/70 hover:bg-white/10"
                        }`}
                      >
                        {(() => { const c = CAT_ICON[ntf.category] ?? CAT_ICON.finance; const Ic = c.icon; return (
                          <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}><Ic className="w-3.5 h-3.5" /></span>
                        ); })()}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold flex items-center gap-1.5">
                            {ntf.unread && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />}
                            <span className="truncate">{isAr ? ntf.titleAr : ntf.titleEn}</span>
                          </div>
                          <p className="text-[10px] text-white/60 mt-0.5 line-clamp-2">
                            {isAr ? ntf.descriptionAr : ntf.descriptionEn}
                          </p>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-white/40 shrink-0 mt-0.5 rtl:-scale-x-100" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile app */}
      {mobileModalOpen && (
        <div
          className="rq-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? "تطبيق رقيمو" : "Raqimo Mobile"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileModalOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMobileModalOpen(false);
          }}
        >
          <div className="w-full max-w-sm p-6 rounded-3xl rq-panel border border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-white text-base">
                <Smartphone className="w-5 h-5 text-cyan-400" />
                <span>{isAr ? "تطبيق رقيمو" : "Raqimo Mobile"}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileModalOpen(false)}
                aria-label={isAr ? "إغلاق" : "Close"}
                className="p-1 rounded-lg text-white/60 hover:text-white cursor-pointer"
              >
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

      {/* Sign out confirmation */}
      {signOutConfirmOpen && (
        <div
          className="rq-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? "تأكيد تسجيل الخروج" : "Sign out?"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSignOutConfirmOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setSignOutConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm p-6 rounded-3xl rq-panel border border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-white font-bold text-sm">
              <LogOut className="w-5 h-5 text-rose-400" />
              <span>{isAr ? "تسجيل الخروج من رقيمو؟" : "Sign out of Raqimo?"}</span>
            </div>
            <p className="text-xs text-white/60">
              {isAr
                ? "بياناتك محفوظة في حسابك. يمكنك تسجيل الدخول مرة أخرى في أي وقت."
                : "Your data stays safe in your account. You can sign back in any time."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setSignOutConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-white/5 text-white/80 text-xs font-bold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSignOutConfirmOpen(false);
                  signOutDemo();
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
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
