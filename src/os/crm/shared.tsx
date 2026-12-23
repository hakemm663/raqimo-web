import { DateField, DateTimeField } from "@/src/components/ui/date-field";
import { SelectField, type SelectFieldProps } from "@/src/components/ui/select-field";
import { createPortal } from "react-dom";
import { WhatsAppChatLink } from "../../features/whatsapp/WhatsAppChatLink";
import React, { useCallback, useEffect, useState } from "react";
import { CalendarClock, Check, Mail, MessageCircle, Phone, StickyNote, Users, X } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import { arDigits } from "../../utils/digits";
import { formatMoney } from "../utils/reportsMetrics";
import { Badge, btnGhost, btnPrimary, Field, input, Modal, cairoToday } from "../hr/ui";
import { ActivityInput, ActivityKind, Company, Contact, ContactInput, crmApi, Deal, DealInput, DealStage, LeadStatus, Lifecycle, Member } from "./crmApi";

/** Language, role, currency and toasts for CRM pages. */
export function useCrm() {
  const { language, serverRole, serverUserId, pushToast, data } = useWorkspace();
  const isAr = language === "ar";
  const t = useCallback((en: string, ar: string) => (isAr ? arDigits(ar) : en), [isAr]);
  const currency = data.businessProfile.defaultCurrency || "EGP";
  const money = useCallback((n: number | null | undefined, cur?: string) => formatMoney(Number(n ?? 0), cur || currency, isAr), [currency, isAr]);
  const canWrite = serverRole === "owner" || serverRole === "admin" || serverRole === "sales";
  const canInvoice = serverRole === "owner" || serverRole === "admin" || serverRole === "accountant";
  const toast = useCallback((msg: string, variant: "success" | "info" | "warning" | "error" = "success") => pushToast(msg, undefined, variant), [pushToast]);
  const fail = useCallback((e: unknown) => toast(e instanceof Error ? e.message : String(e), "error"), [toast]);
  return { isAr, t, currency, money, canWrite, canInvoice, userId: serverUserId, role: serverRole, pushToast: toast, fail };
}

/** Team members (for owner / assignee pickers), loaded once per page. */
export function useMembers() {
  const [members, setMembers] = useState<Member[]>([]);
  useEffect(() => { let on = true; crmApi.members().then((m) => on && setMembers(m)).catch(() => undefined); return () => { on = false; }; }, []);
  const nameOf = useCallback((id: string | null | undefined) => {
    if (!id) return "—";
    const m = members.find((x) => x.userId === id);
    return m?.name || m?.email || "—";
  }, [members]);
  return { members, nameOf };
}

export const LEAD_STATUS: Record<LeadStatus, { en: string; ar: string; tone: "cyan" | "amber" | "green" | "grey" }> = {
  new: { en: "New", ar: "جديد", tone: "cyan" },
  contacted: { en: "Contacted", ar: "تم التواصل", tone: "amber" },
  qualified: { en: "Qualified", ar: "مؤهل", tone: "green" },
  unqualified: { en: "Not a fit", ar: "غير مناسب", tone: "grey" },
};
export const LIFECYCLE: Record<Lifecycle, { en: string; ar: string; tone: "cyan" | "amber" | "green" | "grey" }> = {
  lead: { en: "Lead", ar: "عميل محتمل", tone: "cyan" },
  prospect: { en: "Prospect", ar: "مهتم", tone: "amber" },
  customer: { en: "Customer", ar: "عميل", tone: "green" },
  inactive: { en: "Inactive", ar: "غير نشط", tone: "grey" },
};
export const STAGES: DealStage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const STAGE: Record<DealStage, { en: string; ar: string; tone: "cyan" | "amber" | "green" | "grey" | "rose"; p: number }> = {
  new: { en: "New", ar: "جديدة", tone: "grey", p: 10 },
  qualified: { en: "Qualified", ar: "مؤهلة", tone: "cyan", p: 25 },
  proposal: { en: "Proposal sent", ar: "عرض سعر", tone: "amber", p: 50 },
  negotiation: { en: "Negotiation", ar: "تفاوض", tone: "amber", p: 75 },
  won: { en: "Won", ar: "تم الفوز", tone: "green", p: 100 },
  lost: { en: "Lost", ar: "خسارة", tone: "rose", p: 0 },
};
export const KIND: Record<ActivityKind, { en: string; ar: string; icon: React.ElementType }> = {
  call: { en: "Call", ar: "مكالمة", icon: Phone },
  meeting: { en: "Meeting", ar: "اجتماع", icon: Users },
  whatsapp: { en: "WhatsApp", ar: "واتساب", icon: MessageCircle },
  email: { en: "Email", ar: "بريد", icon: Mail },
  note: { en: "Note", ar: "ملاحظة", icon: StickyNote },
  follow_up: { en: "Follow-up", ar: "متابعة", icon: CalendarClock },
};
export const SOURCES = ["instagram", "facebook", "whatsapp", "tiktok", "website", "referral", "walk_in", "phone", "event", "other"];
export const SOURCE_LABEL: Record<string, { en: string; ar: string }> = {
  instagram: { en: "Instagram", ar: "إنستجرام" }, facebook: { en: "Facebook", ar: "فيسبوك" }, whatsapp: { en: "WhatsApp", ar: "واتساب" },
  tiktok: { en: "TikTok", ar: "تيك توك" }, website: { en: "Website", ar: "الموقع" }, referral: { en: "Referral", ar: "ترشيح" },
  walk_in: { en: "Walk-in", ar: "زيارة" }, phone: { en: "Phone call", ar: "اتصال" }, event: { en: "Event", ar: "فعالية" },
  facebook_ads: { en: "Facebook Ads", ar: "إعلانات فيسبوك" }, instagram_ads: { en: "Instagram Ads", ar: "إعلانات إنستجرام" }, messenger: { en: "Messenger", ar: "ماسنجر" },
  other: { en: "Other", ar: "أخرى" }, unknown: { en: "Not set", ar: "غير محدد" },
};
export const srcLabel = (s: string | null | undefined, isAr: boolean) => {
  const l = SOURCE_LABEL[s || "unknown"];
  return l ? (isAr ? l.ar : l.en) : (s as string);
};

/** Relative "3 days ago" / "in 2 days" (Cairo). */
export function relDay(iso: string | null | undefined, isAr: boolean) {
  if (!iso) return isAr ? "أبدًا" : "Never";
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));
  const diff = Math.round((Date.parse(day) - Date.parse(cairoToday())) / 86400000);
  if (diff === 0) return isAr ? "اليوم" : "Today";
  if (diff === -1) return isAr ? "أمس" : "Yesterday";
  if (diff === 1) return isAr ? "غدًا" : "Tomorrow";
  return diff < 0 ? (isAr ? `منذ ${-diff} يوم` : `${-diff} days ago`) : (isAr ? `بعد ${diff} يوم` : `in ${diff} days`);
}
export const isOverdue = (iso: string | null | undefined) => !!iso && Date.parse(iso) < Date.now();
/** Local datetime-local value → ISO with Cairo offset handled by the browser. */
export const toIso = (local: string) => (local ? new Date(local).toISOString() : null);
export const tomorrowAt10 = () => {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T10:00`;
};

export const Drawer: React.FC<{ title: React.ReactNode; subtitle?: React.ReactNode; avatar?: React.ReactNode; onClose: () => void; children: React.ReactNode; actions?: React.ReactNode }> = ({ title, subtitle, avatar, onClose, children, actions }) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // Portal: opened from inside a glass card it would otherwise be clipped to it.
  return createPortal(
    <div className="rq-scrim fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex justify-end" onClick={onClose}>
      <aside role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full overflow-y-auto rq-sheet border-s border-white/10 px-4 pb-6 sm:px-6 space-y-5">
        <div className="rq-sheet-bar sticky top-0 z-10 -mx-4 flex items-start justify-between gap-3 border-b border-white/10 px-4 py-4 sm:-mx-6 sm:px-6">
          {avatar}
          <div className="min-w-0 flex-1"><h2 className="text-lg font-black text-white truncate">{title}</h2>{subtitle && <div className="mt-1 text-xs text-white/50">{subtitle}</div>}</div>
          <button aria-label="Close" onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/5 text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        {children}
      </aside>
    </div>,
    document.body,
  );
};

/** A typed website → a safe link, or null when the text isn't an address ("need website"). */
export const webLink = (v: string): string | null => {
  const s = v.trim();
  return /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}([/?#]\S*)?$/i.test(s) ? (/^https?:/i.test(s) ? s : `https://${s}`) : null;
};

export const Stat: React.FC<{ label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "rose" | "amber" | "green" }> = ({ label, value, hint, tone }) => (
  <div className="p-4 rounded-2xl rq-panel border border-white/5">
    <p className="text-[11px] text-white/50 font-semibold">{label}</p>
    <p title={typeof value === "string" ? value : undefined} className={`mt-1 text-[clamp(.9rem,1.35vw,1.2rem)] leading-tight font-black break-words tabular-nums ${tone === "rose" ? "text-rose-400" : tone === "amber" ? "text-amber-400" : tone === "green" ? "text-emerald-400" : "text-white"}`}>{value}</p>
    {hint && <p className="mt-0.5 text-[11px] text-white/40">{hint}</p>}
  </div>
);

export const Select: React.FC<SelectFieldProps> = (p) => <SelectField {...p} className={`${input} ${p.className ?? ""}`} />;

// ── Forms ──────────────────────────────────────────────────────────────────

/** Add or edit a lead / contact. */
export const ContactForm: React.FC<{ mode: "lead" | "contact"; initial?: Contact | null; onClose: () => void; onSaved: (c: Contact) => void }> = ({ mode, initial, onClose, onSaved }) => {
  const { t, isAr, currency, fail, pushToast, userId } = useCrm();
  const { members } = useMembers();
  const [companies, setCompanies] = useState<Company[]>([]);
  useEffect(() => { crmApi.companies().then((r) => setCompanies(r.data)).catch(() => undefined); }, []);
  const [f, setF] = useState({
    name: initial?.name ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "", jobTitle: initial?.job_title ?? "",
    companyId: initial?.company_id ?? "", company: initial?.company ?? "", source: initial?.source ?? "",
    lifecycleStage: (initial?.lifecycle_stage ?? (mode === "lead" ? "lead" : "customer")) as Lifecycle,
    leadStatus: (initial?.lead_status ?? "new") as LeadStatus,
    estimatedValue: initial?.estimated_value != null ? String(initial.estimated_value) : "",
    // New records belong to whoever creates them unless they pick someone else.
    ownerUserId: (initial ? initial.owner_user_id : userId) ?? "", notes: initial?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) return pushToast(t("Add a name.", "أضف الاسم."), "error");
    if (!f.phone.trim() && !f.email.trim()) return pushToast(t("Add a phone or email so you can reach them.", "أضف رقم هاتف أو بريد للتواصل."), "error");
    const company = companies.find((c) => c.id === f.companyId);
    const body: ContactInput & { name: string } = {
      name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), jobTitle: f.jobTitle.trim(),
      companyId: f.companyId || null, company: company?.name ?? f.company.trim(), source: f.source || undefined,
      lifecycleStage: f.lifecycleStage, notes: f.notes.trim(), ownerUserId: f.ownerUserId || null,
      estimatedValue: f.estimatedValue === "" ? null : Number(f.estimatedValue),
    };
    if (f.lifecycleStage === "lead") body.leadStatus = f.leadStatus;
    setBusy(true);
    try {
      const saved = initial ? await crmApi.updateContact(initial.id, body) : await crmApi.createContact(body);
      pushToast(initial ? t("Saved.", "تم الحفظ.") : mode === "lead" ? t("Lead added.", "تمت إضافة العميل المحتمل.") : t("Contact added.", "تمت إضافة جهة الاتصال."), "success");
      onSaved(saved);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t("Edit", "تعديل") + " · " + initial.name : mode === "lead" ? t("New lead", "عميل محتمل جديد") : t("New contact", "جهة اتصال جديدة")} onClose={onClose} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Full name *", "الاسم *")}><input className={input} value={f.name} onChange={set("name")} autoFocus /></Field>
        <Field label={t("Phone / WhatsApp", "الهاتف / واتساب")}><input className={input} value={f.phone} onChange={set("phone")} dir="ltr" placeholder="+20…" /></Field>
        <Field label={t("Email", "البريد")}><input className={input} type="email" value={f.email} onChange={set("email")} dir="ltr" /></Field>
        <Field label={t("Job title", "المسمى الوظيفي")}><input className={input} value={f.jobTitle} onChange={set("jobTitle")} /></Field>
        <Field label={t("Company", "الشركة")} hint={!f.companyId ? t("Pick one, or type a new name below.", "اختر شركة أو اكتب اسمًا جديدًا.") : undefined}>
          <Select value={f.companyId} onChange={set("companyId")}>
            <option value="">{t("— No company / individual —", "— بدون شركة / فرد —")}</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          {!f.companyId && <input className={`${input} mt-2`} value={f.company} onChange={set("company")} placeholder={t("New company name (optional)", "اسم شركة جديد (اختياري)")} />}
        </Field>
        <Field label={t("Where did they come from?", "من أين جاء؟")}>
          <Select value={f.source} onChange={set("source")}>
            <option value="">{t("Not set", "غير محدد")}</option>
            {SOURCES.map((s) => <option key={s} value={s}>{srcLabel(s, isAr)}</option>)}
          </Select>
        </Field>
        {mode === "contact" && (
          <Field label={t("Stage", "المرحلة")}>
            <Select value={f.lifecycleStage} onChange={set("lifecycleStage")}>
              {(Object.keys(LIFECYCLE) as Lifecycle[]).map((k) => <option key={k} value={k}>{isAr ? LIFECYCLE[k].ar : LIFECYCLE[k].en}</option>)}
            </Select>
          </Field>
        )}
        {f.lifecycleStage === "lead" && (
          <Field label={t("Lead status", "حالة العميل المحتمل")}>
            <Select value={f.leadStatus} onChange={set("leadStatus")}>
              {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((k) => <option key={k} value={k}>{isAr ? LEAD_STATUS[k].ar : LEAD_STATUS[k].en}</option>)}
            </Select>
          </Field>
        )}
        {(f.lifecycleStage === "lead" || f.lifecycleStage === "prospect") && (
          <Field label={t(`Potential value (${currency})`, `القيمة المتوقعة (${currency})`)}><input className={input} type="number" min={0} value={f.estimatedValue} onChange={set("estimatedValue")} /></Field>
        )}
        <Field label={t("Owner", "المسؤول")}>
          <Select value={f.ownerUserId} onChange={set("ownerUserId")}>
            <option value="">{t("Unassigned", "بدون مسؤول")}</option>
            {members.filter((m) => ["owner", "admin", "sales"].includes(m.role)).map((m) => <option key={m.userId} value={m.userId}>{m.name || m.email}</option>)}
          </Select>
        </Field>
      </div>
      <Field label={t("Notes", "ملاحظات")}><textarea className={input} rows={3} value={f.notes} onChange={set("notes")} placeholder={t("What do they need? Budget? Timing?", "ماذا يحتاج؟ الميزانية؟ التوقيت؟")} /></Field>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{t("Save", "حفظ")}</button></div>
    </Modal>
  );
};

/** Create or edit a deal. */
export const DealForm: React.FC<{ initial?: Deal | null; preset?: { customerId?: string; companyId?: string }; onClose: () => void; onSaved: (d: Deal) => void }> = ({ initial, preset, onClose, onSaved }) => {
  const { t, currency, fail, pushToast, userId } = useCrm();
  const { members } = useMembers();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  useEffect(() => {
    crmApi.contacts({ sort: "recent" }).then((r) => setContacts(r.data)).catch(() => undefined);
    crmApi.companies().then((r) => setCompanies(r.data)).catch(() => undefined);
  }, []);
  const [f, setF] = useState({
    title: initial?.title ?? "", customerId: initial?.customer_id ?? preset?.customerId ?? "", companyId: initial?.company_id ?? preset?.companyId ?? "",
    value: initial ? String(initial.value) : "", expectedClose: initial?.expected_close ?? "", probability: initial ? String(initial.probability) : "",
    ownerUserId: (initial ? initial.owner_user_id : userId) ?? "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const onContact = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const c = contacts.find((x) => x.id === e.target.value);
    setF({ ...f, customerId: e.target.value, companyId: f.companyId || c?.company_id || "" });
  };
  const save = async () => {
    if (!f.title.trim()) return pushToast(t("Name the deal, e.g. “Website for Nile Foods”.", "اكتب اسم الصفقة، مثل «موقع لشركة النيل»."), "error");
    if (!f.customerId) return pushToast(t("Pick who you are selling to.", "اختر العميل الذي تبيع له."), "error");
    const body: DealInput & { title: string } = {
      title: f.title.trim(), customerId: f.customerId || null, companyId: f.companyId || null, value: Number(f.value || 0),
      expectedClose: f.expectedClose || null, ownerUserId: f.ownerUserId || null,
    };
    if (f.probability !== "") body.probability = Math.max(0, Math.min(100, Number(f.probability)));
    setBusy(true);
    try {
      const d = initial ? await crmApi.updateDeal(initial.id, body) : await crmApi.createDeal(body);
      pushToast(t("Deal saved.", "تم حفظ الصفقة."), "success"); onSaved(d);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t("Edit deal", "تعديل الصفقة") : t("New deal", "صفقة جديدة")} onClose={onClose} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Deal name *", "اسم الصفقة *")}><input className={input} value={f.title} onChange={set("title")} autoFocus /></Field>
        <Field label={t(`Value (${currency})`, `القيمة (${currency})`)}><input className={input} type="number" min={0} value={f.value} onChange={set("value")} /></Field>
        <Field label={t("Customer / lead *", "العميل *")}>
          <Select value={f.customerId} onChange={onContact}>
            <option value="">{t("Choose…", "اختر…")}</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ""}</option>)}
          </Select>
        </Field>
        <Field label={t("Company", "الشركة")}>
          <Select value={f.companyId} onChange={set("companyId")}>
            <option value="">—</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label={t("Expected to close", "تاريخ الإغلاق المتوقع")}><DateField className={input} value={f.expectedClose} onChange={set("expectedClose")} /></Field>
        <Field label={t("Chance to win (%)", "فرصة الفوز (%)")} hint={t("Leave empty to use the stage default.", "اتركه فارغًا لاستخدام نسبة المرحلة.")}><input className={input} type="number" min={0} max={100} value={f.probability} onChange={set("probability")} /></Field>
        <Field label={t("Owner", "المسؤول")}>
          <Select value={f.ownerUserId} onChange={set("ownerUserId")}>
            <option value="">{t("Unassigned", "بدون مسؤول")}</option>
            {members.filter((m) => ["owner", "admin", "sales"].includes(m.role)).map((m) => <option key={m.userId} value={m.userId}>{m.name || m.email}</option>)}
          </Select>
        </Field>
      </div>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{t("Save deal", "حفظ الصفقة")}</button></div>
    </Modal>
  );
};

/** Log what happened (done now) or schedule a follow-up. */
export const ActivityForm: React.FC<{
  mode: "log" | "schedule"; link?: { customerId?: string | null; dealId?: string | null; companyId?: string | null; label?: string };
  onClose: () => void; onSaved: () => void;
}> = ({ mode, link, onClose, onSaved }) => {
  const { t, isAr, fail, pushToast, userId } = useCrm();
  const { members } = useMembers();
  const [contacts, setContacts] = useState<Contact[]>([]);
  useEffect(() => { if (!link?.customerId && !link?.dealId && !link?.companyId) crmApi.contacts({ sort: "recent" }).then((r) => setContacts(r.data)).catch(() => undefined); }, [link]);
  const [f, setF] = useState({ kind: (mode === "log" ? "call" : "follow_up") as ActivityKind, title: "", body: "", dueAt: tomorrowAt10(), customerId: link?.customerId ?? "", assigneeUserId: userId ?? "", next: mode === "log" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const kinds: ActivityKind[] = mode === "log" ? ["call", "whatsapp", "meeting", "email", "note"] : ["follow_up", "call", "whatsapp", "meeting", "email"];
  const save = async () => {
    const kindLabel = isAr ? KIND[f.kind].ar : KIND[f.kind].en;
    const title = f.title.trim() || kindLabel;
    const base: ActivityInput = { kind: f.kind, body: f.body.trim() || undefined, customerId: f.customerId || link?.customerId || null, dealId: link?.dealId ?? null, companyId: link?.companyId ?? null };
    setBusy(true);
    try {
      if (mode === "log") {
        await crmApi.createActivity({ ...base, title, logged: true });
        if (f.next && f.dueAt) await crmApi.createActivity({ ...base, kind: "follow_up", body: undefined, title: t("Follow up", "متابعة") + (link?.label ? ` · ${link.label}` : ""), dueAt: toIso(f.dueAt), assigneeUserId: f.assigneeUserId || null });
      } else {
        if (!f.dueAt) { pushToast(t("Pick when.", "اختر الموعد."), "error"); setBusy(false); return; }
        await crmApi.createActivity({ ...base, title, dueAt: toIso(f.dueAt), assigneeUserId: f.assigneeUserId || null });
      }
      pushToast(mode === "log" ? t("Logged.", "تم التسجيل.") : t("Follow-up scheduled.", "تمت جدولة المتابعة."), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={(mode === "log" ? t("Log activity", "تسجيل نشاط") : t("Schedule follow-up", "جدولة متابعة")) + (link?.label ? ` · ${link.label}` : "")} onClose={onClose}>
      <div className="flex flex-wrap gap-1.5">
        {kinds.map((k) => { const I = KIND[k].icon; return (
          <button key={k} onClick={() => setF({ ...f, kind: k })} className={`rqx-chip is-sm ${f.kind === k ? "is-on" : ""}`}><I className="w-3.5 h-3.5" />{isAr ? KIND[k].ar : KIND[k].en}</button>
        ); })}
      </div>
      {contacts.length > 0 && (
        <Field label={t("With", "مع")}>
          <Select value={f.customerId} onChange={set("customerId")}>
            <option value="">{t("Choose…", "اختر…")}</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
      )}
      <Field label={t("Subject", "الموضوع")}><input className={input} value={f.title} onChange={set("title")} placeholder={mode === "log" ? t("e.g. Sent price list", "مثال: أرسلت قائمة الأسعار") : t("e.g. Call back about the offer", "مثال: اتصل بخصوص العرض")} /></Field>
      <Field label={mode === "log" ? t("What happened?", "ماذا حدث؟") : t("Notes", "ملاحظات")}><textarea className={input} rows={3} value={f.body} onChange={set("body")} /></Field>
      {mode === "log" && (
        <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer"><input type="checkbox" checked={f.next} onChange={(e) => setF({ ...f, next: e.target.checked })} />{t("Schedule the next follow-up", "جدولة المتابعة التالية")}</label>
      )}
      {(mode === "schedule" || f.next) && (
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t("When", "الموعد")}><DateTimeField className={input} value={f.dueAt} onChange={set("dueAt")} /></Field>
          <Field label={t("Who does it", "المسؤول")}>
            <Select value={f.assigneeUserId} onChange={set("assigneeUserId")}>
              <option value="">{t("Unassigned", "بدون مسؤول")}</option>
              {members.filter((m) => ["owner", "admin", "sales"].includes(m.role)).map((m) => <option key={m.userId} value={m.userId}>{m.name || m.email}</option>)}
            </Select>
          </Field>
        </div>
      )}
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{t("Save", "حفظ")}</button></div>
    </Modal>
  );
};

/** A contact's history: activities newest first, with done toggle. */
export const Timeline: React.FC<{ items: { id: string; kind: ActivityKind; title: string; body: string | null; due_at: string | null; done_at: string | null }[]; onToggle?: (id: string, done: boolean) => void }> = ({ items, onToggle }) => {
  const { t, isAr } = useCrm();
  if (!items.length) return <p className="text-xs text-white/40">{t("Nothing logged yet.", "لا يوجد نشاط بعد.")}</p>;
  return (
    <ul className="space-y-2">
      {items.map((a) => { const I = KIND[a.kind]?.icon ?? StickyNote; const late = !a.done_at && isOverdue(a.due_at); return (
        <li key={a.id} className="flex gap-3 p-3 rounded-2xl rq-panel border border-white/5">
          <div className={`w-8 h-8 shrink-0 rounded-xl flex items-center justify-center ${a.done_at ? "bg-emerald-500/10 text-emerald-400" : late ? "bg-rose-500/10 text-rose-400" : "bg-cyan-500/10 text-cyan-400"}`}><I className="w-4 h-4" /></div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white">{a.title}</p>
            {a.body && <p className="mt-0.5 text-[11px] text-white/60 whitespace-pre-wrap">{a.body}</p>}
            <p className="mt-1 text-[10px] text-white/40">
              {a.done_at ? `${t("Done", "تم")} · ${relDay(a.done_at, isAr)}` : a.due_at ? `${t("Due", "موعد")} · ${relDay(a.due_at, isAr)}` : t("No date", "بدون موعد")}
            </p>
          </div>
          {onToggle && !a.done_at && a.due_at && (
            <button onClick={() => onToggle(a.id, true)} className="self-center px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 text-[10px] font-bold cursor-pointer">{t("Done", "تم")}</button>
          )}
        </li>
      ); })}
    </ul>
  );
};

export const LeadStatusBadge: React.FC<{ s: LeadStatus | null }> = ({ s }) => {
  const { isAr } = useCrm();
  if (!s) return null;
  return <Badge tone={LEAD_STATUS[s].tone}>{isAr ? LEAD_STATUS[s].ar : LEAD_STATUS[s].en}</Badge>;
};
export const StageBadge: React.FC<{ s: DealStage }> = ({ s }) => {
  const { isAr } = useCrm();
  return <Badge tone={STAGE[s].tone}>{isAr ? STAGE[s].ar : STAGE[s].en}</Badge>;
};
export const LifecycleBadge: React.FC<{ s: Lifecycle }> = ({ s }) => {
  const { isAr } = useCrm();
  return <Badge tone={LIFECYCLE[s].tone}>{isAr ? LIFECYCLE[s].ar : LIFECYCLE[s].en}</Badge>;
};

/** Quick-reach links for a person. */
export const ReachButtons: React.FC<{ phone: string | null; email: string | null; customerId?: string | null }> = ({ phone, email, customerId }) => {
  return (
    <div className="flex gap-1.5">
      {phone && <a href={`tel:${phone}`} className={btnGhost} aria-label="Call"><Phone className="w-3.5 h-3.5" /></a>}
      {/* Social Inbox chat when WhatsApp is connected; wa.me otherwise. */}
      {phone && <WhatsAppChatLink phone={phone} customerId={customerId} className={btnGhost}><MessageCircle className="w-3.5 h-3.5" /></WhatsAppChatLink>}
      {email && <a href={`mailto:${email}`} className={btnGhost} aria-label="Email"><Mail className="w-3.5 h-3.5" /></a>}
    </div>
  );
};
