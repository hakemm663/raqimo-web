import type React from "react";
import {
  Activity, ArrowLeftRight, Award, BarChart3, Bell, Boxes, Briefcase, Building2, CalendarClock, CalendarDays,
  CalendarRange, CheckSquare, Clock, CreditCard, FileSignature, FileText, FolderKanban, GanttChart, Handshake, History, Kanban,
  LayoutDashboard, Lock, MapPin, Megaphone, MessageSquare, Package, PackageCheck, Plug, PlugZap, PlusCircle,
  Monitor, Receipt, Settings, ShieldCheck, ShoppingBag, Sliders, Sparkles, ListChecks, Timer, Truck, UserCheck, UserPlus, Users, UsersRound,
  Scale, Wallet, Webhook, Zap, ChefHat, PackagePlus, UserRoundCheck, Radio, Workflow, BookOpen, Terminal, RefreshCw,
} from "lucide-react";
import type { NavSectionId } from "../../os/types/shared";

/** Backend module keys (raqimo-backend `workspace.presets.ts` → MODULES). */
export type ModuleKey =
  | "dashboard" | "invoices" | "expenses" | "customers" | "products" | "proposals" | "crm" | "orders" | "pos"
  | "inventory" | "deliveries" | "projects" | "tasks" | "team" | "attendance" | "reports" | "ai" | "social" | "settings" | "purchasing" | "workflows";

export interface Label { en: string; ar: string }

export interface SectionDef extends Label {
  id: NavSectionId;
  icon: React.ComponentType<{ className?: string }>;
  /**
   * Backend module that must be switched on for the business AND open to the
   * caller's role (`/workspace/context` → `modules`). No module = always shown.
   */
  module?: ModuleKey;
  /**
   * Customer channels are shared by every business type, but the backend has
   * no preset that turns `social` on. Shown to owners/admins always, and to
   * other roles only when they can open CRM (the API's own rule).
   */
  channel?: boolean;
  /** Owner/admin only. */
  managerOnly?: boolean;
  /** Creates invoices: owner/admin/accountant only (the API's invoice write roles; sales reads). */
  invoiceWriter?: boolean;
  /** Only these roles (the API has the same list). */
  roles?: readonly string[];
  /** Only these kinds of business. */
  types?: readonly string[];
}

/** What a person types or remembers, for the page they mean. */
export const SHORT_NAMES: Record<string, NavSectionId> = {
  tasks: "tasks-my", projects: "tasks-projects", calendar: "tasks-calendar", leads: "crm-leads", contacts: "crm-contacts", companies: "crm-companies",
  deals: "crm-deals", crm: "crm-overview", followups: "crm-followups", team: "hr-employees", employees: "hr-employees", attendance: "hr-attendance", leave: "hr-leave",
  inbox: "social-inbox", posts: "social-publishing", channels: "social-channels", orders: "ops-orders", inventory: "ops-inventory", stock: "ops-inventory", deliveries: "ops-deliveries",
  settings: "settings-profile", billing: "settings-plan",
};

const S = (
  id: NavSectionId, en: string, ar: string, icon: SectionDef["icon"],
  extra: Partial<Pick<SectionDef, "module" | "channel" | "managerOnly" | "invoiceWriter" | "roles" | "types">> = {},
): SectionDef => ({ id, en, ar, icon, ...extra });

/**
 * Every page the workspace can route to, with its default label. The order
 * here is the order of the generic navigation (businesses with no type yet).
 */
export const SECTION_DEFS: readonly SectionDef[] = [
  S("home", "Business Overview", "نظرة عامة للأعمال", LayoutDashboard, { module: "dashboard" }),
  S("approvals", "Waiting for you", "في انتظارك", UserRoundCheck, { roles: ["owner", "admin", "accountant", "sales", "staff"] }),

  S("crm-overview", "Sales Overview", "نظرة عامة على المبيعات", LayoutDashboard, { module: "crm" }),
  S("crm-leads", "Leads", "العملاء المحتملون", UserPlus, { module: "crm" }),
  S("crm-contacts", "Contacts", "جهات الاتصال", Users, { module: "crm" }),
  S("crm-companies", "Companies", "الشركات", Building2, { module: "crm" }),
  S("crm-deals", "Deals & Pipeline", "الصفقات", Handshake, { module: "crm" }),
  S("proposals", "Proposals", "عروض الأسعار", FileSignature, { module: "proposals" }),
  S("crm-activities", "Activities", "الأنشطة", Activity, { module: "crm" }),
  S("crm-followups", "Follow-ups", "المتابعات", CalendarClock, { module: "crm" }),
  S("social-inbox", "Social Inbox", "صندوق الرسائل", MessageSquare, { module: "crm", channel: true }),
  S("social-publishing", "Publishing & Ads", "النشر والحملات", Megaphone, { module: "crm", channel: true }),
  S("social-channels", "Channels & AI", "القنوات والذكاء", PlugZap, { module: "crm", channel: true, managerOnly: true }),
  S("social-usage", "Usage & pricing", "الاستخدام والأسعار", Receipt, { module: "crm", channel: true, managerOnly: true }),

  S("tasks-overview", "Tasks Overview", "نظرة عامة المهام", LayoutDashboard, { module: "tasks" }),
  S("tasks-my", "My Tasks", "المهام", CheckSquare, { module: "tasks" }),
  S("tasks-work", "My Day", "يومي", Briefcase, { module: "tasks" }),
  S("tasks-projects", "Projects", "المشاريع", FolderKanban, { module: "projects" }),
  S("tasks-boards", "Boards", "اللوحات", Kanban, { module: "tasks" }),
  S("tasks-calendar", "Calendar", "التقويم", CalendarDays, { module: "tasks" }),
  S("tasks-timeline", "Timeline", "الخط الزمني", GanttChart, { module: "tasks" }),
  S("tasks-workload", "Workload", "عبء العمل", Timer, { module: "tasks", managerOnly: true }),

  S("products", "Products & Services", "المنتجات والخدمات", Package, { module: "products" }),
  S("ops-inventory", "Inventory & Warehouses", "المخزون والمستودعات", Boxes, { module: "inventory" }),
  S("ops-movements", "Stock Movements", "حركات المخزون", ArrowLeftRight, { module: "inventory" }),
  S("ops-purchasing", "Purchasing", "المشتريات", PackagePlus, { module: "purchasing", roles: ["owner", "admin", "accountant", "staff"] }),
  S("kitchen", "Kitchen", "المطبخ", ChefHat, { module: "orders", types: ["restaurant"] }),
  S("pos", "Cashier screen", "شاشة الكاشير", Monitor, { module: "pos" }),
  S("ops-orders", "Orders", "الطلبات", ShoppingBag, { module: "orders" }),
  S("ops-fulfillment", "Fulfillment", "التجهيز والتغليف", PackageCheck, { module: "orders" }),
  S("ops-deliveries", "Deliveries & Map", "التوصيل والخريطة", Truck, { module: "deliveries" }),
  S("ops-tracking", "Customer Tracking", "تتبع العميل", MapPin, { module: "deliveries" }),

  S("hr-overview", "Team Overview", "نظرة عامة الفريق", UsersRound, { module: "attendance" }),
  S("hr-employees", "Employees", "الموظفون", UserCheck, { module: "attendance" }),
  S("hr-attendance", "Attendance", "الحضور والانصراف", MapPin, { module: "attendance" }),
  S("hr-shifts", "Shifts & Schedule", "الورديات والجدول", Clock, { module: "attendance" }),
  S("hr-leave", "Leave Requests", "الإجازات", CalendarRange, { module: "attendance" }),
  S("hr-approvals", "HR Approvals", "اعتمادات الفريق", CheckSquare, { module: "attendance", managerOnly: true }),
  S("hr-roles", "Roles & Permissions", "الأدوار والصلاحيات", ShieldCheck, { module: "attendance", managerOnly: true }),
  S("hr-performance", "Performance & Goals", "الأداء والأهداف", Award, { module: "attendance" }),

  S("invoices", "Invoices", "الفواتير", FileText, { module: "invoices" }),
  S("new-invoice", "New invoice", "فاتورة جديدة", PlusCircle, { module: "invoices", invoiceWriter: true }),
  S("expenses", "Expenses", "المصروفات", Wallet, { module: "expenses" }),
  S("customers", "Customers", "العملاء", Users, { module: "customers" }),
  S("reports", "Reports", "التقارير", BarChart3, { module: "reports" }),
  S("accounts", "Accounts", "الحسابات", Scale, { module: "reports", roles: ["owner", "admin", "accountant"] }),

  S("ai", "AI Agents Hub", "وكلاء رقيمو AI", Sparkles, { module: "ai" }),
  S("live", "Live view", "نشاطك الآن", Radio, { module: "workflows", managerOnly: true }),
  S("workflows", "My workflows", "مسارات العمل", Workflow, { module: "workflows", managerOnly: true }),
  S("ai-automations", "Automations & Rules", "الأتمتة والتذكيرات", Zap, { module: "ai" }),
  S("ai-history", "Audit & AI History", "سجل التدقيق وAI", History, { module: "ai" }),

  S("conn-integrations", "Integrations", "التكاملات", Plug, { managerOnly: true }),
  S("conn-webhooks", "Webhooks", "الويب هوك", Webhook, { managerOnly: true }),
  S("conn-rest", "REST API tester", "اختبار REST", Terminal, { managerOnly: true }),
  S("conn-sync", "Sync rules", "قواعد المزامنة", RefreshCw, { managerOnly: true }),

  S("settings-profile", "Business Profile", "ملف المنشأة", Settings),
  S("settings-workspace", "Workspace & Currency", "إعدادات العملة والمخزون", Sliders, { managerOnly: true }),
  S("settings-notifications", "Notifications", "التنبيهات", Bell),
  S("settings-security", "Security & Access", "الأمان والصلاحيات", Lock),
  S("settings-plan", "Subscription & Plan", "الاشتراك والخطة", CreditCard, { managerOnly: true }),
  S("settings-ai", "Business & AI knowledge", "معرفة النشاط والذكاء", Sparkles, { managerOnly: true }),
  S("settings-automations", "Onboarding checklists", "قوائم التهيئة", ListChecks, { managerOnly: true }),

  S("system-health", "System health", "حالة النظام", Activity),
  S("docs", "Raqimo Docs", "توثيق رقيمو", BookOpen),
];

export const SECTION_BY_ID: ReadonlyMap<NavSectionId, SectionDef> = new Map(SECTION_DEFS.map((s) => [s.id, s]));

/** Every routed section id (`/app/<id>`). */
export const ALL_SECTIONS: NavSectionId[] = SECTION_DEFS.map((s) => s.id);

/**
 * Routed (deep links and reloads work) but never listed in the sidebar: the
 * docs open from the header, the connection sub-pages from the tabs on the
 * Integrations page, System health from the profile menu of Raqimo's own owner (webhooks and the REST tester sit there under "Developer",
 * owners/admins only, so SME owners are not shown developer material first).
 */
export const OFF_SIDEBAR_SECTIONS: ReadonlySet<NavSectionId> = new Set<NavSectionId>(["docs", "system-health", "conn-webhooks", "conn-rest", "conn-sync"]);

/** What employees call the self-service HR pages. */
export const SELF_SERVICE_LABEL: Partial<Record<NavSectionId, Label>> = {
  "hr-overview": { en: "My HR", ar: "شؤوني" },
  "hr-employees": { en: "My profile & contract", ar: "ملفي وعقدي" },
  "hr-attendance": { en: "Check in / out", ar: "تسجيل الحضور" },
  "hr-shifts": { en: "My shift", ar: "ورديتي" },
  "hr-leave": { en: "My leave", ar: "إجازاتي" },
  "hr-performance": { en: "My goals", ar: "أهدافي" },
};
