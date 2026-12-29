import { apiRequest } from "../../lib/api";
import { createInitialWorkspaceData, WorkspaceSeed, WorkspaceStore } from "./workspaceSeed";

/**
 * Per-business device cache of the workspace shell: the business profile and the
 * last projects/tasks answer, so the work screens paint at once. It is never the
 * source of truth: CRM, orders, stock, HR, finance and work all live in the API.
 */
const VERSION = 3;

function storageKey(businessId: string) {
  return `raqimo_os_v${VERSION}:${businessId || "default"}`;
}

/** Older versions cached whole CRM/stock/HR modules here; those copies are dropped on read. */
function knownFields(parsed: Partial<WorkspaceStore>): Partial<WorkspaceStore> {
  const { projects, milestones, tasks, comments } = parsed;
  return Object.fromEntries(Object.entries({ projects, milestones, tasks, comments }).filter(([, v]) => Array.isArray(v)));
}

export const workspaceRepository = {
  load(businessId: string, seed: WorkspaceSeed): WorkspaceStore {
    const fresh = createInitialWorkspaceData(seed);
    try {
      const raw = localStorage.getItem(storageKey(businessId));
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceStore;
        if (parsed && parsed.version === fresh.version) {
          // Identity + business profile always follow the real account.
          return {
            ...fresh,
            ...knownFields(parsed),
            businessProfile: { ...parsed.businessProfile, ...fresh.businessProfile },
            team: [fresh.team[0], ...(parsed.team ?? []).filter((t) => t.id !== fresh.team[0].id)],
          };
        }
      }
    } catch {
      // ignore malformed storage and start clean
    }
    return fresh;
  },

  save(businessId: string, snapshot: WorkspaceStore): void {
    try {
      localStorage.setItem(storageKey(businessId), JSON.stringify(snapshot));
    } catch {
      // storage full or unavailable
    }
  },

  reset(businessId: string, seed: WorkspaceSeed): WorkspaceStore {
    try {
      localStorage.removeItem(storageKey(businessId));
    } catch {
      // ignore
    }
    return createInitialWorkspaceData(seed);
  },
};

// ── Server sync (Raqimo API: GET /workspace/state, PUT /workspace/state/:collection) ──
// Only settings with no table of their own are shared this way. Everything else
// has a real endpoint, so a second copy could only drift from it. Old shared
// copies stay on the server untouched (`POST /work/import` still reads them).

type Versions = Record<string, number>;
const SYNCED: ReadonlySet<string> = new Set(["businessProfile"]);
const serverVersion = new Map<string, Versions>();
const lastSent = new Map<string, Record<string, string>>();
const inflight = new Map<string, Promise<unknown>>();
/** Collections the server answered 403 for, per business (not retried until reload). */
const refused = new Map<string, Set<string>>();

/** Same content, same text: the database returns keys in its own order, which is not a change. */
const textOf = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

function collectionsOf(snapshot: WorkspaceStore): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(snapshot)) if (SYNCED.has(k)) out[k] = v;
  return out;
}

/** Shared settings are owner/admin only (the server is the gate; this avoids sending a save it would refuse). */
export function canSaveCollection(role: string | null | undefined): boolean {
  return role === "owner" || role === "admin";
}

export const workspaceSync = {
  /**
   * Loads the business's modules from the server. Returns the collections to
   * apply over the local snapshot, `{}` when the server has none yet (the
   * caller's next push then uploads this device's data), or null when the API
   * can't be reached (keep working from the local cache).
   */
  async pull(businessId: string): Promise<Partial<WorkspaceStore> | null> {
    const res = await apiRequest<{ collections: Record<string, { data: unknown; version: number }> }>("/workspace/state");
    if (!res.success || !res.data) return null;
    const versions: Versions = {};
    const sent: Record<string, string> = {};
    const patch: Record<string, unknown> = {};
    for (const [name, c] of Object.entries(res.data.collections ?? {})) {
      if (!SYNCED.has(name)) continue;
      versions[name] = c.version;
      sent[name] = textOf(c.data);
      patch[name] = c.data;
    }
    serverVersion.set(businessId, versions);
    lastSent.set(businessId, sent);
    return patch as Partial<WorkspaceStore>;
  },

  /**
   * Saves every collection that changed since the last sync. On a conflict
   * (someone else saved that module first) the server copy wins and is
   * returned for the caller to apply.
   */
  push(businessId: string, snapshot: WorkspaceStore, role: string | null = null): Promise<Partial<WorkspaceStore> | null> {
    // One save at a time per business: two overlapping saves would send the
    // same expectedVersion, the second would get a 409 and the server copy
    // would overwrite this device's newer change.
    const run = (inflight.get(businessId) ?? Promise.resolve()).then(() => this.pushNow(businessId, snapshot, role));
    inflight.set(businessId, run.catch(() => undefined));
    return run;
  },

  async pushNow(businessId: string, snapshot: WorkspaceStore, role: string | null = null): Promise<Partial<WorkspaceStore> | null> {
    const versions = serverVersion.get(businessId) ?? {};
    const sent = lastSent.get(businessId) ?? {};
    const denied = refused.get(businessId) ?? new Set<string>();
    refused.set(businessId, denied);
    let conflict = false;
    for (const [name, value] of Object.entries(collectionsOf(snapshot))) {
      // Only the changed settings, and only for a role that may save them.
      if (!canSaveCollection(role) || denied.has(name)) continue;
      const json = textOf(value);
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
      } else if (res.status === 403) {
        // The server refused this collection for this role: stop sending it, quietly.
        denied.add(name);
      }
    }
    serverVersion.set(businessId, versions);
    lastSent.set(businessId, sent);
    return conflict ? this.pull(businessId) : null;
  },
};
