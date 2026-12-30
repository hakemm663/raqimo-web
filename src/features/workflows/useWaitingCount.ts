import { useWorkspace } from "../../os/context/WorkspaceContext";
import { useLiveLoad } from "../../lib/useLive";
import { flowApi } from "./api";

const ANSWERS = ["owner", "admin", "accountant", "sales", "staff"];

/** How many questions wait for this person (the number beside "Waiting for you"). Quiet when the server has none or is older. */
export function useWaitingCount(): number {
  const { serverRole } = useWorkspace();
  const r = useLiveLoad(() => flowApi.forMe(serverRole).then((x) => x.total, () => 0), [serverRole], !!serverRole && ANSWERS.includes(serverRole));
  return r.data ?? 0;
}
