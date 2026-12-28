import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCheck } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useCrm } from "../../os/crm/shared";
import { card, Empty, ErrorBox, Loading, useLoad } from "../../os/hr/ui";
import { ApprovalCard } from "./ApprovalCard";
import { flowApi } from "./api";

/** Everything that waits for this person's yes or no. Each role sees only its own (the server decides). */
export const ApprovalsPage: React.FC = () => {
  const { t } = useCrm();
  const list = useLoad(() => flowApi.waiting(), []);
  const items = list.data?.items ?? [];
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title={t("Waiting for you", "في انتظارك")} breadcrumb={t("Raqimo works, you decide", "رقيمو يعمل وأنت تقرر")}
        subtitle={t("Raqimo has checked and prepared these. Nothing happens until you say yes.", "راجع رقيمو هذه الطلبات وجهزها. لا يحدث شيء قبل موافقتك.")} />
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
        : list.loading && !list.data ? <div className={card}><Loading /></div>
        : items.length === 0 ? <div className={card}><Empty icon={<CheckCheck className="size-5" />} title={t("You are up to date", "لا شيء في انتظارك")} hint={t("Orders from chat, things to buy and costs to renew come here when they need you.", "ستظهر هنا طلبات المحادثات والمشتريات والتكاليف عندما تحتاج قرارك.")} /></div>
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

/** The first two, on the overview. Takes no room when nothing waits, or when this server has no workflows yet. */
export const WaitingStrip: React.FC<{ onAll: () => void }> = ({ onAll }) => {
  const { t } = useCrm();
  const list = useLoad(() => flowApi.waiting().catch(() => null), []);
  const items = list.data?.items ?? [];
  if (!items.length) return null;
  return (
    <section className="space-y-3" aria-label={t("Waiting for you", "في انتظارك")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-black text-white">{t("Waiting for you", "في انتظارك")} <span className="tabular-nums text-amber-400">{items.length}</span></h2>
        {items.length > 2 && <button className="min-h-11 cursor-pointer text-xs font-bold text-cyan-400" onClick={onAll}>{t("See all", "عرض الكل")}</button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">{items.slice(0, 2).map((i) => <ApprovalCard key={i.id} item={i} compact onDone={() => void list.reload()} />)}</div>
    </section>
  );
};
