import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Activity, BadgeCheck, Banknote, ChefHat, ChevronRight, FileSignature, FolderKanban, Hammer, History, MessageCircle, Package, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useCrm } from "../../os/crm/shared";
import { Badge, btnGhost, btnPrimary, card, ErrorBox, fmtTime, Loading, useLoad } from "../../os/hr/ui";
import { arCount } from "../workflows/api";
import { FlowPath } from "../workflows/FlowPath";
import { RunDrawer, RUN, OUTCOME, stepState } from "../workflows/WorkflowsPage";
import { ago, loadLive, loadRuns, newMoves, OPENS, SAY, waitingFor, type LiveMove, type Place } from "./model";

const EVERY_MS = 15_000;
const NEW_FOR_MS = 12_000;
const PLACE: Record<Place, React.ElementType> = { chat: MessageCircle, approval: BadgeCheck, stock: Package, packing: PackageCheck, kitchen: ChefHat, quote: FileSignature, workshop: Hammer, work: FolderKanban, delivery: Truck, money: Banknote };
const KIND: Record<LiveMove["kind"], React.ElementType> = { message: MessageCircle, approval: BadgeCheck, order: ShoppingBag, quote: FileSignature, project: FolderKanban, delivery: Truck, payment: Banknote };

/**
 * The business as it works: what stands where, which work is under way and at which step, and what just happened.
 * Every number, step and time is a row in the database. Something lights up only when it really changed.
 */
export const LivePage: React.FC<{ onOpen: (section: (typeof OPENS)[Place]) => void }> = ({ onOpen }) => {
  const { t, isAr, money } = useCrm();
  const still = useReducedMotion();
  const live = useLoad(loadLive, []);
  const work = useLoad(loadRuns, []);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const { reload } = live; const reloadWork = work.reload;

  useEffect(() => { const i = setInterval(() => { if (document.visibilityState === "visible") { void reload(); void reloadWork(); } }, EVERY_MS); return () => clearInterval(i); }, [reload, reloadWork]);
  useEffect(() => {
    if (!live.data) return;
    setChecked(Date.now());
    const added = newMoves(seen.current, live.data.moves);
    seen.current = new Set([...(seen.current ?? []), ...live.data.moves.map((m) => m.id)]);
    if (!added.length) return;
    setFresh(new Set(added.map((m) => m.id)));
    const i = setTimeout(() => setFresh(new Set()), NEW_FOR_MS);
    return () => clearTimeout(i);
  }, [live.data]);

  const v = live.data;
  const need = v?.places.filter((p) => p.needsYou > 0) ?? [];
  const lit = new Set((v?.moves ?? []).filter((m) => fresh.has(m.id)).map((m) => m.to));
  const total = need.reduce((n, p) => n + p.needsYou, 0);
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title={t("Live view", "نشاطك الآن")} breadcrumb={t("Your business as it works", "شغلك وهو ماشي")}
        subtitle={t("Where your work stands, which step it is on, and what needs a person.", "أين وصل شغلك، وفي أي خطوة، وما الذي يحتاج شخصًا.")}
        actions={checked ? <span className="flex min-h-11 items-center gap-1 text-xs text-white/65" role="status"><span className="rq-live-dot !size-2 text-emerald-400" aria-hidden="true" />{t("Live, checked at", "مباشر، آخر فحص")} <time className="tabular-nums font-bold text-white">{fmtTime(new Date(checked).toISOString(), isAr)}</time></span> : undefined} />
      {!v ? (live.error ? <ErrorBox message={live.error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>) : <>
        {live.error && <ErrorBox message={live.error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} />}
        <section className={`${card} space-y-4`} aria-labelledby="live-now">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="live-now" className="text-sm font-black text-white">{total ? t(total === 1 ? "1 thing needs a person" : `${total} things need a person`, total === 1 ? "شيء واحد يحتاج شخصًا" : `${arCount(total, "شيء واحد", "شيئان", "أشياء", "شيئًا")} في انتظار شخص`) : t("Nothing waits for you", "لا شيء ينتظرك")}</h2>
            {need[0] && <button type="button" className={`${btnPrimary} min-h-11`} onClick={() => onOpen(OPENS[need[0].key])}>{t("Open the first one", "افتح أول واحد")}</button>}
          </div>
          <ol className="grid gap-2 sm:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
            {v.places.map((p, i) => { const Icon = PLACE[p.key]; const say = SAY[p.key]; const needs = p.needsYou > 0; const word = isAr ? 1 : 0; return (
              <li key={p.key} className="relative">
                <button type="button" onClick={() => onOpen(OPENS[p.key])} className={`flex h-full min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl border p-3 text-start transition-colors duration-500 lg:flex-col lg:items-start ${lit.has(p.key) ? "border-cyan-400 bg-cyan-500/15" : needs ? "border-amber-500/40 bg-amber-500/10" : "border-white/10 rq-inset hover:border-white/25"}`}>
                  <span className="flex items-center gap-2 text-xs font-bold text-white/75 max-lg:flex-1"><Icon className={`size-4 shrink-0 ${needs ? "text-amber-400" : "text-cyan-400"}`} aria-hidden="true" />{say.name[word]}</span>
                  <span className="text-2xl font-black tabular-nums text-white">{p.count}</span>
                  <span className={`text-[11px] max-lg:w-24 max-lg:text-end ${needs ? "font-bold text-amber-400" : "text-white/60"}`}>{needs ? `${p.needsYou === p.count ? "" : `${p.needsYou} `}${say.need[word]}` : p.count ? say.now[word] : t("clear", "لا شيء")}</span>
                </button>
                {i < v.places.length - 1 && <ChevronRight className="absolute -end-3 top-1/2 z-10 hidden size-4 -translate-y-1/2 text-white/40 rtl:-scale-x-100 lg:block" aria-hidden="true" />}
              </li>); })}
          </ol>
        </section>

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className={`${card} space-y-4`} aria-labelledby="live-work">
            <h2 id="live-work" className="flex items-center gap-2 text-sm font-black text-white"><Activity className="size-4 text-cyan-400" aria-hidden="true" />{t("What Raqimo is working on", "ما يعمل عليه رقيمو")}</h2>
            {!work.data ? (work.error ? <ErrorBox message={work.error} onRetry={reloadWork} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : <>
              {work.data.active.length === 0 && <p className="text-xs text-white/65">{t("No work is under way now. When a customer orders or something runs low, its steps appear here by themselves.", "لا يوجد عمل جارٍ الآن. عندما يطلب عميل أو ينفد صنف تظهر الخطوات هنا وحدها.")}</p>}
              <ul className="space-y-3">{work.data.active.map((r) => { const w = waitingFor(r); return (
                <li key={r.id} className="space-y-3 rounded-2xl border border-white/10 p-4 rq-inset">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="min-w-0"><b className="block text-sm text-white" dir="auto">{isAr ? r.title_ar : r.title_en}</b><span className="text-[11px] text-white/60">{t(`Started ${ago(r.created_at, false)}`, `بدأ ${ago(r.created_at, true)}`)} · {t(`last step ${ago(r.updated_at, false)}`, `آخر خطوة ${ago(r.updated_at, true)}`)}</span></span>
                    <Badge tone={RUN[r.status].tone}>{t(...RUN[r.status].l)}</Badge>
                  </div>
                  {r.steps.length > 0 && <FlowPath label={(isAr ? r.title_ar : r.title_en) ?? ""} live={r.status !== "failed"} nodes={r.steps.map((s) => ({ key: s.id, kind: s.kind, label: isAr ? s.label_ar : s.label_en, state: stepState(s) }))} />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-white/75">{w ? <><b className="text-amber-400">{t("Next:", "التالي:")}</b> {isAr ? w.label_ar : w.label_en}</> : r.status === "failed" ? t("It could not finish. Open it to see why.", "لم يكتمل. افتحه لمعرفة السبب.") : t("Raqimo is on it.", "رقيمو يعمل عليه.")}</p>
                    <span className="flex gap-2"><button type="button" className={`${btnGhost} min-h-11`} onClick={() => setOpen(r.id)}>{t("All steps", "كل الخطوات")}</button>
                      {w?.kind === "approval" && <button type="button" className={`${btnPrimary} min-h-11`} onClick={() => onOpen("approvals")}>{t("Decide", "قرّر")}</button>}</span>
                  </div>
                </li>); })}</ul>
              {work.data.finished.length > 0 && <div><h3 className="mb-1 text-xs font-bold text-white/65">{t("Finished lately", "انتهى مؤخرًا")}</h3>
                <ul className="divide-y divide-white/5">{work.data.finished.map((r) => <li key={r.id}><button type="button" className="flex min-h-11 w-full cursor-pointer items-center gap-3 py-2 text-start text-xs" onClick={() => setOpen(r.id)}>
                  <span className="min-w-0 flex-1 truncate font-bold text-white" dir="auto">{isAr ? r.title_ar : r.title_en}</span>
                  <span className="shrink-0 text-white/65">{r.outcome && OUTCOME[r.outcome] ? t(...OUTCOME[r.outcome]) : t(...RUN[r.status].l)}</span><time className="w-20 shrink-0 text-end text-[11px] tabular-nums text-white/60" dateTime={r.updated_at}>{ago(r.updated_at, isAr)}</time></button></li>)}</ul></div>}
            </>}
          </section>

          <section className={card} aria-labelledby="live-moves">
            <h2 id="live-moves" className="mb-3 flex items-center gap-2 text-sm font-black text-white"><History className="size-4 text-cyan-400" aria-hidden="true" />{t("Last 24 hours", "آخر ٢٤ ساعة")}</h2>
            {v.moves.length === 0 ? <p className="text-xs text-white/65">{v.empty ? t("Nothing here yet. Your first message, order or invoice will appear by itself.", "لا شيء هنا بعد. أول رسالة أو طلب أو فاتورة ستظهر وحدها.") : t("Nothing moved in the last 24 hours.", "لم يتحرك شيء في آخر ٢٤ ساعة.")}</p> : (
              <ol aria-live="polite"><AnimatePresence initial={false}>
                {v.moves.slice(0, 20).map((m) => { const Icon = KIND[m.kind]; return (
                  <motion.li key={m.id} layout={!still} initial={still ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className={`flex items-center gap-3 border-b border-white/5 px-1 py-2.5 ${fresh.has(m.id) ? "rounded-xl bg-cyan-500/10" : ""}`}>
                    <Icon className="size-4 shrink-0 text-cyan-400" aria-hidden="true" />
                    <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-white" dir="auto">{isAr ? m.title.ar : m.title.en}</span><span className="block text-[11px] text-white/60">{SAY[m.to].name[isAr ? 1 : 0]}</span></span>
                    <span className="shrink-0 text-end text-[11px] text-white/60">{m.amount !== null && <b className="block text-xs tabular-nums text-white">{money(m.amount, v.currency)}</b>}<time dateTime={m.at} className="tabular-nums">{fmtTime(m.at, isAr)}</time></span>
                  </motion.li>); })}
              </AnimatePresence></ol>
            )}
          </section>
        </div>
      </>}
      {open && <RunDrawer id={open} onClose={() => { setOpen(null); void reloadWork(); }} />}
    </div>
  );
};
