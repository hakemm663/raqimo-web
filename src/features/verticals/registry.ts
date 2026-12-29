import type React from "react";
import {
  Armchair, Briefcase, Building2, Handshake, LayoutGrid, Pill, ShoppingBag, Store, UtensilsCrossed,
} from "lucide-react";
import type { NavSectionId } from "../../os/types/shared";
import type { Label } from "./sections";

/**
 * Business types the backend accepts (raqimo-backend `workspace.presets.ts`
 * → BUSINESS_TYPES). Keep this list identical: `PATCH /workspace/profile`
 * rejects anything else. "technology" and "photography" are not here because
 * the backend has no such type yet — add them only after it does.
 */
export const BUSINESS_TYPES = [
  "freelancer", "agency", "services", "retail", "pharmacy", "furniture", "restaurant", "ecommerce", "other",
] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export function isBusinessType(v: unknown): v is BusinessType {
  return typeof v === "string" && (BUSINESS_TYPES as readonly string[]).includes(v);
}

/** A nav entry: a section id, or a section id with this vertical's own label. */
export type NavEntry = NavSectionId | { id: NavSectionId; en: string; ar: string };

export interface NavGroupDef extends Label {
  id: string;
  defaultOpen?: boolean;
  items: NavEntry[];
}

/** Words that change with the business type. */
export interface Terminology {
  customer: Label;
  customers: Label;
  product: Label;
  products: Label;
  order: Label;
  orders: Label;
}

/** Overview panels, in display order (see `dashboard.ts` for who sees each). */
export type WidgetId =
  | "sales" | "team" | "ai" | "topCustomers" | "topProducts" | "aging" | "stock" | "operations";

export interface VerticalDefinition {
  id: BusinessType;
  name: Label;
  description: Label;
  icon: React.ComponentType<{ className?: string }>;
  terms: Terminology;
  /**
   * Vertical-specific groups. The shared tail (channels, AI, settings) is
   * appended by `buildNav`, and any enabled page not listed lands in "More".
   */
  nav: NavGroupDef[];
  /** Overview panels for this vertical, most important first. */
  dashboard: WidgetId[];
}

const L = (en: string, ar: string): Label => ({ en, ar });
const named = (id: NavSectionId, en: string, ar: string): NavEntry => ({ id, en, ar });

const TERMS_DEFAULT: Terminology = {
  customer: L("Customer", "عميل"),
  customers: L("Customers", "العملاء"),
  product: L("Product", "منتج"),
  products: L("Products", "المنتجات"),
  order: L("Order", "طلب"),
  orders: L("Orders", "الطلبات"),
};
const TERMS_CLIENTS: Terminology = {
  ...TERMS_DEFAULT,
  customer: L("Client", "عميل"),
  customers: L("Clients", "العملاء"),
  product: L("Service", "خدمة"),
  products: L("Services", "الخدمات"),
};

/** Money pages every vertical shares; `extra` goes before Reports. */
const moneyGroup = (open: boolean, ...extra: NavEntry[]): NavGroupDef => ({
  id: "money",
  en: "Money",
  ar: "المالية",
  defaultOpen: open,
  items: ["invoices", "new-invoice", "expenses", ...extra, "reports", "accounts"],
});

const teamGroup = (open = false): NavGroupDef => ({
  id: "team",
  en: "Team",
  ar: "الفريق",
  defaultOpen: open,
  items: ["hr-overview", "hr-employees", "hr-attendance", "hr-shifts", "hr-leave", "hr-approvals", "hr-roles", "hr-performance"],
});

/** Groups appended to every typed vertical, in this order. */
export const SHARED_TAIL: NavGroupDef[] = [
  {
    id: "channels",
    en: "Customer Channels",
    ar: "قنوات العملاء",
    items: ["social-inbox", "social-publishing", "social-channels", "social-usage"],
  },
  {
    id: "intelligence",
    en: "Raqimo AI",
    ar: "ذكاء رقيمو",
    items: ["live", "ai", "workflows", "ai-automations", "ai-history"],
  },
  {
    id: "settings",
    en: "Settings",
    ar: "الإعدادات",
    items: [
      "settings-profile", "settings-ai", "settings-automations", "settings-workspace", "settings-notifications", "settings-security", "settings-plan",
      "conn-integrations",
    ],
  },
];

/**
 * Navigation for a business that has not picked a type (and for "other"):
 * the full, generic workspace, grouped as it always was.
 */
export const GENERIC_NAV: NavGroupDef[] = [
  { id: "command", en: "Command Center", ar: "مركز القيادة", defaultOpen: true, items: ["home", "approvals"] },
  {
    id: "sales", en: "Sales & Social", ar: "المبيعات والتواصل", defaultOpen: true,
    items: [
      "crm-overview", "crm-leads", "crm-contacts", "crm-companies", "crm-deals", "proposals", "crm-activities", "crm-followups",
      "social-inbox", "social-publishing", "social-channels", "social-usage",
    ],
  },
  {
    id: "workspace", en: "Workspace & Tasks", ar: "المهام والمشاريع",
    items: [
      "tasks-overview", "tasks-my", "tasks-work", "tasks-projects", "tasks-boards", "tasks-calendar", "tasks-timeline",
      "tasks-workload",
    ],
  },
  {
    id: "operations", en: "Operations & Stock", ar: "العمليات والمخزون", defaultOpen: true,
    items: ["products", "ops-inventory", "ops-purchasing", "ops-orders", "ops-deliveries"],
  },
  { ...teamGroup(), id: "hr", en: "Team", ar: "الفريق" },
  {
    id: "finance", en: "Finance & Analytics", ar: "المالية والتحليلات", defaultOpen: true,
    items: ["invoices", "new-invoice", "expenses", "customers", "reports", "accounts"],
  },
  { id: "intelligence", en: "Raqimo Intelligence", ar: "ذكاء رقيمو AI", items: ["live", "ai", "workflows", "ai-automations", "ai-history"] },
  { id: "connections", en: "Connections", ar: "التكاملات والربط", items: ["conn-integrations"] },
  {
    id: "settings", en: "Settings", ar: "الإعدادات",
    items: ["settings-profile", "settings-ai", "settings-automations", "settings-workspace", "settings-notifications", "settings-security", "settings-plan"],
  },
];

/**
 * Navigation for a business that has not picked its type yet (F-07): the
 * everyday money tools only (12 items), so a new owner is not handed ~50
 * pages. Choosing the type in the setup wizard unlocks that type's menu.
 * Every other page still opens from a link; it is just not listed.
 */
export const STARTER_NAV: NavGroupDef[] = [
  { id: "command", en: "Start here", ar: "ابدأ هنا", defaultOpen: true, items: ["home"] },
  {
    id: "finance", en: "Money", ar: "المال", defaultOpen: true,
    items: ["invoices", "new-invoice", "expenses", "customers", "products", "reports"],
  },
  { id: "intelligence", en: "Raqimo AI", ar: "ذكاء رقيمو", defaultOpen: true, items: ["ai"] },
  {
    id: "settings", en: "Settings", ar: "الإعدادات", defaultOpen: true,
    items: ["settings-profile", "settings-plan", "settings-security", "conn-integrations"],
  },
];

/** Panels for an untyped business and for "other": universal, real-data panels. */
export const GENERIC_DASHBOARD: WidgetId[] = ["sales", "team", "aging", "topCustomers", "topProducts", "ai"];

export const VERTICALS: Record<BusinessType, VerticalDefinition> = {
  freelancer: {
    id: "freelancer",
    name: L("Freelancer", "مستقل / فريلانسر"),
    description: L(
      "Designers, developers, marketers and consultants working on their own.",
      "للمصممين والمطورين والمسوقين والاستشاريين المستقلين.",
    ),
    icon: Briefcase,
    terms: TERMS_CLIENTS,
    nav: [
      {
        id: "clients", en: "Clients & Sales", ar: "العملاء والمبيعات", defaultOpen: true,
        items: [
          named("home", "Overview", "نظرة عامة"),
          "approvals",
          named("customers", "Clients", "العملاء"),
          "crm-leads",
          named("crm-deals", "Pipeline", "خط الصفقات"),
          "proposals",
          "crm-followups",
          named("products", "Services", "الخدمات"),
        ],
      },
      {
        id: "work", en: "Projects & Tasks", ar: "المشاريع والمهام", defaultOpen: true,
        items: ["tasks-projects", named("tasks-my", "Tasks", "المهام"), "tasks-calendar"],
      },
      moneyGroup(true),
      teamGroup(),
    ],
    dashboard: ["topCustomers", "aging", "sales", "topProducts", "ai"],
  },

  agency: {
    id: "agency",
    name: L("Agency", "وكالة"),
    description: L(
      "Marketing agencies, software studios and consulting firms with a team.",
      "لوكالات التسويق وشركات البرمجة ومكاتب الاستشارات.",
    ),
    icon: Building2,
    terms: TERMS_CLIENTS,
    nav: [
      {
        id: "clients", en: "Clients & Deals", ar: "العملاء والصفقات", defaultOpen: true,
        items: [
          named("home", "Agency Overview", "نظرة عامة للوكالة"),
          "approvals",
          named("customers", "Clients", "العملاء"),
          "crm-leads",
          named("crm-deals", "Pipeline", "خط الصفقات"),
          "proposals",
          "crm-activities",
          "crm-followups",
          named("products", "Services", "الخدمات"),
        ],
      },
      {
        id: "delivery", en: "Delivery", ar: "التنفيذ", defaultOpen: true,
        items: ["tasks-projects", "tasks-boards", named("tasks-my", "Tasks", "المهام"), "tasks-timeline", "tasks-workload"],
      },
      teamGroup(),
      moneyGroup(true),
    ],
    dashboard: ["sales", "team", "topCustomers", "aging", "topProducts", "ai"],
  },

  services: {
    id: "services",
    name: L("Service business", "شركة خدمات"),
    description: L(
      "Clinics, salons, maintenance, training and other businesses that sell services.",
      "للعيادات والصالونات والصيانة والتدريب وكل من يبيع خدمات.",
    ),
    icon: Handshake,
    terms: TERMS_CLIENTS,
    nav: [
      {
        id: "clients", en: "Clients & Sales", ar: "العملاء والمبيعات", defaultOpen: true,
        items: [
          named("home", "Overview", "نظرة عامة"),
          "approvals",
          named("customers", "Clients", "العملاء"),
          "crm-leads",
          named("crm-deals", "Pipeline", "خط الصفقات"),
          "proposals",
          "crm-followups",
          named("products", "Services", "الخدمات"),
        ],
      },
      {
        id: "work", en: "Work", ar: "العمل", defaultOpen: true,
        items: [named("tasks-my", "Tasks", "المهام"), "tasks-boards", "tasks-calendar"],
      },
      teamGroup(),
      moneyGroup(true),
    ],
    dashboard: ["topCustomers", "topProducts", "sales", "aging", "team", "ai"],
  },

  retail: {
    id: "retail",
    name: L("Retail store", "متجر تجزئة"),
    description: L(
      "Clothing, electronics and other shops selling from a physical store.",
      "لمحلات الملابس والإلكترونيات وكل من يبيع من متجر فعلي.",
    ),
    icon: Store,
    terms: TERMS_DEFAULT,
    nav: [
      {
        id: "store", en: "Store", ar: "المتجر", defaultOpen: true,
        items: [
          named("home", "Store Overview", "نظرة عامة على المتجر"),
          "approvals",
          "pos",
          named("ops-orders", "Sales & Orders", "المبيعات والطلبات"),
          named("products", "Products", "المنتجات"),
          named("ops-inventory", "Inventory", "المخزون"),
          "ops-purchasing",
          "customers",
        ],
      },
      {
        id: "fulfilment", en: "Fulfilment", ar: "التجهيز والتوصيل",
        items: [named("ops-deliveries", "Deliveries", "التوصيل")],
      },
      teamGroup(),
      moneyGroup(true),
    ],
    dashboard: ["operations", "stock", "topProducts", "topCustomers", "team", "ai"],
  },

  pharmacy: {
    id: "pharmacy",
    name: L("Pharmacy", "صيدلية"),
    description: L(
      "Community pharmacies selling medicines and health products.",
      "للصيدليات التي تبيع الأدوية ومنتجات الصحة.",
    ),
    icon: Pill,
    terms: {
      ...TERMS_DEFAULT,
      product: L("Item", "صنف"),
      products: L("Medicines & items", "الأدوية والأصناف"),
      order: L("Sale", "عملية بيع"),
      orders: L("Sales", "المبيعات"),
    },
    nav: [
      {
        id: "pharmacy", en: "Pharmacy", ar: "الصيدلية", defaultOpen: true,
        items: [
          named("home", "Pharmacy Overview", "نظرة عامة على الصيدلية"),
          "approvals",
          "pos",
          named("ops-orders", "Sales", "المبيعات"),
          named("products", "Medicines & items", "الأدوية والأصناف"),
          named("ops-inventory", "Stock", "المخزون"),
          "ops-purchasing",
          "customers",
        ],
      },
      {
        id: "delivery", en: "Home delivery", ar: "التوصيل للمنازل",
        items: [named("ops-deliveries", "Deliveries", "التوصيل")],
      },
      teamGroup(),
      moneyGroup(true),
    ],
    dashboard: ["stock", "topProducts", "operations", "team", "ai"],
  },

  furniture: {
    id: "furniture",
    name: L("Furniture & home", "أثاث ومفروشات"),
    description: L(
      "Showrooms and workshops selling ready-made or made-to-order furniture.",
      "للمعارض والورش التي تبيع أثاثاً جاهزاً أو حسب الطلب.",
    ),
    icon: Armchair,
    terms: { ...TERMS_DEFAULT, products: L("Catalog", "الكتالوج") },
    nav: [
      {
        id: "showroom", en: "Showroom & Sales", ar: "المعرض والمبيعات", defaultOpen: true,
        items: [
          named("home", "Showroom Overview", "نظرة عامة على المعرض"),
          "approvals",
          "customers",
          "crm-leads",
          named("crm-deals", "Quotes pipeline", "خط عروض الأسعار"),
          named("proposals", "Quotations", "عروض الأسعار"),
          "crm-followups",
          named("products", "Catalog", "الكتالوج"),
        ],
      },
      {
        id: "production", en: "Orders & Delivery", ar: "الطلبات والتسليم", defaultOpen: true,
        items: [
          named("ops-orders", "Custom orders", "طلبات التفصيل"),
          named("tasks-projects", "Production projects", "مشاريع التصنيع"),
          named("tasks-my", "Tasks", "المهام"),
          named("ops-inventory", "Materials & stock", "الخامات والمخزون"),
          "ops-purchasing",
          named("ops-deliveries", "Delivery & installation", "التوصيل والتركيب"),
        ],
      },
      teamGroup(),
      moneyGroup(true),
    ],
    dashboard: ["sales", "operations", "stock", "topCustomers", "aging", "ai"],
  },

  restaurant: {
    id: "restaurant",
    name: L("Restaurant & café", "مطعم وكافيه"),
    description: L(
      "Restaurants, cafés and kitchens taking dine-in, takeaway and delivery orders.",
      "للمطاعم والكافيهات والمطابخ: صالة وتيك أواي وتوصيل.",
    ),
    icon: UtensilsCrossed,
    terms: { ...TERMS_DEFAULT, product: L("Menu item", "صنف"), products: L("Menu", "قائمة الطعام") },
    nav: [
      {
        id: "restaurant", en: "Restaurant", ar: "المطعم", defaultOpen: true,
        items: [
          named("home", "Restaurant Overview", "نظرة عامة على المطعم"),
          "approvals",
          "kitchen",
          "pos",
          "ops-orders",
          named("products", "Menu", "قائمة الطعام"),
          named("ops-inventory", "Ingredients & stock", "المكونات والمخزون"),
          "ops-purchasing",
          "customers",
        ],
      },
      {
        id: "delivery", en: "Delivery", ar: "التوصيل",
        items: [named("ops-deliveries", "Deliveries", "التوصيل")],
      },
      teamGroup(),
      moneyGroup(true),
    ],
    dashboard: ["operations", "topProducts", "stock", "team", "ai"],
  },

  ecommerce: {
    id: "ecommerce",
    name: L("Online store", "متجر إلكتروني"),
    description: L(
      "Brands selling online through a website, Instagram or WhatsApp, with shipping.",
      "للبراندات التي تبيع أونلاين عبر موقع أو إنستجرام أو واتساب مع الشحن.",
    ),
    icon: ShoppingBag,
    terms: TERMS_DEFAULT,
    nav: [
      {
        id: "store", en: "Store", ar: "المتجر", defaultOpen: true,
        items: [
          named("home", "Store Overview", "نظرة عامة على المتجر"),
          "approvals",
          "ops-orders",
          named("products", "Products", "المنتجات"),
          named("ops-inventory", "Inventory", "المخزون"),
          "ops-purchasing",
          "customers",
          "crm-leads",
        ],
      },
      {
        id: "shipping", en: "Fulfilment & Shipping", ar: "التجهيز والشحن", defaultOpen: true,
        items: [named("ops-deliveries", "Shipping", "الشحن")],
      },
      teamGroup(),
      moneyGroup(true),
    ],
    dashboard: ["operations", "stock", "topProducts", "topCustomers", "sales", "ai"],
  },

  other: {
    id: "other",
    name: L("Other business", "نشاط آخر"),
    description: L("Any other kind of business. You get the full workspace.", "أي نشاط آخر. تحصل على مساحة العمل كاملة."),
    icon: LayoutGrid,
    terms: TERMS_DEFAULT,
    nav: GENERIC_NAV,
    dashboard: GENERIC_DASHBOARD,
  },
};

export const VERTICAL_LIST: VerticalDefinition[] = BUSINESS_TYPES.map((t) => VERTICALS[t]);

/** The vertical for a backend `business.type`; null when none is set yet. */
export function verticalFor(type: string | null | undefined): VerticalDefinition | null {
  return isBusinessType(type) ? VERTICALS[type] : null;
}
