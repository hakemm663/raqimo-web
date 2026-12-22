import { useMemo } from "react";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import type { NavSectionId } from "../../os/types/shared";
import { buildNav } from "./nav";
import { verticalFor } from "./registry";

/**
 * The caller's navigation, shaped by the business's real type, the modules
 * it switched on and the caller's role (all from `/workspace/context`).
 */
export function useVerticalNav(badges?: Partial<Record<NavSectionId, number>>) {
  const { businessType, serverRole, serverModules, planModules, workspaceStatus, retryWorkspaceContext } = useWorkspace();
  const badgeKey = JSON.stringify(badges ?? {});
  const groups = useMemo(
    () => buildNav({ businessType, role: serverRole, modules: serverModules, planModules, badges }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [businessType, serverRole, serverModules, planModules, badgeKey],
  );
  return {
    groups,
    vertical: verticalFor(businessType),
    // No role yet = no menu yet (skeleton), never the owner's menu (G17).
    loading: workspaceStatus === "loading" || (workspaceStatus === "ready" && !serverRole),
    /** `/workspace/context` failed or took longer than 10 s: offer `retry`. */
    error: workspaceStatus === "error",
    retry: retryWorkspaceContext,
  };
}
