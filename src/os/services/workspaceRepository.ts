import { apiRequest } from "../../lib/api";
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

// ── Server sync (Raqimo API: GET /workspace/state, PUT /workspace/state/:collection) ──
// The modules' records are saved on the server per business, so the whole team
// sees the same data on every device. The browser copy above stays as a fast
// cache. Finance keys are never sent (they live in their own API).

type Versions = Record<string, number>;
// Projects, tasks, milestones and comments live in the backend work tables
// (`/work/*`, see features/work). The old shared copy of them is left on the
// server untouched so `POST /work/import` can still copy it over once.
// The bell's notifications come from `/notifications` (per user, read state on
// the server), so a shared copy would only go stale and collide between devices.
const SKIP = new Set(["version", "invoices", "expenses", "projects", "tasks", "milestones", "comments", "notifications"]);
const serverVersion = new Map<string, Versions>();
const lastSent = new Map<string, Record<string, string>>();
const inflight = new Map<string, Promise<unknown>>();

function collectionsOf(snapshot: WorkspaceSnapshot): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(snapshot)) if (!SKIP.has(k)) out[k] = v;
  return out;
}

export const workspaceSync = {
  /**
   * Loads the business's modules from the server. Returns the collections to
   * apply over the local snapshot, `{}` when the server has none yet (the
   * caller's next push then uploads this device's data), or null when the API
   * can't be reached (keep working from the local cache).
   */
  async pull(businessId: string): Promise<Partial<WorkspaceSnapshot> | null> {
    const res = await apiRequest<{ collections: Record<string, { data: unknown; version: number }> }>("/workspace/state");
    if (!res.success || !res.data) return null;
    const versions: Versions = {};
    const sent: Record<string, string> = {};
    const patch: Record<string, unknown> = {};
    for (const [name, c] of Object.entries(res.data.collections ?? {})) {
      if (SKIP.has(name)) continue;
      versions[name] = c.version;
      sent[name] = JSON.stringify(c.data);
      patch[name] = c.data;
    }
    serverVersion.set(businessId, versions);
    lastSent.set(businessId, sent);
    return patch as Partial<WorkspaceSnapshot>;
  },

  /**
   * Saves every collection that changed since the last sync. On a conflict
   * (someone else saved that module first) the server copy wins and is
   * returned for the caller to apply.
   */
  push(businessId: string, snapshot: WorkspaceSnapshot): Promise<Partial<WorkspaceSnapshot> | null> {
    // One save at a time per business: two overlapping saves would send the
    // same expectedVersion, the second would get a 409 and the server copy
    // would overwrite this device's newer change.
    const run = (inflight.get(businessId) ?? Promise.resolve()).then(() => this.pushNow(businessId, snapshot));
    inflight.set(businessId, run.catch(() => undefined));
    return run;
  },

  async pushNow(businessId: string, snapshot: WorkspaceSnapshot): Promise<Partial<WorkspaceSnapshot> | null> {
    const versions = serverVersion.get(businessId) ?? {};
    const sent = lastSent.get(businessId) ?? {};
    let conflict = false;
    for (const [name, value] of Object.entries(collectionsOf(snapshot))) {
      const json = JSON.stringify(value);
      if (sent[name] === json) continue;
      const res = await apiRequest<{ version: number }>(`/workspace/state/${encodeURIComponent(name)}`, {
        method: "PUT",
        body: JSON.stringify({ data: value, expectedVersion: versions[name] ?? 0 }),
      });
      if (res.success && res.data) {
        versions[name] = res.data.version;
        sent[name] = json;
      } else if (res.status === 409) {
        conflict = true;
      }
    }
    serverVersion.set(businessId, versions);
    lastSent.set(businessId, sent);
    return conflict ? this.pull(businessId) : null;
  },
};
