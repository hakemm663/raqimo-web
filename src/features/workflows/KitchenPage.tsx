import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChefHat, Check } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { osApi, type Order } from "../../lib/osApi";
import { useCrm } from "../../os/crm/shared";
import { btnPrimary, card, Empty, ErrorBox, Loading, useLoad } from "../../os/hr/ui";

const COLS = [
  { status: "confirmed", next: "fulfilling", en: "New", ar: "جديد", go: ["Start", "ابدأ"], bar: "bg-cyan-400" },
  { status: "fulfilling", next: "ready", en: "Cooking", ar: "قيد التحضير", go: ["Ready", "جاهز"], bar: "bg-amber-400" },
  { status: "ready", next: "delivered", en: "Ready", ar: "جاهز", go: ["Handed over", "تم التسليم"], bar: "bg-emerald-400" },
] as const;

/** The kitchen's one screen: big text, one button per ticket, oldest first. Waiting time turns amber, then red. */
export const KitchenPage: React.FC = () => {
  const { t, isAr, fail } = useCrm();
  const orders = useLoad(async () => { const r = await osApi.commerce.orders({ status: "confirmed,fulfilling,ready" }); if (!r.success) throw new Error(r.error ?? "error"); return r.data ?? []; }, []);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const { reload } = orders;
  // New orders from chat and the till arrive by themselves.
  useEffect(() => { const i = setInterval(() => { setNow(Date.now()); if (document.visibilityState === "visible") void reload(); }, 15_000); return () => clearInterval(i); }, [reload]);
  const move = async (o: Order, status: string) => { setBusy(o.id); try { const r = await osApi.commerce.setStatus(o.id, status); if (!r.success) throw new Error(r.error ?? ""); void reload(); } catch (e) { fail(e); } finally { setBusy(null); } };
  const all = orders.data ?? [];
  return (
    <div className="space-y-5 pb-12">
      <PageHeader icon={<ChefHat className="size-5" />} title={t("Kitchen", "المطبخ")} subtitle={t("Orders from the till, chat and phone, oldest first.", "طلبات الكاشير والمحادثات والهاتف، الأقدم أولًا.")} />
      {orders.error ? <ErrorBox message={orders.error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : !orders.data ? <div className={card}><Loading /></div> : all.length === 0 ? <div className={card}><Empty icon={<ChefHat className="size-5" />} title={t("No orders to cook", "لا توجد طلبات للتحضير")} hint={t("A confirmed order shows here at once.", "يظهر أي طلب مؤكد هنا فورًا.")} /></div> : (
        <div className="grid items-start gap-4 lg:grid-cols-3">{COLS.map((c) => {
          const list = all.filter((o) => o.status === c.status).sort((a, b) => a.created_at.localeCompare(b.created_at));
          return (
            <section key={c.status} className="space-y-3" aria-label={t(c.en, c.ar)}>
              <h2 className="flex items-center gap-2 text-base font-black text-white"><i className={`h-4 w-1.5 rounded-full ${c.bar}`} aria-hidden="true" />{t(c.en, c.ar)}<span className="tabular-nums text-white/50">{list.length}</span></h2>
              <AnimatePresence mode="popLayout" initial={false}>{list.map((o) => {
                const min = Math.max(0, Math.floor((now - Date.parse(o.created_at)) / 60_000));
                return (
                  <motion.article layout key={o.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ type: "spring", stiffness: 340, damping: 34 }} className={`${card} space-y-3`}>
                    <div className="flex items-baseline justify-between gap-3"><b className="text-lg text-white"><bdi>{o.order_number?.replace(/^.*?(\d+)$/, "#$1") ?? "—"}</bdi></b><span className={`text-sm font-bold tabular-nums ${min >= 30 ? "text-rose-400" : min >= 15 ? "text-amber-400" : "text-white/60"}`}>{min >= 600 ? new Date(o.created_at).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short" }) : t(`${min} min`, `${min} د`)}</span></div>
                    <ul className="space-y-1.5">{(o.items ?? []).map((i, k) => <li key={i.id ?? k} className="flex gap-2.5 text-base text-white" dir="auto"><b className="min-w-7 tabular-nums text-cyan-400">{Number(i.quantity)}×</b><span className="min-w-0 break-words">{i.description}</span></li>)}</ul>
                    {o.notes && <p className="whitespace-pre-line break-words rounded-xl bg-amber-500/10 p-2.5 text-sm text-amber-400" dir="auto">{o.notes}</p>}
                    <button className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy === o.id} onClick={() => void move(o, c.next)}><Check className="size-4" />{t(c.go[0], c.go[1])}</button>
                  </motion.article>
                );
              })}</AnimatePresence>
              {list.length === 0 && <p className="rounded-3xl border border-dashed border-white/10 p-6 text-center text-xs text-white/50">{t("Empty", "فارغ")}</p>}
            </section>
          );
        })}</div>
      )}
    </div>
  );
};
