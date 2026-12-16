import { apiRequest } from "../../lib/api";
import type { BusinessType } from "../verticals/registry";
import type { ModuleKey } from "../verticals/sections";
import type { OnboardingSteps } from "./onboardingModel";

/**
 * Onboarding endpoints of the NestJS backend (workspace module). Same
 * transport, auth and business scoping as the rest of the app.
 */
export const onboardingApi = {
  /** Module presets per business type (no auth role limit). */
  presets: () =>
    apiRequest<{ businessTypes: string[]; modules: string[]; typePresets: Record<string, string[]> }>("/workspace/presets"),

  /** Owner/admin: set the business type and its switched-on modules. */
  saveType: (businessType: BusinessType, enabledModules: ModuleKey[]) =>
    apiRequest<unknown>("/workspace/profile", {
      method: "PATCH",
      body: JSON.stringify({ businessType, enabledModules }),
    }),

  /** The per-type checklist, computed from real data on the server. */
  steps: () => apiRequest<OnboardingSteps>("/workspace/onboarding-steps"),
  skip: (key: string) =>
    apiRequest<OnboardingSteps>(`/workspace/onboarding-steps/${encodeURIComponent(key)}/skip`, { method: "POST" }),
  unskip: (key: string) =>
    apiRequest<OnboardingSteps>(`/workspace/onboarding-steps/${encodeURIComponent(key)}/skip`, { method: "DELETE" }),
};
