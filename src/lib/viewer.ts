/**
 * Who is signed in, and which business they open — kept separate from the
 * business profile. The business row's `owner_name` is the OWNER's name; an
 * invited employee must never be shown as the owner, land in the owner's setup
 * wizard, or get a business auto-created for them.
 */
export type Membership = { id: string; role: string };
export type Viewer = { fullName: string; role: string | null; invited: boolean };

/** An employee added by an owner (POST /team/employees sets must_change_password), or anyone who is on a team. */
export function isInvitedMember(meta: Record<string, unknown> | null | undefined, memberships: Membership[]): boolean {
  if (meta && (meta.must_change_password === true || typeof meta.invited_by === "string")) return true;
  return memberships.length > 0 && memberships.every((m) => m.role !== "owner");
}

/**
 * The business to open: the one used last (if still a member), else — for an
 * invited member — the team they were added to (not a business they happen to
 * own), else the first.
 */
export function pickActiveBusiness(memberships: Membership[], savedId: string | null, invited: boolean): string | null {
  const list = memberships.filter((m) => m && typeof m.id === "string" && m.id);
  if (!list.length) return null;
  if (savedId && list.some((m) => m.id === savedId)) return savedId;
  if (invited) {
    const team = list.find((m) => m.role !== "owner");
    if (team) return team.id;
  }
  return list[0].id;
}

/** The name to show for the signed-in person. Only the owner may fall back to the business's owner name. */
export function viewerName(p: { role: string | null; ownerName?: string | null; meFullName?: string | null; metaFullName?: string | null; email?: string | null }): string {
  const clean = (v: string | null | undefined) => (typeof v === "string" ? v.trim() : "");
  const own = clean(p.meFullName) || clean(p.metaFullName);
  const prefix = clean(p.email).split("@")[0];
  if (p.role === "owner") return clean(p.ownerName) || own || prefix || "Owner";
  return own || prefix || "Team member";
}

/** Open the owner's setup wizard only for the owner/admin of a business with no type yet — never for an invited member. */
export function shouldOfferSetup(p: { workspaceStatus: string; serverRole: string | null; businessType: string | null; invited: boolean }): boolean {
  return p.workspaceStatus === "ready" && (p.serverRole === "owner" || p.serverRole === "admin") && !p.businessType && !p.invited;
}
