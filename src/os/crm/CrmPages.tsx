import { DateTimeField } from "@/src/components/ui/date-field";
import React, { useMemo, useState } from "react";
import { Activity, AlertTriangle, Building2, CalendarClock, Check, Clock, Edit3, Handshake, PhoneCall, Plus, Search, Trash2, UserPlus, Users } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Badge, btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, Modal, useLoad } from "../hr/ui";
import { ActivityKind, Company, CompanyInput, Contact, crmApi, LeadStatus, Lifecycle } from "./crmApi";
import { ContactDrawer, ConvertLeadModal } from "./ContactDrawer";
import {
  ActivityForm, ContactForm, DealForm, Drawer, KIND, LEAD_STATUS, LeadStatusBadge, LIFECYCLE, LifecycleBadge, ReachButtons,
  relDay, Select, SOURCES, srcLabel, StageBadge, Stat, Timeline, useCrm, useMembers, webLink
} from "./shared";

const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => (
  <div className="relative flex-1 min-w-[200px]">
    <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-white/30" />
    <input className={`${input} ps-8`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
  </div>
);
const useDebounced = (v: string, ms = 300) => {
  const [d, setD] = useState(v);
  React.useEffect(() => { const h = setTimeout(() => setD(v), ms); return () => clearTimeout(h); }, [v, ms]);
  return d;
};

// ── Leads ──────────────────────────────────────────────────────────────────
export const LeadsPage: React.FC = () => {
  const { t, isAr, money, canWrite } = useCrm();
  const { nameOf } = useMembers();
  const [status, setStatus] = useState<LeadStatus | "open" | "">("open");
  const [source, setSource] = useState("");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const list = useLoad(() => crmApi.contacts({
    stage: "lead", leadStatus: status && status !== "open" ? status : undefined, source: source || undefined, search: search || undefined, sort: "recent",
  }).then((r) => r.data.filter((c) => status !== "open" || c.lead_status !== "unqualified")), [status, source, search]);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [converting, setConverting] = useState<Contact | null>(null);
  const [logging, setLogging] = useState<Contact | null>(null);
  const rows = list.data ?? [];
  const cold = rows.filter((c) => c.lead_status === "new" && !c.last_contacted_at && Date.now() - Date.parse(c.created_at) > 2 * 86400000).length;

  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
      <PageHeader icon={<UserPlus className="w-5 h-5" />} breadcrumb={t("Sales / Leads", "المبيعات / العملاء المحتملون")}
        title={t("Leads", "العملاء المحتملون")}
        subtitle={t("People who showed interest. Contact them fast, qualify the serious ones, and drop the rest.", "أشخاص أبدوا اهتمامًا. تواصل معهم بسرعة، أهّل الجادين، واستبعد الباقي.")}
        actions={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("Add lead", "إضافة عميل محتمل")}</button>} />

      {cold > 0 && (
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />{t(`${cold} new lead(s) waited more than 2 days without a call. Leads go cold fast — reach them today.`, `${cold} عميل محتمل جديد ينتظر أكثر من يومين بدون تواصل. تواصل معهم اليوم.`)}
        </div>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        {(["open", "new", "contacted", "qualified", "unqualified", ""] as const).map((s) => (
          <button key={s || "all"} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${status === s ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>
            {s === "open" ? t("Active", "نشط") : s === "" ? t("All", "الكل") : isAr ? LEAD_STATUS[s].ar : LEAD_STATUS[s].en}
          </button>
        ))}
        <Select value={source} onChange={(e) => setSource(e.target.value)} className="!w-auto">
          <option value="">{t("Any source", "كل المصادر")}</option>
          {SOURCES.map((s) => <option key={s} value={s}>{srcLabel(s, isAr)}</option>)}
        </Select>
        <SearchBox value={q} onChange={setQ} placeholder={t("Search name, phone, email, company…", "ابحث بالاسم أو الهاتف أو الشركة…")} />
      </div>

      <div className={card}>
        {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
          <Empty icon={<UserPlus className="w-5 h-5" />} title={t("No leads here", "لا يوجد عملاء محتملون")}
            hint={t("Add people who message you, call, or visit. Track where they came from to know which channel brings buyers.", "أضف من يراسلك أو يتصل أو يزورك، وسجّل المصدر لتعرف أي قناة تجلب المشترين.")}
            action={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("Add lead", "إضافة")}</button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-white/40 text-start">
                {[t("Lead", "الاسم"), t("Status", "الحالة"), t("Source", "المصدر"), t("Potential", "القيمة"), t("Last contact", "آخر تواصل"), t("Owner", "المسؤول"), ""].map((h, i) => <th key={i} className="py-2 px-2 text-start font-semibold">{h}</th>)}
              </tr></thead>
              <tbody>{rows.map((c) => (
                <tr key={c.id} className="border-t border-white/5 hover:bg-white/[0.02] cursor-pointer" onClick={() => setOpen(c.id)}>
                  <td className="py-2.5 px-2"><p className="font-bold text-white">{c.name}</p><p className="text-white/40" dir="ltr">{c.phone || c.email}{(c.company_ref?.name || c.company) ? ` · ${c.company_ref?.name || c.company}` : ""}</p></td>
                  <td className="px-2"><LeadStatusBadge s={c.lead_status} /></td>
                  <td className="px-2 text-white/70">{srcLabel(c.source, isAr)}</td>
                  <td className="px-2 text-white/70">{c.estimated_value != null ? money(c.estimated_value) : "—"}</td>
                  <td className={`px-2 ${!c.last_contacted_at ? "text-amber-400" : "text-white/70"}`}>{relDay(c.last_contacted_at, isAr)}</td>
                  <td className="px-2 text-white/70">{nameOf(c.owner_user_id)}</td>
                  <td className="px-2" onClick={(e) => e.stopPropagation()}>
                    {canWrite && <div className="flex gap-1.5 justify-end">
                      <button className={btnGhost} title={t("Log contact", "تسجيل تواصل")} onClick={() => setLogging(c)}><PhoneCall className="w-3.5 h-3.5" /></button>
                      {c.lead_status !== "unqualified" && <button className={c.lead_status === "qualified" ? btnPrimary : btnGhost} onClick={() => setConverting(c)}>{c.lead_status === "qualified" ? t("Move to prospects", "نقل للمهتمين") : t("Qualify", "تأهيل")}</button>}
                    </div>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      {open && <ContactDrawer id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {adding && <ContactForm mode="lead" onClose={() => setAdding(false)} onSaved={(c) => { setAdding(false); void list.reload(); setOpen(c.id); }} />}
      {converting && <ConvertLeadModal lead={converting} onClose={() => setConverting(null)} onDone={() => { setConverting(null); void list.reload(); }} />}
      {logging && <ActivityForm mode="log" link={{ customerId: logging.id, companyId: logging.company_id, label: logging.name }} onClose={() => setLogging(null)} onSaved={() => { setLogging(null); void list.reload(); }} />}
    </div>
  );
};

// ── Contacts ───────────────────────────────────────────────────────────────
export const ContactsPage: React.FC = () => {
  const { t, isAr, money, canWrite } = useCrm();
  const [stage, setStage] = useState<Lifecycle | "">("");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const list = useLoad(() => crmApi.contacts({ stage: stage || undefined, search: search || undefined }), [stage, search]);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const rows = list.data?.data ?? [];
  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
      <PageHeader icon={<Users className="w-5 h-5" />} breadcrumb={t("Sales / Contacts", "المبيعات / جهات الاتصال")}
        title={t("Contacts", "جهات الاتصال")}
        subtitle={t("Everyone you sell to — the same customers your invoices use. See what each person owes and what's next.", "كل من تبيع له — نفس عملاء الفواتير. اعرف المستحق على كل شخص والخطوة التالية.")}
        actions={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("Add contact", "إضافة جهة اتصال")}</button>} />
      <div className="flex flex-wrap gap-2 items-center">
        {(["", "lead", "prospect", "customer", "inactive"] as const).map((s) => (
          <button key={s || "all"} onClick={() => setStage(s)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${stage === s ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>
            {s === "" ? t("All", "الكل") : isAr ? LIFECYCLE[s].ar : LIFECYCLE[s].en}
          </button>
        ))}
        <SearchBox value={q} onChange={setQ} placeholder={t("Search name, phone, email, company…", "ابحث…")} />
        {list.data && <span className="text-[11px] text-white/40">{list.data.total} {t("people", "شخص")}</span>}
      </div>
      <div className={card}>
        {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
          <Empty icon={<Users className="w-5 h-5" />} title={t("No contacts found", "لا توجد جهات اتصال")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-white/40">
                {[t("Name", "الاسم"), t("Stage", "المرحلة"), t("Company", "الشركة"), t("Invoiced", "فواتير"), t("Owes you", "مستحق"), ""].map((h, i) => <th key={i} className="py-2 px-2 text-start font-semibold">{h}</th>)}
              </tr></thead>
              <tbody>{rows.map((c) => (
                <tr key={c.id} className="border-t border-white/5 hover:bg-white/[0.02] cursor-pointer" onClick={() => setOpen(c.id)}>
                  <td className="py-2.5 px-2"><p className="font-bold text-white">{c.name}</p><p className="text-white/40" dir="ltr">{c.phone || c.email || c.code}</p></td>
                  <td className="px-2"><LifecycleBadge s={c.lifecycle_stage} /></td>
                  <td className="px-2 text-white/70">{c.company_ref?.name || c.company || "—"}</td>
                  <td className="px-2 text-white/70">{money(c.total_invoiced)}</td>
                  <td className={`px-2 font-bold ${(c.overdue_invoices ?? 0) > 0 ? "text-rose-400" : (c.outstanding_balance ?? 0) > 0 ? "text-amber-400" : "text-white/50"}`}>
                    {money(c.outstanding_balance)}{(c.overdue_invoices ?? 0) > 0 && <span className="ms-1 text-[10px]">· {t("overdue", "متأخر")}</span>}
                  </td>
                  <td className="px-2" onClick={(e) => e.stopPropagation()}><ReachButtons phone={c.phone} email={c.email} customerId={c.id} /></td>
                </tr>
              ))}</tbody>
            </table>
            {list.data && list.data.total > rows.length && <p className="pt-3 text-[11px] text-white/40">{t(`Showing ${rows.length} of ${list.data.total}. Search to find someone specific.`, `عرض ${rows.length} من ${list.data.total}. استخدم البحث.`)}</p>}
          </div>
        )}
      </div>
      {open && <ContactDrawer id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {adding && <ContactForm mode="contact" onClose={() => setAdding(false)} onSaved={(c) => { setAdding(false); void list.reload(); setOpen(c.id); }} />}
    </div>
  );
};

// ── Companies ──────────────────────────────────────────────────────────────
const CompanyForm: React.FC<{ initial?: Company | null; onClose: () => void; onSaved: (c: Company) => void }> = ({ initial, onClose, onSaved }) => {
  const { t, fail, pushToast } = useCrm();
  const [f, setF] = useState({ name: initial?.name ?? "", industry: initial?.industry ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "", website: initial?.website ?? "", city: initial?.city ?? "", notes: initial?.notes ?? "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) return pushToast(t("Add the company name.", "أضف اسم الشركة."), "error");
    const body: CompanyInput & { name: string } = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])) as any;
    setBusy(true);
    try { const c = initial ? await crmApi.updateCompany(initial.id, body) : await crmApi.createCompany(body); pushToast(t("Company saved.", "تم حفظ الشركة."), "success"); onSaved(c); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t("Edit company", "تعديل الشركة") : t("New company", "شركة جديدة")} onClose={onClose} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Name *", "الاسم *")}><input className={input} value={f.name} onChange={set("name")} autoFocus /></Field>
        <Field label={t("Industry", "المجال")}><input className={input} value={f.industry} onChange={set("industry")} /></Field>
        <Field label={t("Phone", "الهاتف")}><input className={input} value={f.phone} onChange={set("phone")} dir="ltr" /></Field>
        <Field label={t("Email", "البريد")}><input className={input} value={f.email} onChange={set("email")} dir="ltr" /></Field>
        <Field label={t("Website", "الموقع")}><input className={input} value={f.website} onChange={set("website")} dir="ltr" /></Field>
        <Field label={t("City", "المدينة")}><input className={input} value={f.city} onChange={set("city")} /></Field>
      </div>
      <Field label={t("Notes", "ملاحظات")}><textarea className={input} rows={3} value={f.notes} onChange={set("notes")} /></Field>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{t("Save", "حفظ")}</button></div>
    </Modal>
  );
};

const CompanyDrawer: React.FC<{ id: string; onClose: () => void; onChanged: () => void }> = ({ id, onClose, onChanged }) => {
  const { t, isAr, money, canWrite, fail, pushToast } = useCrm();
  const d = useLoad(() => crmApi.company(id), [id]);
  const [modal, setModal] = useState<null | "edit" | "deal" | "log" | "contact" | "delete">(null);
  const [person, setPerson] = useState<string | null>(null);
  const refresh = () => { void d.reload(); onChanged(); };
  if (d.loading && !d.data) return <Drawer title="…" onClose={onClose}><Loading /></Drawer>;
  if (d.error || !d.data) return <Drawer title={t("Company", "شركة")} onClose={onClose}><ErrorBox message={d.error ?? ""} onRetry={d.reload} /></Drawer>;
  const c = d.data;
  const open = c.deals.filter((x) => x.stage !== "won" && x.stage !== "lost");
  const won = c.deals.filter((x) => x.stage === "won");
  const remove = async () => { try { await crmApi.removeCompany(c.id); pushToast(t("Company deleted. Its people and deals were kept.", "تم حذف الشركة مع الإبقاء على الأشخاص والصفقات."), "success"); onChanged(); onClose(); } catch (e) { fail(e); } };
  return (
    <Drawer title={c.name} subtitle={[c.industry, c.city].filter(Boolean).join(" · ") || undefined} onClose={onClose}
      actions={canWrite && <>
        <button className={btnPrimary} onClick={() => setModal("deal")}><Handshake className="w-3.5 h-3.5" />{t("New deal", "صفقة جديدة")}</button>
        <button className={btnGhost} onClick={() => setModal("contact")}><UserPlus className="w-3.5 h-3.5" />{t("Add person", "إضافة شخص")}</button>
        <button className={btnGhost} onClick={() => setModal("log")}><PhoneCall className="w-3.5 h-3.5" />{t("Log", "تسجيل")}</button>
        <button className={btnGhost} onClick={() => setModal("edit")}><Edit3 className="w-3.5 h-3.5" />{t("Edit", "تعديل")}</button>
        <ReachButtons phone={c.phone} email={c.email} />
      </>}>
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("Open deals", "صفقات مفتوحة")} value={open.length} hint={money(open.reduce((a, x) => a + Number(x.value), 0))} />
        <Stat label={t("Won", "تم الفوز")} value={money(won.reduce((a, x) => a + Number(x.value), 0))} tone="green" />
        <Stat label={t("People", "أشخاص")} value={c.contacts.length} />
      </div>
      {c.website && (webLink(c.website)
        ? <a className="block w-fit text-xs text-cyan-400 underline" href={webLink(c.website)!} target="_blank" rel="noreferrer" dir="ltr">{c.website}</a>
        : <p className="text-xs text-white/60">{c.website}</p>)}
      {c.notes && <p className="p-3 rounded-2xl bg-[#0F0F0F] border border-white/5 text-xs text-white/70 whitespace-pre-wrap">{c.notes}</p>}
      <section className="space-y-2">
        <h3 className="text-xs font-black text-white">{t("People", "الأشخاص")}</h3>
        {c.contacts.length === 0 ? <p className="text-xs text-white/40">{t("No one linked yet.", "لا يوجد أشخاص.")}</p> : c.contacts.map((p) => (
          <button key={p.id} onClick={() => setPerson(p.id)} className="w-full text-start flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0F0F0F] border border-white/5 text-xs cursor-pointer hover:border-white/15">
            <span><b className="text-white">{p.name}</b>{p.job_title && <span className="text-white/40"> · {p.job_title}</span>}</span>
            <span className="flex items-center gap-2"><span className="text-white/40">{relDay(p.last_contacted_at, isAr)}</span><LifecycleBadge s={p.lifecycle_stage} /></span>
          </button>
        ))}
      </section>
      <section className="space-y-2">
        <h3 className="text-xs font-black text-white">{t("Deals", "الصفقات")}</h3>
        {c.deals.length === 0 ? <p className="text-xs text-white/40">{t("No deals yet.", "لا توجد صفقات.")}</p> : c.deals.map((x) => (
          <div key={x.id} className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0F0F0F] border border-white/5 text-xs">
            <span className="font-bold text-white truncate">{x.title}</span><span className="flex items-center gap-2 shrink-0"><span className="text-white/70">{money(x.value, x.currency_code)}</span><StageBadge s={x.stage} /></span>
          </div>
        ))}
      </section>
      <section className="space-y-2"><h3 className="text-xs font-black text-white">{t("History", "السجل")}</h3><Timeline items={c.activities} /></section>
      {canWrite && <button className={btnDanger} onClick={() => setModal("delete")}><Trash2 className="w-3.5 h-3.5" />{t("Delete company", "حذف الشركة")}</button>}
      {modal === "edit" && <CompanyForm initial={c} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {modal === "deal" && <DealForm preset={{ companyId: c.id, customerId: c.contacts[0]?.id }} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {modal === "log" && <ActivityForm mode="log" link={{ companyId: c.id, customerId: c.contacts[0]?.id ?? null, label: c.name }} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {modal === "contact" && <ContactForm mode="contact" initial={null} onClose={() => setModal(null)} onSaved={async (p) => { await crmApi.updateContact(p.id, { companyId: c.id, company: c.name }).catch(() => undefined); setModal(null); refresh(); }} />}
      {modal === "delete" && (
        <Modal title={t("Delete company", "حذف الشركة")} onClose={() => setModal(null)}>
          <p className="text-xs text-white/60">{t("People and deals stay — they're just no longer linked to this company.", "يبقى الأشخاص والصفقات، فقط بدون ربط بهذه الشركة.")}</p>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setModal(null)}>{t("Cancel", "إلغاء")}</button><button className={btnDanger} onClick={remove}>{t("Delete", "حذف")}</button></div>
        </Modal>
      )}
      {person && <ContactDrawer id={person} onClose={() => setPerson(null)} onChanged={refresh} />}
    </Drawer>
  );
};

export const CompaniesPage: React.FC = () => {
  const { t, money, canWrite } = useCrm();
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const list = useLoad(() => crmApi.companies({ search: search || undefined }).then((r) => r.data), [search]);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const rows = list.data ?? [];
  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
      <PageHeader icon={<Building2 className="w-5 h-5" />} breadcrumb={t("Sales / Companies", "المبيعات / الشركات")}
        title={t("Companies", "الشركات")}
        subtitle={t("Businesses you sell to (B2B). Group their people and deals to see the whole account.", "الشركات التي تبيع لها. اجمع أشخاصها وصفقاتها لترى الحساب كاملًا.")}
        actions={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("Add company", "إضافة شركة")}</button>} />
      <SearchBox value={q} onChange={setQ} placeholder={t("Search name, industry, city…", "ابحث بالاسم أو المجال أو المدينة…")} />
      <div className={card}>
        {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
          <Empty icon={<Building2 className="w-5 h-5" />} title={t("No companies yet", "لا توجد شركات")}
            hint={t("Selling to businesses? Add them here. Qualifying a lead with a company name also creates it.", "تبيع لشركات؟ أضفها هنا. تأهيل عميل مع اسم شركة يضيفها تلقائيًا.")}
            action={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("Add company", "إضافة شركة")}</button>} />
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-xs">
            <thead><tr className="text-white/40">{[t("Company", "الشركة"), t("People", "الأشخاص"), t("Open deals", "صفقات مفتوحة"), t("Pipeline", "قيمة مفتوحة"), t("Won", "تم الفوز")].map((h, i) => <th key={i} className="py-2 px-2 text-start font-semibold">{h}</th>)}</tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.id} className="border-t border-white/5 hover:bg-white/[0.02] cursor-pointer" onClick={() => setOpen(c.id)}>
                <td className="py-2.5 px-2"><p className="font-bold text-white">{c.name}</p><p className="text-white/40">{[c.industry, c.city].filter(Boolean).join(" · ") || "—"}</p></td>
                <td className="px-2 text-white/70">{c.contacts_count ?? 0}</td>
                <td className="px-2 text-white/70">{c.open_deals ?? 0}</td>
                <td className="px-2 text-white/70">{money(c.open_value)}</td>
                <td className="px-2 text-emerald-400 font-bold">{money(c.won_value)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {open && <CompanyDrawer id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {adding && <CompanyForm onClose={() => setAdding(false)} onSaved={(c) => { setAdding(false); void list.reload(); setOpen(c.id); }} />}
    </div>
  );
};

// ── Follow-ups ─────────────────────────────────────────────────────────────
export const FollowUpsPage: React.FC = () => {
  const { t, isAr, canWrite, fail } = useCrm();
  const [mine, setMine] = useState(false);
  const assignee = mine ? ("me" as const) : undefined;
  const overdue = useLoad(() => crmApi.activities({ state: "overdue", assignee }).then((r) => r.data), [mine]);
  const today = useLoad(() => crmApi.activities({ state: "today", assignee }).then((r) => r.data), [mine]);
  const upcoming = useLoad(() => crmApi.activities({ state: "upcoming", assignee, limit: 50 }).then((r) => r.data), [mine]);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [resched, setResched] = useState<{ id: string; at: string } | null>(null);
  const reload = () => { void overdue.reload(); void today.reload(); void upcoming.reload(); };
  const done = async (id: string) => { try { await crmApi.updateActivity(id, { done: true }); reload(); } catch (e) { fail(e); } };
  const move = async () => {
    if (!resched) return;
    try { await crmApi.updateActivity(resched.id, { dueAt: new Date(resched.at).toISOString() }); setResched(null); reload(); } catch (e) { fail(e); }
  };
  const Group: React.FC<{ title: string; tone: "rose" | "cyan" | "grey"; l: typeof overdue; empty: string }> = ({ title, tone, l, empty }) => (
    <section className={card + " space-y-3"}>
      <h2 className="text-sm font-black text-white flex items-center gap-2">{title}<Badge tone={tone}>{l.data?.length ?? 0}</Badge></h2>
      {l.error ? <ErrorBox message={l.error} onRetry={l.reload} /> : l.loading && !l.data ? <Loading /> : (l.data ?? []).length === 0 ? <p className="text-xs text-white/40">{empty}</p> : (
        <ul className="space-y-2">{(l.data ?? []).map((a) => { const I = KIND[a.kind]?.icon ?? CalendarClock; return (
          <li key={a.id} className="flex items-center gap-3 p-3 rounded-2xl bg-[#0A0A0A] border border-white/5">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tone === "rose" ? "bg-rose-500/10 text-rose-400" : "bg-cyan-500/10 text-cyan-400"}`}><I className="w-4 h-4" /></div>
            <button className="min-w-0 flex-1 text-start cursor-pointer" onClick={() => a.customer && setOpen(a.customer.id)}>
              <p className="text-xs font-bold text-white truncate">{a.title}</p>
              <p className="text-[11px] text-white/50 truncate">{[a.customer?.name, a.deal?.title, a.company?.name].filter(Boolean).join(" · ") || "—"} · {relDay(a.due_at, isAr)}</p>
            </button>
            {canWrite && <div className="flex gap-1.5 shrink-0">
              <button className={btnGhost} onClick={() => setResched({ id: a.id, at: (a.due_at ?? "").slice(0, 16) })} title={t("Reschedule", "تأجيل")}><Clock className="w-3.5 h-3.5" /></button>
              <button className="px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-bold cursor-pointer" onClick={() => done(a.id)}><Check className="w-3.5 h-3.5" /></button>
            </div>}
          </li>
        ); })}</ul>
      )}
    </section>
  );
  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      <PageHeader icon={<CalendarClock className="w-5 h-5" />} breadcrumb={t("Sales / Follow-ups", "المبيعات / المتابعات")}
        title={t("Follow-ups", "المتابعات")}
        subtitle={t("Your call list for today. Clear the overdue ones first — every late follow-up is a sale at risk.", "قائمة اتصالاتك اليوم. ابدأ بالمتأخر — كل متابعة متأخرة بيعة في خطر.")}
        actions={<div className="flex gap-2">
          <button className={btnGhost} onClick={() => setMine(!mine)}>{mine ? t("Showing: mine", "المعروض: الخاصة بي") : t("Showing: everyone", "المعروض: الجميع")}</button>
          {canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("Schedule", "جدولة")}</button>}
        </div>} />
      <Group title={t("Overdue", "متأخرة")} tone="rose" l={overdue} empty={t("Nothing overdue. 👏", "لا يوجد متأخر.")} />
      <Group title={t("Today", "اليوم")} tone="cyan" l={today} empty={t("Nothing due today.", "لا شيء اليوم.")} />
      <Group title={t("Coming up", "القادمة")} tone="grey" l={upcoming} empty={t("Nothing scheduled. Plan your next calls so no lead goes cold.", "لا توجد متابعات مجدولة.")} />
      {open && <ContactDrawer id={open} onClose={() => setOpen(null)} onChanged={reload} />}
      {adding && <ActivityForm mode="schedule" onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
      {resched && (
        <Modal title={t("Reschedule", "تأجيل")} onClose={() => setResched(null)}>
          <Field label={t("New time", "الموعد الجديد")}><DateTimeField className={input} value={resched.at} onChange={(e) => setResched({ ...resched, at: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setResched(null)}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} onClick={move}>{t("Save", "حفظ")}</button></div>
        </Modal>
      )}
    </div>
  );
};

// ── Activities (log of everything the team did) ────────────────────────────
export const ActivitiesPage: React.FC = () => {
  const { t, isAr, canWrite, fail } = useCrm();
  const { nameOf } = useMembers();
  const [kind, setKind] = useState<ActivityKind | "">("");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const list = useLoad(() => crmApi.activities({ state: "done", kind: kind || undefined, search: search || undefined }).then((r) => r.data), [kind, search]);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const rows = list.data ?? [];
  const byDay = useMemo(() => {
    const m = new Map<string, typeof rows>();
    for (const a of rows) { const k = relDay(a.done_at, isAr); m.set(k, [...(m.get(k) ?? []), a]); }
    return [...m.entries()];
  }, [rows, isAr]);
  const remove = async (id: string) => { try { await crmApi.removeActivity(id); void list.reload(); } catch (e) { fail(e); } };
  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      <PageHeader icon={<Activity className="w-5 h-5" />} breadcrumb={t("Sales / Activities", "المبيعات / الأنشطة")}
        title={t("Activities", "الأنشطة")}
        subtitle={t("Every call, message and meeting your team logged — so nobody asks the customer the same thing twice.", "كل مكالمة ورسالة واجتماع سجّله فريقك — حتى لا يُسأل العميل نفس السؤال مرتين.")}
        actions={canWrite && <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />{t("Log activity", "تسجيل نشاط")}</button>} />
      <div className="flex flex-wrap gap-2 items-center">
        {(["", "call", "whatsapp", "meeting", "email", "note", "follow_up"] as const).map((k) => (
          <button key={k || "all"} onClick={() => setKind(k)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${kind === k ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>
            {k === "" ? t("All", "الكل") : isAr ? KIND[k].ar : KIND[k].en}
          </button>
        ))}
        <SearchBox value={q} onChange={setQ} placeholder={t("Search notes…", "ابحث في الملاحظات…")} />
      </div>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
        <div className={card}><Empty icon={<Activity className="w-5 h-5" />} title={t("Nothing logged yet", "لا يوجد نشاط")} hint={t("Log calls and WhatsApp chats right after they happen. A lead you called is marked contacted automatically.", "سجّل المكالمات والمحادثات فورًا. العميل الذي اتصلت به يصبح «تم التواصل» تلقائيًا.")} /></div>
      ) : byDay.map(([day, items]) => (
        <section key={day} className="space-y-2">
          <h2 className="text-[11px] font-black text-white/50 uppercase">{day}</h2>
          {items.map((a) => { const I = KIND[a.kind]?.icon ?? Activity; return (
            <div key={a.id} className="flex gap-3 p-3 rounded-2xl bg-[#0F0F0F] border border-white/5">
              <div className="w-8 h-8 rounded-xl bg-white/5 text-white/60 flex items-center justify-center shrink-0"><I className="w-4 h-4" /></div>
              <button className="min-w-0 flex-1 text-start cursor-pointer" onClick={() => a.customer && setOpen(a.customer.id)}>
                <p className="text-xs font-bold text-white">{a.title}<span className="font-normal text-white/40"> · {[a.customer?.name, a.deal?.title, a.company?.name].filter(Boolean).join(" · ")}</span></p>
                {a.body && <p className="mt-0.5 text-[11px] text-white/60 whitespace-pre-wrap">{a.body}</p>}
                <p className="mt-1 text-[10px] text-white/40">{nameOf(a.assignee_user_id)}</p>
              </button>
              {canWrite && <button aria-label={t("Delete", "حذف")} className="self-start p-1.5 text-white/30 hover:text-rose-400 cursor-pointer" onClick={() => remove(a.id)}><Trash2 className="w-3.5 h-3.5" /></button>}
            </div>
          ); })}
        </section>
      ))}
      {adding && <ActivityForm mode="log" onClose={() => setAdding(false)} onSaved={() => { setAdding(false); void list.reload(); }} />}
      {open && <ContactDrawer id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </div>
  );
};

