import { ALL_SECTIONS } from "../../../features/verticals/sections";
import type { NavSectionId } from "../../../os/types/shared";

/** An in-app path the assistant may link to ("/app/expenses") → its workspace section, else null. */
export function sectionForHref(href: string): NavSectionId | null {
  if (!href.startsWith("/app")) return null;
  const seg = href.replace(/^\/app\/?/, "").split(/[/?#]/)[0];
  if (!seg) return "home";
  return (ALL_SECTIONS as string[]).includes(seg) ? (seg as NavSectionId) : null;
}
