/** The linked Claude / OpenAI models this person may choose in the chat. One small store: the chat reads it, the settings refresh it. */
import { useSyncExternalStore } from "react";
import { connectApi, type AiProvider, type LinkedModel } from "../../os/connect/connectApi";

export interface LinkedChoice extends LinkedModel { provider: AiProvider }
export interface LinkedState { loaded: boolean; canManage: boolean; models: LinkedChoice[] }

const EMPTY: LinkedState = { loaded: false, canManage: false, models: [] };
let state: LinkedState = EMPTY;
let scope: string | undefined;
let run = 0;
const listeners = new Set<() => void>();
const set = (s: LinkedState) => { state = s; listeners.forEach((l) => l()); };

/** Load again (after linking, unlinking or changing who may use them). A failure leaves Raqimo's own models, as before. */
export function refreshLinkedModels(): void {
  const mine = ++run;
  connectApi.aiAccounts().then((r) => {
    if (mine !== run) return;
    // Out of credit or over a limit stays in the list: choosing it again after a top-up is what brings it back.
    const open = r.accounts.filter((a) => !(a.status === "error" && a.lastError === "key") && (r.canManage || a.teamUse));
    set({ loaded: true, canManage: r.canManage, models: open.flatMap((a) => a.models.map((m) => ({ ...m, provider: a.provider }))) });
  }, () => { if (mine === run) set({ ...state, loaded: false }); });
}
/** Called with the open business: loads once, and starts over when it changes. */
export function loadLinkedModels(businessId: string | undefined): void {
  if (!businessId || businessId === scope) return;
  scope = businessId;
  set(EMPTY);
  refreshLinkedModels();
}
export const useLinkedModels = (): LinkedState => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
