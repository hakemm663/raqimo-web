import { esc, printHtml, REPORT_CSS } from "../../lib/printReport";
import { saveFile } from "../../lib/saveFile";
import { makeXlsx, type XlsxSheet } from "../../lib/xlsx";
import { ageingSheet, accountName, centersSheet, matchSheet, materialsSheet, moneySheet, reportsApi, type Side, statementsSheet } from "./reports";
import { type Account, accountsApi, type Books, type Entry, type ReportId, months, type MonthState, periodName, SOURCE, type Statements, type Table, tableOf } from "./model";

export const sheetOf = (t: Table, period: string, isAr: boolean): XlsxSheet => ({
  name: t.title, rtl: isAr,
  columns: [{ header: isAr ? "الحساب" : "Account", width: 10 }, { header: period, width: 42 }, ...t.columns.map((header) => ({ header, type: "money" as const, width: 18 }))],
  rows: t.rows.map((r) => [r.code ?? "", r.label, ...t.columns.map((_, i) => r.values[i] ?? null)]),
  strong: t.rows.flatMap((r, i) => (r.kind === "line" ? [] : [i])),
});
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The Overview tab as a table: the same numbers, in the same order. */
export function overviewSheet(s: Statements, period: string, isAr: boolean): XlsxSheet {
  const t = (en: string, ar: string) => (isAr ? ar : en); const p = s.profitLoss;
  const owed = s.balanceSheet.assets.lines.find((l) => l.code === "1100")?.amount ?? 0;
  return { name: t("Overview", "نظرة عامة"), rtl: isAr, columns: [{ header: period, width: 42 }, { header: t("Amount", "المبلغ"), type: "money", width: 18 }], strong: [3], rows: [
    [t("Income", "الإيرادات"), p.income.total], [t("Cost of what was sold", "تكلفة المبيعات"), p.goods.total], [t("Expenses", "المصروفات"), p.expenses.total],
    [p.net.amount < 0 ? t("Loss in this period", "خسارة هذه الفترة") : t("Profit in this period", "ربح هذه الفترة"), p.net.amount],
    [t("Money you have", "الأموال المتاحة"), s.cashFlow.end], [t("Customers owe you", "لك عند العملاء"), owed], [t("You owe suppliers", "عليك للموردين"), s.ageing.suppliers.total],
    [s.vat.toPay < 0 ? t("VAT to get back", "ضريبة لك") : t("VAT to pay", "ضريبة مستحقة"), Math.abs(s.vat.toPay)],
  ] };
}
export const MONTH_WORD: Record<MonthState, [string, string]> = { locked: ["Year closed", "السنة مقفلة"], closed: ["Closed", "مقفل"], ready: ["Ready to close", "جاهز للإقفال"], waiting: ["After the month before", "بعد الشهر السابق"], now: ["Still running", "لم ينتهِ بعد"] };
/** The Closing tab as a table: every month since the first day, and where it stands. */
export function closingSheet(books: Books, isAr: boolean): XlsxSheet {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return { name: t("Closing", "الإقفال"), rtl: isAr, columns: [{ header: t("Month", "الشهر"), width: 24 }, { header: t("From", "من"), type: "date", width: 13 }, { header: t("To", "إلى"), type: "date", width: 13 }, { header: t("State", "الحالة"), width: 26 }],
    rows: months(books).map((m) => [periodName(m, "month", isAr), m.from, m.to, t(...MONTH_WORD[m.state])]) };
}
/** Every journal line, oldest first, with its totals. */
export function journalSheet(entries: Entry[], accounts: Account[], isAr: boolean): XlsxSheet {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const named = new Map(accounts.map((a) => [a.code, isAr ? a.name_ar : a.name])); const last = [...entries].sort((a, b) => a.entry_no - b.entry_no);
  const lines = last.flatMap((e) => e.lines.map((l) => [e.entry_no, e.entry_date, e.kind === "reversal" ? t("Reversal", "عكس") : SOURCE[e.source] ? t(SOURCE[e.source].en, SOURCE[e.source].ar) : e.source, e.memo, l.code, named.get(l.code) ?? "", l.debit || null, l.credit || null, e.by_name ?? "Raqimo"]));
  const sum = (k: "debit" | "credit") => Math.round(last.reduce((a, e) => a + e.lines.reduce((b, l) => b + Number(l[k]), 0), 0) * 100) / 100;
  return { name: t("Journal", "دفتر اليومية"), rtl: isAr, strong: [lines.length], rows: [...lines, ["", "", "", t("Total", "الإجمالي"), "", "", sum("debit"), sum("credit"), ""]],
    columns: [{ header: t("No.", "رقم القيد"), type: "number", width: 10 }, { header: t("Date", "التاريخ"), type: "date", width: 13 }, { header: t("Type", "النوع"), width: 16 }, { header: t("Description", "البيان"), width: 40 }, { header: t("Account no.", "رقم الحساب"), width: 13 }, { header: t("Account", "الحساب"), width: 30 },
      { header: t("Debit", "مدين"), type: "money", width: 16 }, { header: t("Credit", "دائن"), type: "money", width: 16 }, { header: t("Written by", "كتبه"), width: 18 }] };
}

/** Everything an accountant asks for, in one file: a sheet for every tab of this page, and VAT. */
export function accountantSheets(s: Statements, entries: Entry[], accounts: Account[], period: string, isAr: boolean, books: Books): XlsxSheet[] {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return [overviewSheet(s, period, isAr), ...(s.incomeStatement ? [sheetOf(tableOf("income", s, isAr), period, isAr)] : []), ...(["profit", "balance", "cash", "trial"] as ReportId[]).map((id) => sheetOf(tableOf(id, s, isAr), period, isAr)),
    { name: t("VAT", "ضريبة القيمة المضافة"), rtl: isAr, columns: [{ header: period, width: 42 }, { header: t("Amount", "المبلغ"), type: "money", width: 18 }], strong: [2],
      rows: [[t("VAT on sales", "ضريبة على المبيعات"), s.vat.onSales], [t("VAT on purchases", "ضريبة على المشتريات"), s.vat.onPurchases], [s.vat.toPay < 0 ? t("VAT to get back", "ضريبة لك") : t("VAT to pay", "ضريبة مستحقة"), Math.abs(s.vat.toPay)]] },
    journalSheet(entries, accounts, isAr), closingSheet(books, isAr)];
}
export interface MadeFile { blob: Blob; name: string; sheets: number; rows: number; /** Statements that did not fit in the file. */ left?: number }
const make = (sheets: XlsxSheet[], name: string): MadeFile => ({ blob: new Blob([makeXlsx(sheets)], { type: XLSX }), name: `${name}.xlsx`, sheets: sheets.length, rows: sheets.reduce((n, s) => n + s.rows.length, 0) });
/** Statements are read one by one, so a very large business gets its biggest balances and is told how many are missing. */
const MOST = 60;
async function each<A, B>(list: A[], go: (a: A) => Promise<B>): Promise<B[]> { const out: B[] = []; for (let i = 0; i < list.length; i += 6) out.push(...(await Promise.all(list.slice(i, i + 6).map(go)))); return out; }
type Span = { from: string; to: string };
const upTo = (books: Books, p: Span): Span => ({ from: p.from, to: p.to > books.today! ? books.today! : p.to });
async function partySheets(side: Side, books: Books, p: Span, isAr: boolean): Promise<{ sheets: XlsxSheet[]; left: number }> {
  const q = upTo(books, p); const a = await reportsApi.ageing(side, q.to); const who = [...a.rows].filter((r) => r.id).sort((x, y) => Math.abs(y.total) - Math.abs(x.total));
  const all = await each(who.slice(0, MOST), (r) => reportsApi.statement(side, r.id!, q.from, q.to));
  return { sheets: [ageingSheet(side, a, isAr), statementsSheet(side, all, q, isAr)], left: Math.max(0, who.length - MOST) };
}
async function moneySheets(books: Books, p: Span, isAr: boolean): Promise<XlsxSheet[]> {
  const q = upTo(books, p); const list = (await reportsApi.money(q.to)).filter((a) => a.isActive || Number(a.balance)); const named = (a: (typeof list)[number]) => accountName(a, isAr);
  const [moves, match] = await Promise.all([each(list, async (a) => ({ name: named(a), s: await reportsApi.moneyStatement(a, q.from, q.to) })), each(list.filter((a) => a.id && a.isActive), async (a) => ({ name: named(a), m: await reportsApi.match(a.id!, q.from, q.to) }))]);
  const used = match.filter((x) => Number(x.m.bankLines) > 0);
  // Excel needs a different name for every sheet.
  return [moneySheet(moves, q, isAr), ...used.map((x, i) => { const one = matchSheet(x.name, x.m, isAr); return used.length > 1 ? { ...one, name: `${one.name} ${i + 1}` } : one; })];
}
async function centerSheets(p: Span, isAr: boolean): Promise<XlsxSheet[]> {
  const d = await reportsApi.centers(p.from, p.to); if (!d.rows.length) return [];
  const all = await each(d.rows.filter((r) => Number(r.materials)), (r) => reportsApi.center(r.id, p.from, p.to));
  return [centersSheet(d, isAr), ...(all.length ? [materialsSheet(all, isAr)] : [])];
}
export async function fileForAccountant(books: Books, p: Span, period: string, isAr: boolean): Promise<MadeFile> {
  const [s, accounts, entries, customers, suppliers, money, centers] = await Promise.all([accountsApi.statements(p.from, p.to), accountsApi.accounts(), accountsApi.wholeJournal(p.from, p.to),
    partySheets("customers", books, p, isAr), partySheets("suppliers", books, p, isAr), moneySheets(books, p, isAr), centerSheets(p, isAr)]);
  const base = accountantSheets(s, entries, accounts, period, isAr, books); const last = base.splice(-2);
  return { ...make([...base, ...customers.sheets, ...suppliers.sheets, ...money, ...centers, ...last], `raqimo-accountant-${p.from}-${p.to}`), left: customers.left + suppliers.left };
}
export type Tab = "now" | "customers" | "suppliers" | "bank" | "centers" | "reports" | "journal" | "close";
/** Only what is open on the screen. */
export async function fileForTab(tab: Tab, report: ReportId, books: Books, p: Span, period: string, isAr: boolean): Promise<MadeFile> {
  if (tab === "close") return make([closingSheet(books, isAr)], `raqimo-closing-${books.today}`);
  if (tab === "journal") { const [accounts, entries] = await Promise.all([accountsApi.accounts(), accountsApi.wholeJournal(p.from, p.to)]); return make([journalSheet(entries, accounts, isAr)], `raqimo-journal-${p.from}-${p.to}`); }
  if (tab === "customers" || tab === "suppliers") { const x = await partySheets(tab, books, p, isAr); return { ...make(x.sheets, `raqimo-${tab}-${p.from}-${p.to}`), left: x.left }; }
  if (tab === "bank") return make(await moneySheets(books, p, isAr), `raqimo-bank-${p.from}-${p.to}`);
  if (tab === "centers") { const x = await centerSheets(p, isAr); return make(x.length ? x : [centersSheet({ rows: [], noCenter: 0 }, isAr)], `raqimo-cost-centres-${p.from}-${p.to}`); }
  const s = await accountsApi.statements(p.from, p.to);
  return tab === "now" ? make([overviewSheet(s, period, isAr)], `raqimo-overview-${p.from}-${p.to}`) : make([sheetOf(tableOf(report, s, isAr), period, isAr)], `raqimo-${report}-${p.from}-${p.to}`);
}
/** One small table, saved at once. */
export const saveSheets = async (sheets: XlsxSheet[], name: string) => { await saveMade(make(sheets, name)); };
export const saveMade = (f: MadeFile) => saveFile(f.blob, f.name);

export function statementHtml(t: Table, o: { business?: string; period: string; isAr: boolean; money: (n: number) => string }): string {
  const cells = (v: (number | undefined)[]) => t.columns.map((_, i) => `<td class="v">${v[i] === undefined ? "" : `<bdi>${esc(o.money(v[i]!))}</bdi>`}</td>`).join("");
  return `<!doctype html><html lang="${o.isAr ? "ar" : "en"}" dir="${o.isAr ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc([t.title, o.business, o.period].filter(Boolean).join(" · "))}</title><style>${REPORT_CSS(o.isAr)}
.head td{font-weight:700;padding-top:14px;color:#1d4ed8}.sum td{font-weight:700;border-top:1px solid #94a3b8}.result td{font-weight:800;background:#0f172a;color:#fff;font-size:14px}.line td:first-child{padding-inline-start:22px}</style></head><body>
<div class="accent"></div><header><h1>${esc(t.title)}</h1><div class="meta">${o.business ? `<b><bdi>${esc(o.business)}</bdi></b>` : ""}${esc(o.period)}</div></header>
<table><thead><tr><th></th>${t.columns.map((c) => `<th class="v">${esc(c)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr class="${r.kind}"><td>${esc(r.label)}</td>${cells(r.values)}</tr>`).join("")}</tbody></table>
<footer>${o.isAr ? "أُنشئ بواسطة رقيمو · raqmio.com" : "Created with Raqimo · raqmio.com"}</footer></body></html>`;
}
export const printStatement = (t: Table, o: Parameters<typeof statementHtml>[1]) => printHtml(statementHtml(t, o));
