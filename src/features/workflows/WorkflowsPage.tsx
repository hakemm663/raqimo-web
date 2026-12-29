import React, { useState } from "react";
import { Activity, Hand, History, OctagonX, Play, Settings2 } from "lucide-react";
import { arDigits } from "../../utils/digits";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import type { NavSectionId } from "../../os/types/shared";
import { Drawer, useCrm } from "../../os/crm/shared";
import { Badge, btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { FlowPath, type PathNode } from "./FlowPath";
import { flowApi, type Mode, type RunRow, type RunStep, type WorkflowInfo } from "./api";

const WHAT: Record<string, [string, string]> = {
  sale: ["A customer orders in chat. Raqimo checks price and stock, keeps the item, asks you and makes the order.", "عميل يطلب في المحادثة. يراجع رقيمو السعر والمخزون، ويحجز الصنف، ويسألك ثم ينشئ الطلب."],
  get: ["Something is running out. Raqimo works out how many to buy, from whom and by when.", "صنف أوشك على النفاد. يحسب رقيمو الكمية والمورد والموعد."],
  cost: ["A subscription, rent or domain is coming up. Keep it or stop it before you pay.", "اشتراك أو إيجار أو دومين قرب موعده. جدده أو أوقفه قبل الدفع."],
  back: ["A regular customer is due to buy again. Raqimo writes only to people who agreed to offers.", "عميل معتاد حان وقت شرائه. رقيمو يراسل فقط من وافق على العروض."],
  brief: ["One message in the morning: what waits, what is late, what to prepare.", "رسالة واحدة في الصباح: ما ينتظرك وما تأخر وما يجب تجهيزه."],
  ads: ["One post idea a week from your real best sellers. You publish it.", "فكرة منشور كل أسبوع من الأكثر مبيعًا. أنت من ينشرها."],
  season: ["Ramadan, Eid, back to school: a reminder three weeks early, with a draft post.", "رمضان والعيد والمدارس: تذكير قبلها بثلاثة أسابيع مع مسودة منشور."],
  grow: ["Tells you when the next weeks are full, before you promise more work.", "ينبهك عندما تمتلئ الأسابيع القادمة قبل أن تعد بعمل جديد."],
  care: ["Complaints and questions the AI is not sure about go to the right person.", "الشكاوى والأسئلة غير الواضحة تذهب للشخص المناسب."],
  paid: ["Reminders for late invoices and payment links.", "تذكير بالفواتير المتأخرة وروابط الدفع."],
  setup: ["A won deal starts its project and first tasks.", "الصفقة الناجحة تبدأ مشروعها ومهامها الأولى."],
  team: ["Tasks, shifts, leave and who is free.", "المهام والورديات والإجازات ومن المتاح."],
  till: ["Sales at the counter, shifts and returns.", "البيع في المحل والورديات والمرتجعات."],
  kitchen: ["Orders move from new to ready on one screen.", "تتحرك الطلبات من جديد إلى جاهز على شاشة واحدة."],
};
/** Where the automations that live with their own page are set. */
const HOME: Record<string, NavSectionId> = { care: "social-channels", paid: "ai-automations", setup: "settings-automations", team: "tasks-overview", till: "pos", kitchen: "kitchen" };
const MODE: Record<Mode, { l: [string, string]; tone: "green" | "amber" | "grey" }> = {
  auto: { l: ["By itself", "تلقائي"], tone: "green" }, ask: { l: ["Asks you", "يسألك"], tone: "amber" }, off: { l: ["Off", "متوقف"], tone: "grey" },
};
export const RUN: Record<RunRow["status"], { l: [string, string]; tone: "green" | "amber" | "grey" | "rose" | "cyan" }> = {
  running: { l: ["Running", "يعمل"], tone: "cyan" }, waiting: { l: ["Waiting for a person", "ينتظر شخصًا"], tone: "amber" }, done: { l: ["Finished", "انتهى"], tone: "green" },
  stopped: { l: ["Replaced", "استُبدل"], tone: "grey" }, failed: { l: ["Needs you", "يحتاجك"], tone: "rose" },
};
export const OUTCOME: Record<string, [string, string]> = {
  order_created: ["Order made", "تم إنشاء الطلب"], quote_created: ["Quotation made", "تم إنشاء عرض السعر"], not_available: ["Not enough stock", "المخزون غير كافٍ"], sold_out: ["Sold before the answer", "بيع قبل الرد"],
  rejected: ["Refused", "مرفوض"], expired: ["Nobody answered", "لم يرد أحد"], purchase_ready: ["Purchase order ready", "أمر الشراء جاهز"], enough: ["Enough already", "الكمية كافية"], kept: ["Kept", "مستمر"],
  stopped: ["Stopped", "توقف"], no_answer: ["Nobody answered", "لم يرد أحد"], messaged: ["Message sent", "أُرسلت الرسالة"], follow_up: ["Follow-up added", "أُضيفت متابعة"], draft_ready: ["Draft ready", "المسودة جاهزة"],
  task_ready: ["Task added", "أُضيفت مهمة"], told: ["You were told", "تم إبلاغك"], replaced: ["Customer changed the order", "غيّر العميل طلبه"], error: ["Could not finish", "لم يكتمل"],
};
const when = (iso: string, isAr: boolean) => new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });

const SettingsModal: React.FC<{ w: WorkflowInfo; onClose: () => void; onSaved: () => void }> = ({ w, onClose, onSaved }) => {
  const { t, isAr, currency, fail, pushToast } = useCrm();
  const { businessType } = useWorkspace();
  const [mode, setMode] = useState<Mode>(w.mode ?? "ask");
  const [upTo, setUpTo] = useState(w.config.autoUpTo ? String(w.config.autoUpTo) : "");
  const [hold, setHold] = useState(w.config.holdMinutes ? String(w.config.holdMinutes) : "");
  const [path, setPath] = useState(w.config.path ?? "quote");
  const [busy, setBusy] = useState(false);
  const sale = w.key === "sale";
  const pharmacy = businessType === "pharmacy";
  /** Money: by itself only up to a limit. */
  const limited = sale || w.key === "get";
  // Stopping a paid service is always a person's decision; a pharmacy never sells or promotes by itself.
  const canAuto = w.key !== "cost" && !(pharmacy && ["sale", "ads", "season", "back"].includes(w.key));
  const AUTO: Record<string, string> = {
    sale: t("Order or quotation, and the reply, up to a limit you set.", "الطلب أو عرض السعر والرد، حتى حد تحدده."),
    get: t("Makes the purchase order up to a limit you set. You send it.", "ينشئ أمر الشراء حتى حد تحدده. أنت ترسله."),
    ads: t("Writes the draft. You publish it.", "يكتب المسودة. أنت تنشرها."),
    season: t("Writes the draft and adds the task. You publish it.", "يكتب المسودة ويضيف المهمة. أنت تنشرها."),
    back: t("Messages only customers who agreed to offers. For others it adds a follow-up.", "يراسل فقط من وافق على العروض. ولغيرهم يضيف متابعة."),
  };
  const noLimit = limited && mode === "auto" && !(Number(upTo) > 0);
  const save = async () => {
    setBusy(true);
    try {
      await flowApi.save(w.key, { mode, ...(limited ? { autoUpTo: mode === "auto" ? Number(upTo || 0) : 0 } : {}), ...(sale ? { ...(Number(hold) >= 5 ? { holdMinutes: Number(hold) } : {}), ...(businessType === "other" ? { path } : {}) } : {}) });
      pushToast(t("Saved.", "تم الحفظ."), "success"); onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const choices: [Mode, string, string][] = [["ask", t("Ask me", "اسألني"), t("Raqimo prepares, you say yes.", "رقيمو يجهز وأنت توافق.")], ...(canAuto ? [["auto", t("By itself", "تلقائي"), AUTO[w.key] ?? t("No question needed.", "لا يحتاج سؤالًا.")] as [Mode, string, string]] : []), ["off", t("Off", "إيقاف"), t("Nothing new starts.", "لا يبدأ شيء جديد.")]];
  const shown = w.key === "brief" || w.key === "grow" ? choices.filter(([k]) => k !== "ask") : choices;
  return (
    <Modal title={(isAr ? w.label.ar : w.label.en) ?? ""} onClose={onClose}>
      <div className="grid gap-2" role="radiogroup" aria-label={t("How it runs", "طريقة العمل")}>
        {shown.map(([k, l, h]) => (
          <button key={k} role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={`min-h-11 cursor-pointer rounded-2xl border p-3 text-start ${mode === k ? "border-cyan-500/50 bg-cyan-500/10" : "rq-inset border-white/10"}`}>
            <b className="block text-xs text-white">{l}</b><span className="text-[11px] text-white/55">{h}</span>
          </button>
        ))}
      </div>
      {limited && mode === "auto" && <Field label={t(`Without asking up to (${currency})`, `بدون سؤال حتى (${currency})`)} hint={noLimit ? t("Set a limit. Without one, Raqimo still asks you every time.", "حدد مبلغًا. بدونه سيسألك رقيمو كل مرة.") : t("Bigger amounts, and items without a price, still ask you.", "المبالغ الأكبر والأصناف بلا سعر ستسألك.")}><input className={input} type="number" min={0} inputMode="decimal" value={upTo} onChange={(e) => setUpTo(e.target.value)} placeholder="0" /></Field>}
      {sale && <Field label={t("Keep the item for the customer (minutes)", "حجز الصنف للعميل (بالدقائق)")} hint={t("Empty = Raqimo's usual time for your business.", "فارغ = الوقت المعتاد لنشاطك.")}><input className={input} type="number" min={5} inputMode="numeric" value={hold} onChange={(e) => setHold(e.target.value)} /></Field>}
      {sale && businessType === "other" && <Field label={t("When a customer says yes", "عندما يوافق العميل")}>
        <span className="flex gap-2">{([["quote", t("Quotation first", "عرض سعر أولًا")], ["order", t("Order from stock", "طلب من المخزون")]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={path === k} onClick={() => setPath(k)} className={`rqx-chip ${path === k ? "is-on" : ""}`}>{l}</button>)}</span>
      </Field>}
      {pharmacy && sale && <p className="text-[11px] text-amber-400">{t("In a pharmacy the pharmacist checks every order.", "في الصيدلية يراجع الصيدلي كل طلب.")}</p>}
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}>{t("Save", "حفظ")}</button></div>
    </Modal>
  );
};

export const stepState = (s: RunStep): PathNode["state"] => (s.status === "waiting" ? "now" : s.status === "failed" || s.decision === "rejected" || s.decision === "expired" ? "failed" : s.status === "skipped" ? "skipped" : "done");

export const RunDrawer: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => {
  const { t, isAr } = useCrm();
  const r = useLoad(() => flowApi.run(id), [id]);
  const run = r.data;
  return (
    <Drawer title={run ? (isAr ? run.title_ar : run.title_en) : "…"} subtitle={run && <span className="flex flex-wrap gap-2"><Badge tone={RUN[run.status].tone}>{t(...RUN[run.status].l)}</Badge>{run.outcome && <span>{OUTCOME[run.outcome] ? t(...OUTCOME[run.outcome]) : run.outcome}</span>}</span>} onClose={onClose}>
      {r.error ? <ErrorBox message={r.error} onRetry={r.reload} /> : !run ? <Loading /> : <>
        <FlowPath label={t("Steps", "الخطوات")} live={run.status === "waiting" || run.status === "running"} nodes={run.steps.map((s) => ({ key: s.id, kind: s.kind, label: isAr ? s.label_ar : s.label_en, state: stepState(s) }))} />
        <ol className="space-y-2">{run.steps.map((s) => (
          <li key={s.id} className="rounded-2xl rq-panel border border-white/5 p-3 text-xs">
            <div className="flex items-baseline justify-between gap-3"><b className="text-white" dir="auto">{isAr ? s.label_ar : s.label_en}</b><time className="shrink-0 text-[11px] text-white/50">{when(s.decided_at ?? s.created_at, isAr)}</time></div>
            {(isAr ? s.detail_ar : s.detail_en) && <p className="mt-1 whitespace-pre-line break-words text-white/65" dir={isAr ? "rtl" : "ltr"}>{isAr ? arDigits(s.detail_ar ?? "") : s.detail_en}</p>}
            {s.note && <p className="mt-1 text-white/50" dir="auto">“{s.note}”</p>}
          </li>
        ))}</ol>
      </>}
    </Drawer>
  );
};

const FlowCard: React.FC<{ w: WorkflowInfo; stopped: boolean; onEdit: () => void; onOpen: (s: NavSectionId) => void }> = ({ w, stopped, onEdit, onOpen }) => {
  const { t, isAr } = useCrm();
  const mode = stopped ? "off" : w.mode;
  const n = w.last30Days;
  return (
    <section className={`${card} flex min-w-0 flex-col gap-3`} data-testid={`flow-${w.key}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-sm font-black text-white">{isAr ? w.label.ar : w.label.en}</h2><p className="mt-1 text-xs text-white/60">{WHAT[w.key] ? t(...WHAT[w.key]) : ""}</p></div>
        {w.runs === "engine" && mode && <Badge tone={MODE[mode].tone}>{t(...MODE[mode].l)}</Badge>}
      </div>
      {w.steps.length > 1 && <FlowPath label={(isAr ? w.label.ar : w.label.en) ?? ""} nodes={w.steps.map((s) => ({ key: s.key, kind: s.kind, label: (isAr ? s.label.ar : s.label.en) ?? "" }))} />}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-white/50">{w.runs === "built_in" ? t("Set from its own page", "يُضبط من صفحته") : n.started ? <>{t(`${n.started} in 30 days`, `${n.started} خلال 30 يومًا`)}{n.waiting > 0 && <b className="text-amber-400"> · {t(`${n.waiting} waiting`, `${n.waiting} بالانتظار`)}</b>}{n.failed > 0 && <b className="text-rose-400"> · {t(`${n.failed} failed`, `${n.failed} تعثر`)}</b>}</> : w.key === "brief" ? t("Every morning", "كل صباح") : t("Has not been needed yet", "لم نحتجه بعد")}</p>
        {w.runs === "engine" ? <button className={`${btnGhost} min-h-11`} onClick={onEdit}><Settings2 className="size-3.5" />{t("Change", "تعديل")}</button>
          : HOME[w.key] && <button className={`${btnGhost} min-h-11`} onClick={() => onOpen(HOME[w.key])}>{t("Open", "فتح")}</button>}
      </div>
    </section>
  );
};

/** "My workflows" and "Activity": what Raqimo does by itself, how far it may go, and what it did. */
export const WorkflowsPage: React.FC = () => {
  const { t, isAr, fail, pushToast } = useCrm();
  const { setActiveSection } = useWorkspace();
  const [tab, setTab] = useState<"flows" | "activity">("flows");
  const [edit, setEdit] = useState<WorkflowInfo | null>(null);
  const [stopping, setStopping] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const flows = useLoad(() => flowApi.list(), []);
  const runs = useLoad(() => flowApi.runs({ status }), [status], tab === "activity");
  const stopped = !!flows.data?.stopped;
  const all = async (on: boolean) => { try { await flowApi.save("all", { mode: on ? "auto" : "off" }); pushToast(on ? t("Workflows are running again.", "عادت مسارات العمل.") : t("Stopped. Nothing new starts.", "توقفت. لن يبدأ شيء جديد."), "success"); void flows.reload(); } catch (e) { fail(e); } };
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title={t("My workflows", "مسارات العمل")} breadcrumb={t("Raqimo AI", "ذكاء رقيمو")} subtitle={t("What Raqimo does by itself, and where it stops to ask you.", "ما ينفذه رقيمو وحده، وأين يتوقف ليسألك.")}
        actions={flows.data && (stopped ? <button className={`${btnPrimary} min-h-11`} onClick={() => void all(true)}><Play className="size-3.5" />{t("Start again", "تشغيل")}</button>
          : <button className={`${btnDanger} min-h-11`} onClick={() => setStopping(true)}><OctagonX className="size-3.5" />{t("Stop everything", "إيقاف الكل")}</button>)} />
      <div className="rqx-seg w-fit" role="tablist">
        {([["flows", t("Workflows", "المسارات")], ["activity", t("Activity", "السجل")]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {stopped && <p role="status" className="flex items-center gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-400"><Hand className="size-4 shrink-0" />{t("Everything is stopped. The AI still answers questions in chat.", "كل المسارات متوقفة. ما زال الذكاء يرد على الأسئلة في المحادثات.")}</p>}
      {tab === "flows" ? (
        flows.error ? <ErrorBox message={flows.error} onRetry={flows.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : !flows.data ? <div className={card}><Loading /></div>
          : <div className="grid gap-4 xl:grid-cols-2">{flows.data.workflows.map((w) => <FlowCard key={w.key} w={w} stopped={stopped} onEdit={() => setEdit(w)} onOpen={setActiveSection} />)}</div>
      ) : (
        <section className={`${card} space-y-3`}>
          <div className="flex flex-wrap gap-2">{([["", t("All", "الكل")], ["waiting", t("Waiting", "بالانتظار")], ["done", t("Finished", "انتهى")], ["failed", t("Needs you", "يحتاجك")]] as const).map(([k, l]) => <button key={k} aria-pressed={status === k} className={`rqx-chip ${status === k ? "is-on" : ""}`} onClick={() => setStatus(k)}>{l}</button>)}</div>
          {runs.error ? <ErrorBox message={runs.error} onRetry={runs.reload} /> : !runs.data ? <Loading /> : runs.data.length === 0 ? <Empty icon={<History className="size-5" />} title={t("Nothing here yet", "لا شيء هنا بعد")} hint={t("When a workflow runs, every step is written down here.", "عندما يعمل أي مسار تُسجل كل خطوة هنا.")} /> : (
            <ul className="divide-y divide-white/5">{runs.data.map((r) => (
              <li key={r.id}><button className="flex min-h-11 w-full cursor-pointer items-center gap-3 py-3 text-start" onClick={() => setOpen(r.id)}>
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/5 text-cyan-400"><Activity className="size-4" /></span>
                <span className="min-w-0 flex-1"><b className="block truncate text-xs text-white" dir="auto">{isAr ? r.title_ar : r.title_en}</b><span className="text-[11px] text-white/50">{when(r.updated_at, isAr)}{r.outcome && OUTCOME[r.outcome] ? ` · ${t(...OUTCOME[r.outcome])}` : ""}</span></span>
                <Badge tone={RUN[r.status].tone}>{t(...RUN[r.status].l)}</Badge>
              </button></li>
            ))}</ul>
          )}
        </section>
      )}
      {edit && <SettingsModal w={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void flows.reload(); }} />}
      {open && <RunDrawer id={open} onClose={() => setOpen(null)} />}
      {stopping && <Modal title={t("Stop all workflows?", "إيقاف كل المسارات؟")} onClose={() => setStopping(false)}>
        <p className="text-xs text-white/65">{t("Nothing new starts until you turn them on again. What already waits for you stays in Waiting for you.", "لن يبدأ شيء جديد حتى تعيد التشغيل. ما ينتظرك الآن يبقى في صفحة «في انتظارك».")}</p>
        <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setStopping(false)}>{t("Keep running", "استمرار")}</button><button className={btnDanger} onClick={() => { setStopping(false); void all(false); }}>{t("Stop everything", "إيقاف الكل")}</button></div>
      </Modal>}
    </div>
  );
};
