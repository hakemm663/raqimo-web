import type { Label, ModuleKey } from "./sections";
import { GENERIC_DASHBOARD, verticalFor, type VerticalDefinition, type WidgetId } from "./registry";

/**
 * Who may see an overview panel. `modules`: the panel shows when ANY of them
 * is in the caller's `/workspace/context` modules (already enabled ∩ allowed
 * for the role). `access`: the role check for data the backend scopes by role.
 */
interface WidgetRule {
  modules?: ModuleKey[];
  access: "any" | "finance" | "manager";
}

export const WIDGET_RULES: Record<WidgetId, WidgetRule> = {
  sales: { modules: ["crm"], access: "any" },
  team: { access: "manager" },
  ai: { modules: ["ai"], access: "finance" },
  topCustomers: { access: "finance" },
  topProducts: { access: "finance" },
  aging: { access: "finance" },
  stock: { modules: ["inventory"], access: "any" },
  operations: { modules: ["orders", "deliveries"], access: "any" },
};

/** Roles that see money (reports are owner/admin/accountant/viewer). Unknown yet → yes, as before. */
export const isFinanceRole = (role: string | null | undefined) =>
  role !== "sales" && role !== "staff" && role !== "courier" && role !== "cashier";
export const isManagerRole = (role: string | null | undefined) => role === "owner" || role === "admin";

/** `modules` null = not loaded / not reported: don't hide anything on that basis. */
export function hasModule(modules: readonly string[] | null | undefined, ...keys: ModuleKey[]) {
  return modules == null || keys.some((k) => modules.includes(k));
}

/** The overview panels this caller sees, in the vertical's order. */
export function dashboardWidgets(opts: {
  businessType: string | null | undefined;
  role: string | null | undefined;
  modules: readonly string[] | null | undefined;
}): WidgetId[] {
  const list = verticalFor(opts.businessType)?.dashboard ?? GENERIC_DASHBOARD;
  return list.filter((id) => {
    const rule = WIDGET_RULES[id];
    if (rule.access === "finance" && !isFinanceRole(opts.role)) return false;
    if (rule.access === "manager" && !isManagerRole(opts.role)) return false;
    return !rule.modules || hasModule(opts.modules, ...rule.modules);
  });
}

const GENERIC_HOME: Label = { en: "Business Overview", ar: "نظرة عامة على العمل" };

/** The overview's title: the vertical's own name for the Home page. */
export function homeLabel(vertical: VerticalDefinition | null): Label {
  for (const g of vertical?.nav ?? []) {
    for (const e of g.items) if (typeof e !== "string" && e.id === "home") return { en: e.en, ar: e.ar };
  }
  return GENERIC_HOME;
}

/**
 * Grid span for panel `i` of `n` so the last row has no hole
 * (2 columns from md, 3 from xl). Static class names for Tailwind.
 */
export function widgetSpan(i: number, n: number): string {
  if (i !== n - 1) return "";
  const md = n % 2 === 1 ? "md:col-span-2" : "";
  const r = n % 3;
  const xl = r === 0 ? "xl:col-span-1" : r === 2 ? "xl:col-span-2" : "xl:col-span-3";
  return `${md} ${xl}`.trim();
}
