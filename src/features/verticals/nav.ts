import type { NavSectionId } from "../../os/types/shared";
import { GENERIC_NAV, SHARED_TAIL, STARTER_NAV, verticalFor, type NavEntry, type NavGroupDef } from "./registry";
import { OFF_SIDEBAR_SECTIONS, SECTION_BY_ID, SECTION_DEFS, SELF_SERVICE_LABEL, type SectionDef } from "./sections";

export interface NavItem {
  id: NavSectionId;
  en: string;
  ar: string;
  icon: SectionDef["icon"];
  badge?: number;
  /** Outside the business's plan: still opens (records stay visible) and shows an upgrade prompt. */
  locked?: boolean;
}

export interface NavGroup {
  id: string;
  en: string;
  ar: string;
  defaultOpen: boolean;
  items: NavItem[];
}

export interface NavInput {
  /** `/workspace/context` → `business.type`. */
  businessType: string | null;
  /** `/workspace/context` → `me.role`; null when unknown. */
  role: string | null;
  /**
   * `/workspace/context` → `modules[].key`: modules switched on for the
   * business that this role may open. Null when unknown (no filtering).
   */
  modules: readonly string[] | null;
  /** `/workspace/context` → `planModules`: what the plan includes. Null = unknown (nothing locked). */
  planModules?: readonly string[] | null;
  badges?: Partial<Record<NavSectionId, number>>;
}

/** Sections that never show as locked, whatever the plan. */
const NEVER_LOCKED = new Set(["dashboard", "settings"]);

/** A section's module is outside the plan (F-05: one source — raqimo-backend plan-entitlements.ts). */
export function isPlanLocked(def: Pick<SectionDef, "module"> | undefined, planModules: readonly string[] | null | undefined): boolean {
  if (!def?.module || !planModules || NEVER_LOCKED.has(def.module)) return false;
  return !planModules.includes(def.module);
}

/** Fail closed (G17): an unknown role (context not loaded, or failed) is NOT a manager. */
export const isManager = (role: string | null | undefined) => role === "owner" || role === "admin";

/** Whether this caller should see the section at all. */
export function canSee(def: SectionDef, input: Pick<NavInput, "role" | "modules" | "businessType">): boolean {
  const manager = isManager(input.role);
  if (def.managerOnly && !manager) return false;
  if (def.invoiceWriter && !(manager || input.role === "accountant")) return false;
  if (def.roles && !(input.role && def.roles.includes(input.role))) return false;
  if (def.types && !(input.businessType && def.types.includes(input.businessType))) return false;
  if (!def.module || !input.modules) return true;
  const typed = !!verticalFor(input.businessType);
  // Customer channels are shared by every business: managers always get them.
  if (def.channel && manager) return true;
  // A business with no type yet keeps the full workspace for its managers.
  if (!typed && manager) return true;
  return input.modules.includes(def.module);
}

function entryOf(e: NavEntry): { id: NavSectionId; en?: string; ar?: string } {
  return typeof e === "string" ? { id: e } : e;
}

/**
 * The sidebar for this business and this person: the vertical's own groups,
 * then the shared tail, then "More tools" for anything enabled but unplaced.
 * Hidden modules and role limits are removed; empty groups are dropped.
 */
export function buildNav(input: NavInput): NavGroup[] {
  const vertical = verticalFor(input.businessType);
  // No type chosen yet: a short starter menu, nothing under "More tools" (F-07).
  const untyped = !input.businessType;
  const defs: NavGroupDef[] = untyped ? STARTER_NAV : !vertical || vertical.id === "other" ? GENERIC_NAV : [...vertical.nav, ...SHARED_TAIL];
  const employee = !isManager(input.role);
  const placed = new Set<NavSectionId>();

  const toItem = (e: NavEntry): NavItem | null => {
    const { id, en, ar } = entryOf(e);
    const def = SECTION_BY_ID.get(id);
    if (!def || placed.has(id) || !canSee(def, input)) return null;
    placed.add(id);
    const self = employee ? SELF_SERVICE_LABEL[id] : undefined;
    const badge = input.badges?.[id];
    return {
      id,
      en: self?.en ?? en ?? def.en,
      ar: self?.ar ?? ar ?? def.ar,
      icon: def.icon,
      ...(badge ? { badge } : {}),
      ...(isPlanLocked(def, input.planModules) ? { locked: true } : {}),
    };
  };

  const groups: NavGroup[] = defs.map((g) => ({
    id: g.id,
    en: g.en,
    ar: g.ar,
    defaultOpen: !!g.defaultOpen,
    items: g.items.map(toItem).filter((x): x is NavItem => !!x),
  }));

  const more = SECTION_DEFS.filter((d) => !OFF_SIDEBAR_SECTIONS.has(d.id)).map((d) => toItem(d.id)).filter((x): x is NavItem => !!x);
  if (more.length && !untyped) groups.push({ id: "more", en: "More tools", ar: "أدوات أخرى", defaultOpen: false, items: more });

  return groups.filter((g) => g.items.length > 0);
}

/** Flat list of what the caller can open, in sidebar order (for search). */
export function visibleSections(input: NavInput): NavItem[] {
  return buildNav(input).flatMap((g) => g.items);
}
