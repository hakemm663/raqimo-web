import { SelectField } from "@/src/components/ui/select-field";
import React, { useEffect, useState } from "react";
import { BellRing, Bot, CheckCircle2, Clock, History, Mail, MessageCircle, Save, Sparkles, XCircle, Zap } from "lucide-react";
import { apiRequest, ApiResponse } from "../../../lib/api";
import { PageHeader } from "../shared/PageHeader";
import { Badge, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, tile, useLoad } from "../../hr/ui";
import { useCrm } from "../../crm/shared";
import { socialApi } from "../../social/socialApi";
import { useWorkspace } from "../../context/WorkspaceContext";
import type { NavSectionId } from "../../types/shared";
import { approvedTemplatesFor, REMINDER_PARAMS, validTemplateName, type ApprovedTemplate } from "../../../features/automations/onboardingTemplates";

// Real automations only. Every switch here changes what the backend's daily job does;
// nothing on this page is demo data.

interface ReminderSettings {
  enabled: boolean; offsets: number[]; channels: ("email" | "whatsapp")[]; language: "ar" | "en";
  whatsapp_channel_id: string | null; whatsapp_template: string | null; whatsapp_language: string; min_balance: number | string;
}
interface ReminderRow {
  id: string; offset_days: number; channel: "email" | "whatsapp"; status: "pending" | "sent" | "failed" | "skipped";
  error: string | null; created_at: string; sent_at: string | null;
  invoice: { id: string; invoice_number: string; currency: string; customer: { name: string } | null } | null;
}
interface ToolCall { id: string; tool: string; status: string; createdAt: string; executedAt: string | null; expiresAt: string | null }

async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not load this. Try again.");
  return r.data as T;
}
const rows = <T,>(d: unknown): T[] => (Array.isArray(d) ? d : Array.isArray((d as any)?.data) ? (d as any).data : Array.isArray((d as any)?.items) ? (d as any).items : []) as T[];

const api = {
  settings: () => ok(apiRequest<ReminderSettings>("/invoice-reminders/settings")),
  save: (b: Record<string, unknown>) => ok(apiRequest<ReminderSettings>("/invoice-reminders/settings", { method: "PUT", body: JSON.stringify(b) })),
  log: async () => rows<ReminderRow>(await ok(apiRequest<unknown>("/invoice-reminders?limit=50"))),
  history: async () => rows<ToolCall>(await ok(apiRequest<unknown>("/ai/history?limit=50"))),
};

const OFFSETS = [-7, -3, -1, 0, 1, 3, 7, 14, 30];
const fmt = (iso: string | null, isAr: boolean) => (iso ? new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" }) : "—");

function offsetLabel(d: number, t: (en: string, ar: string) => string) {
  if (d === 0) return t("On the due date", "يوم الاستحقاق");
  if (d < 0) return t(`${-d} day${d === -1 ? "" : "s"} before`, `قبل ${-d} ${-d === 1 ? "يوم" : "أيام"}`);
  return t(`${d} day${d === 1 ? "" : "s"} late`, `بعد ${d} ${d === 1 ? "يوم" : "أيام"}`);
}

const STATUS_TONE: Record<string, "green" | "amber" | "rose" | "cyan" | "grey"> = {
  sent: "green", executed: "green", confirmed: "green", pending: "amber", failed: "rose", rejected: "grey", expired: "grey", skipped: "grey",
};
const STATUS_LABEL: Record<string, [string, string]> = {
  sent: ["Sent", "أُرسل"], executed: ["Done", "تم"], confirmed: ["Confirmed", "مؤكد"], pending: ["Waiting", "بالانتظار"], failed: ["Failed", "فشل"],
  rejected: ["Declined", "مرفوض"], expired: ["Expired", "انتهت"], skipped: ["Skipped", "تم التخطي"],
};
const TOOL_LABEL: Record<string, [string, string]> = {
  create_invoice: ["Create an invoice", "إنشاء فاتورة"], record_payment: ["Record a payment", "تسجيل دفعة"], create_expense: ["Add an expense", "إضافة مصروف"],
  create_customer: ["Add a customer", "إضافة عميل"], create_lead: ["Add a lead", "إضافة عميل محتمل"], create_deal: ["Open a deal", "فتح صفقة"],
  schedule_follow_up: ["Schedule a follow-up", "جدولة متابعة"], create_task: ["Create a task", "إنشاء مهمة"], decide_leave: ["Decide a leave request", "قرار إجازة"],
  send_chat_reply: ["Reply to a chat", "الرد على محادثة"], send_invoice_reminder: ["Send a payment reminder", "إرسال تذكير دفع"],
};
const toolName = (tool: string, isAr: boolean) => TOOL_LABEL[tool]?.[isAr ? 1 : 0] ?? tool.replace(/_/g, " ");

// ── Payment reminders (real settings) ──────────────────────────────────────
const ReminderRules: React.FC<{ onSaved: () => void }> = ({ onSaved }) => {
  const { t } = useCrm();
  const s = useLoad(api.settings, []);
  const st = useLoad(() => socialApi.status(), []);
  const [f, setF] = useState<ReminderSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (s.data) setF({ ...s.data, offsets: [...(s.data.offsets ?? [])].sort((a, b) => a - b) }); }, [s.data]);
  const whatsapps = (st.data?.channels ?? []).filter((c) => c.platform === "whatsapp" && c.status === "active");
  // G13: approved templates for the chosen number, when the backend can list them (else a checked text field).
  const waChannel = f?.channels.includes("whatsapp") ? f.whatsapp_channel_id : null;
  const [approved, setApproved] = useState<{ channel: string; list: ApprovedTemplate[] | null } | null>(null);
  useEffect(() => {
    if (!waChannel) return;
    let live = true;
    void approvedTemplatesFor(waChannel, socialApi).then((list) => { if (live) setApproved({ channel: waChannel, list }); });
    return () => { live = false; };
  }, [waChannel]);
  const picks = approved && approved.channel === waChannel && approved.list?.length ? approved.list : null;

  if (s.error) return <ErrorBox message={s.error} onRetry={s.reload} />;
  if (!f) return <Loading />;
  const set = (p: Partial<ReminderSettings>) => { setF({ ...f, ...p }); setMsg(null); };
  const toggleOffset = (d: number) => set({ offsets: f.offsets.includes(d) ? f.offsets.filter((x) => x !== d) : [...f.offsets, d].sort((a, b) => a - b) });
  const toggleChannel = (c: "email" | "whatsapp") => set({ channels: f.channels.includes(c) ? f.channels.filter((x) => x !== c) : [...f.channels, c] });
  const wa = f.channels.includes("whatsapp");
  const problem = f.enabled && !f.offsets.length ? t("Pick at least one day.", "اختر يومًا واحدًا على الأقل.")
    : f.enabled && !f.channels.length ? t("Pick e-mail, WhatsApp or both.", "اختر البريد أو واتساب أو كليهما.")
    : wa && (!f.whatsapp_channel_id || !f.whatsapp_template) ? t("WhatsApp needs a number and an approved template name.", "واتساب يحتاج رقمًا واسم قالب معتمد.")
    : wa && !validTemplateName(f.whatsapp_template) ? t("The template name uses lower-case letters, numbers and _ only, exactly as in WhatsApp Manager.", "اسم القالب بحروف إنجليزية صغيرة وأرقام و _ فقط، كما هو في WhatsApp Manager.")
    : null;

  const save = async () => {
    if (problem) return setMsg({ ok: false, text: problem });
    setBusy(true); setMsg(null);
    try {
      const saved = await api.save({
        enabled: f.enabled, offsets: f.offsets.length ? f.offsets : [0], channels: f.channels.length ? f.channels : ["email"], language: f.language,
        minBalance: Number(f.min_balance) || 0,
        ...(wa ? { whatsappChannelId: f.whatsapp_channel_id, whatsappTemplate: f.whatsapp_template, whatsappLanguage: f.whatsapp_language || "ar" } : {}),
      });
      s.setData(saved);
      setMsg({ ok: true, text: f.enabled ? t("Saved. Reminders go out every morning at 6:00 (Cairo).", "تم الحفظ. تُرسل التذكيرات كل صباح الساعة 6:00 (القاهرة).") : t("Saved. Reminders are off.", "تم الحفظ. التذكيرات متوقفة.") });
      onSaved();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  };

  return (
    <section className={`${card} space-y-4`}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0"><BellRing className="w-5 h-5" /></span>
          <div>
            <h3 className="text-sm font-black text-white">{t("Automatic payment reminders", "تذكيرات الدفع التلقائية")}</h3>
            <p className="text-[11px] text-white/55 mt-0.5 max-w-xl">{t("Raqimo reminds customers about unpaid invoices on the days you pick, with a link to view and pay. Paid and void invoices are never reminded.", "يذكّر رقيمو العملاء بالفواتير غير المدفوعة في الأيام التي تختارها، مع رابط للعرض والدفع. لا تذكير للفواتير المدفوعة أو الملغاة.")}</p>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-cyan-500" checked={f.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          {f.enabled ? <Badge tone="green">{t("On", "مفعّل")}</Badge> : <Badge>{t("Off", "متوقف")}</Badge>}
        </label>
      </div>

      <Field label={t("When to remind", "متى يتم التذكير")}>
        <div className="flex flex-wrap gap-1.5">
          {OFFSETS.map((d) => (
            <button key={d} type="button" onClick={() => toggleOffset(d)} aria-pressed={f.offsets.includes(d)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${f.offsets.includes(d) ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>
              {offsetLabel(d, t)}
            </button>
          ))}
        </div>
      </Field>

      <div className="grid sm:grid-cols-3 gap-3">
        <Field label={t("Send by", "الإرسال عبر")}>
          <div className="flex gap-2">
            {(["email", "whatsapp"] as const).map((c) => (
              <button key={c} type="button" onClick={() => toggleChannel(c)} aria-pressed={f.channels.includes(c)}
                className={`flex-1 px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${f.channels.includes(c) ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 hover:bg-white/10 border-white/10 text-white/80"}`}>
                {c === "email" ? <Mail className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}{c === "email" ? t("E-mail", "البريد") : "WhatsApp"}
              </button>
            ))}
          </div>
        </Field>
        <Field label={t("Message language", "لغة الرسالة")}>
          <SelectField className={input} value={f.language} onChange={(e) => set({ language: e.target.value as "ar" | "en" })}>
            <option value="ar">العربية</option><option value="en">English</option>
          </SelectField>
        </Field>
        <Field label={t("Only if the balance is at least", "فقط إذا كان المتبقي على الأقل")}>
          <input className={input} type="number" min={0} step="0.01" dir="ltr" value={f.min_balance ?? 0} onChange={(e) => set({ min_balance: e.target.value })} />
        </Field>
      </div>

      {wa && (
        <div className={`${tile} grid sm:grid-cols-2 gap-3`}>
          <Field label={t("WhatsApp number", "رقم واتساب")}>
            {whatsapps.length ? (
              <SelectField className={input} value={f.whatsapp_channel_id ?? ""} onChange={(e) => set({ whatsapp_channel_id: e.target.value || null })}>
                <option value="">{t("Choose…", "اختر…")}</option>
                {whatsapps.map((c) => <option key={c.id} value={c.id}>{c.name}{c.handle ? ` · ${c.handle}` : ""}</option>)}
              </SelectField>
            ) : <p className="text-[11px] text-amber-300">{t("Connect WhatsApp first in Sales & Social → Channels & AI.", "اربط واتساب أولًا من المبيعات ← القنوات والذكاء.")}</p>}
          </Field>
          {picks ? (
            <Field label={t("Approved template", "القالب المعتمد")} hint={t("Approved in WhatsApp Manager. Pick a utility template with 5 variables: name, invoice, amount, due date, link.", "معتمد في WhatsApp Manager. اختر قالب خدمات بخمسة متغيرات: الاسم، الفاتورة، المبلغ، تاريخ الاستحقاق، الرابط.")}>
              <SelectField className={input} dir="ltr" data-testid="reminder-template-picker"
                value={f.whatsapp_template ? `${f.whatsapp_template}|${picks.some((x) => x.name === f.whatsapp_template && x.language === f.whatsapp_language) ? f.whatsapp_language : picks.find((x) => x.name === f.whatsapp_template)?.language ?? ""}` : ""}
                onChange={(e) => { const [name, language] = e.target.value.split("|"); set({ whatsapp_template: name || null, ...(language ? { whatsapp_language: language } : {}) }); }}>
                <option value="">{t("Choose…", "اختر…")}</option>
                {f.whatsapp_template && !picks.some((x) => x.name === f.whatsapp_template) && <option value={`${f.whatsapp_template}|`}>{f.whatsapp_template} · {t("not in the approved list", "غير موجود في القوالب المعتمدة")}</option>}
                {picks.map((x) => (
                  <option key={`${x.name}|${x.language}`} value={`${x.name}|${x.language}`}>
                    {x.name} · {x.language} · {x.params === REMINDER_PARAMS ? t("5 variables", "5 متغيرات") : t(`${x.params} variables — needs 5`, `${x.params} متغيرات — يلزم 5`)}
                  </option>
                ))}
              </SelectField>
            </Field>
          ) : (
            <Field label={t("Approved template name", "اسم القالب المعتمد")} hint={t("Type the name exactly as in WhatsApp Manager (lower-case, numbers, _). It must be an approved utility template with 5 variables: name, invoice, amount, due date, link.", "اكتب الاسم كما هو في WhatsApp Manager (حروف صغيرة وأرقام و _). يجب أن يكون قالب خدمات معتمدًا بخمسة متغيرات: الاسم، الفاتورة، المبلغ، تاريخ الاستحقاق، الرابط.")}>
              <input className={input} dir="ltr" placeholder="payment_reminder" maxLength={200} data-testid="reminder-template-name"
                aria-invalid={!!f.whatsapp_template && !validTemplateName(f.whatsapp_template)}
                value={f.whatsapp_template ?? ""} onChange={(e) => set({ whatsapp_template: e.target.value.trim().toLowerCase() || null })} />
              {!!f.whatsapp_template && !validTemplateName(f.whatsapp_template) && <span className="block text-[11px] text-rose-400">{t("Only a–z, 0–9 and _ are allowed.", "المسموح فقط a–z و 0–9 و _.")}</span>}
            </Field>
          )}
        </div>
      )}

      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
      <div className="flex justify-end">
        <button className={btnPrimary} disabled={busy} onClick={save}><Save className="w-3.5 h-3.5" />{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save", "حفظ")}</button>
      </div>
    </section>
  );
};

// ── Other automations that run on their own (status, not fake toggles) ─────
const BuiltIn: React.FC = () => {
  const { t } = useCrm();
  const { setActiveSection } = useWorkspace();
  const st = useLoad(() => socialApi.status(), []);
  const chans = (st.data?.channels ?? []).filter((c) => c.status === "active");
  const auto = chans.filter((c) => c.ai_mode === "auto").length;
  const items = [
    { icon: <Bot className="w-4 h-4" />, en: "AI replies to new chats", ar: "رد الذكاء على المحادثات الجديدة",
      state: st.loading ? null : chans.length === 0 ? t("No channel connected", "لا توجد قناة مربوطة") : t(`Auto on ${auto} of ${chans.length} channels`, `تلقائي على ${auto} من ${chans.length} قنوات`),
      on: auto > 0, href: "social-channels" as NavSectionId, cta: t("Channels & AI", "القنوات والذكاء") },
    { icon: <Clock className="w-4 h-4" />, en: "Alert when a chat waits too long", ar: "تنبيه عند انتظار محادثة طويلًا",
      state: t("On for every connected channel", "مفعّل لكل القنوات المربوطة"), on: chans.length > 0, href: "social-inbox" as NavSectionId, cta: t("Social Inbox", "صندوق الرسائل") },
    { icon: <Sparkles className="w-4 h-4" />, en: "Trial and account e-mails", ar: "رسائل التجربة والحساب",
      state: t("Welcome, daily trial countdown and trial-ended e-mails", "الترحيب، العد التنازلي للتجربة، وانتهاء التجربة"), on: true, href: null, cta: null },
  ];
  return (
    <section className={`${card} space-y-3`}>
      <h3 className="text-sm font-black text-white flex items-center gap-2"><Zap className="w-4 h-4 text-cyan-400" />{t("Running automatically", "يعمل تلقائيًا")}</h3>
      <div className="grid md:grid-cols-3 gap-3">
        {items.map((i) => (
          <div key={i.en} className={`${tile} space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-cyan-400">{i.icon}</span>
              {i.state === null ? null : i.on ? <Badge tone="green">{t("Active", "نشط")}</Badge> : <Badge>{t("Off", "متوقف")}</Badge>}
            </div>
            <p className="text-xs font-bold text-white">{t(i.en, i.ar)}</p>
            <p className="text-[11px] text-white/55">{i.state ?? "…"}</p>
            {i.href && <button type="button" onClick={() => setActiveSection(i.href!)} className="text-[11px] font-bold text-cyan-400 hover:underline cursor-pointer">{i.cta} →</button>}
          </div>
        ))}
      </div>
    </section>
  );
};

// ── Audit trail: what actually ran ─────────────────────────────────────────
const AuditTrail: React.FC<{ refreshKey: number }> = ({ refreshKey }) => {
  const { t, isAr } = useCrm();
  const h = useLoad(api.history, [refreshKey]);
  const r = useLoad(api.log, [refreshKey]);
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <section className={`${card} space-y-3`}>
        <h3 className="text-sm font-black text-white flex items-center gap-2"><Bot className="w-4 h-4 text-cyan-400" />{t("Raqimo AI actions", "إجراءات مساعد رقيمو")}</h3>
        <p className="text-[11px] text-white/50">{t("Every change the AI prepared, and whether a person confirmed it. Nothing runs without a confirmation.", "كل تغيير جهّزه المساعد، وهل أكّده شخص. لا يُنفذ شيء بدون تأكيد.")}</p>
        {h.loading ? <Loading /> : h.error ? <ErrorBox message={h.error} onRetry={h.reload} /> : !(h.data ?? []).length ? (
          <Empty icon={<History className="w-5 h-5" />} title={t("No AI actions yet", "لا توجد إجراءات بعد")} hint={t("Ask Raqimo AI to create an invoice or a follow-up — it shows up here.", "اطلب من مساعد رقيمو إنشاء فاتورة أو متابعة — ستظهر هنا.")} />
        ) : (h.data ?? []).map((x) => (
          <div key={x.id} className={`${tile} flex items-center justify-between gap-2 text-xs`}>
            <div className="min-w-0">
              <p className="font-bold text-white truncate">{toolName(x.tool, isAr)}</p>
              <p className="text-[10px] text-white/50">{fmt(x.executedAt ?? x.createdAt, isAr)}</p>
            </div>
            <Badge tone={STATUS_TONE[x.status] ?? "grey"}>{STATUS_LABEL[x.status]?.[isAr ? 1 : 0] ?? x.status}</Badge>
          </div>
        ))}
      </section>
      <section className={`${card} space-y-3`}>
        <h3 className="text-sm font-black text-white flex items-center gap-2"><BellRing className="w-4 h-4 text-cyan-400" />{t("Payment reminders sent", "تذكيرات الدفع المرسلة")}</h3>
        <p className="text-[11px] text-white/50">{t("Each reminder the daily job sent or tried to send, with the reason when it failed.", "كل تذكير أرسلته المهمة اليومية أو حاولت، مع السبب عند الفشل.")}</p>
        {r.loading ? <Loading /> : r.error ? <ErrorBox message={r.error} onRetry={r.reload} /> : !(r.data ?? []).length ? (
          <Empty icon={<BellRing className="w-5 h-5" />} title={t("No reminders yet", "لا توجد تذكيرات بعد")} hint={t("Turn on payment reminders above; the first ones go out the next morning.", "فعّل تذكيرات الدفع بالأعلى؛ أول التذكيرات تُرسل صباح اليوم التالي.")} />
        ) : (r.data ?? []).map((x) => (
          <div key={x.id} className={`${tile} flex items-start justify-between gap-2 text-xs`}>
            <div className="min-w-0">
              <p className="font-bold text-white truncate">{x.invoice?.invoice_number ?? "—"} · {x.invoice?.customer?.name ?? t("Customer", "عميل")}</p>
              <p className="text-[10px] text-white/50">{x.channel === "email" ? t("E-mail", "البريد") : "WhatsApp"} · {offsetLabel(x.offset_days, t)} · {fmt(x.sent_at ?? x.created_at, isAr)}</p>
              {x.error && <p className="text-[10px] text-rose-400 mt-0.5">{x.error}</p>}
            </div>
            <span className="shrink-0 flex items-center gap-1">
              {x.status === "sent" ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : x.status === "failed" ? <XCircle className="w-3.5 h-3.5 text-rose-400" /> : null}
              <Badge tone={STATUS_TONE[x.status] ?? "grey"}>{STATUS_LABEL[x.status]?.[isAr ? 1 : 0] ?? x.status}</Badge>
            </span>
          </div>
        ))}
      </section>
    </div>
  );
};

export const AutomationsHistoryPage: React.FC<{ historyOnly?: boolean }> = ({ historyOnly }) => {
  const { t } = useCrm();
  const [refresh, setRefresh] = useState(0);
  return (
    <div className="space-y-5 pb-12 max-w-6xl mx-auto">
      <PageHeader
        icon={historyOnly ? <History className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
        breadcrumb={t("Raqimo AI / Automations & audit", "ذكاء رقيمو / الأتمتة والسجل")}
        title={historyOnly ? t("Audit & AI history", "السجل وتاريخ الذكاء") : t("Automations & rules", "الأتمتة والقواعد")}
        subtitle={historyOnly
          ? t("What Raqimo AI and your automations actually did — confirmed actions and every reminder sent.", "ما نفّذه مساعد رقيمو والأتمتة فعليًا — الإجراءات المؤكدة وكل تذكير أُرسل.")
          : t("Choose what Raqimo does for you automatically. Changes apply from the next daily run.", "اختر ما يفعله رقيمو تلقائيًا. تُطبق التغييرات من التشغيل اليومي التالي.")}
      />
      {!historyOnly && <ReminderRules onSaved={() => setRefresh((n) => n + 1)} />}
      {!historyOnly && <BuiltIn />}
      <AuditTrail refreshKey={refresh} />
    </div>
  );
};
