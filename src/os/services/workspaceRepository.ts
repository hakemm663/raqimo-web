import { createInitialWorkspaceData, WorkspaceSeed, WorkspaceSnapshot } from "./workspaceSeed";

/**
 * Per-business workspace store for the v2 modules (CRM, tasks, inbox, ops, HR…).
 *
 * Until the matching backend endpoints ship (docs/upgrade-v2/02_BACKEND_DATABASE_SPEC.md),
 * records the owner creates in these modules are kept on this device under a key
 * scoped to the business. Finance data (invoices, payments, expenses, customers,
 * products, reports) is NOT stored here — it always comes from the Raqimo API.
 * There is no sample data: a new business starts empty.
 */
const VERSION = 3;

function storageKey(businessId: string) {
  return `raqimo_os_v${VERSION}:${businessId || "default"}`;
}

export const workspaceRepository = {
  load(businessId: string, seed: WorkspaceSeed): WorkspaceSnapshot {
    const fresh = createInitialWorkspaceData(seed);
    try {
      const raw = localStorage.getItem(storageKey(businessId));
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceSnapshot;
        if (parsed && parsed.version === fresh.version) {
          // Identity + business profile always follow the real account.
          return {
            ...fresh,
            ...parsed,
            businessProfile: { ...parsed.businessProfile, ...fresh.businessProfile },
            team: [fresh.team[0], ...parsed.team.filter((t) => t.id !== fresh.team[0].id)],
          };
        }
      }
    } catch {
      // ignore malformed storage and start clean
    }
    return fresh;
  },

  save(businessId: string, snapshot: WorkspaceSnapshot): void {
    try {
      // Finance lives in the API; never persist it locally.
      const { invoices: _i, expenses: _e, ...rest } = snapshot;
      localStorage.setItem(storageKey(businessId), JSON.stringify({ ...rest, invoices: [], expenses: [] }));
    } catch {
      // storage full or unavailable
    }
  },

  reset(businessId: string, seed: WorkspaceSeed): WorkspaceSnapshot {
    try {
      localStorage.removeItem(storageKey(businessId));
    } catch {
      // ignore
    }
    return createInitialWorkspaceData(seed);
  },
};
