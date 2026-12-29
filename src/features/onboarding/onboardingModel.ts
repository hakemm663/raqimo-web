import type { NavSectionId } from "../../os/types/shared";
import type { Label, ModuleKey } from "../verticals/sections";

/** Backend MODULES, in its order (raqimo-backend workspace.presets.ts). */
export const MODULE_ORDER: readonly ModuleKey[] = [
  "dashboard", "invoices", "expenses", "customers", "products", "proposals", "crm", "orders", "pos", "inventory", "deliveries",
  "projects", "tasks", "team", "attendance", "reports", "ai", "social", "settings",
];

/** Always on for every business (backend CORE + attendance, which /workspace/context always adds). */
export const CORE_MODULES: readonly ModuleKey[] = [
  "dashboard", "invoices", "expenses", "customers", "products", "reports", "ai", "team", "settings", "attendance",
];

/** Modules the owner can switch on/off in setup, with what each one adds. */
export const OPTIONAL_MODULES: ReadonlyArray<{ key: ModuleKey; name: Label; detail: Label }> = [
  {
    key: "crm",
    name: { en: "Sales & CRM", ar: "المبيعات وإدارة العملاء" },
    detail: { en: "Leads, deals pipeline, follow-ups and activities.", ar: "العملاء المحتملون وخط الصفقات والمتابعات والأنشطة." },
  },
  {
    key: "projects",
    name: { en: "Projects", ar: "المشاريع" },
    detail: { en: "Group work by client or job, with progress.", ar: "نظّم العمل حسب العميل أو المهمة مع متابعة التقدم." },
  },
  {
    key: "tasks",
    name: { en: "Tasks & calendar", ar: "المهام والتقويم" },
    detail: { en: "Boards, calendar, timeline and team workload.", ar: "لوحات وتقويم وخط زمني وعبء عمل الفريق." },
  },
  {
    key: "orders",
    name: { en: "Orders", ar: "الطلبات" },
    detail: { en: "Take orders and prepare them for pickup or delivery.", ar: "استقبل الطلبات وجهّزها للاستلام أو التوصيل." },
  },
  {
    key: "inventory",
    name: { en: "Stock", ar: "المخزون" },
    detail: { en: "Stock levels, movements and low-stock alerts.", ar: "كميات المخزون وحركاته وتنبيهات النقص." },
  },
  {
    key: "deliveries",
    name: { en: "Deliveries", ar: "التوصيل" },
    detail: { en: "Assign couriers and share live tracking links.", ar: "عيّن المناديب وشارك روابط التتبع المباشر." },
  },
];

const OPTIONAL_KEYS = new Set<ModuleKey>(OPTIONAL_MODULES.map((m) => m.key));

/** The optional modules switched on in `modules`. */
export function optionalOn(modules: readonly string[]): ModuleKey[] {
  return OPTIONAL_MODULES.map((m) => m.key).filter((k) => modules.includes(k));
}

/**
 * What to send as `enabledModules`: core modules, whatever the owner chose
 * among the optional ones, and the rest of `base` (modules this screen does
 * not show, like proposals or POS) kept as they were. Backend order, no
 * duplicates, unknown keys dropped (the API rejects them).
 */
export function modulesToSave(base: readonly string[], chosen: readonly ModuleKey[]): ModuleKey[] {
  const keep = new Set<string>([
    ...CORE_MODULES,
    ...base.filter((m) => !OPTIONAL_KEYS.has(m as ModuleKey)),
    ...chosen.filter((m) => OPTIONAL_KEYS.has(m)),
  ]);
  return MODULE_ORDER.filter((m) => keep.has(m));
}

// ── First-steps checklist (GET /workspace/onboarding-steps) ──────────────────

export type StepKey =
  | "business_profile" | "first_product" | "first_customer" | "first_invoice" | "first_proposal" | "first_project"
  | "first_order" | "invite_team" | "connect_channel" | "configure_stock" | "first_payment" | "first_delivery";

export interface OnboardingStep {
  key: StepKey | string;
  labelEn: string;
  labelAr: string;
  required: boolean;
  module: string | null;
  status: "completed" | "skipped" | "pending";
}

export interface OnboardingSteps {
  businessType: string;
  onboardingStatus: "not_started" | "in_progress" | "completed";
  completionPercentage: number;
  isFullyOnboarded: boolean;
  steps: OnboardingStep[];
  nextAction: string | null;
}

/**
 * Where the web lets you do each step. `null` = the web page for it does not
 * save to your account yet (orders, projects, stock and deliveries still run
 * on the local workspace; proposals have no screen), so doing it on the web
 * would never tick the step. Those are shown as "not on the web yet".
 */
export const STEP_TARGET: Record<StepKey, NavSectionId | null> = {
  business_profile: "settings-profile",
  first_product: "products",
  first_customer: "customers",
  first_invoice: "new-invoice",
  first_payment: "invoices",
  invite_team: "hr-employees",
  connect_channel: "social-channels",
  first_proposal: "proposals",
  first_project: "tasks-projects",
  first_order: "ops-orders",
  configure_stock: "ops-inventory",
  first_delivery: "ops-deliveries",
};

export function stepTarget(key: string): NavSectionId | null {
  return (STEP_TARGET as Record<string, NavSectionId | null>)[key] ?? null;
}

/** Shops need something to sell first; the others can bill right away. */
const FIRST: Record<"goods" | "work", StepKey[]> = {
  goods: ["first_product", "first_order", "first_invoice"],
  work: ["first_invoice", "first_proposal", "first_customer"],
};
const GOODS = new Set(["retail", "pharmacy", "restaurant", "ecommerce"]);

/** The one thing to do now: the first open step on the way to a first invoice or order. */
export function firstAction(businessType: string, steps: readonly OnboardingStep[]): OnboardingStep | null {
  const order = FIRST[GOODS.has(businessType) ? "goods" : "work"];
  const result = order.includes("first_order") ? "first_order" : "first_invoice";
  if (steps.some((s) => s.key === result && s.status === "completed")) return null;
  for (const key of order) {
    const s = steps.find((x) => x.key === key);
    if (s?.status === "pending" && stepTarget(key)) return s;
  }
  return null;
}
