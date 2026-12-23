import { SelectField } from "@/src/components/ui/select-field";
import React, { useState } from "react";
import { ArrowLeft, ListChecks, Pencil, Plus, Save, Sparkles, Trash2, X } from "lucide-react";
import { PageHeader } from "../shared/PageHeader";
import { useWorkspace } from "../../context/WorkspaceContext";
import { Badge, btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, ROLE_LABEL, tile, useLoad } from "../../hr/ui";
import { confirmDialog } from "../../../components/ConfirmHost";
import { isManager } from "../../../features/verticals/nav";
import {
  emptyStep, emptyTemplate, formFrom, LIMITS, PRIORITY_LABEL, TEMPLATE_PRIORITIES, TEMPLATE_ROLES, TEMPLATE_TRIGGERS, templateProblem, templatesApi,
  TRIGGER_LABEL, type StepForm, type TaskTemplate, type TemplateForm,
} from "../../../features/automations/onboardingTemplates";

/**
 * Settings → Onboarding checklists. The task templates the automation turns
 * into real tasks when a deal is won or an invoice is paid. Everyone can read
 * them; only the owner or an admin can change them (the backend enforces it).
 */
export const OnboardingTemplatesPage: React.FC = () => {
  const { language, serverRole, pushToast } = useWorkspace();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const pair = (p: [string, string]) => (isAr ? p[1] : p[0]);
  const canEdit = isManager(serverRole);
  const list = useLoad(() => templatesApi.list(), []);
  const [edit, setEdit] = useState<{ id: string | null; form: TemplateForm } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const fail = (e: unknown) => pushToast(t("Could not save", "تعذّر الحفظ"), e instanceof Error ? e.message : String(e), "error");

  const save = async () => {
    if (!edit) return;
    const p = templateProblem(edit.form);
    if (p) return setProblem(pair(p));
    setBusy("save"); setProblem(null);
    try {
      if (edit.id) await templatesApi.update(edit.id, edit.form); else await templatesApi.create(edit.form);
      pushToast(t("Checklist saved", "تم حفظ القائمة"), undefined, "success");
      setEdit(null); await list.reload();
    } catch (e) { setProblem(e instanceof Error ? e.message : String(e)); } finally { setBusy(null); }
  };
  const toggle = async (row: TaskTemplate) => {
    setBusy(row.id);
    try { await templatesApi.setActive(row.id, !row.active); await list.reload(); } catch (e) { fail(e); } finally { setBusy(null); }
  };
  const remove = async (row: TaskTemplate) => {
    const yes = await confirmDialog({
      title: t(`Delete "${row.name}"?`, `حذف "${row.name}"؟`),
      description: t("New deals and paid invoices stop creating these tasks. Tasks already created stay.", "لن تُنشأ هذه المهام للصفقات والفواتير الجديدة. المهام المُنشأة سابقًا تبقى."),
      confirmLabel: t("Delete", "حذف"), cancelLabel: t("Cancel", "إلغاء"), tone: "danger",
    });
    if (!yes) return;
    setBusy(row.id);
    try { await templatesApi.remove(row.id); await list.reload(); } catch (e) { fail(e); } finally { setBusy(null); }
  };
  const seed = async () => {
    setBusy("seed");
    try {
      const r = await templatesApi.seedDefaults();
      pushToast(r.created ? t(`Added ${r.created} checklist${r.created === 1 ? "" : "s"}`, `تمت إضافة ${r.created} قائمة`) : t("You already have the suggested checklists", "القوائم المقترحة موجودة بالفعل"), undefined, "success");
      await list.reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const header = (
    <PageHeader icon={<ListChecks className="w-5 h-5" />} breadcrumb={t("Settings / Onboarding checklists", "الإعدادات / قوائم التهيئة")}
      title={t("Onboarding checklists", "قوائم تهيئة العملاء")}
      subtitle={t("The steps your team gets when a deal is won or an invoice is paid. Each step becomes a task for the right person.", "الخطوات التي يحصل عليها فريقك عند الفوز بصفقة أو دفع فاتورة. كل خطوة تصبح مهمة للشخص المناسب.")} />
  );

  if (edit) {
    return (
      <div className="space-y-5 pb-12 max-w-4xl mx-auto">
        {header}
        <Editor form={edit.form} isNew={!edit.id} t={t} pair={pair} isAr={isAr} problem={problem} busy={busy === "save"}
          onChange={(form) => { setEdit({ ...edit, form }); setProblem(null); }} onSave={() => void save()} onCancel={() => { setEdit(null); setProblem(null); }} />
      </div>
    );
  }

  const rows = list.data ?? [];
  return (
    <div className="space-y-5 pb-12 max-w-4xl mx-auto">
      {header}
      {!canEdit && <p className={`${tile} text-[11px] text-white/60`}>{t("Only the business owner or a manager can change these checklists.", "صاحب النشاط أو المدير فقط يمكنه تعديل هذه القوائم.")}</p>}
      {canEdit && (
        <div className="flex flex-wrap justify-end gap-2">
          <button className={btnGhost} disabled={busy === "seed"} onClick={() => void seed()} data-testid="templates-seed"><Sparkles className="w-3.5 h-3.5" />{t("Add suggested checklists", "أضف القوائم المقترحة")}</button>
          <button className={btnPrimary} onClick={() => setEdit({ id: null, form: emptyTemplate() })} data-testid="templates-new"><Plus className="w-3.5 h-3.5" />{t("New checklist", "قائمة جديدة")}</button>
        </div>
      )}
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : !list.data ? <Loading /> : rows.length === 0 ? (
        <section className={card}>
          <Empty icon={<ListChecks className="w-5 h-5" />} title={t("No checklists yet", "لا توجد قوائم بعد")}
            hint={t("Add the suggested checklists for your business type, or make your own.", "أضف القوائم المقترحة لنوع نشاطك، أو أنشئ قائمتك.")} />
        </section>
      ) : (
        <ul className="space-y-3" data-testid="templates-list">
          {rows.map((row) => (
            <li key={row.id} className={`${card} space-y-3`}>
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white truncate" dir="auto">{row.name}</h3>
                  <p className="text-[11px] text-white/55 mt-0.5">{pair(TRIGGER_LABEL[row.trigger])} · {t(`${row.items.length} step${row.items.length === 1 ? "" : "s"}`, `${row.items.length} خطوة`)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {canEdit ? (
                    <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 accent-cyan-500" checked={row.active} disabled={busy === row.id} onChange={() => void toggle(row)}
                        aria-label={t(`Turn "${row.name}" on or off`, `تشغيل أو إيقاف "${row.name}"`)} />
                      {row.active ? <Badge tone="green">{t("On", "مفعّلة")}</Badge> : <Badge>{t("Off", "متوقفة")}</Badge>}
                    </label>
                  ) : row.active ? <Badge tone="green">{t("On", "مفعّلة")}</Badge> : <Badge>{t("Off", "متوقفة")}</Badge>}
                  {canEdit && <button className={btnGhost} aria-label={t("Edit", "تعديل")} onClick={() => setEdit({ id: row.id, form: formFrom(row) })}><Pencil className="w-3.5 h-3.5" /></button>}
                  {canEdit && <button className={btnDanger} aria-label={t("Delete", "حذف")} disabled={busy === row.id} onClick={() => void remove(row)}><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
              </div>
              <ol className="space-y-1">
                {row.items.slice(0, 6).map((s, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="text-white/80 truncate" dir="auto">{i + 1}. {s.title}</span>
                    <span className="text-white/40 shrink-0">
                      {s.role ? (ROLE_LABEL[s.role]?.[isAr ? "ar" : "en"] ?? s.role) : s.job_title || t("Anyone", "أي شخص")} · {s.due_days === 0 ? t("same day", "نفس اليوم") : t(`day ${s.due_days}`, `اليوم ${s.due_days}`)}
                    </span>
                  </li>
                ))}
                {row.items.length > 6 && <li className="text-[11px] text-white/40">{t(`+${row.items.length - 6} more`, `+${row.items.length - 6} أخرى`)}</li>}
              </ol>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Editor: React.FC<{
  form: TemplateForm; isNew: boolean; isAr: boolean; problem: string | null; busy: boolean;
  t: (en: string, ar: string) => string; pair: (p: [string, string]) => string;
  onChange: (f: TemplateForm) => void; onSave: () => void; onCancel: () => void;
}> = ({ form, isNew, isAr, problem, busy, t, pair, onChange, onSave, onCancel }) => {
  const setStep = (i: number, p: Partial<StepForm>) => onChange({ ...form, items: form.items.map((s, k) => (k === i ? { ...s, ...p } : s)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= form.items.length) return;
    const items = [...form.items]; [items[i], items[j]] = [items[j], items[i]]; onChange({ ...form, items });
  };
  return (
    <section className={`${card} space-y-4`} data-testid="template-editor">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-black text-white">{isNew ? t("New checklist", "قائمة جديدة") : t("Edit checklist", "تعديل القائمة")}</h3>
        <button className={btnGhost} onClick={onCancel}><ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />{t("Back", "رجوع")}</button>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <Field label={t("Name", "الاسم")}>
            <input className={input} dir="auto" maxLength={LIMITS.name} value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} placeholder={t("e.g. New client onboarding", "مثال: تهيئة عميل جديد")} />
          </Field>
        </div>
        <Field label={t("Runs", "يعمل")}>
          <SelectField className={input} value={form.trigger} onChange={(e) => onChange({ ...form, trigger: e.target.value as TemplateForm["trigger"] })}>
            {TEMPLATE_TRIGGERS.map((x) => <option key={x} value={x}>{pair(TRIGGER_LABEL[x])}</option>)}
          </SelectField>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer w-fit">
        <input type="checkbox" className="w-4 h-4 accent-cyan-500" checked={form.active} onChange={(e) => onChange({ ...form, active: e.target.checked })} />
        {t("Turned on", "مفعّلة")}
      </label>

      <ol className="space-y-3">
        {form.items.map((s, i) => (
          <li key={i} className={`${tile} space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-white/60">{t(`Step ${i + 1}`, `الخطوة ${i + 1}`)}</span>
              <div className="flex gap-1">
                <button className={btnGhost} disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("Move up", "تحريك لأعلى")}>↑</button>
                <button className={btnGhost} disabled={i === form.items.length - 1} onClick={() => move(i, 1)} aria-label={t("Move down", "تحريك لأسفل")}>↓</button>
                <button className={btnGhost} disabled={form.items.length === 1} onClick={() => onChange({ ...form, items: form.items.filter((_, k) => k !== i) })} aria-label={t("Remove step", "حذف الخطوة")}><X className="w-3.5 h-3.5" /></button>
              </div>
            </div>
            <Field label={t("Task title", "عنوان المهمة")}>
              <input className={input} dir="auto" maxLength={LIMITS.title} value={s.title} onChange={(e) => setStep(i, { title: e.target.value })} />
            </Field>
            <div className="grid sm:grid-cols-4 gap-3">
              <Field label={t("Who (role)", "مَن (الدور)")}>
                <SelectField className={input} value={s.role} onChange={(e) => setStep(i, { role: e.target.value })}>
                  <option value="">{t("Anyone", "أي شخص")}</option>
                  {TEMPLATE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]?.[isAr ? "ar" : "en"] ?? r}</option>)}
                </SelectField>
              </Field>
              <Field label={t("Job title (optional)", "المسمى (اختياري)")} hint={t("Matched to your team first", "يُطابق مع فريقك أولًا")}>
                <input className={input} dir="auto" maxLength={LIMITS.jobTitle} value={s.jobTitle} onChange={(e) => setStep(i, { jobTitle: e.target.value })} placeholder={t("Designer", "مصمم")} />
              </Field>
              <Field label={t("Due after (days)", "الاستحقاق بعد (أيام)")}>
                <input className={input} type="number" min={0} max={LIMITS.dueDays} step={1} dir="ltr" value={s.dueDays} onChange={(e) => setStep(i, { dueDays: e.target.value })} />
              </Field>
              <Field label={t("Priority", "الأولوية")}>
                <SelectField className={input} value={s.priority} onChange={(e) => setStep(i, { priority: e.target.value as StepForm["priority"] })}>
                  {TEMPLATE_PRIORITIES.map((p) => <option key={p} value={p}>{pair(PRIORITY_LABEL[p])}</option>)}
                </SelectField>
              </Field>
            </div>
            <Field label={t("Details (optional)", "التفاصيل (اختياري)")}>
              <textarea className={`${input} resize-none`} rows={2} dir="auto" maxLength={LIMITS.description} value={s.description} onChange={(e) => setStep(i, { description: e.target.value })} />
            </Field>
            <Field label={t("Only when (optional)", "فقط عندما (اختياري)")} hint={t("A condition key such as wants_social_setup. Leave empty to always create this step.", "مفتاح شرط مثل wants_social_setup. اتركه فارغًا لإنشاء الخطوة دائمًا.")}>
              <input className={input} dir="ltr" maxLength={LIMITS.condition} value={s.condition} onChange={(e) => setStep(i, { condition: e.target.value.trim().toLowerCase() })} placeholder="wants_social_setup" />
            </Field>
          </li>
        ))}
      </ol>
      <button className={btnGhost} disabled={form.items.length >= LIMITS.steps} onClick={() => onChange({ ...form, items: [...form.items, emptyStep()] })}><Plus className="w-3.5 h-3.5" />{t("Add a step", "أضف خطوة")}</button>

      {problem && <p role="alert" className="text-xs text-rose-400" dir="auto">{problem}</p>}
      <div className="flex justify-end gap-2">
        <button className={btnGhost} onClick={onCancel}>{t("Cancel", "إلغاء")}</button>
        <button className={btnPrimary} disabled={busy} onClick={onSave} data-testid="template-save"><Save className="w-3.5 h-3.5" />{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save", "حفظ")}</button>
      </div>
    </section>
  );
};
