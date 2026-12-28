import React, { useMemo, useState } from "react";
import { Plus, Trash2, Undo2 } from "lucide-react";
import { DateField } from "../../components/ui/date-field";
import { Select, useCrm } from "../../os/crm/shared";
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { accountsApi, entryProblem, SOURCE, type Account, type Books, type Entry } from "./model";

export const Journal: React.FC<{ books: Books; period: { from: string; to: string }; onChange: () => void }> = ({ books, period, onChange }) => {
  const { t, isAr, money } = useCrm(); const [page, setPage] = useState(0); const [adding, setAdding] = useState(false); const [undo, setUndo] = useState<Entry | null>(null);
  const key = `${period.from}|${period.to}`; const [seen, setSeen] = useState(key); if (seen !== key) { setSeen(key); setPage(0); }
  const list = useLoad(() => accountsApi.journal(period.from, period.to, page * 30), [period.from, period.to, page]); const accounts = useLoad(accountsApi.accounts, []);
  const name = useMemo(() => new Map((accounts.data ?? []).map((a) => [a.code, isAr ? a.name_ar : a.name])), [accounts.data, isAr]);
  const done = () => { setAdding(false); setUndo(null); void list.reload(); onChange(); };
  const total = list.data?.total ?? 0;
  return <section className={`${card} space-y-4`}>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-xl text-xs text-white/60">{t("Entries are never edited. To correct one, change the invoice or expense it came from. Entries written by hand can be reversed.", "القيود لا تُعدّل. لتصحيح قيد، عدّل الفاتورة أو المصروف الذي جاء منه. والقيود اليدوية يمكن عكسها.")}</p>
      <button type="button" className={`${btnGhost} min-h-11`} disabled={!accounts.data} onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden="true" />{t("Write an entry", "اكتب قيدًا")}</button></div>
    {!list.data ? (list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : list.data.data.length === 0 ? <Empty title={t("No entries in this period", "لا توجد قيود في هذه الفترة")} /> :
      <ol className="divide-y divide-white/5">{list.data.data.map((e) => <li key={e.id} className="py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs"><b className="tabular-nums text-white/60">#{t(String(e.entry_no), String(e.entry_no))}</b><b className="min-w-0 text-white" dir="auto">{e.memo}</b><Badge tone={e.kind === "reversal" ? "amber" : "grey"}>{e.kind === "reversal" ? t("Reversal", "عكس") : (SOURCE[e.source] ? (isAr ? SOURCE[e.source].ar : SOURCE[e.source].en) : e.source)}</Badge>
          <span className="ms-auto text-[11px] text-white/60">{fmtDate(e.entry_date, isAr)}{e.by_name ? ` · ${e.by_name}` : ""}</span>
          {e.source === "manual" && e.kind === "normal" && <button type="button" className="grid size-11 cursor-pointer place-items-center rounded-xl text-white/60 hover:text-white" aria-label={t(`Reverse entry ${e.entry_no}`, `اعكس القيد ${e.entry_no}`)} onClick={() => setUndo(e)}><Undo2 className="size-4" /></button>}</div>
        <ul className="mt-2 space-y-1">{e.lines.map((l, i) => <li key={i} className={`flex justify-between gap-3 text-xs text-white/75 ${Number(l.credit) > 0 ? "ps-6" : ""}`}><span>{name.get(l.code) ?? l.code} <span className="text-[11px] text-white/60">{Number(l.debit) > 0 ? t("debit", "مدين") : t("credit", "دائن")}</span></span><bdi className="shrink-0 tabular-nums">{money(Number(l.debit) || Number(l.credit))}</bdi></li>)}</ul></li>)}</ol>}
    {total > 30 && <div className="flex items-center justify-between text-xs text-white/60"><button type="button" className={`${btnGhost} min-h-11`} disabled={page === 0} onClick={() => setPage(page - 1)}>{t("Newer", "الأحدث")}</button><span>{t(`${page * 30 + 1}–${Math.min(total, page * 30 + 30)} of ${total}`, `${page * 30 + 1}–${Math.min(total, page * 30 + 30)} من ${total}`)}</span><button type="button" className={`${btnGhost} min-h-11`} disabled={(page + 1) * 30 >= total} onClick={() => setPage(page + 1)}>{t("Older", "الأقدم")}</button></div>}
    {adding && <Write accounts={accounts.data ?? []} books={books} onClose={() => setAdding(false)} onDone={done} />}
    {undo && <Reverse entry={undo} books={books} onClose={() => setUndo(null)} onDone={done} />}
  </section>;
};

const blank = () => ({ code: "", debit: "", credit: "" });
const num = (v: string) => v.replace(/[^0-9.]/g, "");
const Write: React.FC<{ accounts: Account[]; books: Books; onClose: () => void; onDone: () => void }> = ({ accounts, books, onClose, onDone }) => {
  const { t, isAr, money, fail, pushToast } = useCrm(); const [key] = useState(() => crypto.randomUUID()); const [date, setDate] = useState(books.today!); const [memo, setMemo] = useState(""); const [lines, setLines] = useState([blank(), blank()]); const [busy, setBusy] = useState(false);
  const set = (i: number, p: Partial<ReturnType<typeof blank>>) => setLines((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const real = lines.map((l) => ({ code: l.code, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 })); const problem = entryProblem(real); const gap = real.reduce((s, l) => s + l.debit - l.credit, 0);
  const free = accounts.filter((a) => a.is_active && !["1100", "1200", "1210"].includes(a.code));
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await accountsApi.post({ key, date, memo: memo.trim(), lines: real.filter((l) => l.code).map((l) => (l.debit ? { code: l.code, debit: l.debit } : { code: l.code, credit: l.credit })) }); pushToast(t("Entry saved.", "تم حفظ القيد.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={t("Write an entry", "اكتب قيدًا")} onClose={onClose} wide><form className="space-y-4" onSubmit={save}>
    <div className="grid gap-3 sm:grid-cols-[1fr_12rem]"><Field label={t("What is it for", "سبب القيد")}><input className={`${input} min-h-11`} required minLength={3} maxLength={200} value={memo} onChange={(e) => setMemo(e.target.value)} placeholder={t("e.g. Money I put into the business", "مثال: مبلغ أضفته لرأس المال")} /></Field>
      <Field label={t("Date", "التاريخ")}><DateField className={`${input} min-h-11`} min={books.start} max={books.today} value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
    <ul className="space-y-2">{lines.map((l, i) => <li key={i} className="grid grid-cols-[1fr_1fr_2.75rem] gap-2 sm:grid-cols-[1.6fr_1fr_1fr_2.75rem]">
      <div className="col-span-3 sm:col-span-1"><Select className="min-h-11" aria-label={t(`Account ${i + 1}`, `الحساب ${i + 1}`)} value={l.code} onChange={(e) => set(i, { code: e.target.value })}><option value="">{t("Choose an account", "اختر حسابًا")}</option>{free.map((a) => <option key={a.code} value={a.code}>{isAr ? a.name_ar : a.name}</option>)}</Select></div>
      <input className={`${input} min-h-11 tabular-nums`} inputMode="decimal" aria-label={t(`Debit ${i + 1}`, `مدين ${i + 1}`)} placeholder={t("Debit", "مدين")} value={l.debit} onChange={(e) => set(i, { debit: num(e.target.value), credit: "" })} />
      <input className={`${input} min-h-11 tabular-nums`} inputMode="decimal" aria-label={t(`Credit ${i + 1}`, `دائن ${i + 1}`)} placeholder={t("Credit", "دائن")} value={l.credit} onChange={(e) => set(i, { credit: num(e.target.value), debit: "" })} />
      <button type="button" className="grid size-11 cursor-pointer place-items-center rounded-xl text-white/60 hover:text-white disabled:opacity-30" disabled={lines.length <= 2} aria-label={t(`Remove line ${i + 1}`, `احذف السطر ${i + 1}`)} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 className="size-4" /></button></li>)}</ul>
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className={`${btnGhost} min-h-11`} onClick={() => setLines([...lines, blank()])}><Plus className="size-4" aria-hidden="true" />{t("Add a line", "أضف سطرًا")}</button>
      <span role="status" className={`text-xs font-bold ${problem === "unbalanced" ? "text-amber-300" : "text-white/60"}`}>{problem === "unbalanced" ? t(`Debit and credit differ by ${money(Math.abs(gap))}`, `الفرق بين المدين والدائن ${money(Math.abs(gap))}`) : problem === "lines" ? t("Each line needs an account and one amount.", "كل سطر يحتاج حسابًا ومبلغًا واحدًا.") : t("Debit equals credit.", "المدين يساوي الدائن.")}</span></div>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || !!problem || memo.trim().length < 3}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save entry", "احفظ القيد")}</button></form></Modal>;
};

const Reverse: React.FC<{ entry: Entry; books: Books; onClose: () => void; onDone: () => void }> = ({ entry, books, onClose, onDone }) => {
  const { t, fail, pushToast } = useCrm(); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await accountsApi.reverse(entry.id, books.today!, reason.trim()); pushToast(t("Entry reversed.", "تم عكس القيد.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={t("Reverse this entry", "اعكس هذا القيد")} onClose={onClose}><form className="space-y-4" onSubmit={go}><p className="text-sm text-white/75">{t("Raqimo writes the opposite entry with today's date. Both stay in the journal.", "سيكتب رقيمو القيد العكسي بتاريخ اليوم، ويبقى القيدان في الدفتر.")}</p>
    <Field label={t("Why", "السبب")}><input className={`${input} min-h-11`} autoFocus required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || reason.trim().length < 3}>{t("Reverse", "اعكس")}</button></form></Modal>;
};
