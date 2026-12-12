import React, { useEffect, useState } from "react";
import { RaqimoLogo } from "./RaqimoLogo";
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  Wallet,
  Users,
  Package,
  BarChart3,
  Sparkles,
  CreditCard,
  LogOut,
  X,
  ChevronDown,
  ChevronRight,
  UserPlus,
  Building2,
  Handshake,
  Activity,
  CalendarClock,
  CheckSquare,
  FolderKanban,
  Kanban,
  CalendarDays,
  GanttChart,
  Timer,
  Briefcase,
  MessageSquare,
  Megaphone,
  Boxes,
  ArrowLeftRight,
  ShoppingBag,
  PackageCheck,
  Truck,
  MapPin,
  UsersRound,
  UserCheck,
  Clock,
  CalendarRange,
  ShieldCheck,
  Award,
  PieChart,
  Cpu,
  Zap,
  History,
  Plug,
  Terminal,
  Webhook,
  RefreshCw,
  Settings,
  Sliders,
  Bell,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { NavSectionId } from "../types/shared";
import { useWorkspace } from "../context/WorkspaceContext";
import { useAccess } from "../v2/shared";
import type { ModuleKey } from "../../lib/osApi";

interface SidebarProps {
  language: "en" | "ar";
  isOpen?: boolean;
  onClose?: () => void;
  activeSection?: NavSectionId | string;
  onSelectSection?: (s: NavSectionId) => void;
  invoiceCount?: number;
}

interface NavGroupConfig {
  id: string;
  titleEn: string;
  titleAr: string;
  defaultOpen?: boolean;
  items: Array<{
    id: NavSectionId;
    en: string;
    ar: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string;
  }>;
}

export const Sidebar: React.FC<SidebarProps> = ({
  language,
  isOpen = false,
  onClose,
  activeSection = "reports",
  onSelectSection,
  invoiceCount = 6,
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


  // Real modules only (each backed by the API), filtered by this person's role
  // and the business's enabled modules (GET /workspace/context).
  const access = useAccess();
  const MODULE_OF: Partial<Record<NavSectionId, ModuleKey>> = {
    "crm-deals": "crm", "crm-leads": "crm", "crm-followups": "crm",
    "tasks-my": "tasks", "tasks-projects": "projects",
    products: "products", "ops-fulfillment": "pos", "ops-orders": "orders", "ops-inventory": "inventory", "ops-deliveries": "deliveries",
    "hr-employees": "team", "hr-attendance": "attendance", "hr-leave": "attendance",
    invoices: "invoices", "new-invoice": "invoices", expenses: "expenses", customers: "customers", reports: "reports", "finance-analytics": "reports",
    ai: "ai", "ai-history": "ai", "settings-profile": "settings", "settings-workspace": "settings", "settings-security": "settings", "settings-plan": "settings",
  };
  const WRITE_ONLY: Partial<Record<NavSectionId, ModuleKey>> = { "new-invoice": "invoices" };
  const allowed = (id: NavSectionId) => {
    const m = MODULE_OF[id];
    if (!m) return true;
    if (WRITE_ONLY[id] && !access.canWrite(WRITE_ONLY[id]!)) return false;
    return access.can(m);
  };
  const isCourier = access.role === "courier";
  const allGroups: NavGroupConfig[] = [
    {
      id: "command", titleEn: "Today", titleAr: "اليوم", defaultOpen: true,
      items: [{ id: "home", en: access.isEmployee ? "My day" : "Business overview", ar: access.isEmployee ? "يومي" : "نظرة عامة", icon: LayoutDashboard }],
    },
    {
      id: "sales", titleEn: "Sales", titleAr: "المبيعات", defaultOpen: true,
      items: [
        { id: "crm-deals", en: "Deals & pipeline", ar: "الصفقات", icon: Handshake },
        { id: "crm-leads", en: "Leads & contacts", ar: "العملاء المحتملون", icon: UserPlus },
        { id: "crm-followups", en: "Follow-ups", ar: "المتابعات", icon: CalendarClock },
      ],
    },
    {
      id: "operations", titleEn: "Operations", titleAr: "العمليات", defaultOpen: true,
      items: [
        { id: "ops-fulfillment", en: "Quick sale (POS)", ar: "بيع سريع (كاشير)", icon: PackageCheck },
        { id: "ops-orders", en: "Orders", ar: "الطلبات", icon: ShoppingBag },
        { id: "ops-inventory", en: "Stock", ar: "المخزون", icon: Boxes },
        { id: "ops-deliveries", en: isCourier ? "My deliveries" : "Deliveries & map", ar: isCourier ? "توصيلاتي" : "التوصيل والخريطة", icon: Truck },
        { id: "products", en: "Products & services", ar: "المنتجات والخدمات", icon: Package },
      ],
    },
    {
      id: "workspace", titleEn: "Work", titleAr: "العمل", defaultOpen: true,
      items: [
        { id: "tasks-my", en: "Tasks", ar: "المهام", icon: CheckSquare },
        { id: "tasks-projects", en: "Projects", ar: "المشاريع", icon: FolderKanban },
      ],
    },
    {
      id: "hr", titleEn: "Team", titleAr: "الفريق", defaultOpen: false,
      items: [
        { id: "hr-employees", en: "Members & access", ar: "الأعضاء والصلاحيات", icon: UserCheck },
        { id: "hr-attendance", en: "Attendance", ar: "الحضور", icon: MapPin },
        { id: "hr-leave", en: "Leave", ar: "الإجازات", icon: CalendarRange },
      ],
    },
    {
      id: "finance", titleEn: "Finance", titleAr: "المالية", defaultOpen: true,
      items: [
        { id: "invoices", en: "Invoices", ar: "الفواتير", icon: FileText, badge: invoiceCount },
        { id: "new-invoice", en: "New invoice", ar: "فاتورة جديدة", icon: PlusCircle },
        { id: "expenses", en: "Expenses", ar: "المصروفات", icon: Wallet },
        { id: "customers", en: "Customers", ar: "العملاء", icon: Users },
        { id: "reports", en: "Reports", ar: "التقارير", icon: BarChart3 },
        { id: "finance-analytics", en: "Business analytics", ar: "تحليلات شاملة", icon: PieChart },
      ],
    },
    {
      id: "intelligence", titleEn: "Raqimo Intelligence", titleAr: "ذكاء رقيمو", defaultOpen: false,
      items: [
        { id: "ai", en: "Raqimo AI", ar: "رقيمو AI", icon: Sparkles },
        { id: "ai-history", en: "AI actions history", ar: "سجل إجراءات AI", icon: History },
      ],
    },
    {
      id: "settings", titleEn: "Settings", titleAr: "الإعدادات", defaultOpen: false,
      items: [
        { id: "settings-workspace", en: "Business setup", ar: "إعداد النشاط", icon: Sliders },
        { id: "settings-profile", en: "Business profile", ar: "ملف المنشأة", icon: Settings },
        { id: "settings-notifications", en: "Notifications", ar: "التنبيهات", icon: Bell },
        { id: "settings-security", en: "Security", ar: "الأمان", icon: Lock },
        { id: "settings-plan", en: "Subscription & plan", ar: "الاشتراك والخطة", icon: CreditCard },
      ],
    },
  ];
  const groups = allGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => allowed(i.id)) }))
    .filter((g) => g.items.length > 0);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    groups.forEach((g) => {
      initial[g.id] = Boolean(g.defaultOpen);
    });
    return initial;
  });

  // Automatically expand the group containing the currently active section
  useEffect(() => {
    const ownerGroup = groups.find((g) => g.items.some((item) => item.id === activeSection));
    if (ownerGroup) {
      setOpenGroups((prev) => (prev[ownerGroup.id] ? prev : { ...prev, [ownerGroup.id]: true }));
    }
  }, [activeSection]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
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
        </div>
      )}

      {/* Nav groups */}
      <div className="rq-side-nav flex-1 overflow-y-auto space-y-4 py-3 no-scrollbar">
        {groups.map((group) => {
          const isGroupOpen = compact ? true : Boolean(openGroups[group.id]);
          return (
            <div key={group.id}>
              {!compact ? (
                <button
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center justify-between px-2.5 text-[10px] uppercase font-bold tracking-wider text-white/40 hover:text-white/70 cursor-pointer"
                >
                  <span className="truncate">{isAr ? group.titleAr : group.titleEn}</span>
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
          <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#0F0F0F] border border-white/5">
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-white block truncate">
                {data.businessProfile.planName}
              </span>
              <span className="text-[10px] text-emerald-400 font-mono">{data.businessProfile.planStatus}</span>
            </div>
            <button
              onClick={() => onSelectSection?.("settings-plan")}
              className="px-2.5 py-1 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <CreditCard className="w-3 h-3" />
              <span>{isAr ? "الخطط" : "Plans"}</span>
            </button>
          </div>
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
