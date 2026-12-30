import React, { useMemo, useState } from "react";
import { CalendarClock, Edit3, FileText, Handshake, PhoneCall, Plus, Search, Trash2, Trophy, XCircle, ArrowRight } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { useWorkspace } from "../context/WorkspaceContext";
import { btnDanger, btnGhost, btnPrimary, cairoToday, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, useLoad } from "../hr/ui";
import { crmApi, Deal, DealStage, wonMessage } from "./crmApi";
import { ContactDrawer } from "./ContactDrawer";
import { ActivityForm, DealForm, Drawer, relDay, STAGE, STAGES, StageBadge, Stat, Timeline, useCrm, useMembers } from "./shared";

const OPEN: DealStage[] = ["new", "qualified", "proposal", "negotiation"];

const LostModal: React.FC<{ deal: Deal; onClose: () => void; onDone: () => void }> = ({ deal, onClose, onDone }) => {
  const { t, fail } = useCrm();
  const [reason, setReason] = useState("");
  const reasons = [t("Price too high", "السعر مرتفع"), t("Chose a competitor", "اختار منافسًا"), t("No budget now", "لا توجد ميزانية الآن"), t("No response", "لا يرد"), t("Not a fit", "غير مناسب")];
  const save = async () => { try { await crmApi.moveDeal(deal.id, "lost", reason.trim()); onDone(); } catch (e) { fail(e); } };
  return (
    <Modal title={t("Why was it lost?", "لماذا خسرنا الصفقة؟")} onClose={onClose}>
      <p className="text-xs text-white/60">{t("This shows up in your sales insights so you can fix the real reason.", "يظهر هذا في تحليلات المبيعات لتعالج السبب الحقيقي.")}</p>
      <div className="flex flex-wrap gap-1.5">{reasons.map((r) => <button key={r} onClick={() => setReason(r)} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${reason === r ? "bg-rose-500/15 border-rose-500/40 text-rose-300" : "bg-white/5 border-white/10 text-white/60"}`}>{r}</button>)}</div>
      <Field label={t("Reason", "السبب")}><input className={input} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnDanger} disabled={!reason.trim()} onClick={save}>{t("Mark lost", "تسجيل كخسارة")}</button></div>
    </Modal>
  );
};

const DealDrawer: React.FC<{ deal: Deal; onClose: () => void; onChanged: () => void }> = ({ deal, onClose, onChanged }) => {
  const { t, isAr, money, canWrite, canInvoice, fail, pushToast } = useCrm();
  const { nameOf } = useMembers();
  const { setActiveSection } = useWorkspace();
  const acts = useLoad(() => crmApi.activities({ dealId: deal.id, state: "all", limit: 50 }).then((r) => r.data), [deal.id]);
  const [modal, setModal] = useState<null | "edit" | "lost" | "log" | "schedule" | "delete">(null);
  const [person, setPerson] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const move = async (s: DealStage) => {
    if (s === "lost") return setModal("lost");
    setBusy(true);
    try { const r = await crmApi.moveDeal(deal.id, s); if (s === "won") pushToast(wonMessage(r?.automation, t), "success"); onChanged(); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  const invoice = async () => {
    setBusy(true);
    try { const r = await crmApi.invoiceDeal(deal.id, { status: "draft" }); pushToast(t(`Invoice ${r.invoice.invoice_number} created as a draft — review and send it.`, `تم إنشاء الفاتورة ${r.invoice.invoice_number} كمسودة — راجعها وأرسلها.`), "success"); onChanged(); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  const remove = async () => { try { await crmApi.removeDeal(deal.id); onChanged(); onClose(); } catch (e) { fail(e); } };
  const toggle = async (id: string, done: boolean) => { try { await crmApi.updateActivity(id, { done }); void acts.reload(); } catch (e) { fail(e); } };
  const next = (acts.data ?? []).find((a) => !a.done_at && a.due_at);
  const closed = deal.stage === "won" || deal.stage === "lost";

  return (
    <Drawer title={deal.title} subtitle={<span className="flex items-center gap-2"><StageBadge s={deal.stage} />{money(deal.value, deal.currency_code)} · {deal.probability}%</span>} onClose={onClose}
      actions={canWrite && <>
        {!closed && <button className={btnPrimary} onClick={() => setModal("log")}><PhoneCall className="w-3.5 h-3.5" />{t("Log activity", "تسجيل نشاط")}</button>}
        {!closed && <button className={btnGhost} onClick={() => setModal("schedule")}><CalendarClock className="w-3.5 h-3.5" />{t("Follow-up", "متابعة")}</button>}
        <button className={btnGhost} onClick={() => setModal("edit")}><Edit3 className="w-3.5 h-3.5" />{t("Edit", "تعديل")}</button>
      </>}>
      {deal.stage === "won" && (
        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center justify-between gap-2">
          <span>{deal.invoice_id ? t("Invoiced. Track payment in Invoices.", "تمت الفوترة. تابع الدفع في الفواتير.") : t("Won — now bill it so the money comes in.", "تم الفوز — أصدر الفاتورة لتحصيل المبلغ.")}</span>
          {deal.invoice_id ? <button className={btnGhost} onClick={() => setActiveSection("invoices")}><FileText className="w-3.5 h-3.5" />{t("Open invoices", "الفواتير")}</button>
            : Number(deal.value) <= 0 ? <button className={btnPrimary} onClick={() => setModal("edit")}><Edit3 className="w-3.5 h-3.5" />{t("Add the value first", "أضف القيمة أولًا")}</button>
            : canInvoice ? <button className={btnPrimary} disabled={busy} onClick={invoice}><FileText className="w-3.5 h-3.5" />{t("Create invoice", "إنشاء فاتورة")}</button>
            : <span className="text-[11px]">{t("Ask the owner or accountant to invoice it.", "اطلب من المالك أو المحاسب إصدار الفاتورة.")}</span>}
        </div>
      )}
      {deal.stage === "lost" && deal.lost_reason && <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">{t("Lost", "خسارة")}: {deal.lost_reason}</div>}
      {!closed && (next ? (
        <div className={`p-3 rounded-2xl border text-xs ${Date.parse(next.due_at!) < Date.now() ? "bg-rose-500/10 border-rose-500/20 text-rose-300" : "bg-cyan-500/10 border-cyan-500/20 text-cyan-200"}`}>{t("Next step", "الخطوة التالية")}: <b>{next.title}</b> · {relDay(next.due_at, isAr)}</div>
      ) : <div className="p-3 rounded-2xl border border-amber-500/20 bg-amber-500/10 text-xs text-amber-300">{t("No next step. Deals without a follow-up usually stall.", "لا توجد خطوة تالية. الصفقات بدون متابعة تتوقف غالبًا.")}</div>)}

      {canWrite && (
        <div className="space-y-1.5">
          <p className="text-[11px] text-white/50 font-semibold">{t("Move to", "نقل إلى")}</p>
          <div className="flex flex-wrap gap-1.5">
            {STAGES.map((s) => (
              <button key={s} disabled={busy || s === deal.stage} onClick={() => move(s)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border disabled:cursor-default ${s === deal.stage ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : s === "won" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : s === "lost" ? "bg-rose-500/10 border-rose-500/30 text-rose-400" : "bg-white/5 border-white/10 text-white/60"}`}>
                {s === "won" && <Trophy className="w-3 h-3 inline me-1" />}{s === "lost" && <XCircle className="w-3 h-3 inline me-1" />}{isAr ? STAGE[s].ar : STAGE[s].en}
              </button>
            ))}
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 text-xs">
        {[
          [t("Customer", "العميل"), deal.customer ? <button className="text-cyan-400 underline cursor-pointer" onClick={() => setPerson(deal.customer!.id)}>{deal.customer.name}</button> : "—"],
          [t("Company", "الشركة"), deal.company?.name ?? "—"],
          [t("Expected close", "الإغلاق المتوقع"), <span className={!closed && deal.expected_close && deal.expected_close < cairoToday() ? "text-rose-400" : ""}>{fmtDate(deal.expected_close, isAr)}</span>],
          [t("Weighted value", "القيمة المرجحة"), money(Number(deal.value) * deal.probability / 100, deal.currency_code)],
          [t("Owner", "المسؤول"), nameOf(deal.owner_user_id)],
          [t("Source", "المصدر"), deal.source || "—"],
        ].map(([k, v], i) => <div key={i} className="p-3 rounded-2xl rq-panel border border-white/5"><dt className="text-white/40">{k}</dt><dd className="mt-0.5 font-bold text-white">{v}</dd></div>)}
      </dl>

      <section className="space-y-2"><h3 className="text-xs font-black text-white">{t("History", "السجل")}</h3>{acts.loading && !acts.data ? <Loading /> : <Timeline items={acts.data ?? []} onToggle={canWrite ? toggle : undefined} />}</section>
      {canWrite && !deal.invoice_id && <button className={btnDanger} onClick={() => setModal("delete")}><Trash2 className="w-3.5 h-3.5" />{t("Delete deal", "حذف الصفقة")}</button>}

      {modal === "edit" && <DealForm initial={deal} onClose={() => setModal(null)} onSaved={() => { setModal(null); onChanged(); }} />}
      {modal === "lost" && <LostModal deal={deal} onClose={() => setModal(null)} onDone={() => { setModal(null); onChanged(); }} />}
      {(modal === "log" || modal === "schedule") && <ActivityForm mode={modal} link={{ dealId: deal.id, customerId: deal.customer_id, companyId: deal.company_id, label: deal.title }} onClose={() => setModal(null)} onSaved={() => { setModal(null); void acts.reload(); }} />}
      {modal === "delete" && (
        <Modal title={t("Delete deal", "حذف الصفقة")} onClose={() => setModal(null)}>
          <p className="text-xs text-white/60">{t("If it didn't happen, mark it Lost instead — that keeps your win rate honest.", "إذا لم تتم الصفقة، سجّلها كخسارة بدلًا من الحذف ليبقى معدل الفوز صحيحًا.")}</p>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setModal(null)}>{t("Cancel", "إلغاء")}</button><button className={btnDanger} onClick={remove}>{t("Delete", "حذف")}</button></div>
        </Modal>
      )}
      {person && <ContactDrawer id={person} onClose={() => setPerson(null)} onChanged={onChanged} />}
    </Drawer>
  );
};

export const DealsPage: React.FC = () => {
  const { t, isAr, money, canWrite, userId, fail, pushToast } = useCrm();
  const [mine, setMine] = useState(false);
  const [showClosed, setShowClosed] = useState(false);
  const [q, setQ] = useState("");
  const list = useLoad(() => crmApi.deals({ ownerUserId: mine && userId ? userId : undefined }).then((r) => r.data), [mine, userId]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [lost, setLost] = useState<Deal | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const all = list.data ?? [];
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? all.filter((d) => [d.title, d.customer?.name, d.company?.name].some((x) => x?.toLowerCase().includes(s))) : all;
  }, [all, q]);
  const open = rows.filter((d) => OPEN.includes(d.stage));
  const today = cairoToday();
  const monthStart = today.slice(0, 8) + "01";
  const wonMonth = rows.filter((d) => d.stage === "won" && (d.won_at ?? "") >= monthStart);
  const columns: DealStage[] = showClosed ? STAGES : OPEN;
  const unbilled = all.filter((d) => d.stage === "won" && !d.invoice_id);
  const selected = all.find((d) => d.id === openId) ?? null;

  const moveTo = async (d: Deal, s: DealStage) => {
    if (d.stage === s) return;
    if (s === "lost") return setLost(d);
    list.setData((p) => (p ?? []).map((x) => (x.id === d.id ? { ...x, stage: s, probability: STAGE[s].p } : x)));
    try { const r = await crmApi.moveDeal(d.id, s); if (s === "won") { pushToast(wonMessage(r?.automation, t), "success"); if (!d.invoice_id) setOpenId(d.id); } void list.reload(); }
    catch (e) { fail(e); void list.reload(); }
  };

  return (
    <div className="space-y-5 pb-12">
      <PageHeader icon={<Handshake className="w-5 h-5" />} breadcrumb={t("Sales / Deals", "المبيعات / الصفقات")}
        title={t("Deals & Pipeline", "الصفقات وخط المبيعات")}
        subtitle={t("Every sale you're working on, by stage. Drag a card when it moves forward. When you win one, Raqimo asks you to bill it.", "كل بيعة تعمل عليها حسب المرحلة. اسحب البطاقة عند تقدمها؛ وعند الفوز يطلب منك رقيمو إصدار الفاتورة.")}
        actions={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("New deal", "صفقة جديدة")}</button>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label={t("Open pipeline", "قيمة الصفقات المفتوحة")} value={money(open.reduce((a, d) => a + Number(d.value), 0))} hint={`${open.length} ${t("deals", "صفقة")}`} />
        <Stat label={t("Expected (weighted)", "المتوقع (مرجح)")} value={money(open.reduce((a, d) => a + Number(d.value) * d.probability / 100, 0))} hint={t("value × chance to win", "القيمة × فرصة الفوز")} />
        <Stat label={t("Won this month", "ربح هذا الشهر")} value={money(wonMonth.reduce((a, d) => a + Number(d.value), 0))} hint={`${wonMonth.length} ${t("deals", "صفقة")}`} tone="green" />
        <Stat label={t("Past close date", "تجاوزت موعد الإغلاق")} value={open.filter((d) => d.expected_close && d.expected_close < today).length} tone={open.some((d) => d.expected_close && d.expected_close < today) ? "rose" : undefined} hint={t("update the date or push them", "حدّث التاريخ أو تابعها")} />
      </div>

      {unbilled.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-3" aria-label={t("Won, not billed yet", "صفقات رابحة بدون فاتورة")}>
          <h2 className="text-xs font-bold text-amber-400">{t("Won, not billed yet", "صفقات رابحة بدون فاتورة")}</h2>
          <div className="flex flex-wrap gap-2">
            {unbilled.map((d) => <button key={d.id} type="button" className={`${btnGhost} min-h-11`} onClick={() => setOpenId(d.id)}><FileText className="w-3.5 h-3.5" aria-hidden="true" /><span dir="auto">{d.title}</span> · {Number(d.value) > 0 ? money(d.value, d.currency_code) : t("add the value", "أضف القيمة")}</button>)}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]"><Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-white/30" /><input className={`${input} ps-8`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search deal, customer, company…", "ابحث…")} /></div>
        <button className={btnGhost} onClick={() => setMine(!mine)}>{mine ? t("My deals", "صفقاتي") : t("All deals", "كل الصفقات")}</button>
        <button className={btnGhost} onClick={() => setShowClosed(!showClosed)}>{showClosed ? t("Hide won / lost", "إخفاء المغلقة") : t("Show won / lost", "إظهار المغلقة")}</button>
      </div>

      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loading /> : all.length === 0 ? (
        <div className={card}><Empty icon={<Handshake className="w-5 h-5" />} title={t("No deals yet", "لا توجد صفقات")}
          hint={t("Qualify a lead to open a deal, or add one directly. Track value and stage so you know what money is coming.", "أهّل عميلًا محتملًا لفتح صفقة، أو أضفها مباشرة. تابع القيمة والمرحلة لتعرف المال القادم.")}
          action={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("New deal", "صفقة جديدة")}</button>} /></div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
          {columns.map((s) => {
            const items = rows.filter((d) => d.stage === s);
            return (
              <div key={s} className={`flex-1 min-w-[220px] snap-start rounded-3xl rq-panel border p-3 space-y-2 ${drag ? "border-cyan-500/30" : "border-white/5"}`}
                onDragOver={(e) => canWrite && e.preventDefault()}
                onDrop={() => { const d = all.find((x) => x.id === drag); setDrag(null); if (d) void moveTo(d, s); }}>
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-black text-white flex items-center gap-2"><StageBadge s={s} />{items.length}</span>
                  <span className="text-[11px] text-white/50">{money(items.reduce((a, d) => a + Number(d.value), 0))}</span>
                </div>
                {items.length === 0 && <p className="text-[11px] text-white/30 px-1 py-4 text-center">{t("Drop a deal here", "اسحب صفقة هنا")}</p>}
                {items.map((d) => {
                  const late = OPEN.includes(d.stage) && d.expected_close && d.expected_close < today;
                  return (
                    <div key={d.id} draggable={canWrite} onDragStart={() => setDrag(d.id)} onDragEnd={() => setDrag(null)} onClick={() => setOpenId(d.id)}
                      className="p-3 rounded-2xl rq-panel border border-white/5 hover:border-white/15 cursor-pointer space-y-1.5">
                      <p className="text-xs font-bold text-white leading-snug">{d.title}</p>
                      <p className="text-[11px] text-white/50 truncate">{[d.customer?.name, d.company?.name].filter(Boolean).join(" · ") || "—"}</p>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-black text-white">{money(d.value, d.currency_code)}</span>
                        <span className={late ? "text-rose-400 font-bold" : "text-white/40"}>{d.expected_close ? fmtDate(d.expected_close, isAr) : `${d.probability}%`}</span>
                      </div>
                      {d.stage === "won" && !d.invoice_id && <p className="text-[10px] font-bold text-amber-400">{t("Not invoiced yet", "لم تتم الفوترة")}</p>}
                      {canWrite && OPEN.includes(d.stage) && (() => {
                        const next: DealStage = d.stage === "negotiation" ? "won" : STAGES[STAGES.indexOf(d.stage) + 1];
                        return (
                          <button type="button" onClick={(e) => { e.stopPropagation(); void moveTo(d, next); }}
                            className="w-full mt-1 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-white/75 flex items-center justify-center gap-1 cursor-pointer">
                            {next === "won" ? t("Mark as won", "تم الفوز") : `${t("Move to", "نقل إلى")} ${isAr ? STAGE[next].ar : STAGE[next].en}`}<ArrowRight className="w-3 h-3 rtl:rotate-180" />
                          </button>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {selected && <DealDrawer deal={selected} onClose={() => setOpenId(null)} onChanged={list.reload} />}
      {adding && <DealForm onClose={() => setAdding(false)} onSaved={(d) => { setAdding(false); void list.reload(); setOpenId(d.id); }} />}
      {lost && <LostModal deal={lost} onClose={() => setLost(null)} onDone={() => { setLost(null); void list.reload(); }} />}
    </div>
  );
};

