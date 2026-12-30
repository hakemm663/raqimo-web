import React, { lazy, Suspense } from "react";
import { useCrm } from "../../os/crm/shared";
import { useLoad } from "../../os/hr/ui";
import { calm } from "../../lib/calm";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { flowApi } from "./api";

const ApprovalCard = lazy(() => calm(() => import("./ApprovalCard").then((m) => m.ApprovalCard)));

/** The first two, on the overview. Takes no room when nothing waits, or when this server has no workflows yet. */
export const WaitingStrip: React.FC<{ onAll: () => void }> = ({ onAll }) => {
  const { t } = useCrm();
  const { serverRole } = useWorkspace();
  const list = useLoad(() => flowApi.forMe(serverRole).catch(() => null), [serverRole]);
  const items = list.data?.items ?? [];
  if (!items.length) return null;
  return (
    <section className="space-y-3" aria-label={t("Waiting for you", "في انتظارك")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-black text-white">{t("Waiting for you", "في انتظارك")} <span className="tabular-nums text-amber-400">{items.length}</span></h2>
        {items.length > 2 && <button className="min-h-11 cursor-pointer text-xs font-bold text-cyan-400" onClick={onAll}>{t("See all", "عرض الكل")}</button>}
      </div>
      <Suspense fallback={<div className="h-44" aria-hidden="true" />}><div className="grid gap-4 md:grid-cols-2">{items.slice(0, 2).map((i) => <ApprovalCard key={i.id} item={i} compact onDone={() => void list.reload()} />)}</div></Suspense>
    </section>
  );
};
