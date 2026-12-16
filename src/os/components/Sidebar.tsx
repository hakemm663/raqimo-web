import React, { useEffect, useState } from "react";
import { RaqimoLogo } from "./RaqimoLogo";
import { CreditCard, LogOut, X, ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NavSectionId } from "../types/shared";
import { useWorkspace } from "../context/WorkspaceContext";
import { useVerticalNav } from "../../features/verticals/useVerticalNav";

interface SidebarProps {
  language: "en" | "ar";
  isOpen?: boolean;
  onClose?: () => void;
  activeSection?: NavSectionId | string;
  onSelectSection?: (s: NavSectionId) => void;
  invoiceCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  language,
  isOpen = false,
  onClose,
  activeSection = "home",
  onSelectSection,
  invoiceCount,
}) => {
  const isAr = language === "ar";
  const { data, signOutDemo } = useWorkspace();
  const me = data.team[0];
  const firstName = (me?.name || "").split(" ")[0];

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("raqimo_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("raqimo_sidebar_collapsed", String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed]);

  const activeOrdersCount = data.orders.filter(
    (o) => !["Delivered", "Cancelled", "Returned"].includes(o.status)
  ).length;

  // Navigation for this business type, its switched-on modules and this role.
  const { groups, vertical, loading } = useVerticalNav({
    invoices: invoiceCount || undefined,
    "ops-orders": activeOrdersCount || undefined,
  });
  // Open state per group id; groups not toggled yet use their default.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const isOpenGroup = (id: string, fallback: boolean) => openGroups[id] ?? fallback;

  // Automatically expand the group containing the currently active section
  const activeGroupId = groups.find((g) => g.items.some((item) => item.id === activeSection))?.id;
  useEffect(() => {
    if (activeGroupId) setOpenGroups((prev) => (prev[activeGroupId] ? prev : { ...prev, [activeGroupId]: true }));
  }, [activeGroupId]);

  const toggleGroup = (id: string) => {
    const fallback = Boolean(groups.find((g) => g.id === id)?.defaultOpen);
    setOpenGroups((prev) => ({ ...prev, [id]: !(prev[id] ?? fallback) }));
  };

  const navBtnClass = (id: NavSectionId, compact: boolean) =>
    `w-full flex items-center ${compact ? "justify-center px-2 py-2.5" : "justify-between px-3 py-2"} rounded-xl text-xs transition-all cursor-pointer ${
      activeSection === id
        ? "bg-white/10 text-white font-bold shadow-sm border border-white/5"
        : "text-white/70 hover:text-white hover:bg-white/5 font-medium"
    }`;

  const renderSidebarBody = (compact: boolean) => (
    <div className={`rq-side flex flex-col h-full border-e border-white/5 ${compact ? "p-2.5" : "p-4"} select-none transition-all`}>
      {/* Brand & Collapse Header */}
      <div className={`flex items-center ${compact ? "flex-col gap-2.5 pb-3" : "justify-between pb-3.5"} border-b border-white/5`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <RaqimoLogo className="w-9 h-9 shrink-0" />
          {!compact && (
            <div className="min-w-0">
              <h1 className="font-black text-sm tracking-wider text-white">RAQIMO</h1>
              <p className="text-[10px] text-white/50 truncate">
                {isAr ? "نظام تشغيل الأعمال" : "Business Operating System"}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:flex p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            title={compact ? (isAr ? "توسيع القائمة" : "Expand sidebar") : (isAr ? "طي القائمة" : "Collapse sidebar")}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          >
            {compact ? <PanelLeftOpen className="w-4 h-4 rtl:rotate-180" /> : <PanelLeftClose className="w-4 h-4 rtl:rotate-180" />}
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/5 cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Greeting card (hidden when collapsed) */}
      {!compact && (
        <div className="py-3 border-b border-white/5">
          <h3 className="text-sm font-bold text-white leading-tight truncate">
            {isAr ? `مرحباً بعودتك، ${firstName}` : `Welcome back, ${firstName}`}
          </h3>
          <p className="text-[11px] text-white/60 flex items-center gap-1.5 mt-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">{data.businessProfile.name}</span>
          </p>
          {vertical && (
            <p className="mt-1.5 inline-flex max-w-full items-center gap-1.5 px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-[10px] font-bold text-cyan-400">
              <vertical.icon className="w-3 h-3 shrink-0" />
              <span className="truncate">{isAr ? vertical.name.ar : vertical.name.en}</span>
            </p>
          )}
        </div>
      )}

      {/* Nav groups */}
      <div className="rq-side-nav flex-1 overflow-y-auto space-y-4 py-3 no-scrollbar" aria-busy={loading || undefined}>
        {loading && (
          <div className="space-y-2 px-1" role="status" aria-label={isAr ? "جارٍ تحميل القائمة" : "Loading menu"}>
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className={`h-8 rounded-xl bg-white/5 animate-pulse ${compact ? "" : i % 3 === 0 ? "w-2/3" : "w-full"}`} />
            ))}
          </div>
        )}
        {!loading && groups.map((group) => {
          const isGroupOpen = compact ? true : isOpenGroup(group.id, group.defaultOpen);
          return (
            <div key={group.id}>
              {!compact ? (
                <button
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center justify-between px-2.5 text-[10px] uppercase font-bold tracking-wider text-white/40 hover:text-white/70 cursor-pointer"
                >
                  <span className="truncate">{isAr ? group.ar : group.en}</span>
                  {isGroupOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" />
                  )}
                </button>
              ) : (
                <div className="h-px bg-white/5 my-1" />
              )}

              {isGroupOpen && (
                <div className={`${compact ? "space-y-1" : "mt-1.5 space-y-0.5"}`}>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const label = isAr ? item.ar : item.en;
                    return (
                      <button
                        key={item.id}
                        data-tour={`nav-${item.id}`}
                        onClick={() => onSelectSection?.(item.id)}
                        title={compact ? label : undefined}
                        aria-label={label}
                        aria-current={active ? "page" : undefined}
                        className={navBtnClass(item.id, compact)}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 relative">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? "text-cyan-400" : "text-white/60"
                            }`}
                          />
                          {!compact && <span className="truncate">{label}</span>}
                          {compact && item.badge !== undefined && (
                            <span className="absolute -top-1.5 -end-1.5 w-2 h-2 rounded-full bg-cyan-400" />
                          )}
                        </div>
                        {!compact && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.badge !== undefined && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-white/10 text-white/80 font-mono">
                                {item.badge}
                              </span>
                            )}
                            {active && <span className="w-1 h-4 rounded-full bg-cyan-400 shrink-0" />}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Account footer */}
      <div className="pt-3 border-t border-white/5 space-y-2.5">
        {!compact && (
          <button
            type="button"
            onClick={() => onSelectSection?.("settings-plan")}
            className="w-full flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 text-start cursor-pointer transition-colors"
          >
            <span className="text-[11px] font-bold text-white truncate">
              {isAr ? "الاشتراك والخطة" : "Subscription & plan"}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[10px] font-bold flex items-center gap-1 shrink-0">
              <CreditCard className="w-3 h-3" />
              <span>{isAr ? "الخطط" : "Plans"}</span>
            </span>
          </button>
        )}

        <div className={`flex items-center ${compact ? "justify-center flex-col gap-2" : "justify-between p-2"} rounded-2xl hover:bg-white/5 transition-colors`}>
          <button
            onClick={() => onSelectSection?.("settings-profile")}
            title={me?.email}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-start"
          >
            <div className="w-7 h-7 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-bold text-xs flex items-center justify-center shrink-0">
              {me?.initials}
            </div>
            {!compact && <span className="text-xs text-white/80 truncate font-mono">{me?.email}</span>}
          </button>
          <button
            onClick={signOutDemo}
            title={isAr ? "تسجيل الخروج" : "Sign out"}
            aria-label={isAr ? "تسجيل الخروج" : "Sign out"}
            className="p-1.5 text-white/50 hover:text-rose-400 rounded-lg cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar with smooth collapse */}
      <aside
        className={`hidden lg:block ${
          collapsed ? "w-[74px]" : "w-64"
        } h-screen sticky top-0 shrink-0 z-40 transition-all duration-200`}
      >
        {renderSidebarBody(collapsed)}
      </aside>

      {/* Mobile drawer overlay */}
      {isOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">{renderSidebarBody(false)}</div>
        </div>
      )}
    </>
  );
};
