import { ConsentCard } from "../../features/workflows/ConsentCard";
import { Avatar } from "../../components/v2/Avatar";
import { DateField } from "@/src/components/ui/date-field";
import React, { useState } from "react";
import { ArrowRightCircle, CalendarClock, Check, Edit3, Handshake, PhoneCall, Trash2 } from "lucide-react";
import { btnDanger, btnGhost, btnPrimary, ErrorBox, Field, input, Loading, Modal, useLoad } from "../hr/ui";
import { Contact, crmApi, LeadStatus } from "./crmApi";
import {
  ActivityForm, ContactForm, DealForm, Drawer, LEAD_STATUS, LeadStatusBadge, LifecycleBadge, ReachButtons, relDay, srcLabel,
  StageBadge, Timeline, useCrm, useMembers,
} from "./shared";

/** Qualify a lead into a prospect, optionally with a deal. */
export const ConvertLeadModal: React.FC<{ lead: Contact; onClose: () => void; onDone: (dealId: string | null) => void }> = ({ lead, onClose, onDone }) => {
  const { t, currency, fail, pushToast } = useCrm();
  const [f, setF] = useState({ companyName: lead.company_ref?.name ?? lead.company ?? "", withDeal: true, dealTitle: "", dealValue: lead.estimated_value != null ? String(lead.estimated_value) : "", expectedClose: "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (f.withDeal && !f.dealTitle.trim()) return pushToast(t("Name the deal, or untick “Open a deal”.", "اكتب اسم الصفقة أو ألغِ «فتح صفقة»."), "error");
    setBusy(true);
    try {
      const r = await crmApi.convertLead(lead.id, {
        companyName: f.companyName.trim() || undefined,
        dealTitle: f.withDeal ? f.dealTitle.trim() : undefined,
        dealValue: f.withDeal && f.dealValue !== "" ? Number(f.dealValue) : undefined,
        expectedClose: f.withDeal && f.expectedClose ? f.expectedClose : undefined,
      });
      pushToast(r.dealId ? t("Qualified — the deal is in your pipeline.", "تم التأهيل — الصفقة في خط المبيعات.") : t("Lead qualified.", "تم تأهيل العميل."), "success");
      onDone(r.dealId);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("Qualify", "تأهيل") + " · " + lead.name} onClose={onClose}>
      <p className="text-xs text-white/60">{t("They are interested and could buy. They move to Prospects, and you can open a deal to track the sale.", "العميل مهتم وقد يشتري. سينتقل إلى المهتمين، ويمكنك فتح صفقة لمتابعة البيع.")}</p>
      <Field label={t("Company (optional)", "الشركة (اختياري)")}><input className={input} value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} /></Field>
      <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer"><input type="checkbox" checked={f.withDeal} onChange={(e) => setF({ ...f, withDeal: e.target.checked })} />{t("Open a deal", "فتح صفقة")}</label>
      {f.withDeal && (
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t("Deal name *", "اسم الصفقة *")}><input className={input} value={f.dealTitle} onChange={(e) => setF({ ...f, dealTitle: e.target.value })} autoFocus /></Field>
          <Field label={t(`Value (${currency})`, `القيمة (${currency})`)}><input className={input} type="number" min={0} value={f.dealValue} onChange={(e) => setF({ ...f, dealValue: e.target.value })} /></Field>
          <Field label={t("Expected to close", "الإغلاق المتوقع")}><DateField className={input} value={f.expectedClose} onChange={(e) => setF({ ...f, expectedClose: e.target.value })} /></Field>
        </div>
      )}
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{t("Qualify", "تأهيل")}</button></div>
    </Modal>
  );
};

/** Everything about one person: who, status, deals, money owed, history, next step. */
export const ContactDrawer: React.FC<{ id: string; onClose: () => void; onChanged: () => void }> = ({ id, onClose, onChanged }) => {
  const { t, isAr, money, canWrite, fail, pushToast } = useCrm();
  const { nameOf } = useMembers();
  const c = useLoad(() => crmApi.contact(id), [id]);
  const deals = useLoad(() => crmApi.deals({ customerId: id }).then((r) => r.data), [id]);
  const acts = useLoad(() => crmApi.activities({ customerId: id, state: "all", limit: 50 }).then((r) => r.data), [id]);
  const stmt = useLoad(() => crmApi.statement(id), [id], c.data?.lifecycle_stage === "customer");
  const [modal, setModal] = useState<null | "edit" | "log" | "schedule" | "deal" | "convert" | "delete">(null);
  const refresh = () => { void c.reload(); void deals.reload(); void acts.reload(); onChanged(); };

  if (c.loading && !c.data) return <Drawer title="…" onClose={onClose}><Loading /></Drawer>;
  if (c.error || !c.data) return <Drawer title={t("Contact", "جهة اتصال")} onClose={onClose}><ErrorBox message={c.error ?? ""} onRetry={c.reload} /></Drawer>;
  const p = c.data;
  const company = p.company_ref?.name || p.company;
  const isLead = p.lifecycle_stage === "lead";
  const setStatus = async (s: LeadStatus) => {
    try { await crmApi.updateContact(p.id, { leadStatus: s }); refresh(); } catch (e) { fail(e); }
  };
  const toggle = async (aid: string, done: boolean) => { try { await crmApi.updateActivity(aid, { done }); refresh(); } catch (e) { fail(e); } };
  const remove = async () => {
    try { await crmApi.removeContact(p.id); pushToast(t("Deleted.", "تم الحذف."), "success"); onChanged(); onClose(); } catch (e) { fail(e); }
  };
  const openNext = (acts.data ?? []).find((a) => !a.done_at && a.due_at);

  return (
    <Drawer
      title={p.name}
      avatar={<Avatar name={p.name} size={48} />}
      subtitle={<span className="flex flex-wrap items-center gap-2"><LifecycleBadge s={p.lifecycle_stage} />{isLead && <LeadStatusBadge s={p.lead_status} />}{p.job_title && <span>{p.job_title}</span>}{company && company !== p.name && <span>{company}</span>}</span>}
      onClose={onClose}
      actions={canWrite ? <>
        <button className={btnPrimary} onClick={() => setModal("log")}><PhoneCall className="w-3.5 h-3.5" />{t("Log call / message", "تسجيل تواصل")}</button>
        <button className={btnGhost} onClick={() => setModal("schedule")}><CalendarClock className="w-3.5 h-3.5" />{t("Follow-up", "متابعة")}</button>
        {(isLead || p.lifecycle_stage === "prospect") && p.lead_status !== "unqualified" && <button className={btnGhost} onClick={() => setModal("convert")}><ArrowRightCircle className="w-3.5 h-3.5" />{t("Qualify", "تأهيل")}</button>}
        {!isLead && <button className={btnGhost} onClick={() => setModal("deal")}><Handshake className="w-3.5 h-3.5" />{t("New deal", "صفقة جديدة")}</button>}
        <button className={btnGhost} onClick={() => setModal("edit")}><Edit3 className="w-3.5 h-3.5" />{t("Edit", "تعديل")}</button>
        <ReachButtons phone={p.phone} email={p.email} customerId={p.id} />
      </> : <ReachButtons phone={p.phone} email={p.email} customerId={p.id} />}
    >
      {openNext ? (
        <div className={`p-3 rounded-2xl border text-xs ${Date.parse(openNext.due_at!) < Date.now() ? "bg-rose-500/10 border-rose-500/20 text-rose-300" : "bg-cyan-500/10 border-cyan-500/20 text-cyan-200"}`}>
          {t("Next step", "الخطوة التالية")}: <b>{openNext.title}</b> · {relDay(openNext.due_at, isAr)}
        </div>
      ) : canWrite && (
        <div className="p-3 rounded-2xl border border-amber-500/20 bg-amber-500/10 text-xs text-amber-300">{t("No next step planned. Schedule a follow-up so this doesn't go cold.", "لا توجد خطوة تالية. جدول متابعة حتى لا يبرد الاهتمام.")}</div>
      )}

      {isLead && canWrite && (
        <div className="space-y-1.5">
          <p className="text-[11px] text-white/50 font-semibold">{t("Lead status", "حالة العميل المحتمل")}</p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((s) => (
              <button key={s} onClick={() => setStatus(s)} className={`rqx-chip is-sm ${p.lead_status === s ? "is-on" : ""}`}>{isAr ? LEAD_STATUS[s].ar : LEAD_STATUS[s].en}</button>
            ))}
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 text-xs">
        {[
          [t("Phone", "الهاتف"), p.phone || "—"], [t("Email", "البريد"), p.email || "—"],
          [t("Source", "المصدر"), srcLabel(p.source, isAr)], [t("Owner", "المسؤول"), nameOf(p.owner_user_id)],
          [t("Last contacted", "آخر تواصل"), relDay(p.last_contacted_at, isAr)],
          [t("Potential value", "القيمة المتوقعة"), p.estimated_value != null ? money(p.estimated_value) : "—"],
        ].map(([k, v]) => <div key={k} className="p-3 rounded-2xl rq-panel border border-white/5"><dt className="text-white/40">{k}</dt><dd className="mt-0.5 font-bold text-white break-words" dir="auto">{v}</dd></div>)}
      </dl>
      {p.notes && <p className="p-3 rounded-2xl rq-panel border border-white/5 text-xs text-white/70 whitespace-pre-wrap">{p.notes}</p>}

      {stmt.data && (
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="p-3 rounded-2xl rq-panel border border-white/5"><p className="text-white/40">{t("Invoiced", "فواتير")}</p><p className="font-black text-white">{money(stmt.data.totals.invoiced)}</p></div>
          <div className="p-3 rounded-2xl rq-panel border border-white/5"><p className="text-white/40">{t("Paid", "مدفوع")}</p><p className="font-black text-emerald-400">{money(stmt.data.totals.collected)}</p></div>
          <div className="p-3 rounded-2xl rq-panel border border-white/5"><p className="text-white/40">{t("Owes you", "مستحق")}</p><p className={`font-black ${stmt.data.totals.outstanding > 0 ? "text-amber-400" : "text-white"}`}>{money(stmt.data.totals.outstanding)}</p></div>
        </div>
      )}

      <ConsentCard customerId={p.id} canWrite={canWrite} />

      <section className="space-y-2">
        <h3 className="text-xs font-black text-white">{t("Deals", "الصفقات")}</h3>
        {(deals.data ?? []).length === 0 ? <p className="text-xs text-white/40">{t("No deals yet.", "لا توجد صفقات.")}</p> : (
          <ul className="space-y-1.5">{(deals.data ?? []).map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 p-3 rounded-2xl rq-panel border border-white/5 text-xs">
              <span className="font-bold text-white truncate">{d.title}</span>
              <span className="flex items-center gap-2 shrink-0"><span className="text-white/70">{money(d.value, d.currency_code)}</span><StageBadge s={d.stage} /></span>
            </li>
          ))}</ul>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-black text-white">{t("History", "السجل")}</h3>
        {acts.loading && !acts.data ? <Loading /> : <Timeline items={acts.data ?? []} onToggle={canWrite ? toggle : undefined} />}
      </section>

      {canWrite && <button className={btnDanger} onClick={() => setModal("delete")}><Trash2 className="w-3.5 h-3.5" />{t("Delete", "حذف")}</button>}

      {modal === "edit" && <ContactForm mode={isLead ? "lead" : "contact"} initial={p} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {(modal === "log" || modal === "schedule") && <ActivityForm mode={modal} link={{ customerId: p.id, companyId: p.company_id, label: p.name }} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {modal === "deal" && <DealForm preset={{ customerId: p.id, companyId: p.company_id ?? undefined }} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {modal === "convert" && <ConvertLeadModal lead={p} onClose={() => setModal(null)} onDone={() => { setModal(null); refresh(); }} />}
      {modal === "delete" && (
        <Modal title={t("Delete", "حذف") + " · " + p.name} onClose={() => setModal(null)}>
          <p className="text-xs text-white/60">{t("This removes the person and their activity history. People with invoices can't be deleted — their records must stay.", "سيتم حذف الشخص وسجل نشاطه. لا يمكن حذف من لديه فواتير.")}</p>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setModal(null)}>{t("Cancel", "إلغاء")}</button><button className={btnDanger} onClick={remove}>{t("Delete", "حذف")}</button></div>
        </Modal>
      )}
    </Drawer>
  );
};
