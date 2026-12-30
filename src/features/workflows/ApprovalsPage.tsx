import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCheck } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useCrm } from "../../os/crm/shared";
import { card, Empty, ErrorBox, Loading, useLoad } from "../../os/hr/ui";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { ApprovalCard } from "./ApprovalCard";
import { flowApi } from "./api";

/** Everything that waits for this person's yes or no. Each role sees only its own (the server decides). */
export const ApprovalsPage: React.FC = () => {
  const { t } = useCrm();
  const { serverRole } = useWorkspace();
  const list = useLoad(() => flowApi.forMe(serverRole), [serverRole]);
  const items = list.data?.items ?? [];
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title={t("Waiting for you", "في انتظارك")} breadcrumb={t("Raqimo works, you decide", "رقيمو يعمل وأنت تقرر")}
        subtitle={t("Raqimo has checked and prepared these. Nothing happens until you say yes.", "راجع رقيمو هذه الطلبات وجهزها. لا يحدث شيء قبل موافقتك.")} />
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
        : list.loading && !list.data ? <div className={card}><Loading /></div>
        : items.length === 0 ? <div className={card}><Empty icon={<CheckCheck className="size-5" />} title={t("You are up to date", "لا شيء في انتظارك")} hint={t("Orders from chat, leave requests, things to buy and costs to renew come here when they need you.", "ستظهر هنا طلبات المحادثات والإجازات والمشتريات والتكاليف عندما تحتاج قرارك.")} /></div>
        : (
          <motion.ul layout className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {items.map((i) => (
                <motion.li key={i.id} layout className="flex min-w-0 [&>article]:flex-1" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
                  <ApprovalCard item={i} onDone={() => void list.reload()} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
    </div>
  );
};
