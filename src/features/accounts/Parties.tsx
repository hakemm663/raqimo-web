import React, { useState } from "react";
import { Banknote, FileSpreadsheet, Plus, Printer, Search, Trash2, Truck, Users } from "lucide-react";
import { DateField } from "@/src/components/ui/date-field";
import { SelectField } from "@/src/components/ui/select-field";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { useCrm } from "../../os/crm/shared";
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, tile, useLoad } from "../../os/hr/ui";
import { Chips } from "../../components/v2/ui";
import { printStatement, saveSheets } from "./exports";
import { accountsFor, PickField, usePick } from "./LinkFields";
import type { Books } from "./model";
import { AGES, type AgeRow, LINE, reportsApi, type Side, statementsSheet, statementTable } from "./reports";

const num = (v: string) => v.replace(/[^0-9.]/g, "");
type P = { side: Side; books: Books; period: { from: string; to: string }; canWrite: boolean; onChange: () => void };
/** Ageing is read on the last day of the period, but never in the future. */
export const firstOpen = (b: Books) => (b.closedThrough ? new Date(Date.parse(`${b.closedThrough}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : b.start);
export const asOf = (books: Books, to: string) => (to > books.today! ? books.today! : to);

/** Who owes what and for how long, and each one's own statement. */
export const Parties: React.FC<P> = ({ side, books, period, canWrite, onChange }) => {
  const { t, isAr, money } = useCrm(); const [by, setBy] = useState<"due" | "issue">("due"); const [q, setQ] = useState(""); const [open, setOpen] = useState<{ id: string; name: string } | null>(null); const [adding, setAdding] = useState(false); const [paying, setPaying] = useState<string | null>(null);
  const day = asOf(books, period.to); const a = useLoad(() => reportsApi.ageing(side, day, by), [side, day, by]);
  const buy = side === "suppliers"; const Icon = buy ? Truck : Users; const done = () => { setAdding(false); setPaying(null); void a.reload(); onChange(); };
  const rows = (a.data?.rows ?? []).filter((r) => !q.trim() || (r.name ?? "").toLowerCase().includes(q.trim().toLowerCase())); const sum = (k: (typeof AGES)[number]["id"]) => (a.data?.rows ?? []).reduce((s, r) => s + Number(r[k]), 0);
  const parts = AGES.map((x) => ({ ...x, v: Math.max(0, sum(x.id)) })); const all = parts.reduce((s, x) => s + x.v, 0); const label = (r: AgeRow) => r.name ?? t("No name", "بدون اسم");
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <Chips value={by} onChange={(v) => setBy(v as "due" | "issue")} label={t("Count days from", "احسب الأيام من")} items={[{ id: "due", label: t("From the due date", "من تاريخ الاستحقاق") }, { id: "issue", label: t("From the invoice date", "من تاريخ الفاتورة") }]} />
      {buy && canWrite && <div className="flex flex-wrap gap-2 sm:ms-auto"><button type="button" className={`${btnGhost} min-h-11`} onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden="true" />{t("Add a supplier", "أضف موردًا")}</button><button type="button" className={`${btnPrimary} min-h-11`} onClick={() => setPaying("")}><Banknote className="size-4" aria-hidden="true" />{t("Pay a supplier", "سدّد لمورد")}</button></div>}
    </div>
    {!a.data ? (a.error ? <ErrorBox message={a.error} onRetry={a.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>) : <>
      <div className={`${card} space-y-4`}>
        <div><h2 className="text-xs font-bold text-white/60">{buy ? t("You owe suppliers", "عليك للموردين") : t("Customers owe you", "لك عند العملاء")} · {fmtDate(day, isAr)}</h2><p className="mt-1 text-2xl font-black tabular-nums text-white"><bdi>{money(Number(a.data.total))}</bdi></p></div>
        {all > 0 && <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">{parts.filter((x) => x.v > 0).map((x) => <i key={x.id} className={x.look} style={{ width: `${(x.v / all) * 100}%` }} />)}</div>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">{parts.map((x) => <div key={x.id}><dt className="flex items-center gap-1.5 text-[11px] text-white/65"><i className={`size-2 rounded-full ${x.look}`} aria-hidden="true" />{t(x.en, x.ar)}</dt><dd className="mt-0.5 text-sm font-black tabular-nums text-white"><bdi>{money(sum(x.id))}</bdi></dd></div>)}</dl>
        {Math.abs(Number(a.data.noName)) >= 0.01 && <p className="text-xs text-amber-300">{buy ? t(`${money(a.data.noName)} more is owed without a supplier's name: goods added to stock by hand, or a bill where no supplier was chosen.`, `${money(a.data.noName)} أخرى مستحقة بدون اسم مورد: بضاعة أُضيفت للمخزون يدويًا، أو فاتورة لم يُختر موردها.`) : t(`${money(a.data.noName)} in the books has no customer's name: an invoice without a customer, or an entry written by hand.`, `${money(a.data.noName)} في الدفاتر بدون اسم عميل: فاتورة بدون عميل، أو قيد مكتوب يدويًا.`)}</p>}
      </div>
      {a.data.rows.length === 0 ? <div className={card}><Empty icon={<Icon className="size-5" />} title={buy ? t("You owe nobody", "لا توجد مستحقات لموردين") : t("Nobody owes you", "لا توجد ديون على العملاء")} hint={buy ? t("Choose a supplier on an expense and it shows here.", "اختر المورد على المصروف وسيظهر هنا.") : t("Unpaid invoices show here by themselves.", "الفواتير غير المسددة تظهر هنا وحدها.")} /></div> : <div className={`${card} !p-0 overflow-hidden`}>
        {a.data.rows.length > 6 && <label className="relative block border-b border-white/10 p-3"><Search className="pointer-events-none absolute start-6 top-1/2 size-4 -translate-y-1/2 text-white/60" aria-hidden="true" /><input type="search" className={`${input} min-h-11 ps-10`} aria-label={t("Search by name", "ابحث بالاسم")} placeholder={t("Search by name", "ابحث بالاسم")} value={q} onChange={(e) => setQ(e.target.value)} /></label>}
        <div className="hidden overflow-x-auto md:block" tabIndex={0} role="region" aria-label={t("Debt ageing", "أعمار الديون")}><table className="w-full text-xs">
          <thead><tr className="border-b border-white/10 text-[11px] text-white/60"><th scope="col" className="p-3 ps-5 text-start">{buy ? t("Supplier", "المورد") : t("Customer", "العميل")}</th>{AGES.map((x) => <th key={x.id} scope="col" className="px-2 py-3 text-end">{t(x.en, x.ar)}</th>)}<th scope="col" className="p-3 pe-5 text-end">{t("Total", "الإجمالي")}</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.id ?? i} className="border-b border-white/5 last:border-0"><th scope="row" className="p-3 ps-5 text-start">{r.id ? <button type="button" className="-my-2 min-h-11 cursor-pointer text-start font-bold text-white underline-offset-4 hover:underline" dir="auto" onClick={() => setOpen({ id: r.id!, name: label(r) })}>{label(r)}</button> : <span className="font-bold text-white">{label(r)}</span>}</th>
            {AGES.map((x) => <td key={x.id} className={`px-2 py-3 text-end tabular-nums ${x.id === "older" && Number(r.older) > 0 ? "font-bold text-rose-400" : "text-white/75"}`}>{Number(r[x.id]) ? <bdi>{money(Number(r[x.id]))}</bdi> : "—"}</td>)}<td className="p-3 pe-5 text-end font-black tabular-nums text-white"><bdi>{money(Number(r.total))}</bdi></td></tr>)}</tbody></table></div>
        <ul className="divide-y divide-white/5 md:hidden">{rows.map((r, i) => <li key={r.id ?? i}><button type="button" className="w-full cursor-pointer space-y-2 p-4 text-start disabled:cursor-default" disabled={!r.id} onClick={() => r.id && setOpen({ id: r.id, name: label(r) })}>
          <span className="flex items-baseline justify-between gap-3"><b className="min-w-0 truncate text-sm text-white" dir="auto">{label(r)}</b><b className="shrink-0 text-sm tabular-nums text-white"><bdi>{money(Number(r.total))}</bdi></b></span>
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/65">{AGES.filter((x) => Number(r[x.id])).map((x) => <span key={x.id} className="flex items-center gap-1"><i className={`size-2 rounded-full ${x.look}`} aria-hidden="true" />{t(x.en, x.ar)}: <bdi className="tabular-nums">{money(Number(r[x.id]))}</bdi></span>)}</span></button></li>)}</ul>
        {rows.length === 0 && <p className="p-5 text-sm text-white/60">{t("No name matches.", "لا يوجد اسم مطابق.")}</p>}</div>}
    </>}
    {open && <Statement side={side} party={open} period={{ from: period.from, to: day }} canWrite={canWrite} onPay={buy && canWrite ? () => { setPaying(open.id); setOpen(null); } : undefined} onClose={() => setOpen(null)} onChange={() => { void a.reload(); onChange(); }} />}
    {adding && <AddSupplier onClose={() => setAdding(false)} onDone={done} />}
    {paying !== null && <PaySupplier first={paying} books={books} onClose={() => setPaying(null)} onDone={done} />}
  </section>;
};

const Statement: React.FC<{ side: Side; party: { id: string; name: string }; period: { from: string; to: string }; canWrite: boolean; onPay?: () => void; onClose: () => void; onChange: () => void }> = ({ side, party, period, canWrite, onPay, onClose, onChange }) => {
  const { t, isAr, money, fail, pushToast } = useCrm(); const { data } = useWorkspace(); const [from, setFrom] = useState(period.from); const [to, setTo] = useState(period.to); const [sure, setSure] = useState<string | null>(null);
  const right = from <= to; const s = useLoad(() => (right ? reportsApi.statement(side, party.id, from, to) : Promise.reject(new Error(t("The first day comes after the last one.", "تاريخ البداية بعد تاريخ النهاية.")))), [side, party.id, from, to]);
  const plain = (n: number) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const undo = async (id: string) => { try { await reportsApi.voidPayment(id); pushToast(t("Payment removed.", "تم حذف الدفعة.")); setSure(null); void s.reload(); onChange(); } catch (e) { fail(e); } };
  const d = s.data; const file = async () => { if (d) await saveSheets([statementsSheet(side, [d], { from, to }, isAr)], `raqimo-statement-${from}-${to}`).catch(fail); };
  return <Modal title={`${t("Statement of account", "كشف حساب")}: ${party.name}`} onClose={onClose} wide="xl">
    <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><Field label={t("From", "من")}><DateField className={`${input} min-h-11`} value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field><Field label={t("To", "إلى")}><DateField className={`${input} min-h-11`} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-2"><button type="button" className={`${btnGhost} min-h-11`} disabled={!d} onClick={() => void file()}><FileSpreadsheet className="size-4" aria-hidden="true" />Excel</button><button type="button" className={`${btnGhost} min-h-11`} disabled={!d} onClick={() => d && printStatement(statementTable(d, isAr), { business: data.businessProfile.name, period: `${fmtDate(from, isAr)} – ${fmtDate(to, isAr)}`, isAr, money })}><Printer className="size-4" aria-hidden="true" />{t("Print or PDF", "طباعة أو PDF")}</button>
        {onPay && <button type="button" className={`${btnPrimary} min-h-11`} onClick={onPay}><Banknote className="size-4" aria-hidden="true" />{t("Pay", "سدّد")}</button>}</div></div>
    {!d ? (s.error ? <ErrorBox message={s.error} onRetry={s.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{([[t("Opening balance", "رصيد أول المدة"), d.opening], [t("Debit", "مدين"), d.debit], [t("Credit", "دائن"), d.credit], [t("Closing balance", "رصيد آخر المدة"), d.closing]] as [string, number][]).map(([k, v]) => <div key={k} className={tile}><dt className="text-[11px] text-white/60">{k}</dt><dd className="mt-1 text-sm font-black tabular-nums text-white"><bdi>{money(Number(v))}</bdi></dd></div>)}</dl>
      {d.lines.length === 0 ? <p className="text-sm text-white/60">{t("No movements in this period.", "لا توجد حركات في هذه الفترة.")}</p> : <>
        <div className="hidden overflow-x-auto sm:block" tabIndex={0} role="region" aria-label={t("Movements", "الحركات")}><table className="w-full text-xs"><thead><tr className="border-b border-white/10 text-[11px] text-white/60"><th scope="col" className="py-3 text-start">{t("Date", "التاريخ")}</th><th scope="col" className="px-2 py-3 text-start">{t("Type", "البيان")}</th><th scope="col" className="px-2 py-3 text-end">{t("Debit", "مدين")}</th><th scope="col" className="px-2 py-3 text-end">{t("Credit", "دائن")}</th><th scope="col" className="py-3 text-end">{t("Balance", "الرصيد")}</th>{side === "suppliers" && canWrite && <th className="w-11"><span className="sr-only">{t("Remove", "حذف")}</span></th>}</tr></thead>
          <tbody>{d.lines.map((l, i) => <tr key={i} className="border-b border-white/5 last:border-0"><td className="whitespace-nowrap py-2.5 text-white/75">{fmtDate(l.day, isAr)}</td><td className="px-2 py-2.5 text-white"><b>{t(LINE[l.kind]?.en ?? l.kind, LINE[l.kind]?.ar ?? l.kind)}</b> <span className="text-white/60" dir="auto">{l.ref}</span></td><td className="px-2 py-2.5 text-end tabular-nums text-white/80">{Number(l.debit) ? plain(Number(l.debit)) : ""}</td><td className="px-2 py-2.5 text-end tabular-nums text-white/80">{Number(l.credit) ? plain(Number(l.credit)) : ""}</td><td className="py-2.5 text-end font-bold tabular-nums text-white"><bdi>{plain(Number(l.balance))}</bdi></td>
            {side === "suppliers" && canWrite && <td>{l.kind === "payment" && <Remove t={t} sure={sure === l.doc} ask={() => setSure(l.doc)} go={() => void undo(l.doc)} />}</td>}</tr>)}</tbody></table></div>
        <ul className="divide-y divide-white/5 sm:hidden">{d.lines.map((l, i) => <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-xs"><span className="min-w-0"><b className="block truncate text-white" dir="auto">{t(LINE[l.kind]?.en ?? l.kind, LINE[l.kind]?.ar ?? l.kind)} {l.ref}</b><span className="text-[11px] text-white/60">{fmtDate(l.day, isAr)}</span></span>
          <span className="flex shrink-0 items-center gap-1 text-end tabular-nums"><span><b className="block text-white">{Number(l.debit) ? t("Debit", "مدين") : t("Credit", "دائن")} <bdi>{plain(Number(l.debit) || Number(l.credit))}</bdi></b><span className="text-[11px] text-white/60">{t("Balance", "الرصيد")} <bdi>{plain(Number(l.balance))}</bdi></span></span>{side === "suppliers" && canWrite && l.kind === "payment" && <Remove t={t} sure={sure === l.doc} ask={() => setSure(l.doc)} go={() => void undo(l.doc)} />}</span></li>)}</ul></>}
    </>}
  </Modal>;
};
/** Two taps, so a payment is never removed by accident. */
export const Remove: React.FC<{ t: (en: string, ar: string) => string; sure: boolean; ask: () => void; go: () => void }> = ({ t, sure, ask, go }) => sure
  ? <button type="button" autoFocus className="min-h-11 cursor-pointer whitespace-nowrap rounded-xl px-2 text-[11px] font-bold text-rose-400" onClick={go}>{t("Remove?", "تأكيد الحذف؟")}</button>
  : <button type="button" className="grid size-11 cursor-pointer place-items-center rounded-xl text-white/60 hover:text-white" aria-label={t("Remove", "حذف")} onClick={ask}><Trash2 className="size-4" /></button>;

const AddSupplier: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const { t, fail, pushToast } = useCrm(); const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [owed, setOwed] = useState(""); const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await reportsApi.addSupplier({ name: name.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}), ...(Number(owed) > 0 ? { openingOwed: Number(owed) } : {}) }); pushToast(t("Supplier added.", "تمت إضافة المورد.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={t("Add a supplier", "أضف موردًا")} onClose={onClose}><form className="space-y-4" onSubmit={save}>
    <Field label={t("Name", "الاسم")}><input className={`${input} min-h-11`} autoFocus required minLength={2} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} /></Field>
    <Field label={t("Phone (optional)", "الهاتف (اختياري)")}><input className={`${input} min-h-11`} type="tel" dir="ltr" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
    <Field label={t("Owed from before Raqimo (optional)", "رصيد سابق عليك قبل رقيمو (اختياري)")} hint={t("Only what is not written in Raqimo yet.", "فقط ما لم يُسجّل في رقيمو.")}><input className={`${input} min-h-11 tabular-nums`} inputMode="decimal" value={owed} onChange={(e) => setOwed(num(e.target.value))} /></Field>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || name.trim().length < 2}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Add", "إضافة")}</button></form></Modal>;
};

const PaySupplier: React.FC<{ first: string; books: Books; onClose: () => void; onDone: () => void }> = ({ first, books, onClose, onDone }) => {
  const { t, isAr, money, fail, pushToast } = useCrm(); const pick = usePick(true); const [key] = useState(() => crypto.randomUUID()); const [who, setWho] = useState(first); const [amount, setAmount] = useState(""); const [date, setDate] = useState(books.today!); const [how, setHow] = useState("cash"); const [account, setAccount] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const accounts = accountsFor(pick, how); const owed = useLoad(() => reportsApi.ageing("suppliers", books.today!), []); const row = owed.data?.rows.find((r) => r.id === who);
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await reportsApi.paySupplier({ key, supplierId: who, date, amount: Number(amount), paidFrom: how, ...(accounts.some((a) => a.id === account) ? { moneyAccountId: account } : {}), ...(note.trim() ? { note: note.trim() } : {}) }); pushToast(t("Payment recorded.", "تم تسجيل الدفعة.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={t("Pay a supplier", "سدّد لمورد")} onClose={onClose}><form className="space-y-4" onSubmit={save}>
    <p className="text-xs text-white/65">{t("This records money you already paid. Raqimo does not send money.", "هذا يسجّل مبلغًا دفعته بالفعل. رقيمو لا يحوّل الأموال.")}</p>
    <Field label={t("Supplier", "المورد")}><SelectField className={`${input} min-h-11`} value={who} onChange={(e) => setWho(e.target.value)}><option value="">{t("Choose a supplier", "اختر موردًا")}</option>{pick.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField></Field>
    {who && owed.data && <p className="text-xs text-white/65">{t("You owe now", "عليك الآن")}: <b className="text-white"><bdi>{money(Number(row?.total ?? 0))}</bdi></b> {Number(amount) > Number(row?.total ?? 0) && <Badge tone="amber">{t("More than you owe", "أكثر من المستحق")}</Badge>}</p>}
    <div className="grid grid-cols-2 gap-3"><Field label={t("Amount", "المبلغ")}><input className={`${input} min-h-11 tabular-nums`} inputMode="decimal" required value={amount} onChange={(e) => setAmount(num(e.target.value))} /></Field><Field label={t("Date", "التاريخ")}><DateField className={`${input} min-h-11`} min={firstOpen(books)} max={books.today} value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
    <Field label={t("Paid from", "دُفع من")}><SelectField className={`${input} min-h-11`} value={how} onChange={(e) => setHow(e.target.value)}>{([["cash", "Cash", "نقدية"], ["bank", "Bank", "بنك"], ["wallet", "Wallet", "محفظة"], ["card", "Card", "بطاقة"]] as const).map(([v, en, ar]) => <option key={v} value={v}>{isAr ? ar : en}</option>)}</SelectField></Field>
    {accounts.length > 1 && <PickField id="pay-from" label={t("From which account", "من أي حساب")} none={t("The main account", "الحساب الأساسي")} value={account} onChange={setAccount} options={accounts} />}
    <Field label={t("Note (optional)", "ملاحظة (اختياري)")}><input className={`${input} min-h-11`} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || !who || !(Number(amount) > 0)}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Record the payment", "سجّل الدفعة")}</button></form></Modal>;
};
