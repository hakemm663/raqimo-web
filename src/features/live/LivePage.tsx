import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Banknote, FileSignature, FolderKanban, History, MessageCircle, Play, ShoppingBag, Truck } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useCrm } from "../../os/crm/shared";
import { btnGhost, card, ErrorBox, fmtTime, Loading, useLoad } from "../../os/hr/ui";
import { SceneBox } from "./SceneBox";
import { example, loadLive, newMoves, OPENS, SAY, type LiveMove, type Place } from "./model";

const EVERY_MS = 15_000;
const KIND: Record<LiveMove["kind"], { icon: React.ElementType; look: string }> = {
  message: { icon: MessageCircle, look: "bg-sky-600" }, approval: { icon: BadgeCheck, look: "bg-amber-700" }, order: { icon: ShoppingBag, look: "bg-cyan-700" },
  quote: { icon: FileSignature, look: "bg-indigo-600" }, project: { icon: FolderKanban, look: "bg-violet-600" }, delivery: { icon: Truck, look: "bg-teal-700" }, payment: { icon: Banknote, look: "bg-emerald-700" },
};
const KindIcon: React.FC<{ kind: LiveMove["kind"] }> = ({ kind }) => { const { icon: Icon, look } = KIND[kind]; return <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${look}`} aria-hidden="true"><Icon className="size-4" color="#fff" /></span>; };

/** The business as one picture. Something travels only when it really happened. */
export const LivePage: React.FC<{ onOpen: (section: (typeof OPENS)[Place]) => void }> = ({ onOpen }) => {
  const { t, isAr, money } = useCrm();
  const live = useLoad(loadLive, []);
  const [queue, setQueue] = useState<LiveMove[]>([]);
  const seen = useRef<Set<string> | null>(null);
  const reload = live.reload;

  useEffect(() => { const i = setInterval(() => { if (document.visibilityState === "visible") void reload(); }, EVERY_MS); return () => clearInterval(i); }, [reload]);
  useEffect(() => {
    if (!live.data) return;
    const fresh = newMoves(seen.current, live.data.moves);
    seen.current = new Set([...(seen.current ?? []), ...live.data.moves.map((m) => m.id)]);
    if (fresh.length) setQueue((q) => [...q.filter((m) => m.at), ...fresh]);
  }, [live.data]);
  const now = queue[0] ?? null;
  const next = () => setQueue((q) => q.slice(1));
  // A still picture has no end of movement, and a hidden tab may never report one: go on by the clock.
  useEffect(() => { if (!now) return; const i = setTimeout(next, 9000); return () => clearTimeout(i); }, [now]);

  const v = live.data;
  const isExample = !!now && !now.at;
  const title = (m: LiveMove) => (isAr ? m.title.ar : m.title.en);
  const need = v?.places.reduce((n, p) => n + p.needsYou, 0) ?? 0;
  const play = !v ? null : v.empty
    ? <button type="button" className={`${btnGhost} min-h-11`} disabled={!!now} onClick={() => setQueue(example(v.places.map((p) => p.key)))}><Play className="size-3.5 rtl:-scale-x-100" />{t("Show an example", "اعرض مثالًا")}</button>
    : v.moves.length > 0 ? <button type="button" className={`${btnGhost} min-h-11`} disabled={!!now} onClick={() => setQueue(v.moves.slice(0, 8).reverse())}><Play className="size-3.5 rtl:-scale-x-100" />{t("Replay the last ones", "أعد عرض آخر ما حدث")}</button> : null;
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title={t("Live view", "نشاطك الآن")} breadcrumb={t("Your business as it works", "شغلك وهو ماشي")}
        subtitle={t("Each place shows what is there now. Amber needs a person. Tap to open it.", "كل مكان يعرض ما فيه الآن. الأصفر يحتاج شخصًا. اضغط لفتحه.")} actions={play} />
      {!v ? (live.error ? <ErrorBox message={live.error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>) : (
        <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="rq-live overflow-hidden rounded-3xl" aria-label={t("Live view", "نشاطك الآن")}>
            <div className="rq-live-stage relative">
              <div className="rq-live-hud z-10 flex min-h-14 items-center px-3 pt-3 sm:px-5 sm:pt-4" role="status">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={now?.id ?? "quiet"} className="flex min-w-0 items-center gap-3" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                    {now ? <><KindIcon kind={now.kind} /><span className="min-w-0 text-sm font-black rq-live-say">{isExample && <span className="block text-[11px] font-bold rq-live-tag-line">{t("Example, not your data", "مثال، وليست بياناتك")}</span>}<span dir="auto">{title(now)}</span>{now.amount !== null && <span className="ms-2 tabular-nums rq-live-money">{money(now.amount, v.currency)}</span>}</span></>
                      : <><span className="rq-live-dot !size-2.5 shrink-0" aria-hidden="true" /><span className="text-xs rq-live-soft">{v.empty ? t("Nothing here yet. Your first message, order or invoice will appear by itself.", "لا شيء هنا بعد. أول رسالة أو طلب أو فاتورة ستظهر وحدها.")
                        : need ? <><b className="rq-live-say">{t(`${need} need a person.`, `${need} تحتاج شخصًا.`)}</b> {t("Something new will travel along the road.", "أي جديد سيتحرك على الطريق.")}</> : t("Nothing waits for you. Something new will travel along the road.", "لا شيء ينتظرك. أي جديد سيتحرك على الطريق.")}</span></>}
                  </motion.div>
                </AnimatePresence>
              </div>
              <SceneBox places={v.places} move={now} onMoved={next} onOpen={(p) => onOpen(OPENS[p])} isAr={isAr} />
            </div>
          </section>
          <section className={card} aria-labelledby="live-moves">
            <h2 id="live-moves" className="mb-4 flex items-center gap-2 text-sm font-black text-white"><History className="size-4 text-cyan-400" aria-hidden="true" />{t("Last 24 hours", "آخر ٢٤ ساعة")}</h2>
            {v.moves.length === 0 ? <p className="text-xs text-white/60">{t("Nothing moved in the last 24 hours.", "لم يتحرك شيء في آخر ٢٤ ساعة.")}</p> : (
              <ol className="grid gap-x-8 md:grid-cols-2 2xl:grid-cols-1">
                <AnimatePresence initial={false}>
                  {v.moves.map((m) => (
                    <motion.li key={m.id} layout initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 340, damping: 32 }} className="flex items-center gap-3 border-b border-white/5 py-2.5">
                      <KindIcon kind={m.kind} />
                      <span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-white" dir="auto">{title(m)}</span>
                        <span className="block text-[11px] text-white/60"><time dateTime={m.at} className="tabular-nums">{fmtTime(m.at, isAr)}</time> · {SAY[m.to].name[isAr ? 1 : 0]}</span></span>
                      {m.amount !== null && <span className="shrink-0 text-xs font-bold tabular-nums text-white">{money(m.amount, v.currency)}</span>}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
