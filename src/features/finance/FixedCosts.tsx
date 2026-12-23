import React, { useMemo, useState } from "react";
import { CalendarClock, Check, Pause, Pencil, Play, Plus, Trash2, Undo2, Users } from "lucide-react";
import { AR_CATEGORY } from "../../components/expenses/ExpenseFormModal";
import { DateField, MonthField } from "../../components/ui/date-field";
import { SelectField } from "../../components/ui/select-field";
import { SUGGESTED_EXPENSE_CATEGORIES } from "../../types";
import { useCrm } from "../../os/crm/shared";
import { Badge, btnDanger, btnGhost, btnPrimary, cairoToday, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { CostFrequency, financeApi, PayrollLine, RegularCost } from "./financeApi";

/**
 * What a business pays every month whatever it sells: rent and bills that
 * Raqimo records on their day, and salaries. Both become ordinary expenses, so
 * profit is right without anyone typing the same thing twice.
 */

const EVERY: Record<CostFrequency, [string, string]> = {
  weekly: ["Every week", "كل أسبوع"], monthly: ["Every month", "كل شهر"], quarterly: ["Every 3 months", "كل 3 أشهر"], yearly: ["Every year", "كل سنة"],
};
const iconBtn = "grid size-9 place-items-center rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer";

const CostForm: React.FC<{ initial: RegularCost | null; onClose: () => void; onSaved: () => void }> = ({ initial, onClose, onSaved }) => {
  const { t, isAr, currency, fail, pushToast } = useCrm();
  const started = (initial?.occurrences ?? 0) > 0;
  const [f, setF] = useState({
    name: initial?.name ?? "", category: initial?.category ?? "Rent", amount: initial ? String(initial.amount) : "", frequency: initial?.frequency ?? ("monthly" as CostFrequency),
    startDate: initial?.start_date ?? cairoToday(), remindDays: String(initial?.remind_days ?? 3),
  });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.name.trim() || !(Number(f.amount) > 0)) return pushToast(t("Add a name and an amount above 0.", "اكتب الاسم ومبلغًا أكبر من صفر."), "error");
    setBusy(true);
    try {
      const body = { name: f.name.trim(), category: f.category, amount: Number(f.amount), remindDays: Number(f.remindDays) };
      if (initial) await financeApi.editCost(initial.id, started ? body : { ...body, frequency: f.frequency, startDate: f.startDate });
      else await financeApi.addCost({ ...body, frequency: f.frequency, startDate: f.startDate });
      pushToast(t("Saved. Raqimo records it from now on.", "تم الحفظ. سيسجله رقيمو من الآن."), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t("Edit regular cost", "تعديل تكلفة ثابتة") : t("Add a regular cost", "إضافة تكلفة ثابتة")} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("What is it? *", "ما هي؟ *")}><input autoFocus className={input} maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t("Warehouse rent", "إيجار المخزن")} /></Field>
        <Field label={t(`Amount (${currency}) *`, `المبلغ (${currency}) *`)} hint={started ? t("A new amount applies from the next payment.", "المبلغ الجديد يبدأ من الدفعة القادمة.") : undefined}>
          <input className={input} type="number" min={0} step="0.01" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        </Field>
        <Field label={t("Category", "التصنيف")}><SelectField className={input} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
          {[...new Set([...SUGGESTED_EXPENSE_CATEGORIES.filter((c) => c !== "Salaries"), f.category])].map((c) => <option key={c} value={c}>{isAr ? AR_CATEGORY[c] ?? c : c}</option>)}
        </SelectField></Field>
        <Field label={t("Remind me", "ذكّرني")}><SelectField className={input} value={f.remindDays} onChange={(e) => setF({ ...f, remindDays: e.target.value })}>
          <option value="0">{t("No reminder", "بدون تذكير")}</option><option value="1">{t("1 day before", "قبلها بيوم")}</option><option value="3">{t("3 days before", "قبلها بـ3 أيام")}</option><option value="7">{t("7 days before", "قبلها بأسبوع")}</option>
        </SelectField></Field>
        {!started && <>
          <Field label={t("How often", "كل متى")}><SelectField className={input} value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as CostFrequency })}>
            {(Object.keys(EVERY) as CostFrequency[]).map((k) => <option key={k} value={k}>{t(...EVERY[k])}</option>)}
          </SelectField></Field>
          <Field label={t("First payment", "أول دفعة")} hint={t("Pick a past date and the payments since then are added too.", "اختر تاريخًا سابقًا لإضافة الدفعات منذ ذلك الوقت.")}>
            <DateField className={input} required value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
          </Field>
        </>}
      </div>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="size-3.5" />{t("Save", "حفظ")}</button></div>
    </Modal>
  );
};

const Costs: React.FC<{ canWrite: boolean; onChanged: () => void }> = ({ canWrite, onChanged }) => {
  const { t, isAr, money, fail, pushToast } = useCrm();
  const list = useLoad(() => financeApi.costs(), []);
  const [form, setForm] = useState<RegularCost | "new" | null>(null);
  const [removing, setRemoving] = useState<RegularCost | null>(null);
  const changed = () => { void list.reload(); onChanged(); };
  const run = async (job: () => Promise<unknown>, said: string) => { try { await job(); pushToast(said, "success"); changed(); } catch (e) { fail(e); } };
  const rows = list.data?.items ?? [];
  return (
    <section className={`${card} rq-card min-w-0 space-y-3`}>
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="flex items-center gap-2 text-sm font-black text-white"><CalendarClock className="size-4 text-cyan-400" />{t("Regular costs", "التكاليف الثابتة")}</h2>
          <p className="text-[11px] text-white/50">{rows.length > 0 && list.data ? t(`About ${money(list.data.monthlyTotal)} a month`, `حوالي ${money(list.data.monthlyTotal)} شهريًا`) : t("Rent, electricity, subscriptions", "الإيجار والكهرباء والاشتراكات")}</p></div>
        {canWrite && rows.length > 0 && <button className={btnGhost} onClick={() => setForm("new")}><Plus className="size-3.5" />{t("Add", "إضافة")}</button>}
      </div>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
        <Empty title={t("Set your rent once", "سجّل الإيجار مرة واحدة")} hint={t("Raqimo adds it to your expenses on its day and reminds you before.", "يضيفه رقيمو لمصروفاتك في موعده ويذكّرك قبله.")}
          action={canWrite ? <button className={btnPrimary} onClick={() => setForm("new")}><Plus className="size-3.5" />{t("Add a regular cost", "إضافة تكلفة ثابتة")}</button> : undefined} />
      ) : (
        <ul className="divide-y divide-white/5">{rows.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1"><p className="break-words text-sm font-bold text-white">{c.name}</p>
              <p className="text-[11px] text-white/50">{t(...EVERY[c.frequency])} · {c.status === "active" ? t(`next ${fmtDate(c.next_run_date, isAr)}`, `القادم ${fmtDate(c.next_run_date, isAr)}`) : c.status === "paused" ? <Badge tone="amber">{t("Paused", "متوقف")}</Badge> : <Badge>{t("Ended", "انتهى")}</Badge>}</p></div>
            <b className="shrink-0 text-sm tabular-nums text-white">{money(Number(c.amount))}</b>
            {canWrite && <span className="flex shrink-0 gap-1">
              {c.status !== "ended" && <button className={iconBtn} title={c.status === "active" ? t("Pause", "إيقاف مؤقت") : t("Resume", "استئناف")} aria-label={`${c.status === "active" ? t("Pause", "إيقاف مؤقت") : t("Resume", "استئناف")}: ${c.name}`}
                onClick={() => run(() => financeApi.editCost(c.id, { status: c.status === "active" ? "paused" : "active" }), c.status === "active" ? t("Paused. Nothing is recorded until you resume.", "تم الإيقاف. لن يُسجَّل شيء حتى تستأنف.") : t("Resumed.", "تم الاستئناف."))}>{c.status === "active" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}</button>}
              {c.status !== "ended" && <button className={iconBtn} title={t("Edit", "تعديل")} aria-label={`${t("Edit", "تعديل")}: ${c.name}`} onClick={() => setForm(c)}><Pencil className="size-3.5" /></button>}
              <button className={`${iconBtn} hover:text-rose-400`} title={t("Delete", "حذف")} aria-label={`${t("Delete", "حذف")}: ${c.name}`} onClick={() => setRemoving(c)}><Trash2 className="size-3.5" /></button>
            </span>}
          </li>
        ))}</ul>
      )}
      {form && <CostForm initial={form === "new" ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); changed(); }} />}
      {removing && <Modal title={t(`Delete ${removing.name}?`, `حذف ${removing.name}؟`)} onClose={() => setRemoving(null)}>
        <p className="text-xs text-white/65">{t("It stops from now on. What was already recorded stays in your expenses.", "سيتوقف من الآن. ما سُجّل من قبل يبقى في مصروفاتك.")}</p>
        <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setRemoving(null)}>{t("Keep", "إبقاء")}</button><button className={btnDanger} onClick={() => { const c = removing; setRemoving(null); void run(() => financeApi.removeCost(c.id), t("Deleted.", "تم الحذف.")); }}>{t("Delete", "حذف")}</button></div>
      </Modal>}
    </section>
  );
};

/** What each person gets this month: gross minus deductions, never below zero. */
export const netOf = (gross: string | number, deductions: string | number) => Math.max(0, Math.round((Number(gross || 0) - Number(deductions || 0)) * 100) / 100);

const PayForm: React.FC<{ month: string; people: PayrollLine[]; onClose: () => void; onSaved: () => void }> = ({ month, people, onClose, onSaved }) => {
  const { t, money, fail, pushToast } = useCrm();
  const [paidAt, setPaidAt] = useState(cairoToday());
  const [rows, setRows] = useState(() => people.map((p) => ({ id: p.employeeId, name: p.fullName, job: p.jobTitle, gross: String(p.gross ?? p.baseSalary ?? ""), deductions: String(p.deductions ?? 0) })));
  const [busy, setBusy] = useState(false);
  const total = rows.reduce((s, r) => s + netOf(r.gross, r.deductions), 0);
  const patch = (id: string, k: "gross" | "deductions", v: string) => setRows(rows.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  const save = async () => {
    const lines = rows.filter((r) => Number(r.gross) > 0).map((r) => ({ employeeId: r.id, gross: Number(r.gross), deductions: Number(r.deductions || 0) }));
    if (!lines.length) return pushToast(t("Type at least one salary.", "اكتب راتبًا واحدًا على الأقل."), "error");
    if (lines.some((l) => l.deductions > l.gross)) return pushToast(t("Deductions can't be more than the salary.", "الخصومات لا يمكن أن تزيد عن الراتب."), "error");
    setBusy(true);
    try { const r = await financeApi.payMonth({ month, paidAt, lines }); pushToast(t(`${r.people} salaries recorded: ${money(r.total)}.`, `تم تسجيل ${r.people} راتب: ${money(r.total)}.`), "success"); onSaved(); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal wide title={t("Record salaries as paid", "تسجيل الرواتب كمدفوعة")} onClose={onClose}>
      <p className="text-xs text-white/60">{t("Raqimo doesn't move money. Pay your team as usual, then record it here. Your expenses show one total, not each person's salary.", "رقيمو لا يحوّل أموالًا. ادفع لفريقك كالمعتاد ثم سجّل هنا. يظهر في المصروفات إجمالي واحد وليس راتب كل شخص.")}</p>
      <Field label={t("Paid on", "تاريخ الدفع")}><DateField className={input} required max={cairoToday()} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} /></Field>
      <div className="max-h-[45vh] space-y-2 overflow-y-auto pe-1">
        <div className="grid grid-cols-[1fr_6rem_6rem] gap-2 text-[11px] font-bold text-white/50"><span>{t("Name", "الاسم")}</span><span>{t("Salary", "الراتب")}</span><span>{t("Deductions", "الخصومات")}</span></div>
        {rows.map((r) => <div key={r.id} className="grid grid-cols-[1fr_6rem_6rem] items-center gap-2">
          <span className="min-w-0"><b className="block truncate text-xs text-white">{r.name}</b><span className="block truncate text-[11px] text-white/50">{r.job}</span></span>
          <input className={input} type="number" min={0} step="0.01" value={r.gross} onChange={(e) => patch(r.id, "gross", e.target.value)} aria-label={`${t("Salary", "الراتب")}: ${r.name}`} />
          <input className={input} type="number" min={0} step="0.01" value={r.deductions} onChange={(e) => patch(r.id, "deductions", e.target.value)} aria-label={`${t("Deductions", "الخصومات")}: ${r.name}`} />
        </div>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="whitespace-nowrap text-xs text-white/60">{t("Total", "الإجمالي")} <b className="text-base text-white tabular-nums">{money(total)}</b></span>
        <span className="flex gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="size-3.5" />{t("Record as paid", "تسجيل كمدفوع")}</button></span></div>
    </Modal>
  );
};

const Salaries: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const { t, isAr, money, fail, pushToast } = useCrm();
  const [month, setMonth] = useState(cairoToday().slice(0, 7));
  const list = useLoad(() => financeApi.payroll(month), [month]);
  const [paying, setPaying] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const people = list.data ?? [];
  const paid = people.filter((p) => p.paidAt), due = people.filter((p) => !p.paidAt);
  const sum = useMemo(() => ({ paid: paid.reduce((s, p) => s + Number(p.net ?? 0), 0), due: due.reduce((s, p) => s + Number(p.net ?? p.baseSalary ?? 0), 0) }), [list.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = () => { void list.reload(); onChanged(); };
  const countOf = (n: number) => (isAr ? `${n.toLocaleString("ar-EG")} موظف` : `${n} ${n === 1 ? "person" : "people"}`);
  return (
    <section className={`${card} rq-card min-w-0 space-y-3`}>
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="flex items-center gap-2 text-sm font-black text-white"><Users className="size-4 text-cyan-400" />{t("Salaries", "الرواتب")}</h2><p className="text-[11px] text-white/50">{t("Only owners and managers see this", "يراه صاحب النشاط والمديرون فقط")}</p></div>
        <MonthField className={`${input} w-auto`} value={month} max={cairoToday()} onChange={(e) => setMonth(e.target.value)} />
      </div>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : list.loading && !list.data ? <Loading /> : people.length === 0 ? (
        <Empty title={t("No employees yet", "لا يوجد موظفون بعد")} hint={t("Add your team in Employees with their salary, then record each month here.", "أضف فريقك من صفحة الموظفين مع رواتبهم، ثم سجّل كل شهر هنا.")} />
      ) : <>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/5 p-3"><p className="text-[11px] text-white/55">{t("Paid", "مدفوع")}</p><p className="text-lg font-black tabular-nums text-emerald-400">{money(sum.paid)}</p><p className="text-[11px] text-white/50">{countOf(paid.length)}</p></div>
          <div className="rounded-2xl bg-white/5 p-3"><p className="text-[11px] text-white/55">{t("Still to pay", "متبقٍ")}</p><p className={`text-lg font-black tabular-nums ${due.length ? "text-amber-400" : "text-white"}`}>{money(sum.due)}</p><p className="text-[11px] text-white/50">{countOf(due.length)}</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {due.length > 0 && <button className={btnPrimary} onClick={() => setPaying(true)}><Check className="size-3.5" />{t("Record salaries as paid", "تسجيل الرواتب كمدفوعة")}</button>}
          {due.length === 0 && <Badge tone="green">{t("Everyone is paid", "تم الدفع للجميع")}</Badge>}
          {paid.length > 0 && <button className={btnGhost} onClick={() => setUndoing(true)}><Undo2 className="size-3.5" />{t("Undo this month", "تراجع عن هذا الشهر")}</button>}
        </div>
        {due.some((p) => p.baseSalary == null) && <p className="text-[11px] text-amber-400">{t(`${due.filter((p) => p.baseSalary == null).length} people have no salary on file. Add it in Employees.`, `${due.filter((p) => p.baseSalary == null).length} موظف بدون راتب مسجل. أضفه من صفحة الموظفين.`)}</p>}
      </>}
      {paying && <PayForm key={month} month={month} people={due} onClose={() => setPaying(false)} onSaved={() => { setPaying(false); changed(); }} />}
      {undoing && <Modal title={t("Undo this month's salaries?", "التراجع عن رواتب هذا الشهر؟")} onClose={() => setUndoing(false)}>
        <p className="text-xs text-white/65">{t(`${paid.length} payslips for ${new Date(`${month}-01T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })} and their expense (${money(sum.paid)}) will be removed.`, `سيُحذف ${paid.length} قسيمة راتب لشهر ${new Date(`${month}-01T12:00:00`).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { month: "long", year: "numeric" })} ومصروفها (${money(sum.paid)}).`)}</p>
        <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setUndoing(false)}>{t("Keep", "إبقاء")}</button><button className={btnDanger} onClick={async () => { setUndoing(false); try { await financeApi.undoMonth(month); pushToast(t("Undone.", "تم التراجع."), "success"); changed(); } catch (e) { fail(e); } }}>{t("Undo", "تراجع")}</button></div>
      </Modal>}
    </section>
  );
};

/** `onChanged`: the expense list and totals need reloading. */
export const FixedCosts: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const { role } = useCrm();
  const manager = role === "owner" || role === "admin";
  if (!role || !["owner", "admin", "accountant", "viewer"].includes(role)) return null;
  return <div className={`grid gap-4 ${manager ? "lg:grid-cols-2" : ""}`}><Costs canWrite={role !== "viewer"} onChanged={onChanged} />{manager && <Salaries onChanged={onChanged} />}</div>;
};
