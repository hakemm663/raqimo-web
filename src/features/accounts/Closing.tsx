import React, { useState } from "react";
import { CircleAlert, CircleCheck, Lock, LockOpen, Pencil } from "lucide-react";
import { useCrm } from "../../os/crm/shared";
import { Badge, btnGhost, btnPrimary, card, ErrorBox, Field, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { accountsApi, months, periodName, yearToClose, type Books, type Checks } from "./model";

export const Closing: React.FC<{ books: Books; onChange: () => void }> = ({ books, onChange }) => {
  const { t, isAr, role, fail, pushToast } = useCrm(); const list = months(books); const next = list.find((m) => m.state === "ready"); const year = yearToClose(books); const owner = role === "owner";
  const [busy, setBusy] = useState(false); const [open, setOpen] = useState<{ month: string } | "year" | null>(null); const [opening, setOpening] = useState(false);
  const checks = useLoad(() => accountsApi.checks(next?.to ?? books.today!), [next?.to, books.closedThrough, books.entries]);
  const run = async (f: () => Promise<unknown>, said: string) => { setBusy(true); try { await f(); pushToast(said); setOpen(null); onChange(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const name = (m: { from: string; to: string }) => periodName(m, "month", isAr);
  const TONE = { locked: "grey", closed: "green", ready: "cyan", waiting: "grey", now: "grey" } as const;
  const WORD = { locked: t("Year closed", "السنة مقفلة"), closed: t("Closed", "مقفل"), ready: t("Ready to close", "جاهز للإقفال"), waiting: t("After the month before", "بعد الشهر السابق"), now: t("Still running", "لم ينتهِ بعد") };
  return <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
    <section className={`${card} space-y-4`} aria-labelledby="acc-check"><h2 id="acc-check" className="text-sm font-black text-white">{next ? t(`Before you close ${name(next)}`, `قبل إقفال ${name(next)}`) : t("No month to close now", "لا يوجد شهر للإقفال الآن")}</h2>
      {!checks.data ? (checks.error ? <ErrorBox message={checks.error} onRetry={checks.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : <List c={checks.data} canOpen={!books.closedThrough} onOpening={() => setOpening(true)} />}
      {next && <button type="button" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || !checks.data || !checks.data.balanced || checks.data.problems > 0} onClick={() => run(() => accountsApi.close(next.from), t(`${name(next)} is closed.`, `تم إقفال ${name(next)}.`))}><Lock className="size-4" aria-hidden="true" />{t(`Close ${name(next)}`, `أقفل ${name(next)}`)}</button>}
      {next && <p className="text-xs text-white/60">{t("After closing, nothing can be written in that month. A later change to one of its documents is counted in the first open month.", "بعد الإقفال لا يُكتب شيء في هذا الشهر. وأي تعديل لاحق على مستنداته يُحسب في أول شهر مفتوح.")}</p>}
      {year && <div className="space-y-3 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4"><h3 className="text-sm font-black text-white">{t("The whole year can be closed", "يمكن إقفال السنة كلها")}</h3><p className="text-xs text-white/70">{t("Its profit moves to past years, and its months are locked. Let your accountant look first.", "ينتقل ربحها إلى الأرباح المرحلة وتُقفل شهورها. دع محاسبك يراجعها أولًا.")}</p>
        {owner ? <button type="button" className={`${btnGhost} min-h-11`} disabled={busy} onClick={() => run(() => accountsApi.closeYear(year), t("The year is closed.", "تم إقفال السنة."))}>{t("Close the year", "أقفل السنة")}</button> : <p className="text-xs text-white/60">{t("Only the owner can close the year.", "إقفال السنة للمالك فقط.")}</p>}</div>}
    </section>
    <section className={card} aria-labelledby="acc-months"><h2 id="acc-months" className="mb-3 text-sm font-black text-white">{t("Months", "الشهور")}</h2>
      <ol className="divide-y divide-white/5">{list.map((m) => <li key={m.from} className="flex min-h-14 items-center justify-between gap-3 text-sm"><b className="text-white">{name(m)}</b><span className="flex items-center gap-1"><Badge tone={TONE[m.state]}>{WORD[m.state]}</Badge>
        {m.state === "closed" && owner && <button type="button" className="grid size-11 cursor-pointer place-items-center rounded-xl text-white/60 hover:text-white" aria-label={t(`Open ${name(m)} again`, `افتح ${name(m)} من جديد`)} onClick={() => setOpen({ month: m.from })}><LockOpen className="size-4" /></button>}</span></li>)}</ol>
      {books.lockedThrough && owner && <button type="button" className={`${btnGhost} mt-3 min-h-11`} onClick={() => setOpen("year")}><LockOpen className="size-4" aria-hidden="true" />{t("Open the last year again", "افتح آخر سنة من جديد")}</button>}</section>
    {open && <Why title={open === "year" ? t("Open the year again", "افتح السنة من جديد") : t(`Open ${name({ from: open.month, to: open.month })} again`, `افتح ${name({ from: open.month, to: open.month })} من جديد`)} busy={busy} onClose={() => setOpen(null)}
      note={open === "year" ? t("Reports you already sent may change.", "قد تتغير تقارير أرسلتها من قبل.") : t("The months after it open too, and reports you already sent may change.", "ستُفتح الشهور التالية أيضًا، وقد تتغير تقارير أرسلتها من قبل.")}
      onGo={(why) => run(() => (open === "year" ? accountsApi.reopenYear(why) : accountsApi.reopen(open.month, why)), t("It is open again.", "تم الفتح من جديد."))} />}
    {opening && <Opening onClose={() => setOpening(false)} onDone={() => { setOpening(false); void checks.reload(); onChange(); }} />}
  </div>;
};

const List: React.FC<{ c: Checks; canOpen: boolean; onOpening: () => void }> = ({ c, canOpen, onOpening }) => {
  const { t, money } = useCrm();
  const own = [
    { ok: c.balanced, text: c.balanced ? t("Debit equals credit in every entry", "المدين يساوي الدائن في كل القيود") : t("The books do not balance", "الدفاتر غير متوازنة") },
    { ok: c.problems === 0, text: c.problems === 0 ? t("Every document is in the accounts", "كل المستندات دخلت الحسابات") : t(`${c.problems} documents are not in the accounts`, `${c.problems} مستند لم يدخل الحسابات`) },
    { ok: c.customersMatch, text: c.customersMatch ? t("What customers owe equals the unpaid invoices", "ما على العملاء يساوي الفواتير غير المسددة") : t("What customers owe does not match the invoices", "ما على العملاء لا يطابق الفواتير") },
    { ok: c.stockMatch, text: c.stockMatch ? t("The stock account equals your stock", "حساب المخزون يساوي مخزونك") : t("The stock account does not match your stock", "حساب المخزون لا يطابق مخزونك") },
    ...(c.productsWithoutCost ? [{ ok: false, text: t(`${c.productsWithoutCost} products in stock have no cost, so profit looks higher than it is`, `${c.productsWithoutCost} منتج في المخزون بلا تكلفة، فيظهر الربح أعلى من الحقيقة`) }] : []),
    ...(c.otherCurrency ? [{ ok: false, text: t(`${c.otherCurrency} documents in another currency are not counted`, `${c.otherCurrency} مستند بعملة أخرى غير محسوب`) }] : [])];
  const you = [[t("Count the cash. It should be", "عُدّ النقدية. يجب أن تكون"), c.cash], [t("Look at the bank and InstaPay. Together", "راجع البنك وإنستاباي. معًا"), c.bank], ...(c.wallets ? [[t("Look at the wallets", "راجع المحافظ"), c.wallets]] : []), ...(c.cards ? [[t("Card payments not in the bank yet", "مدفوعات بطاقات لم تصل البنك"), c.cards]] : []),
    [t("Bills you have not paid yet", "مصروفات لم تسددها بعد"), c.billsUnpaid], [c.vatToPay < 0 ? t("VAT to get back", "ضريبة لك") : t("VAT to pay", "ضريبة مستحقة"), Math.abs(c.vatToPay)]] as [string, number][];
  return <div className="space-y-4"><div><h3 className="mb-2 text-xs font-bold text-white/60">{t("Checked by Raqimo", "راجعها رقيمو")}</h3><ul className="space-y-2">{own.map((x) => <li key={x.text} className="flex items-start gap-2 text-xs text-white/80">{x.ok ? <CircleCheck className="size-4 shrink-0 text-emerald-400" aria-hidden="true" /> : <CircleAlert className="size-4 shrink-0 text-amber-400" aria-hidden="true" />}{x.text}</li>)}</ul></div>
    <div><h3 className="mb-2 text-xs font-bold text-white/60">{t("Only you can check", "لا يراجعها إلا أنت")}</h3><ul className="divide-y divide-white/5">{you.map(([l, v]) => <li key={l} className="flex justify-between gap-3 py-2 text-xs text-white/80"><span>{l}</span><b className={`shrink-0 tabular-nums ${v < 0 ? "text-amber-300" : "text-white"}`}><bdi>{money(v)}</bdi></b></li>)}</ul>
      {!c.openingGiven && canOpen && <div className="mt-2 rounded-2xl rq-inset border border-white/5 p-3 text-xs text-white/70"><p>{t("Raqimo does not know how much money you had on the first day, so cash and bank can look wrong.", "لا يعرف رقيمو كم كان معك في أول يوم، لذلك قد تبدو النقدية والبنك غير صحيحين.")}</p><button type="button" className={`${btnGhost} mt-2 min-h-11`} onClick={onOpening}><Pencil className="size-3.5" aria-hidden="true" />{t("Enter it", "أدخله")}</button></div>}</div></div>;
};

const Why: React.FC<{ title: string; note: string; busy: boolean; onClose: () => void; onGo: (why: string) => void }> = ({ title, note, busy, onClose, onGo }) => {
  const { t } = useCrm(); const [why, setWhy] = useState("");
  return <Modal title={title} onClose={onClose}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onGo(why.trim()); }}><p className="text-sm text-white/75">{note}</p><Field label={t("Why (it is kept in the history)", "السبب (يُحفظ في السجل)")}><input className={`${input} min-h-11`} autoFocus required minLength={5} maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} /></Field>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || why.trim().length < 5}>{t("Open again", "افتح من جديد")}</button></form></Modal>;
};

const Opening: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const { t, fail, pushToast } = useCrm(); const [v, setV] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const rows: [string, string, 1 | -1][] = [["1010", t("Cash", "النقدية"), 1], ["1020", t("Bank and InstaPay", "البنك وإنستاباي"), 1], ["1030", t("Mobile wallets", "المحافظ الإلكترونية"), 1], ["1500", t("Equipment and furniture", "معدات وأثاث"), 1], ["2010", t("Owed to suppliers", "عليك للموردين"), -1], ["2400", t("Loans left to pay", "قروض متبقية"), -1]];
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await accountsApi.opening(Object.fromEntries(rows.map(([c, , s]) => [c, s * (Math.round(Number(v[c] || 0) * 100) / 100)]).filter(([, n]) => n !== 0))); pushToast(t("Saved.", "تم الحفظ.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={t("On the first day you had", "في أول يوم كان لديك")} onClose={onClose}><form className="space-y-4" onSubmit={save}><p className="text-xs text-white/60">{t("Unpaid invoices and stock are already counted. Leave empty what you did not have.", "الفواتير غير المسددة والمخزون محسوبة بالفعل. اترك ما لم يكن لديك فارغًا.")}</p>
    <div className="grid gap-3 sm:grid-cols-2">{rows.map(([c, l]) => <Field key={c} label={l}><input className={`${input} min-h-11 tabular-nums`} inputMode="decimal" value={v[c] ?? ""} onChange={(e) => setV({ ...v, [c]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="0" /></Field>)}</div>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy}>{t("Save", "حفظ")}</button></form></Modal>;
};
