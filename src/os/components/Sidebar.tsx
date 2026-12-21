import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, CreditCard, Lock, LogOut, PanelLeftClose, PanelLeftOpen, RefreshCw, Shapes, X } from "lucide-react";
import { RaqimoLogo } from "./RaqimoLogo";
import { NavSectionId } from "../types/shared";
import { useWorkspace } from "../context/WorkspaceContext";
import { useVerticalNav } from "../../features/verticals/useVerticalNav";
import { ChooseTypeCard } from "../../features/onboarding/ChooseTypeCard";
import { openOnboarding } from "../../features/onboarding/openOnboarding";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/src/components/ui/collapsible";
import { Skeleton } from "@/src/components/ui/skeleton";
import {
  Sidebar as SidebarRoot,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarSeparator,
  useSidebar,
} from "@/src/components/ui/sidebar";

interface SidebarProps {
  language: "en" | "ar";
  activeSection?: NavSectionId | string;
  onSelectSection?: (s: NavSectionId) => void;
  invoiceCount?: number;
}

/** Small icon buttons in the sidebar chrome (collapse, close). */
const CHROME_BTN =
  "inline-flex size-8 items-center justify-center rounded-lg text-sidebar-foreground/60 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring cursor-pointer";

/**
 * The workspace navigation, built on the shadcn Sidebar. Must render inside a
 * `SidebarProvider` (see OsApp's Shell): desktop collapses to icons, below
 * `lg` it is a drawer opened from the header's menu button.
 */
export const Sidebar: React.FC<SidebarProps> = ({ language, activeSection = "home", onSelectSection, invoiceCount }) => {
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const { data, signOutDemo, businessType, serverRole, workspaceStatus } = useWorkspace();
  // Owner/admin of a business with no type yet: keep offering the choice (F-07).
  const needsType = workspaceStatus === "ready" && !businessType && (serverRole === "owner" || serverRole === "admin");
  const { state, isMobile, openMobile, toggleSidebar, setOpenMobile } = useSidebar();
  // Icon-only rail (desktop). The mobile drawer is always full width.
  const compact = state === "collapsed" && !isMobile;

  const me = data.team[0];
  const firstName = (me?.name || "").split(" ")[0];

  const activeOrdersCount = data.orders.filter((o) => !["Delivered", "Cancelled", "Returned"].includes(o.status)).length;

  // Navigation for this business type, its switched-on modules and this role.
  const { groups, vertical, loading, error, retry } = useVerticalNav({
    invoices: invoiceCount || undefined,
    "ops-orders": activeOrdersCount || undefined,
  });

  // Open state per group id; groups not toggled yet use their default.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const isOpenGroup = (id: string, fallback: boolean) => openGroups[id] ?? fallback;

  // Expand the group that holds the current page.
  const activeGroupId = groups.find((g) => g.items.some((item) => item.id === activeSection))?.id;
  useEffect(() => {
    if (activeGroupId) setOpenGroups((prev) => (prev[activeGroupId] ? prev : { ...prev, [activeGroupId]: true }));
  }, [activeGroupId]);

  // Keep the current page visible in a long menu (after the group opens).
  const navRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (loading) return;
    const id = window.setTimeout(() => {
      navRef.current?.querySelector('[data-sidebar="menu-button"][data-active]')?.scrollIntoView({ block: "nearest" });
    }, 250);
    return () => window.clearTimeout(id);
  }, [activeSection, loading, compact, openMobile]);

  const select = (s: NavSectionId) => {
    onSelectSection?.(s);
    if (isMobile) setOpenMobile(false);
  };

  // Collapsed-rail tooltips open towards the page (inline-end follows the DirectionProvider).
  const tip = (label: string) => ({ children: label, side: "inline-end" as const });

  return (
    <SidebarRoot
      side={isAr ? "right" : "left"}
      dir={isAr ? "rtl" : "ltr"}
      collapsible="icon"
      mobileTitle={t("Menu", "القائمة")}
      mobileDescription={t("Workspace navigation", "التنقل في مساحة العمل")}
    >
      <div className="rq-sidebar flex h-full min-h-0 w-full flex-col select-none">
        {/* Brand + collapse / close */}
        <SidebarHeader className="gap-0 border-b border-sidebar-border px-3 pt-4 pb-3 group-data-[collapsible=icon]:px-2">
          <div className="flex items-center justify-between gap-2 group-data-[collapsible=icon]:flex-col">
            <div className="flex min-w-0 items-center gap-2.5">
              <RaqimoLogo className="size-9 shrink-0 group-data-[collapsible=icon]:size-8" />
              <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                <p className="text-brand-gradient text-sm font-black tracking-wider">RAQIMO</p>
                <p className="truncate text-[10px] text-sidebar-foreground/60">
                  {t("Business Operating System", "نظام تشغيل الأعمال")}
                </p>
              </div>
            </div>
            {isMobile ? (
              <button type="button" onClick={() => setOpenMobile(false)} className={CHROME_BTN} aria-label={t("Close menu", "إغلاق القائمة")}>
                <X className="size-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleSidebar}
                className={CHROME_BTN}
                aria-expanded={!compact}
                aria-label={compact ? t("Expand sidebar", "توسيع القائمة") : t("Collapse sidebar", "طي القائمة")}
                title={`${compact ? t("Expand sidebar", "توسيع القائمة") : t("Collapse sidebar", "طي القائمة")} (Ctrl/⌘ B)`}
              >
                {compact ? <PanelLeftOpen className="size-4 rtl:rotate-180" /> : <PanelLeftClose className="size-4 rtl:rotate-180" />}
              </button>
            )}
          </div>

          {/* Greeting (hidden on the icon rail) */}
          <div className="mt-3 min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-bold leading-tight text-sidebar-foreground">
              {firstName ? t(`Welcome back, ${firstName}`, `مرحباً بعودتك، ${firstName}`) : t("Welcome back", "مرحباً بعودتك")}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-sidebar-foreground/65">
              <span className="size-2 shrink-0 rounded-full bg-brand-emerald" aria-hidden />
              <span className="truncate">{data.businessProfile.name}</span>
            </p>
            {loading ? (
              <Skeleton className="mt-2 h-5 w-28 rounded-lg" />
            ) : (
              vertical && (
                <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-800 dark:text-cyan-300">
                  <vertical.icon className="size-3 shrink-0" aria-hidden />
                  <span className="truncate">{isAr ? vertical.name.ar : vertical.name.en}</span>
                </p>
              )
            )}
          </div>
        </SidebarHeader>

        {needsType && (
          <div className="px-3 pt-3 group-data-[collapsible=icon]:px-2">
            {compact ? (
              <SidebarMenu className="items-center">
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={openOnboarding} tooltip={tip(t("Choose your business type", "اختر نوع نشاطك"))}
                    aria-label={t("Choose your business type", "اختر نوع نشاطك")} className="cursor-pointer text-brand-teal">
                    <Shapes aria-hidden />
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            ) : (
              <ChooseTypeCard t={t} variant="sidebar" />
            )}
          </div>
        )}

        {/* Navigation groups */}
        <SidebarContent ref={navRef} className="rq-sidebar-nav gap-0 py-2 group-data-[collapsible=icon]:overflow-y-auto" aria-busy={loading || undefined}>
          {error ? (
            <SidebarGroup>
              {compact ? (
                <SidebarMenu className="items-center">
                  <SidebarMenuItem>
                    <SidebarMenuButton onClick={retry} tooltip={tip(t("Menu didn't load — try again", "لم تُحمَّل القائمة — حاول مجددًا"))}
                      aria-label={t("The menu didn't load. Try again", "لم تُحمَّل القائمة. حاول مرة أخرى")} className="cursor-pointer text-amber-500">
                      <RefreshCw aria-hidden />
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              ) : (
                <div role="alert" className="mx-1 space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-sidebar-foreground">
                    <AlertTriangle className="size-4 shrink-0 text-amber-500" aria-hidden />
                    {t("We couldn't load your menu", "تعذّر تحميل القائمة")}
                  </p>
                  <p className="text-[11px] leading-relaxed text-sidebar-foreground/70">
                    {t("Raqimo is taking longer than usual to answer. Check your connection, then try again.", "يستغرق رقيمو وقتًا أطول من المعتاد للرد. تحقّق من اتصالك ثم حاول مرة أخرى.")}
                  </p>
                  <button type="button" onClick={retry}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-sidebar-accent px-3 text-xs font-bold text-sidebar-foreground outline-none hover:bg-sidebar-accent/80 focus-visible:ring-2 focus-visible:ring-sidebar-ring in-data-[mobile=true]:h-11">
                    <RefreshCw className="size-3.5" aria-hidden />{t("Try again", "حاول مرة أخرى")}
                  </button>
                </div>
              )}
            </SidebarGroup>
          ) : loading ? (
            <SidebarGroup role="status" aria-label={t("Loading menu", "جارٍ تحميل القائمة")}>
              <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                {Array.from({ length: 7 }).map((_, i) => (
                  <SidebarMenuItem key={i}>
                    <SidebarMenuSkeleton showIcon className="group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:[&>[data-sidebar=menu-skeleton-text]]:hidden" />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ) : (
            groups.map((group, gi) => {
              const open = compact ? true : isOpenGroup(group.id, group.defaultOpen);
              const groupLabel = isAr ? group.ar : group.en;
              return (
                <Collapsible
                  key={group.id}
                  open={open}
                  onOpenChange={(next) => {
                    if (!compact) setOpenGroups((prev) => ({ ...prev, [group.id]: next }));
                  }}
                  className="group/collapsible"
                >
                  <SidebarGroup className="py-1.5">
                    {compact ? (
                      gi > 0 && <SidebarSeparator className="mx-1 mb-1.5" />
                    ) : (
                      <SidebarGroupLabel
                        render={<CollapsibleTrigger />}
                        className="h-7 w-full cursor-pointer px-2.5 text-[10px] font-bold tracking-wider text-sidebar-foreground/55 uppercase hover:text-sidebar-foreground/85"
                      >
                        <span className="truncate">{groupLabel}</span>
                        {open ? (
                          <ChevronDown className="ms-auto size-3.5" aria-hidden />
                        ) : (
                          <ChevronRight className="ms-auto size-3.5 rtl:rotate-180" aria-hidden />
                        )}
                      </SidebarGroupLabel>
                    )}
                    <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
                      <SidebarGroupContent>
                        <SidebarMenu className="mt-1 group-data-[collapsible=icon]:items-center">
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            const active = activeSection === item.id;
                            const label = isAr ? item.ar : item.en;
                            const lockedHint = isAr ? "ضمن باقة أعلى" : "On a higher plan";
                            return (
                              <SidebarMenuItem key={item.id}>
                                <SidebarMenuButton
                                  data-tour={`nav-${item.id}`}
                                  isActive={active}
                                  aria-current={active ? "page" : undefined}
                                  aria-label={item.badge !== undefined ? `${label} (${item.badge})` : item.locked ? `${label} (${lockedHint})` : label}
                                  tooltip={tip(label)}
                                  onClick={() => select(item.id)}
                                  className="relative h-9 cursor-pointer text-[13px] text-sidebar-foreground/75 in-data-[mobile=true]:h-11 group-has-data-[sidebar=menu-badge]/menu-item:pe-10"
                                >
                                  <Icon aria-hidden />
                                  <span>{label}</span>
                                  {item.locked && item.badge === undefined && (
                                    <Lock aria-hidden data-slot="plan-lock" className="ms-auto size-3.5! opacity-60 group-data-[collapsible=icon]:hidden" />
                                  )}
                                  {item.badge !== undefined && (
                                    <span
                                      aria-hidden
                                      className="absolute top-1 end-1 hidden size-2 rounded-full bg-brand-teal group-data-[collapsible=icon]:block"
                                    />
                                  )}
                                </SidebarMenuButton>
                                {item.badge !== undefined && (
                                  <SidebarMenuBadge
                                    aria-hidden
                                    className="end-2 top-1/2! -translate-y-1/2 rounded-md bg-sidebar-accent px-1.5 font-mono text-[10px] font-bold text-sidebar-foreground/85"
                                  >
                                    {item.badge}
                                  </SidebarMenuBadge>
                                )}
                              </SidebarMenuItem>
                            );
                          })}
                        </SidebarMenu>
                      </SidebarGroupContent>
                    </CollapsibleContent>
                  </SidebarGroup>
                </Collapsible>
              );
            })
          )}
        </SidebarContent>

        {/* Plan + account */}
        <SidebarFooter className="gap-2 border-t border-sidebar-border p-3 group-data-[collapsible=icon]:px-2">
          <button
            type="button"
            onClick={() => select("settings-plan")}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-sidebar-border bg-sidebar-accent p-2.5 text-start outline-none transition-colors hover:border-brand-teal/40 focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:hidden in-data-[mobile=true]:min-h-11"
          >
            <span className="truncate text-[11px] font-bold text-sidebar-foreground">{t("Subscription & plan", "الاشتراك والخطة")}</span>
            <span className="flex shrink-0 items-center gap-1 rounded-xl bg-brand-gradient px-2.5 py-1 text-[10px] font-bold text-white shadow-[0_6px_16px_-8px_rgba(31,166,201,.9)]">
              <CreditCard className="size-3" aria-hidden />
              <span>{t("Plans", "الخطط")}</span>
            </span>
          </button>

          <SidebarMenu className="flex-row items-center gap-1 group-data-[collapsible=icon]:flex-col">
            <SidebarMenuItem className="min-w-0 flex-1 group-data-[collapsible=icon]:flex-none">
              <SidebarMenuButton
                size="lg"
                onClick={() => select("settings-profile")}
                tooltip={tip(me?.email || t("Profile", "الملف الشخصي"))}
                aria-label={t(`Profile — ${me?.email ?? ""}`, `الملف الشخصي — ${me?.email ?? ""}`)}
                className="h-11 cursor-pointer gap-2.5 px-2"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-cyan-500/30 bg-cyan-500/15 text-xs font-bold text-cyan-800 dark:text-cyan-300">
                  {me?.initials}
                </span>
                <span dir="ltr" className="truncate text-start font-mono text-xs text-sidebar-foreground/80">{me?.email}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={signOutDemo}
                tooltip={tip(t("Sign out", "تسجيل الخروج"))}
                aria-label={t("Sign out", "تسجيل الخروج")}
                className="size-9 cursor-pointer justify-center p-0 text-sidebar-foreground/60 hover:text-rose-500 in-data-[mobile=true]:size-11"
              >
                <LogOut aria-hidden className="rtl:rotate-180" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </div>
    </SidebarRoot>
  );
};
