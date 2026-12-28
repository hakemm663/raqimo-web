import React, { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useCrm } from "../../os/crm/shared";
import { btnGhost, card, ErrorBox, fmtTime, Loading, useLoad } from "../../os/hr/ui";
import { Scene } from "./Scene";
import { example, loadLive, newMoves, OPENS, SAY, type LiveMove, type Place } from "./model";

const EVERY_MS = 15_000;
const narrow = "(max-width: 767px)";

/** The business as one picture. It moves only when something really happened. */
export const LivePage: React.FC<{ onOpen: (section: (typeof OPENS)[Place]) => void }> = ({ onOpen }) => {
  const { t, isAr, money } = useCrm();
  const live = useLoad(loadLive, []);
  const [queue, setQueue] = useState<LiveMove[]>([]);
  const [tall, setTall] = useState(() => matchMedia(narrow).matches);
  const seen = useRef<Set<string> | null>(null);
  const reload = live.reload;

  useEffect(() => { const m = matchMedia(narrow); const f = () => setTall(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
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
  useEffect(() => { if (!now) return; const i = setTimeout(next, 7000); return () => clearTimeout(i); }, [now]);

  const v = live.data;
  const isExample = !!now && !now.at;
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title={t("Live view", "نشاطك الآن")} breadcrumb={t("Your business as it works", "شغلك وهو ماشي")}
        subtitle={t("Each place shows what is there now. Amber means it needs a person. Tap to open it.", "كل مكان يعرض ما فيه الآن. الأصفر يحتاج شخصًا. اضغط لفتحه.")} />
      {!v ? (live.error ? <ErrorBox message={live.error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>) : (
        <>
          <section className={`${card} overflow-hidden`} aria-label={t("Live view", "نشاطك الآن")}>
            <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-white/70" role="status">
                {isExample ? <><b className="text-amber-400">{t("Example, not your data", "مثال، وليست بياناتك")}</b> · {isAr ? now.title.ar : now.title.en}</>
                  : now ? <b className="text-white">{isAr ? now.title.ar : now.title.en}</b>
                    : v.empty ? t("Nothing here yet. Your first message, order or invoice will appear by itself.", "لا شيء هنا بعد. أول رسالة أو طلب أو فاتورة ستظهر وحدها.")
                      : t("Quiet now. It moves when something happens.", "هدوء الآن. يتحرك عندما يحدث شيء.")}
              </p>
              {v.empty ? <button type="button" className={`${btnGhost} min-h-11`} disabled={!!now} onClick={() => setQueue(example(v.places.map((p) => p.key)))}><Play className="size-3.5" />{t("Show an example", "اعرض مثالًا")}</button>
                : v.moves.length > 0 && <button type="button" className={`${btnGhost} min-h-11`} disabled={!!now} onClick={() => setQueue(v.moves.slice(0, 8).reverse())}><Play className="size-3.5" />{t("Replay the last ones", "أعد عرض آخر ما حدث")}</button>}
            </div>
            <Scene places={v.places} move={now} onMoved={next} onOpen={(p) => onOpen(OPENS[p])} isAr={isAr} tall={tall} />
          </section>
          <section className={card} aria-labelledby="live-moves">
            <h2 id="live-moves" className="mb-3 text-sm font-black text-white">{t("Last 24 hours", "آخر ٢٤ ساعة")}</h2>
            {v.moves.length === 0 ? <p className="text-xs text-white/60">{t("Nothing moved in the last 24 hours.", "لم يتحرك شيء في آخر ٢٤ ساعة.")}</p> : (
              <ol className="divide-y divide-white/5">
                {v.moves.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5 text-xs">
                    <time dateTime={m.at} className="w-16 shrink-0 tabular-nums text-white/60">{fmtTime(m.at, isAr)}</time>
                    <span className="min-w-0 flex-1 font-bold text-white" dir="auto">{isAr ? m.title.ar : m.title.en}</span>
                    {m.amount !== null && <span className="shrink-0 tabular-nums text-white/80">{money(m.amount, v.currency)}</span>}
                    <span className="hidden shrink-0 text-white/60 sm:inline">{SAY[m.to].name[isAr ? 1 : 0]}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  );
};
