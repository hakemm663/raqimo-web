import React, { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BookOpenCheck, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, FileSpreadsheet, Landmark, Printer, Receipt, Truck, Users } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { useCrm } from "../../os/crm/shared";
import { btnGhost, btnPrimary, card, ErrorBox, Loading, Modal, tile, useLoad } from "../../os/hr/ui";
import { Chips } from "../../components/v2/ui";
import { Closing } from "./Closing";
import { Journal } from "./Journal";
import { Advice } from "./Advice";
import { Centers } from "./Centers";
import { fileForAccountant, fileForTab, printStatement, saveMade, type MadeFile, type Tab } from "./exports";
import { Money } from "./Money";
import { asOf, Parties } from "./Parties";
import { hasModule } from "../verticals/dashboard";
import { visit } from "../../lib/visit";
import { accountsApi, periodName, periodOf, step, tableOf, type Books, type Kind, type ReportId, type Statements } from "./model";

const TABS: Tab[] = ["now", "customers", "suppliers", "bank", "centers", "reports", "journal", "close"];
/** Raqimo AI and saved links open one table: /app/accounts?view=customers. "income" is a report, not a tab. */
const viewNow = (): { tab: Tab; report?: ReportId } => {
  const v = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("view");
  return v === "income" ? { tab: "reports", report: "income" } : { tab: TABS.includes(v as Tab) ? (v as Tab) : "now" };
};
type T = (en: string, ar: string) => string;

/** The business's books. They keep themselves; this page reads them, and closes a month when it is right. */
export const AccountsPage: React.FC = () => {
  const { t } = useCrm(); const books = useLoad(accountsApi.state, []);
  return (
    <div className="rq-accounts space-y-5 pb-12">
      {!books.data ? <><Head t={t} />{books.error ? <ErrorBox message={books.error} onRetry={books.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>}</>
        : books.data.on ? <Open books={books.data} reload={books.reload} /> : <TurnOn onDone={books.reload} />}
    </div>
  );
};

const Head: React.FC<{ t: T; actions?: React.ReactNode }> = ({ t, actions }) => (
  <PageHeader title={t("Accounts", "الحسابات")} breadcrumb={t("Money", "المالية")} subtitle={t("Written by themselves from your invoices, payments, expenses and stock.", "تُكتب وحدها من فواتيرك ومدفوعاتك ومصروفاتك ومخزونك.")} actions={actions} />
);

const TurnOn: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { t, fail, pushToast } = useCrm(); const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await accountsApi.start(); pushToast(t("Your accounts are on.", "حساباتك تعمل الآن.")); onDone(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const points: [string, string][] = [
    ["Raqimo reads this year's invoices, payments, expenses and stock, and writes the accounts.", "يقرأ رقيمو فواتير هذه السنة ومدفوعاتها ومصروفاتها ومخزونها، ويكتب الحسابات."],
    ["Every new sale or payment is added by itself. You don't enter anything twice.", "كل بيع أو دفعة جديدة تُضاف وحدها. لن تكتب شيئًا مرتين."],
    ["Your invoices and stock stay as they are.", "فواتيرك ومخزونك يبقيان كما هما."]];
  return <><Head t={t} />
    <section className={`${card} mx-auto max-w-2xl space-y-5 !p-7 text-center`}>
      <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-brand-gradient" aria-hidden="true"><BookOpenCheck className="size-8" color="#fff" /></span>
      <h2 className="text-xl font-black text-white">{t("Turn on your accounts", "شغّل حساباتك")}</h2>
      <ul className="mx-auto max-w-md space-y-3 text-start">{points.map(([en, ar]) => <li key={en} className="flex gap-2.5 text-sm text-white/75"><CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />{t(en, ar)}</li>)}</ul>
      <button type="button" className={`${btnPrimary} mx-auto min-h-12 px-8 text-sm`} disabled={busy} onClick={go}>{busy ? t("Reading your year…", "جارٍ قراءة سنتك…") : t("Turn on", "تشغيل")}</button>
      <p className="text-xs text-white/60">{t("Before you send anything to the tax authority, let your accountant check it.", "قبل إرسال أي شيء لمصلحة الضرائب، دع محاسبك يراجعه.")}</p>
    </section></>;
};

const Open: React.FC<{ books: Books; reload: () => void }> = ({ books, reload }) => {
  const { t, isAr, money, role } = useCrm(); const { data, pushToast, serverModules } = useWorkspace(); const canWrite = role === "owner" || role === "admin" || role === "accountant"; const [saving, setSaving] = useState<"tab" | "all" | null>(null); const [made, setMade] = useState<MadeFile | null>(null);
  const [tab, setTabNow] = useState<Tab>(() => viewNow().tab); const [report, setReport] = useState<ReportId>("income"); const [kind, setKind] = useState<Kind>("month"); const [day, setDay] = useState(books.today!); const [code, setCode] = useState<{ code: string; name: string } | null>(null);
  const period = periodOf(kind, day, books.yearMonth); const s = useLoad(() => accountsApi.statements(period.from, period.to), [period.from, period.to]);
  const name = periodName(period, kind, isAr);
  useEffect(() => { const on = () => { if (!window.location.pathname.startsWith("/app/accounts")) return; const v = viewNow(); setTabNow(v.tab); if (v.report) setReport(v.report); }; window.addEventListener("popstate", on); return () => window.removeEventListener("popstate", on); }, []);
  const setTab = useCallback((v: Tab) => { setTabNow(v); setMade(null); window.history.replaceState(window.history.state, "", v === "now" ? "/app/accounts" : `/app/accounts?view=${v}`); }, []);
  const openView = (v: string) => { if (v === "expenses") return visit("/app/expenses"); if (v === "stock") return visit("/app/ops-inventory"); if (v === "income") { setReport("income"); setTab("reports"); } else if (TABS.includes(v as Tab)) setTab(v as Tab); window.scrollTo({ top: 0 }); };
  const changed = () => { reload(); void s.reload(); };
  // A server from before the accountant's order has no income statement.
  const shown: ReportId = report === "income" && s.data && !s.data.incomeStatement ? "profit" : report;
  const table = tab === "reports" && s.data ? tableOf(shown, s.data, isAr) : null;
  const plain = (n: number) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const file = async (which: "tab" | "all") => {
    setSaving(which); setMade(null);
    try { const f = await (which === "all" ? fileForAccountant(books, period, name, isAr) : fileForTab(tab, shown, books, period, name, isAr)); await saveMade(f); setMade(f); }
    catch (e) { pushToast(t("The file could not be made", "تعذّر تجهيز الملف"), (e as Error).message, "error"); } finally { setSaving(null); }
  };
  const move = (by: number) => setDay(step(period.from, kind, by));
  return <>
    <Head t={t} actions={<div className="flex flex-wrap gap-2">
      <button type="button" className={`${btnGhost} min-h-11`} disabled={!!saving} onClick={() => void file("tab")} title={t("Only the table you see now", "الجدول المفتوح الآن فقط")}><FileSpreadsheet className="size-4" aria-hidden="true" />{saving === "tab" ? t("Preparing…", "جارٍ التجهيز…") : t("Excel: this table", "Excel: هذا الجدول")}</button>
      {table && <button type="button" className={`${btnGhost} min-h-11`} onClick={() => printStatement(table, { business: data.businessProfile.name, period: name, isAr, money })}><Printer className="size-4" aria-hidden="true" />{t("Print or PDF", "طباعة أو PDF")}</button>}
      <button type="button" className={`${btnPrimary} min-h-11`} disabled={!!saving} onClick={() => void file("all")} title={t("All tables in one file", "كل الجداول في ملف واحد")}><FileSpreadsheet className="size-4" aria-hidden="true" />{saving === "all" ? t("Preparing…", "جارٍ التجهيز…") : t("Excel for the accountant", "ملف Excel للمحاسب")}</button></div>} />
    {made && <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-white/80"><CircleCheck className="size-4 shrink-0 text-emerald-400" aria-hidden="true" />
      <span className="min-w-0 flex-1"><b className="block break-all text-white" dir="ltr">{made.name}</b>{t(`${made.sheets} ${made.sheets === 1 ? "sheet" : "sheets"}, ${made.rows} rows. Look in your Downloads folder.`, `عدد الجداول ${made.sheets}، عدد الصفوف ${made.rows}. ستجده في مجلد التنزيلات.`)}{!!made.left && <span className="block text-amber-300">{t(`${made.left} smaller statements are not in this file. Open each one from its tab.`, `${made.left} كشوف حساب أصغر ليست في هذا الملف. افتح كلًا منها من تبويبه.`)}</span>}</span>
      <button type="button" className={`${btnGhost} min-h-11`} onClick={() => void saveMade(made)}>{t("Save again", "احفظه مرة أخرى")}</button></div>}
    {!!books.problems && <p role="alert" className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200"><CircleAlert className="size-4 shrink-0" aria-hidden="true" />{t(`${books.problems} documents are not in the accounts yet. Raqimo tries again every day.`, `${books.problems} مستند لم يدخل الحسابات بعد. رقيمو يحاول كل يوم.`)}</p>}
    <Chips value={tab} onChange={(v) => setTab(v as Tab)} label={t("Accounts", "الحسابات")} items={[{ id: "now", label: t("Overview", "نظرة عامة") }, { id: "customers", label: t("Customers", "العملاء") }, { id: "suppliers", label: t("Suppliers", "الموردون") }, { id: "bank", label: t("Bank and cash", "البنك والنقدية") }, { id: "centers", label: t("Cost centres", "مراكز التكلفة") }, { id: "reports", label: t("Reports", "التقارير") }, { id: "journal", label: t("Journal", "دفتر اليومية") }, { id: "close", label: t("Closing", "الإقفال") }]} />
    {tab !== "close" && <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center rounded-2xl border border-white/10 rq-inset">
        <button type="button" className="grid size-11 cursor-pointer place-items-center text-white/70 disabled:opacity-30" aria-label={t("Earlier", "السابق")} disabled={period.from <= books.start!} onClick={() => move(-1)}><ChevronLeft className="size-4 rtl:-scale-x-100" /></button>
        <span className="min-w-36 text-center text-sm font-black text-white" aria-live="polite">{name}</span>
        <button type="button" className="grid size-11 cursor-pointer place-items-center text-white/70 disabled:opacity-30" aria-label={t("Later", "التالي")} disabled={period.to >= books.today!} onClick={() => move(1)}><ChevronRight className="size-4 rtl:-scale-x-100" /></button>
      </div>
      <Chips value={kind} onChange={(v) => setKind(v as Kind)} label={t("Period", "الفترة")} items={[{ id: "month", label: t("Month", "شهر") }, { id: "quarter", label: t("Quarter", "ربع سنة") }, { id: "year", label: t("Year", "سنة") }]} />
    </div>}
    {tab === "reports" && <Chips value={shown} onChange={(v) => setReport(v as ReportId)} label={t("Reports", "التقارير")} items={[...(s.data && !s.data.incomeStatement ? [] : [{ id: "income", label: t("Income statement", "قائمة الدخل") }]), { id: "profit", label: t("Profit and loss, compared", "الأرباح والخسائر بالمقارنة") }, { id: "balance", label: t("Balance sheet", "الميزانية") },
      { id: "cash", label: t("Cash flow", "التدفقات النقدية") }, { id: "trial", label: t("Trial balance", "ميزان المراجعة") }]} />}
    {tab === "close" ? <Closing books={books} onChange={() => { reload(); void s.reload(); }} /> : tab === "journal" ? <Journal books={books} period={period} onChange={changed} />
      : tab === "customers" || tab === "suppliers" ? <Parties key={tab} side={tab} books={books} period={period} canWrite={canWrite} onChange={changed} />
      : tab === "bank" ? <Money books={books} period={period} canWrite={canWrite} onChange={changed} />
      : tab === "centers" ? <Centers period={period} canWrite={canWrite} canTake={(role === "owner" || role === "admin") && hasModule(serverModules, "inventory")} onChange={changed} />
      : !s.data ? (s.error ? <ErrorBox message={s.error} onRetry={s.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>)
      : table ? <Report table={table} money={plain} currency={books.currency!} t={t} onOpen={setCode} /> : <div className="space-y-4"><Overview s={s.data} money={money} t={t} isAr={isAr} /><Advice books={books} day={asOf(books, period.to)} onOpen={openView} /></div>}
    {code && <Ledger code={code.code} name={code.name} period={period} onClose={() => setCode(null)} />}
  </>;
};

const Overview: React.FC<{ s: Statements; money: (n: number) => string; t: T; isAr: boolean }> = ({ s, money, t, isAr }) => {
  const still = useReducedMotion(); const p = s.profitLoss; const top = Math.max(p.income.total, p.goods.total + p.expenses.total, 1); const net = p.net.amount;
  const was = s.before && p.net.before ? net - p.net.before : null;
  const bars = [{ k: "in", label: t("Income", "الإيرادات"), v: p.income.total, from: 0, look: "bg-sky-500" }, { k: "goods", label: t("Cost of what was sold", "تكلفة المبيعات"), v: p.goods.total, from: p.income.total - p.goods.total, look: "bg-indigo-500" },
    { k: "out", label: t("Expenses", "المصروفات"), v: p.expenses.total, from: p.income.total - p.goods.total - p.expenses.total, look: "bg-rose-500" }].filter((b) => b.k !== "goods" || b.v !== 0);
  const at = (code: string) => s.balanceSheet.assets.lines.find((l) => l.code === code)?.amount ?? 0;
  const facts = [{ icon: Landmark, label: t("Money you have", "الأموال المتاحة"), v: s.cashFlow.end, hint: t("Cash, bank, wallets and cards", "نقدية وبنك ومحافظ وبطاقات") }, { icon: Users, label: t("Customers owe you", "لك عند العملاء"), v: at("1100"), hint: t("Invoices not paid yet", "فواتير لم تُسدد بعد") },
    { icon: Truck, label: t("You owe suppliers", "عليك للموردين"), v: s.ageing.suppliers.total, hint: s.ageing.suppliers.d90 > 0 ? t(`${money(s.ageing.suppliers.d90)} is older than 90 days`, `${money(s.ageing.suppliers.d90)} أقدم من ٩٠ يومًا`) : t("Goods received, not paid", "بضاعة استلمتها ولم تُسدد") },
    { icon: Receipt, label: s.vat.toPay < 0 ? t("VAT to get back", "ضريبة لك") : t("VAT to pay", "ضريبة مستحقة"), v: Math.abs(s.vat.toPay), hint: t(`${money(s.vat.onSales)} on sales, ${money(s.vat.onPurchases)} on purchases`, `${money(s.vat.onSales)} على المبيعات، ${money(s.vat.onPurchases)} على المشتريات`) }];
  const fine = s.balanceSheet.balanced && s.cashFlow.balanced;
  return <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
    <section className={`${card} space-y-6`} aria-labelledby="acc-net">
      <div><h2 id="acc-net" className="text-xs font-bold text-white/60">{net < 0 ? t("Loss in this period", "خسارة هذه الفترة") : t("Profit in this period", "ربح هذه الفترة")}</h2>
        <p className={`mt-1 text-3xl font-black tabular-nums sm:text-4xl ${net < 0 ? "text-rose-400" : "text-emerald-400"}`}><bdi>{money(Math.abs(net))}</bdi></p>
        {was !== null && was !== 0 && <p className="mt-1 text-xs text-white/60">{was > 0 ? t(`${money(was)} better than the period before`, `أفضل من الفترة السابقة بمقدار ${money(was)}`) : t(`${money(-was)} less than the period before`, `أقل من الفترة السابقة بمقدار ${money(-was)}`)}</p>}</div>
      {p.income.total === 0 && p.expenses.total === 0 && p.goods.total === 0 ? <p className="text-sm text-white/60">{t("Nothing was recorded in this period.", "لم يُسجّل شيء في هذه الفترة.")}</p> :
      <ul className="space-y-4">{bars.map((b, i) => { const left = Math.max(0, Math.min(b.from, b.from + b.v)); return (
        <li key={b.k}><span className="mb-1.5 flex justify-between gap-3 text-xs"><span className="font-bold text-white/75">{b.label}</span><b className={`tabular-nums ${b.k === "out" && b.v > 0 ? "text-rose-400" : "text-white"}`}><bdi>{money(b.v)}</bdi></b></span>
          <span className="relative block h-3.5 overflow-hidden rounded-full rq-inset" aria-hidden="true"><motion.i className={`absolute inset-y-0 rounded-full ${b.look}`} style={{ insetInlineStart: `${(left / top) * 100}%`, width: `${Math.max((Math.min(Math.abs(b.v), top) / top) * 100, b.v ? 1 : 0)}%`, transformOrigin: isAr ? "right" : "left" }}
            initial={still ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.45, delay: i * 0.08, ease: "easeOut" }} /></span></li>); })}</ul>}
    </section>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{facts.map((f) => <div key={f.label} className={`${card} !p-4`}>
      <span className="flex items-center gap-2 text-xs font-bold text-white/65"><f.icon className="size-4 text-cyan-400" aria-hidden="true" />{f.label}</span><p className="mt-2 text-lg font-black tabular-nums text-white"><bdi>{money(f.v)}</bdi></p><p className="mt-1 text-[11px] text-white/60">{f.hint}</p></div>)}</div>
    <p className={`flex items-center gap-2 text-xs lg:col-span-2 ${fine ? "text-emerald-400" : "text-amber-300"}`}>{fine ? <CircleCheck className="size-4" aria-hidden="true" /> : <CircleAlert className="size-4" aria-hidden="true" />}{fine ? t("The books balance.", "الدفاتر متوازنة.") : t("The books do not balance. Do not use these numbers yet.", "الدفاتر غير متوازنة. لا تستخدم هذه الأرقام الآن.")}</p>
  </div>;
};

const Report: React.FC<{ table: ReturnType<typeof tableOf>; money: (n: number) => string; currency: string; t: T; onOpen: (a: { code: string; name: string }) => void }> = ({ table, money, currency, t, onOpen }) => (
  <section className={`${card} !p-0 overflow-hidden`}>
    {table.warn && <p role="alert" className="border-b border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">{t("This report does not add up. Do not use it yet.", "هذا التقرير غير متوازن. لا تستخدمه الآن.")}</p>}
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={table.title}><table className="w-full text-xs sm:text-sm">
      <thead><tr className="border-b border-white/10 text-[11px] text-white/60"><th scope="col" className="p-3 ps-5 text-start font-bold">{table.title} ({currency === "EGP" ? t("EGP", "ج.م") : currency})</th>{table.columns.map((c, i) => <th key={c} scope="col" className={`px-2 py-3 text-end font-bold sm:px-3 last:pe-5 ${i > 0 && table.columns.length === 2 ? "hidden sm:table-cell" : ""}`}>{c}</th>)}</tr></thead>
      <tbody>{table.rows.map((r, i) => <tr key={`${r.code ?? r.label}-${i}`} className={r.kind === "result" ? "bg-cyan-500/10" : r.kind === "sum" ? "border-t border-white/10" : ""}>
        <th scope="row" className={`p-3 ps-5 text-start ${r.kind === "line" ? "font-medium text-white/80" : r.kind === "head" ? "pt-5 text-xs font-black text-cyan-400" : "font-black text-white"}`}>
          {r.code ? <button type="button" className="-my-3 min-h-11 cursor-pointer text-start underline-offset-4 hover:underline" onClick={() => onOpen({ code: r.code!, name: r.label })}>{r.label}</button> : r.label}</th>
        {table.columns.map((c, k) => <td key={c} className={`whitespace-nowrap px-2 py-3 text-end tabular-nums sm:px-3 last:pe-5 ${k > 0 && table.columns.length === 2 ? "hidden sm:table-cell" : ""} ${r.kind === "line" ? "text-white/80" : "font-black text-white"}`}>{r.values[k] === undefined ? "" : <bdi>{money(r.values[k]!)}</bdi>}</td>)}</tr>)}</tbody>
    </table></div>
    {table.rows.length <= 1 && <p className="p-5 text-sm text-white/60">{t("Nothing was recorded in this period.", "لم يُسجّل شيء في هذه الفترة.")}</p>}
  </section>
);

/** Every movement of one account, with its running balance. */
const Ledger: React.FC<{ code: string; name: string; period: { from: string; to: string }; onClose: () => void }> = ({ code, name, period, onClose }) => {
  const { t, isAr, money } = useCrm(); const l = useLoad(() => accountsApi.ledger(code, period.from, period.to), [code, period.from, period.to]);
  const owed = /^[234]/.test(code) ? -1 : 1;
  return <Modal title={name} onClose={onClose} wide>
    {!l.data ? (l.error ? <ErrorBox message={l.error} onRetry={l.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : l.data.data.length === 0 ? <p className="text-sm text-white/60">{t("No movements in this period.", "لا توجد حركات في هذه الفترة.")}</p> :
      <ul className="divide-y divide-white/5">{l.data.data.map((r) => <li key={r.entry_id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
        <span className="min-w-0"><span className="block truncate font-bold text-white" dir="auto">{r.memo}</span><span className="text-[11px] text-white/60">{periodDay(r.entry_date, isAr)} · {t("No.", "رقم")} {t(String(r.entry_no), String(r.entry_no))}</span></span>
        <span className="shrink-0 text-end tabular-nums"><b className="block text-white"><bdi>{money(owed * (Number(r.debit) - Number(r.credit)))}</bdi></b><span className="text-[11px] text-white/60">{t("Balance", "الرصيد")} <bdi>{money(owed * Number(r.balance))}</bdi></span></span></li>)}</ul>}
    {!!l.data && l.data.total > l.data.data.length && <p className={`${tile} text-xs text-white/60`}>{t(`Showing the first ${l.data.data.length} of ${l.data.total}. Choose a shorter period to see the rest.`, `تظهر أول ${l.data.data.length} من ${l.data.total}. اختر فترة أقصر لرؤية الباقي.`)}</p>}
  </Modal>;
};
const periodDay = (d: string, isAr: boolean) => new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
