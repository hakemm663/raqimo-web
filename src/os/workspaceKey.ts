/** Which account/business the mounted workspace belongs to, and its React key. */
export type WorkspaceIdentity = { user: string | null; biz: string | null; key: string };

/**
 * The workspace remounts (new key) only on a REAL change: another signed-in
 * user, or a switch from one resolved business to a different one. The first
 * resolution of the business id after sign-in keeps the key, so nothing the
 * person is typing is wiped while the account finishes loading.
 */
export function nextWorkspaceIdentity(prev: WorkspaceIdentity | null, user: string | null, biz: string | null): WorkspaceIdentity {
  if (!prev || prev.user !== user || (prev.biz && biz && prev.biz !== biz)) {
    return { user, biz, key: `${user ?? "anon"}|${biz ?? "pending"}` };
  }
  if (!prev.biz && biz) return { ...prev, biz };
  return prev;
}
