import React, { useMemo, useState } from "react";
import { WhatsAppChatLink } from "../../../features/whatsapp/WhatsAppChatLink";
import { Handshake, Plus, Phone, MessageCircle, CheckCircle2, Circle, FileText, UserPlus, ArrowRight } from "lucide-react";
import { PageHeader, GlassCard, StatCard, Chips, StatusBadge, EmptyState } from "../../../components/v2/ui";
import { osApi, Deal, DEAL_STAGES, DealStage, Contact, Activity } from "../../../lib/osApi";
import { Body, Field, Modal, ActionError, GhostButton, inputCls, label, STATUS_TONE, useAccess, useAction, useLang, useLoad } from "../shared";

type Tab = "pipeline" | "leads" | "followups";

/** Sales: pipeline board → leads → follow-ups. Every number comes from /crm and /customers. */
export const CrmPage: React.FC<{ initial?: Tab }> = ({ initial = "pipeline" }) => {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>(initial);
  return (
    <div className="space-y-6">
      <PageHeader breadcrumb={t("SALES", "المبيعات")} title={t("Sales pipeline", "مسار المبيعات")}
        subtitle={t("From first message to paid invoice — leads, deals and the follow-ups that close them.", "من أول رسالة إلى فاتورة مدفوعة — العملاء المحتملون والصفقات والمتابعات.")}
        icon={<Handshake className="w-5 h-5" />} />
      <Chips value={tab} onChange={(v) => setTab(v as Tab)} items={[
        { id: "pipeline", label: t("Deals", "الصفقات") }, { id: "leads", label: t("Leads & contacts", "العملاء المحتملون") },
        { id: "followups", label: t("Follow-ups", "المتابعات") },
      ]} />
      {tab === "pipeline" && <Pipeline />}
      {tab === "leads" && <Leads />}
      {tab === "followups" && <FollowUps />}
    </div>
  );
};

const Pipeline: React.FC = () => {
  const { t, isAr, money, date } = useLang();
  const { canWrite, role } = useAccess();
  const writable = canWrite("crm");
  const canInvoice = role === "owner" || role === "admin" || role === "accountant";
  const deals = useLoad(() => osApi.crm.deals());
  const summary = useLoad(() => osApi.crm.pipeline());
  const [creating, setCreating] = useState(false);
  const [losing, setLosing] = useState<Deal | null>(null);
  const act = useAction();
  const refresh = () => { void deals.reload(); void summary.reload(); };

  const move = async (d: Deal, stage: DealStage) => {
    if (stage === "lost") return setLosing(d);
    const r = await act.run(() => osApi.crm.moveDeal(d.id, stage));
    if (r.success) refresh();
  };
  const invoice = async (d: Deal) => {
    const r = await act.run(() => osApi.crm.invoiceDeal(d.id));
    if (r.success) refresh();
  };
  const byStage = useMemo(() => {
    const m = new Map<DealStage, Deal[]>(DEAL_STAGES.map((s) => [s, []]));
    for (const d of deals.data ?? []) m.get(d.stage)?.push(d);
    return m;
  }, [deals.data]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label={t("Open pipeline", "قيمة الصفقات المفتوحة")} value={money(summary.data?.openValue)} />
        <StatCard label={t("Expected (weighted)", "المتوقع (مرجّح)")} value={money(summary.data?.weightedForecast)} hint={t("Value × chance of winning", "القيمة × احتمال الكسب")} />
        <StatCard label={t("Won", "المكسوبة")} tone="positive" value={money(summary.data?.stages.find((s) => s.stage === "won")?.value)} />
        <StatCard label={t("Win rate", "نسبة الكسب")} value={summary.data?.winRate != null ? `${summary.data.winRate}%` : "—"} />
      </div>
      <div className="flex justify-between items-center gap-2 flex-wrap">
        <ActionError error={act.error} />
        {writable && <button className="rqx-btn ms-auto" onClick={() => setCreating(true)}><Plus className="w-4 h-4" />{t("New deal", "صفقة جديدة")}</button>}
      </div>
      <Body loading={deals.loading} error={deals.error} onRetry={refresh} empty={!deals.loading && !deals.data?.length}
        emptyNode={<EmptyState icon={<Handshake className="w-6 h-6" />} title={t("No deals yet", "لا توجد صفقات بعد")}
          body={t("Add the jobs you're quoting. Raqimo tracks each one until it's won and invoiced.", "أضف الأعمال التي تقدم لها عروض أسعار، وسيتابعها رقيمو حتى الكسب والفوترة.")}
          action={writable ? <button className="rqx-btn" onClick={() => setCreating(true)}>{t("Add your first deal", "أضف أول صفقة")}</button> : undefined} />}>
        <div className="flex gap-3 overflow-x-auto pb-3 snap-x" role="list" aria-label={t("Pipeline", "المسار")}>
          {DEAL_STAGES.map((stage) => {
            const list = byStage.get(stage) ?? [];
            const total = list.reduce((a, d) => a + Number(d.value), 0);
            return (
              <section key={stage} role="listitem" className="min-w-[260px] w-[260px] snap-start shrink-0">
                <header className="flex items-center justify-between mb-2 px-1">
                  <StatusBadge tone={STATUS_TONE[stage]}>{label(isAr, stage)} · {list.length}</StatusBadge>
                  <span className="rqx-sub text-xs">{money(total)}</span>
                </header>
                <div className="space-y-2.5">
                  {list.map((d) => {
                    const idx = DEAL_STAGES.indexOf(d.stage);
                    const next = idx < 3 ? DEAL_STAGES[idx + 1] : null;
                    return (
                      <GlassCard key={d.id} interactive className="!p-4 space-y-2">
                        <p className="font-semibold rqx-strong leading-snug">{d.title}</p>
                        <p className="rqx-sub text-xs">{d.customer?.name ?? t("No customer yet", "بدون عميل")}{d.expected_close ? ` · ${date(d.expected_close)}` : ""}</p>
                        <p className="font-bold rqx-strong">{money(d.value, d.currency_code)} <span className="rqx-sub text-xs font-normal">· {d.probability}%</span></p>
                        {d.stage === "lost" && d.lost_reason && <p className="rqx-sub text-xs">{d.lost_reason}</p>}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {writable && next && <GhostButton disabled={act.busy} onClick={() => move(d, next)}>{label(isAr, next)} <ArrowRight className="w-3 h-3 rtl:rotate-180" /></GhostButton>}
                          {writable && d.stage !== "won" && d.stage !== "lost" && <>
                            <GhostButton disabled={act.busy} onClick={() => move(d, "won")}>{t("Won", "كسب")}</GhostButton>
                            <GhostButton disabled={act.busy} onClick={() => move(d, "lost")}>{t("Lost", "خسارة")}</GhostButton>
                          </>}
                          {d.stage === "won" && !d.invoice_id && canInvoice && <button className="rqx-btn !py-1.5 !text-xs" disabled={act.busy} onClick={() => invoice(d)}><FileText className="w-3.5 h-3.5" />{t("Create invoice", "إنشاء فاتورة")}</button>}
                          {d.invoice_id && <StatusBadge tone="positive">{t("Invoiced", "تمت الفوترة")}</StatusBadge>}
                        </div>
                      </GlassCard>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </Body>
      <NewDealModal open={creating} onClose={() => setCreating(false)} onDone={refresh} />
      <LostModal deal={losing} onClose={() => setLosing(null)} onDone={refresh} />
    </div>
  );
};

const NewDealModal: React.FC<{ open: boolean; onClose: () => void; onDone: () => void }> = ({ open, onClose, onDone }) => {
  const { t } = useLang();
  const contacts = useLoad(() => (open ? osApi.contacts.list() : Promise.resolve({ success: true, data: [] as Contact[] })), [open]);
  const [f, setF] = useState({ title: "", customerId: "", value: "", expectedClose: "", source: "" });
  const act = useAction();
  const save = async () => {
    const r = await act.run(() => osApi.crm.createDeal({
      title: f.title.trim(), customerId: f.customerId || undefined, value: f.value ? Number(f.value) : undefined,
      expectedClose: f.expectedClose || undefined, source: f.source || undefined,
    }));
    if (r.success) { setF({ title: "", customerId: "", value: "", expectedClose: "", source: "" }); onClose(); onDone(); }
  };
  return (
    <Modal open={open} onClose={onClose} title={t("New deal", "صفقة جديدة")} footer={<>
      <GhostButton onClick={onClose}>{t("Cancel", "إلغاء")}</GhostButton>
      <button className="rqx-btn" disabled={!f.title.trim() || act.busy} onClick={save}>{t("Save deal", "حفظ الصفقة")}</button>
    </>}>
      <Field label={t("What are you selling?", "ماذا تبيع؟")}><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={t("e.g. Wedding photoshoot", "مثال: تصوير حفل زفاف")} autoFocus /></Field>
      <Field label={t("Customer or lead", "العميل")}>
        <select className={inputCls} value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}>
          <option value="">{t("— Choose later —", "— لاحقًا —")}</option>
          {(contacts.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Value", "القيمة")}><input className={inputCls} inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
        <Field label={t("Expected close", "تاريخ الإغلاق المتوقع")}><input type="date" className={inputCls} value={f.expectedClose} onChange={(e) => setF({ ...f, expectedClose: e.target.value })} /></Field>
      </div>
      <Field label={t("Source", "المصدر")}><input className={inputCls} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} placeholder={t("Instagram, referral, walk-in…", "إنستجرام، ترشيح، زيارة…")} /></Field>
      <ActionError error={act.error} />
    </Modal>
  );
};

const LostModal: React.FC<{ deal: Deal | null; onClose: () => void; onDone: () => void }> = ({ deal, onClose, onDone }) => {
  const { t } = useLang();
  const [reason, setReason] = useState("");
  const act = useAction();
  const save = async () => {
    if (!deal) return;
    const r = await act.run(() => osApi.crm.moveDeal(deal.id, "lost", reason.trim()));
    if (r.success) { setReason(""); onClose(); onDone(); }
  };
  return (
    <Modal open={!!deal} onClose={onClose} title={t("Why was it lost?", "لماذا خسرنا الصفقة؟")} footer={<>
      <GhostButton onClick={onClose}>{t("Cancel", "إلغاء")}</GhostButton>
      <button className="rqx-btn" disabled={!reason.trim() || act.busy} onClick={save}>{t("Mark as lost", "تسجيل كخاسرة")}</button>
    </>}>
      <Field label={t("Reason", "السبب")} hint={t("Price, timing, chose a competitor… it shapes your sales insights.", "السعر، التوقيت، اختار منافسًا… يساعد في تحليل مبيعاتك.")}>
        <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      </Field>
      <ActionError error={act.error} />
    </Modal>
  );
};

const Leads: React.FC = () => {
  const { t, isAr, money } = useLang();
  const { canWrite } = useAccess();
  const writable = canWrite("customers") || canWrite("crm");
  const [stage, setStage] = useState("lead");
  const [search, setSearch] = useState("");
  const list = useLoad(() => osApi.contacts.list({ stage: stage === "all" ? undefined : stage, search }), [stage, search]);
  const [adding, setAdding] = useState(false);
  const act = useAction();
  const advance = async (c: Contact, to: string) => { const r = await act.run(() => osApi.contacts.setStage(c.id, to)); if (r.success) void list.reload(); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <Chips value={stage} onChange={setStage} items={[
          { id: "lead", label: t("Leads", "محتملون") }, { id: "prospect", label: t("Prospects", "مهتمون") },
          { id: "customer", label: t("Customers", "عملاء") }, { id: "all", label: t("All", "الكل") },
        ]} />
        <input className={`${inputCls} max-w-xs ms-auto`} placeholder={t("Search name, phone, company…", "ابحث بالاسم أو الهاتف…")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("Search", "بحث")} />
        {writable && <button className="rqx-btn" onClick={() => setAdding(true)}><UserPlus className="w-4 h-4" />{t("Add lead", "إضافة عميل محتمل")}</button>}
      </div>
      <ActionError error={act.error} />
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !list.data?.length}
        emptyNode={<EmptyState icon={<UserPlus className="w-6 h-6" />} title={t("Nobody here yet", "لا يوجد أحد هنا بعد")} body={t("Add people who asked about your work — from Instagram, WhatsApp or a walk-in.", "أضف من سأل عن خدماتك — من إنستجرام أو واتساب أو زيارة.")} />}>
        <ul className="space-y-2.5">
          {(list.data ?? []).map((c) => (
            <li key={c.id}>
              <GlassCard interactive className="!p-4 flex items-center gap-4 flex-wrap">
                <div className="rqx-icon-tile w-10 h-10 shrink-0 font-bold" aria-hidden="true">{c.name.slice(0, 1).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold rqx-strong truncate">{c.name} {c.company && <span className="rqx-sub font-normal">· {c.company}</span>}</p>
                  <p className="rqx-sub text-xs">{[c.phone, c.source].filter(Boolean).join(" · ") || "—"}</p>
                </div>
                <StatusBadge tone={STATUS_TONE[c.lifecycle_stage]}>{label(isAr, c.lifecycle_stage)}</StatusBadge>
                {!!c.outstanding_balance && <span className="rqx-sub text-xs">{t("Owes", "مستحق")} {money(c.outstanding_balance)}</span>}
                <div className="flex gap-1.5">
                  {c.phone && <a className="rqx-chip !px-2.5" href={`tel:${c.phone}`} aria-label={t("Call", "اتصال")}><Phone className="w-4 h-4" /></a>}
                  {c.phone && <WhatsAppChatLink className="rqx-chip !px-2.5" phone={c.phone} customerId={c.id} isAr={isAr}><MessageCircle className="w-4 h-4" /></WhatsAppChatLink>}
                  {writable && c.lifecycle_stage === "lead" && <GhostButton disabled={act.busy} onClick={() => advance(c, "prospect")}>{t("Interested", "مهتم")}</GhostButton>}
                  {writable && c.lifecycle_stage !== "customer" && <GhostButton disabled={act.busy} onClick={() => advance(c, "customer")}>{t("Became customer", "أصبح عميلًا")}</GhostButton>}
                </div>
              </GlassCard>
            </li>
          ))}
        </ul>
      </Body>
      <NewLeadModal open={adding} onClose={() => setAdding(false)} onDone={list.reload} />
    </div>
  );
};

const NewLeadModal: React.FC<{ open: boolean; onClose: () => void; onDone: () => void }> = ({ open, onClose, onDone }) => {
  const { t } = useLang();
  const [f, setF] = useState({ name: "", phone: "", company: "", source: "" });
  const act = useAction();
  const save = async () => {
    const r = await act.run(() => osApi.contacts.create({ name: f.name.trim(), phone: f.phone || undefined, company: f.company || undefined, source: f.source || undefined, lifecycleStage: "lead" }));
    if (r.success) { setF({ name: "", phone: "", company: "", source: "" }); onClose(); onDone(); }
  };
  return (
    <Modal open={open} onClose={onClose} title={t("New lead", "عميل محتمل جديد")} footer={<>
      <GhostButton onClick={onClose}>{t("Cancel", "إلغاء")}</GhostButton>
      <button className="rqx-btn" disabled={!f.name.trim() || act.busy} onClick={save}>{t("Save", "حفظ")}</button>
    </>}>
      <Field label={t("Name", "الاسم")}><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Phone", "الهاتف")}><input className={inputCls} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label={t("Company", "الشركة")}><input className={inputCls} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></Field>
      </div>
      <Field label={t("Where did they find you?", "من أين وصل إليك؟")}><input className={inputCls} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} placeholder="Instagram, WhatsApp…" /></Field>
      <ActionError error={act.error} />
    </Modal>
  );
};

const FollowUps: React.FC = () => {
  const { t, isAr, date, time } = useLang();
  const { canWrite } = useAccess();
  const writable = canWrite("crm");
  const [state, setState] = useState("open");
  const [mine, setMine] = useState(false);
  const list = useLoad(() => osApi.crm.activities({ state, assignee: mine ? "me" : undefined }), [state, mine]);
  const contacts = useLoad(() => osApi.contacts.list({}), []);
  const [f, setF] = useState({ title: "", kind: "call", dueAt: "", customerId: "" });
  const act = useAction();
  const add = async () => {
    const r = await act.run(() => osApi.crm.createActivity({ title: f.title.trim(), kind: f.kind, dueAt: f.dueAt ? new Date(f.dueAt).toISOString() : undefined, customerId: f.customerId || undefined }));
    if (r.success) { setF({ title: "", kind: "call", dueAt: "", customerId: "" }); void list.reload(); }
  };
  const toggle = async (a: Activity) => { const r = await act.run(() => osApi.crm.setActivityDone(a.id, !a.done_at)); if (r.success) void list.reload(); };
  const now = Date.now();
  return (
    <div className="space-y-4">
      {writable && (
        <GlassCard className="grid sm:grid-cols-[1fr_140px_200px_200px_auto] gap-2 items-end">
          <Field label={t("Follow-up", "المتابعة")}><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={t("Call Mona about the quote", "اتصل بمنى بخصوص العرض")} /></Field>
          <Field label={t("Type", "النوع")}>
            <select className={inputCls} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
              {[["call", "Call", "مكالمة"], ["whatsapp", "WhatsApp", "واتساب"], ["meeting", "Meeting", "اجتماع"], ["email", "Email", "بريد"], ["note", "Note", "ملاحظة"]].map(([v, en, ar]) => <option key={v} value={v}>{isAr ? ar : en}</option>)}
            </select>
          </Field>
          <Field label={t("When", "متى")}><input type="datetime-local" className={inputCls} value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} /></Field>
          <Field label={t("Customer", "العميل")}>
            <select className={inputCls} value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}>
              <option value="">—</option>
              {(contacts.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <button className="rqx-btn" disabled={!f.title.trim() || act.busy} onClick={add}><Plus className="w-4 h-4" />{t("Add", "إضافة")}</button>
        </GlassCard>
      )}
      <div className="flex flex-wrap gap-3 items-center">
        <Chips value={state} onChange={setState} items={[
          { id: "open", label: t("To do", "للتنفيذ") }, { id: "overdue", label: t("Overdue", "متأخرة") }, { id: "done", label: t("Done", "منجزة") },
        ]} />
        <GhostButton className={mine ? "is-on" : ""} onClick={() => setMine(!mine)}>{t("Only mine", "الخاصة بي")}</GhostButton>
      </div>
      <ActionError error={act.error} />
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !list.data?.length}
        emptyNode={<EmptyState icon={<CheckCircle2 className="w-6 h-6" />} title={t("Nothing to follow up", "لا توجد متابعات")} body={t("You're all caught up.", "أنت على اطلاع بكل شيء.")} />}>
        <ul className="space-y-2">
          {(list.data ?? []).map((a) => {
            const late = !a.done_at && a.due_at && Date.parse(a.due_at) < now;
            return (
              <li key={a.id}>
                <GlassCard className="!p-3.5 flex items-center gap-3">
                  <button onClick={() => toggle(a)} disabled={act.busy || !writable} aria-label={a.done_at ? t("Mark not done", "إلغاء الإنجاز") : t("Mark done", "تم")} className="shrink-0">
                    {a.done_at ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Circle className="w-5 h-5 rqx-sub" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`rqx-strong font-medium ${a.done_at ? "line-through opacity-60" : ""}`}>{a.title}</p>
                    <p className="rqx-sub text-xs">{[label(isAr, a.kind), a.customer?.name ?? a.deal?.title].filter(Boolean).join(" · ")}</p>
                  </div>
                  {a.due_at && <StatusBadge tone={late ? "negative" : "muted"}>{date(a.due_at)} {time(a.due_at)}</StatusBadge>}
                </GlassCard>
              </li>
            );
          })}
        </ul>
      </Body>
    </div>
  );
};
