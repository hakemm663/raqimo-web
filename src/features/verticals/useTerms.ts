import { useOptionalWorkspace } from "../../os/context/WorkspaceContext";
import { verticalFor, VERTICALS, type Terminology } from "./registry";

/** The business type's words (Clients vs Customers, Services vs Products…). */
export function useTerms(): Terminology {
  const ws = useOptionalWorkspace();
  return (verticalFor(ws?.businessType) ?? VERTICALS.other).terms;
}
