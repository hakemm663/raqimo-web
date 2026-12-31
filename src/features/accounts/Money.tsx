import React, { useState } from "react";
import { ArrowLeftRight, ChevronLeft, CircleCheck, FileSpreadsheet, FileUp, Link2, Pencil, Plus, ReceiptText, Undo2 } from "lucide-react";
import { DateField } from "@/src/components/ui/date-field";
import { SelectField } from "@/src/components/ui/select-field";
import { useApp } from "../../context/AppContext";
import { useCrm } from "../../os/crm/shared";
import { apiRequest } from "../../lib/api";
import { Badge, btnGhost, btnPrimary, card, ErrorBox, Field, fmtDate, input, Loading, Modal, tile, useLoad } from "../../os/hr/ui";
import { Chips } from "../../components/v2/ui";
import { readSheet, SheetError } from "../catalog/sheet";
import { type BankColumns, bankLines, guessColumns } from "./bankFile";
import { saveSheets } from "./exports";
import { type Books, ok, send } from "./model";
import { asOf, firstOpen, Remove } from "./Parties";
import { accountName, type BankRow, matchSheet, type MoneyAccount, moneySheet, reportsApi } from "./reports";

type Period = { from: string; to: string };
const num = (v: string) => v.replace(/[^0-9.]/g, "");
const KINDS = [["1020", "Bank", "بنك"], ["1030", "Wallet", "محفظة"], ["1010", "Cash box or petty cash", "خزنة أو عهدة"]] as const;

/** Every place money sits, its own statement, and matching it with the bank's paper. */
export const Money: React.FC<{ books: Books; period: Period; canWrite: boolean; onChange: () => void }> = ({ books, period, canWrite, onChange }) => {
  const { t, isAr, money } = useCrm(); const day = asOf(books, period.to); const list = useLoad(() => reportsApi.money(day), [day]); const [open, setOpen] = useState<MoneyAccount | null>(null); const [form, setForm] = useState<"add" | "move" | MoneyAccount | null>(null);
  const done = () => { setForm(null); void list.reload(); onChange(); };
  if (open) return <Account account={open} period={{ from: period.from, to: day }} books={books} canWrite={canWrite} onBack={() => { setOpen(null); void list.reload(); }} onChange={onChange} />;
  const rows = (list.data ?? []).filter((a) => a.isActive || Number(a.balance)); const real = rows.filter((a) => a.id && a.isActive);
  return <section className="space-y-4">
    {canWrite && <div className="flex flex-wrap gap-2"><button type="button" className={`${btnPrimary} min-h-11`} onClick={() => setForm("add")}><Plus className="size-4" aria-hidden="true" />{t("Add an account", "أضف حسابًا")}</button>{real.length > 1 && <button type="button" className={`${btnGhost} min-h-11`} onClick={() => setForm("move")}><ArrowLeftRight className="size-4" aria-hidden="true" />{t("Move money between accounts", "حوّل بين الحسابات")}</button>}</div>}
    {!list.data ? (list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>) :
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map((a) => <li key={a.id ?? a.code} className={`${card} !p-4 flex flex-col gap-3`}>
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><b className="block truncate text-sm text-white" dir="auto">{accountName(a, isAr)}</b><span className="text-[11px] text-white/60">{a.name ? (isAr ? a.kindName.ar : a.kindName.en) : ""}{a.bank ? ` · ${a.bank}` : ""}</span></div>
          {a.id && canWrite && <button type="button" className="-me-2 -mt-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-white/60 hover:text-white" aria-label={t(`Edit ${a.name}`, `تعديل ${a.name}`)} onClick={() => setForm(a)}><Pencil className="size-4" /></button>}</div>
        <p className={`text-xl font-black tabular-nums ${Number(a.balance) < 0 ? "text-rose-400" : "text-white"}`}><bdi>{money(Number(a.balance))}</bdi></p>
        {Number(a.balance) < 0 && a.code !== "1040" && <p className="text-xs text-amber-300">{t("Below zero: money was spent here that was never recorded coming in.", "أقل من صفر: مبلغ صُرف من هنا ولم يُسجّل دخوله.")}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2"><button type="button" className={`${btnGhost} min-h-11`} onClick={() => setOpen(a)}>{t("Statement", "كشف الحركة")}</button>{Number(a.waiting) > 0 && <Badge tone="amber">{t(`${a.waiting} bank lines to match`, `${a.waiting} سطر بنكي ينتظر المطابقة`)}</Badge>}{a.isMain && !!a.id && <Badge>{t("Main", "الأساسي")}</Badge>}{!a.isActive && <Badge>{t("Off", "متوقف")}</Badge>}</div></li>)}</ul>}
    {(form === "add" || (form && typeof form === "object")) && <AccountForm account={typeof form === "object" ? form : null} onClose={() => setForm(null)} onDone={done} />}
    {form === "move" && <Transfer list={real} books={books} onClose={() => setForm(null)} onDone={done} />}
  </section>;
};

const AccountForm: React.FC<{ account: MoneyAccount | null; onClose: () => void; onDone: () => void }> = ({ account, onClose, onDone }) => {
  const { t, isAr, fail, pushToast } = useCrm(); const [code, setCode] = useState(account?.code ?? "1020"); const [name, setName] = useState(account?.name ?? ""); const [bank, setBank] = useState(account?.bank ?? ""); const [digits, setDigits] = useState(account?.lastDigits ?? ""); const [active, setActive] = useState(account?.isActive ?? true); const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); const b = { name: name.trim(), ...(bank.trim() ? { bank: bank.trim() } : {}), ...(digits ? { lastDigits: digits } : {}) };
    try { if (account) await ok(apiRequest(`/accounting/money/${account.id}`, send("PATCH", { ...b, isActive: active }))); else await reportsApi.addMoney({ code, ...b }); pushToast(t("Saved.", "تم الحفظ.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={account ? t("Edit the account", "تعديل الحساب") : t("Add an account", "أضف حسابًا")} onClose={onClose}><form className="space-y-4" onSubmit={save}>
    {!account && <Field label={t("Kind", "النوع")} hint={t("The first account of a kind also gets everything recorded before it.", "أول حساب من كل نوع يأخذ أيضًا كل ما سُجّل قبله.")}><SelectField className={`${input} min-h-11`} value={code} onChange={(e) => setCode(e.target.value)}>{KINDS.map(([v, en, ar]) => <option key={v} value={v}>{isAr ? ar : en}</option>)}</SelectField></Field>}
    <Field label={t("Name", "الاسم")}><input className={`${input} min-h-11`} autoFocus required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Main bank account", "مثال: حساب البنك الأساسي")} /></Field>
    {code === "1020" && <Field label={t("Bank (optional)", "البنك (اختياري)")}><input className={`${input} min-h-11`} maxLength={80} value={bank} onChange={(e) => setBank(e.target.value)} /></Field>}
    {code !== "1010" && <Field label={t("Last 4 digits (optional)", "آخر ٤ أرقام (اختياري)")} hint={t("Never the whole number.", "لا تكتب الرقم كاملًا.")}><input className={`${input} min-h-11 tabular-nums`} dir="ltr" inputMode="numeric" maxLength={4} value={digits} onChange={(e) => setDigits(e.target.value.replace(/\D/g, ""))} /></Field>}
    {account && !account.isMain && <label className="flex min-h-11 items-center gap-2 text-xs text-white/80"><input type="checkbox" className="size-4" checked={active} onChange={(e) => setActive(e.target.checked)} />{t("In use", "مستخدم")}</label>}
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || name.trim().length < 2}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save", "حفظ")}</button></form></Modal>;
};

const Transfer: React.FC<{ list: MoneyAccount[]; books: Books; onClose: () => void; onDone: () => void }> = ({ list, books, onClose, onDone }) => {
  const { t, isAr, fail, pushToast } = useCrm(); const [key] = useState(() => crypto.randomUUID()); const [from, setFrom] = useState(list[0]?.id ?? ""); const [to, setTo] = useState(list[1]?.id ?? ""); const [amount, setAmount] = useState(""); const [date, setDate] = useState(books.today!); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await reportsApi.transfer({ key, fromId: from, toId: to, date, amount: Number(amount), ...(note.trim() ? { note: note.trim() } : {}) }); pushToast(t("Transfer recorded.", "تم تسجيل التحويل.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  const options = list.map((a) => <option key={a.id} value={a.id!}>{accountName(a, isAr)}</option>);
  return <Modal title={t("Move money between accounts", "حوّل بين الحسابات")} onClose={onClose}><form className="space-y-4" onSubmit={save}><p className="text-xs text-white/65">{t("This records a move you already made. Raqimo does not send money.", "هذا يسجّل تحويلًا قمت به بالفعل. رقيمو لا يحوّل الأموال.")}</p>
    <Field label={t("From", "من")}><SelectField className={`${input} min-h-11`} value={from} onChange={(e) => setFrom(e.target.value)}>{options}</SelectField></Field><Field label={t("To", "إلى")}><SelectField className={`${input} min-h-11`} value={to} onChange={(e) => setTo(e.target.value)}>{options}</SelectField></Field>
    <div className="grid grid-cols-2 gap-3"><Field label={t("Amount", "المبلغ")}><input className={`${input} min-h-11 tabular-nums`} inputMode="decimal" required value={amount} onChange={(e) => setAmount(num(e.target.value))} /></Field><Field label={t("Date", "التاريخ")}><DateField className={`${input} min-h-11`} min={firstOpen(books)} max={books.today} value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
    <Field label={t("Note (optional)", "ملاحظة (اختياري)")}><input className={`${input} min-h-11`} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    {from === to && <p role="alert" className="text-xs text-amber-300">{t("Choose two different accounts.", "اختر حسابين مختلفين.")}</p>}
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || from === to || !(Number(amount) > 0)}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Record the transfer", "سجّل التحويل")}</button></form></Modal>;
};

const Account: React.FC<{ account: MoneyAccount; period: Period; books: Books; canWrite: boolean; onBack: () => void; onChange: () => void }> = ({ account, period, books, canWrite, onBack, onChange }) => {
  const { t, isAr } = useCrm(); const [view, setView] = useState("moves"); const name = accountName(account, isAr);
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center gap-2"><button type="button" className={`${btnGhost} min-h-11`} onClick={onBack}><ChevronLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />{t("All accounts", "كل الحسابات")}</button><h2 className="min-w-0 truncate text-base font-black text-white" dir="auto">{name}</h2></div>
    {account.id ? <Chips value={view} onChange={setView} label={name} items={[{ id: "moves", label: t("Statement", "كشف الحركة") }, { id: "match", label: t("Match with the bank", "التسوية البنكية") }]} />
      : <p className={`${tile} text-xs text-white/65`}>{t("Add this account by name to match it with the bank.", "أضف هذا الحساب باسمه لتطابقه مع كشف البنك.")}</p>}
    {view === "match" && account.id ? <Matching id={account.id} code={account.code} name={name} period={period} books={books} canWrite={canWrite} onChange={onChange} /> : <Moves account={account} name={name} period={period} canWrite={canWrite} onChange={onChange} />}
  </section>;
};

const Moves: React.FC<{ account: MoneyAccount; name: string; period: Period; canWrite: boolean; onChange: () => void }> = ({ account, name, period, canWrite, onChange }) => {
  const { t, isAr, money, fail, pushToast } = useCrm(); const [sure, setSure] = useState<string | null>(null); const s = useLoad(() => reportsApi.moneyStatement(account, period.from, period.to), [account.id, account.code, period.from, period.to]); const d = s.data;
  const undo = async (id: string) => { try { await reportsApi.voidTransfer(id); pushToast(t("Transfer removed.", "تم حذف التحويل.")); setSure(null); void s.reload(); onChange(); } catch (e) { fail(e); } };
  if (!d) return s.error ? <ErrorBox message={s.error} onRetry={s.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>;
  return <div className={`${card} space-y-4`}>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{([[t("Opening balance", "رصيد أول المدة"), d.opening], [t("In", "وارد"), d.in], [t("Out", "منصرف"), d.out], [t("Closing balance", "رصيد آخر المدة"), d.closing]] as [string, number][]).map(([k, v]) => <div key={k} className={tile}><dt className="text-[11px] text-white/60">{k}</dt><dd className="mt-1 text-sm font-black tabular-nums text-white"><bdi>{money(Number(v))}</bdi></dd></div>)}</dl>
    <button type="button" className={`${btnGhost} min-h-11`} onClick={() => void saveSheets([moneySheet([{ name, s: d }], period, isAr)], `raqimo-account-${period.from}-${period.to}`).catch(fail)}><FileSpreadsheet className="size-4" aria-hidden="true" />Excel</button>
    {d.lines.length === 0 ? <p className="text-sm text-white/60">{t("No movements in this period.", "لا توجد حركات في هذه الفترة.")}</p> : <ul className="divide-y divide-white/5">{d.lines.map((l) => <li key={l.key} className="flex items-center justify-between gap-3 py-2.5 text-xs">
      <span className="min-w-0"><b className="block truncate text-white" dir="auto">{l.memo}</b><span className="text-[11px] text-white/60">{fmtDate(l.day, isAr)}{l.party ? <> · <bdi>{l.party}</bdi></> : ""}{l.matched ? ` · ${t("matched", "مطابق")}` : ""}</span></span>
      <span className="flex shrink-0 items-center gap-1 text-end tabular-nums"><span><b className={`block ${Number(l.out) ? "text-rose-400" : "text-emerald-400"}`}><bdi>{Number(l.out) ? "−" : "+"}{money(Number(l.out) || Number(l.in))}</bdi></b><span className="text-[11px] text-white/60">{t("Balance", "الرصيد")} <bdi>{money(Number(l.balance))}</bdi></span></span>{canWrite && l.source === "transfer" && <Remove t={t} sure={sure === l.sourceId} ask={() => setSure(l.sourceId)} go={() => void undo(l.sourceId)} />}</span></li>)}</ul>}
  </div>;
};

const PAID: Record<string, "cash" | "bank" | "wallet"> = { "1010": "cash", "1020": "bank", "1030": "wallet" };
const Matching: React.FC<{ id: string; code: string; name: string; period: Period; books: Books; canWrite: boolean; onChange: () => void }> = ({ id, code, name, period, books, canWrite, onChange }) => {
  const { t, isAr, money, fail, pushToast } = useCrm(); const app = useApp(); const m = useLoad(() => reportsApi.match(id, period.from, period.to), [id, period.from, period.to]); const [file, setFile] = useState(false); const [hand, setHand] = useState<BankRow | null>(null); const [cost, setCost] = useState<BankRow | null>(null); const [busy, setBusy] = useState(false); const [sure, setSure] = useState(false); const d = m.data;
  const act = async (go: () => Promise<unknown>, said: string) => { setBusy(true); try { await go(); pushToast(said); setHand(null); setCost(null); void m.reload(); onChange(); return true; } catch (e) { fail(e); return false; } finally { setBusy(false); } };
  /** A bank fee has no document in Raqimo: it becomes an expense paid from this account, and is matched at once. */
  const record = (r: BankRow, title: string) => act(async () => {
    const made = await app.addExpense({ title, amount: -r.amount, category: "Bank Charges", date: r.day, paidFrom: PAID[code] ?? "bank", moneyAccountId: id });
    if (!made.ok) throw new Error(made.error || t("The expense could not be saved.", "تعذّر حفظ المصروف."));
    await reportsApi.pair(id, period.from, period.to);
  }, t("Recorded as an expense.", "سُجّل كمصروف."));
  if (!d) return m.error ? <ErrorBox message={m.error} onRetry={m.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>;
  const row = (r: { day: string; memo: string; amount: number }, more?: React.ReactNode) => <><span className="min-w-0"><b className="block truncate text-white" dir="auto">{r.memo || t("No description", "بدون بيان")}</b><span className="text-[11px] text-white/60">{fmtDate(r.day, isAr)}</span></span><span className="flex shrink-0 items-center gap-1"><b className="tabular-nums text-white"><bdi>{r.amount < 0 ? "−" : "+"}{money(Math.abs(Number(r.amount)))}</bdi></b>{more}</span></>;
  const none = Number(d.bankLines) === 0;
  return <div className="space-y-4">
    <div className={`${card} space-y-4`}>
      <dl className="grid gap-3 sm:grid-cols-2"><div className={tile}><dt className="text-[11px] text-white/60">{t("Balance in Raqimo", "الرصيد في رقيمو")}</dt><dd className="mt-1 text-lg font-black tabular-nums text-white"><bdi>{money(Number(d.books))}</bdi></dd></div>
        {!none && <div className={tile}><dt className="text-[11px] text-white/60">{t("The bank should show", "المفروض يظهر في كشف البنك")}</dt><dd className="mt-1 text-lg font-black tabular-nums text-white"><bdi>{money(Number(d.bankShouldBe))}</bdi></dd></div>}</dl>
      <p className="text-xs text-white/65">{none ? t("Download the statement of this period from your bank as Excel or CSV, then add it here. Nothing is sent to the bank.", "نزّل كشف هذه الفترة من البنك بصيغة Excel أو CSV ثم أضفه هنا. لا يُرسل أي شيء للبنك.") : t("Compare the second number with the last balance on the bank's paper. If they differ, a line is missing.", "قارن الرقم الثاني بآخر رصيد في كشف البنك. لو اختلفا فهناك سطر ناقص.")}</p>
      <div className="flex flex-wrap gap-2">{canWrite && <button type="button" className={`${btnPrimary} min-h-11`} onClick={() => setFile(true)}><FileUp className="size-4" aria-hidden="true" />{t("Add the bank's file", "أضف ملف البنك")}</button>}
        {!none && <button type="button" className={`${btnGhost} min-h-11`} onClick={() => void saveSheets([matchSheet(name, d, isAr)], `raqimo-bank-matching-${period.from}-${period.to}`).catch(fail)}><FileSpreadsheet className="size-4" aria-hidden="true" />Excel</button>}
        {!none && canWrite && <button type="button" className={`${btnGhost} min-h-11`} disabled={busy} onClick={() => void act(() => reportsApi.pair(id, period.from, period.to), t("Checked again.", "تمت المراجعة مرة أخرى."))}><Link2 className="size-4" aria-hidden="true" />{t("Match again", "طابق مرة أخرى")}</button>}
        {d.lastImport && canWrite && <button type="button" className={`${btnGhost} min-h-11`} disabled={busy} onClick={() => (sure ? void act(() => reportsApi.undoImport(d.lastImport!), t("The last file was removed.", "تم حذف آخر ملف.")).then(() => setSure(false)) : setSure(true))}><Undo2 className="size-4" aria-hidden="true" />{sure ? t("Remove its lines?", "تأكيد حذف سطوره؟") : t("Remove the last file", "احذف آخر ملف")}</button>}</div>
    </div>
    {!none && <div className="grid gap-4 lg:grid-cols-2">
      <section className={`${card} space-y-2`}><h3 className="text-sm font-black text-white">{t("Only at the bank", "في البنك فقط")} ({d.onlyBank.length})</h3><p className="text-xs text-white/60">{t("Not written in Raqimo yet, or written with another amount.", "لم تُسجّل في رقيمو بعد، أو سُجّلت بمبلغ آخر.")}</p>
        <ul className="divide-y divide-white/5">{d.onlyBank.map((r) => <li key={r.id} className="space-y-2 py-2.5 text-xs"><span className="flex items-center justify-between gap-3">{row(r)}</span>{canWrite && <span className="flex flex-wrap gap-2"><button type="button" className={`${btnGhost} min-h-11`} onClick={() => setHand(r)}><Link2 className="size-4" aria-hidden="true" />{t("Choose its match", "اختر ما يقابله")}</button>{r.amount < 0 && PAID[code] && <button type="button" className={`${btnGhost} min-h-11`} onClick={() => setCost(r)}><ReceiptText className="size-4" aria-hidden="true" />{t("Record as a bank fee", "سجّله كرسوم بنكية")}</button>}</span>}</li>)}</ul>{d.onlyBank.length === 0 && <p className="flex items-center gap-2 text-xs text-emerald-400"><CircleCheck className="size-4" aria-hidden="true" />{t("Everything at the bank is in Raqimo.", "كل ما في البنك موجود في رقيمو.")}</p>}</section>
      <section className={`${card} space-y-2`}><h3 className="text-sm font-black text-white">{t("Only in Raqimo", "في رقيمو فقط")} ({d.onlyBooks.length})</h3><p className="text-xs text-white/60">{t("Not at the bank yet, or paid from another account.", "لم تصل للبنك بعد، أو دُفعت من حساب آخر.")}</p>
        <ul className="divide-y divide-white/5">{d.onlyBooks.map((r) => <li key={r.key} className="flex items-center justify-between gap-3 py-2.5 text-xs">{row(r)}</li>)}</ul>{d.onlyBooks.length === 0 && <p className="flex items-center gap-2 text-xs text-emerald-400"><CircleCheck className="size-4" aria-hidden="true" />{t("Everything in Raqimo reached the bank.", "كل ما في رقيمو وصل البنك.")}</p>}</section>
      <details className={`${card} lg:col-span-2`}><summary className="min-h-11 cursor-pointer content-center text-sm font-black text-white">{t("Agreed", "متطابق")} ({d.matched.length})</summary><ul className="divide-y divide-white/5">{d.matched.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">{row({ ...r, memo: r.memo || r.bookMemo }, canWrite && <button type="button" className="grid size-11 cursor-pointer place-items-center rounded-xl text-white/60 hover:text-white" aria-label={t("Not the same: separate them", "ليسا نفس العملية: افصلهما")} disabled={busy} onClick={() => void act(() => reportsApi.matchLine(r.id), t("Separated.", "تم الفصل."))}><Undo2 className="size-4" /></button>)}</li>)}</ul></details>
    </div>}
    {file && <BankFile id={id} onClose={() => setFile(false)} onDone={() => { setFile(false); void m.reload(); onChange(); }} />}
    {hand && <Modal title={t("Choose its match", "اختر ما يقابله")} onClose={() => setHand(null)}><div className={`${tile} flex items-center justify-between gap-3 text-xs`}>{row(hand)}</div>
      {(() => { const same = d.onlyBooks.filter((b) => Math.abs(Number(b.amount) - Number(hand.amount)) < 0.005); return same.length ? <ul className="divide-y divide-white/5">{same.map((b) => <li key={b.key}><button type="button" disabled={busy} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-start text-xs" onClick={() => void act(() => reportsApi.matchLine(hand.id, b.key), t("Matched.", "تمت المطابقة."))}>{row(b)}</button></li>)}</ul> : <p className="text-sm text-white/65">{t("Nothing in Raqimo in this period has the same amount. Choose a longer period, or record the missing document first.", "لا يوجد في رقيمو مبلغ مساوٍ في هذه الفترة. اختر فترة أطول، أو سجّل المستند الناقص أولًا.")}</p>; })()}</Modal>}
    {cost && <Fee row={cost} busy={busy} closed={!!books.closedThrough && cost.day <= books.closedThrough} onClose={() => setCost(null)} onSave={(title) => void record(cost, title)} />}
  </div>;
};

const Fee: React.FC<{ row: BankRow; busy: boolean; closed: boolean; onClose: () => void; onSave: (title: string) => void }> = ({ row, busy, closed, onClose, onSave }) => {
  const { t, isAr, money } = useCrm(); const [title, setTitle] = useState(row.memo.slice(0, 120) || t("Bank fee", "رسوم بنكية"));
  return <Modal title={t("Record as a bank fee", "سجّله كرسوم بنكية")} onClose={onClose}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(title.trim()); }}><p className="text-sm text-white/75">{fmtDate(row.day, isAr)} · <b className="text-white"><bdi>{money(-row.amount)}</bdi></b></p>
    {closed && <p role="alert" className="text-xs text-amber-300">{t("This month is closed. The owner can open it again from Closing.", "هذا الشهر مقفل. يمكن للمالك فتحه من تبويب الإقفال.")}</p>}
    <Field label={t("What was it for", "البيان")}><input className={`${input} min-h-11`} autoFocus required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || closed || title.trim().length < 2}>{t("Record the expense", "سجّل المصروف")}</button></form></Modal>;
};

/** The person sees what was understood, and can correct it, before anything is saved. */
const BankFile: React.FC<{ id: string; onClose: () => void; onDone: () => void }> = ({ id, onClose, onDone }) => {
  const { t, isAr, money, fail, pushToast } = useCrm(); const [key] = useState(() => crypto.randomUUID()); const [rows, setRows] = useState<string[][] | null>(null); const [c, setC] = useState<BankColumns | null>(null); const [wrong, setWrong] = useState(""); const [busy, setBusy] = useState(false);
  const read = async (f?: File) => { if (!f) return; setWrong(""); setRows(null); setC(null);
    try { const s = await readSheet(f); setRows(s.rows); setC(guessColumns(s.rows) ?? { header: 0, day: -1, memo: -1, in: -1, out: -1, amount: -1 }); }
    catch (e) { const k = e instanceof SheetError ? e.code : ""; setWrong(k === "pdf" ? t("A PDF cannot be read safely. Ask the bank for Excel or CSV.", "لا يمكن قراءة PDF بأمان. اطلب من البنك Excel أو CSV.") : k === "xls" ? t("This is the old Excel format. Open it and save it as .xlsx.", "هذه صيغة Excel قديمة. افتح الملف واحفظه بصيغة .xlsx.") : t("This file could not be read. Use Excel (.xlsx) or CSV.", "تعذّرت قراءة الملف. استخدم Excel (.xlsx) أو CSV.")); } };
  const got = rows && c && c.day >= 0 && (c.amount >= 0 || c.in >= 0 || c.out >= 0) ? bankLines(rows, c) : null; const names = rows && c ? rows[c.header] ?? [] : [];
  const add = (sign: 1 | -1) => (got?.lines ?? []).filter((l) => l.amount * sign > 0).reduce((s, l) => s + Math.abs(l.amount), 0);
  const save = async () => { if (!got) return; setBusy(true); try { const r = await reportsApi.importBank(id, key, got.lines); pushToast(t(`${r.added} lines added, ${r.matched} matched${r.already ? `, ${r.already} were there already` : ""}.`, `أُضيف ${r.added} سطر، وتطابق ${r.matched}${r.already ? `، و${r.already} كانت موجودة من قبل` : ""}.`)); onDone(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const PARTS: [Exclude<keyof BankColumns, "header">, string][] = [["day", t("Date", "التاريخ")], ["memo", t("Description", "البيان")], ["in", t("Money in (credit)", "إيداع (دائن)")], ["out", t("Money out (debit)", "سحب (مدين)")], ["amount", t("One amount column", "عمود مبلغ واحد")]];
  return <Modal title={t("Add the bank's file", "أضف ملف البنك")} onClose={onClose} wide>
    <Field label={t("Excel (.xlsx) or CSV from your bank", "ملف Excel (.xlsx) أو CSV من البنك")}><input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className={`${input} min-h-11`} onChange={(e) => void read(e.target.files?.[0])} /></Field>
    {wrong && <p role="alert" className="text-xs text-rose-400">{wrong}</p>}
    {rows && c && <><fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 text-xs text-white/65">{t("Check that each column is right.", "تأكد أن كل عمود في مكانه.")}</legend>{PARTS.map(([k, label]) => <Field key={k} label={label}><SelectField className={`${input} min-h-11`} value={String(c[k])} onChange={(e) => setC({ ...c, [k]: Number(e.target.value) })}><option value="-1">{t("None", "لا يوجد")}</option>{names.map((n, i) => <option key={i} value={i}>{n || t(`Column ${i + 1}`, `عمود ${i + 1}`)}</option>)}</SelectField></Field>)}</fieldset>
      {got && <div className={`${tile} space-y-2 text-xs`}><p className="text-white">{t(`${got.lines.length} lines: ${money(add(1))} in, ${money(add(-1))} out.`, `${got.lines.length} سطر: وارد ${money(add(1))}، منصرف ${money(add(-1))}.`)}{got.skipped > 0 && <span className="block text-white/60">{t(`${got.skipped} rows without a date or an amount were left out.`, `تُركت ${got.skipped} صفوف بدون تاريخ أو مبلغ.`)}</span>}</p>
        <ul className="divide-y divide-white/5">{got.lines.slice(0, 4).map((l, i) => <li key={i} className="flex justify-between gap-3 py-2 text-white/75"><span className="min-w-0 truncate" dir="auto">{fmtDate(l.day, isAr)} · {l.memo}</span><bdi className="shrink-0 tabular-nums">{l.amount < 0 ? "−" : "+"}{money(Math.abs(l.amount))}</bdi></li>)}</ul></div>}
      {got && got.lines.length > 3000 && <p role="alert" className="text-xs text-amber-300">{t("This file has more than 3,000 lines. Ask the bank for a shorter period.", "الملف أكبر من ٣٠٠٠ سطر. اطلب من البنك فترة أقصر.")}</p>}
      <button type="button" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || !got?.lines.length || got.lines.length > 3000} onClick={() => void save()}>{busy ? t("Matching…", "جارٍ المطابقة…") : t("Add and match", "أضف وطابق")}</button></>}
  </Modal>;
};
