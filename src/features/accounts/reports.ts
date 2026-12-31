import { apiRequest } from "../../lib/api";
import type { XlsxSheet } from "../../lib/xlsx";
import { ok, send, span, type Bi, type Table } from "./model";

export type Side = "customers" | "suppliers";
export interface AgeRow { id: string | null; name: string | null; phone: string | null; total: number; notDue: number; d30: number; d60: number; d90: number; older: number; oldestDays: number; lastPaid: string | null }
export interface Ageing { rows: AgeRow[]; total: number; books: number; noName: number }
export interface PartyLine { day: string; kind: "invoice" | "payment" | "return" | "opening" | "goods" | "bill"; ref: string; doc: string; debit: number; credit: number; balance: number }
export interface PartyStatement { party: { id: string; name: string; phone: string | null }; opening: number; closing: number; debit: number; credit: number; lines: PartyLine[] }
export interface MoneyAccount { id: string | null; code: string; name: string | null; kindName: Bi; bank: string | null; lastDigits: string | null; isMain: boolean; isActive: boolean; balance: number; waiting: number }
export interface MoneyLine { key: string; day: string; memo: string; source: string; sourceId: string; party: string | null; in: number; out: number; balance: number; matched: boolean }
export interface MoneyStatement { account: { id: string | null; code: string; name: string | null }; opening: number; closing: number; in: number; out: number; lines: MoneyLine[] }
export interface BankRow { id: string; day: string; amount: number; memo: string }
export interface Match { books: number; bankShouldBe: number; bankLines: number; lastImport: string | null; matched: (BankRow & { how: "auto" | "hand"; bookDay: string; bookMemo: string })[]; onlyBank: BankRow[]; onlyBooks: { key: string; day: string; amount: number; memo: string; source: string }[] }
export interface CenterRow { id: string; name: string; project: string | null; isActive: boolean; expenses: number; materials: number; total: number; accounts: { code: string; name: Bi; amount: number }[] }
export interface CenterDetail { id: string; name: string; total: number; expenses: { day: string; memo: string; supplier: string | null; code: string; account: Bi; amount: number }[]; materials: { product: string; qty: number; amount: number; lastDay: string }[]; moves: { day: string; product: string; qty: number; amount: number }[] }
export interface Advice { id: string; level: "act" | "watch" | "tip" | "tax"; en: string; ar: string; amount?: number; view?: string; source?: string }
export interface Pick { accounts: { id: string; code: string; name: string; last_digits: string | null; is_default: boolean }[]; centers: { id: string; name: string }[]; suppliers: { id: string; name: string }[] }

const A = "/accounting";
export const reportsApi = {
  ageing: (side: Side, to: string, by: "due" | "issue" = "due") => ok(apiRequest<Ageing>(`${A}/parties/${side}/ageing?to=${to}&by=${by}`), (d) => Array.isArray(d.rows)),
  statement: (side: Side, id: string, from: string, to: string) => ok(apiRequest<PartyStatement>(`${A}/parties/${side}/${id}/statement?${span(from, to)}`), (d) => Array.isArray(d.lines)),
  addSupplier: (b: { name: string; phone?: string; openingOwed?: number }) => ok(apiRequest<{ id: string }>("/supply/suppliers", send("POST", b))),
  paySupplier: (b: { key: string; supplierId: string; date: string; amount: number; paidFrom: string; moneyAccountId?: string; note?: string }) => ok(apiRequest<{ id: string }>(`${A}/supplier-payments`, send("POST", b))),
  voidPayment: (id: string) => ok(apiRequest(`${A}/supplier-payments/${id}`, { method: "DELETE" })),
  money: (to: string) => ok(apiRequest<{ data: MoneyAccount[] } | MoneyAccount[]>(`${A}/money?to=${to}`)).then((r) => (Array.isArray(r) ? r : r.data)),
  addMoney: (b: { code: string; name: string; bank?: string; lastDigits?: string }) => ok(apiRequest<{ id: string }>(`${A}/money`, send("POST", b))),
  moneyStatement: (a: { id: string | null; code: string }, from: string, to: string) => ok(apiRequest<MoneyStatement>(`${A}/money/statement?${a.id ? `account=${a.id}` : `code=${a.code}`}&${span(from, to)}`), (d) => Array.isArray(d.lines)),
  transfer: (b: { key: string; fromId: string; toId: string; date: string; amount: number; note?: string }) => ok(apiRequest<{ id: string }>(`${A}/transfers`, send("POST", b))),
  voidTransfer: (id: string) => ok(apiRequest(`${A}/transfers/${id}`, { method: "DELETE" })),
  match: (id: string, from: string, to: string) => ok(apiRequest<Match>(`${A}/reconcile/${id}?${span(from, to)}`), (d) => Array.isArray(d.onlyBank)),
  pair: (id: string, from: string, to: string) => ok(apiRequest<Match>(`${A}/reconcile/${id}/pair`, send("POST", { from, to }))),
  importBank: (id: string, key: string, lines: { day: string; amount: number; memo: string }[]) => ok(apiRequest<{ added: number; already: number; matched: number }>(`${A}/reconcile/${id}/import`, send("POST", { key, lines }))),
  matchLine: (line: string, moveKey?: string) => ok(apiRequest(`${A}/bank-lines/${line}/match`, send("POST", moveKey ? { moveKey } : {}))),
  undoImport: (id: string) => ok(apiRequest<{ removed: number }>(`${A}/bank-imports/${id}`, { method: "DELETE" })),
  centers: (from: string, to: string) => ok(apiRequest<{ rows: CenterRow[]; noCenter: number }>(`${A}/centers?${span(from, to)}`), (d) => Array.isArray(d.rows)),
  center: (id: string, from: string, to: string) => ok(apiRequest<CenterDetail>(`${A}/centers/${id}?${span(from, to)}`)),
  addCenter: (name: string) => ok(apiRequest<{ id: string }>(`${A}/centers`, send("POST", { name }))),
  editCenter: (id: string, b: { name?: string; isActive?: boolean }) => ok(apiRequest(`${A}/centers/${id}`, send("PATCH", b))),
  advice: (to: string) => ok(apiRequest<{ readOn: string; data: Advice[] }>(`${A}/advice?to=${to}`), (d) => Array.isArray(d.data)),
  pick: () => ok(apiRequest<Pick>(`${A}/pick`), (d) => Array.isArray(d.accounts)),
};

type T = (en: string, ar: string) => string;
const say = (isAr: boolean): T => (en, ar) => (isAr ? ar : en);
export const AGES: { id: "notDue" | "d30" | "d60" | "d90" | "older"; en: string; ar: string; look: string }[] = [
  { id: "notDue", en: "Not due", ar: "لم يحن موعده", look: "bg-emerald-500" }, { id: "d30", en: "1–30 days", ar: "١–٣٠ يومًا", look: "bg-sky-500" }, { id: "d60", en: "31–60 days", ar: "٣١–٦٠ يومًا", look: "bg-amber-500" },
  { id: "d90", en: "61–90 days", ar: "٦١–٩٠ يومًا", look: "bg-orange-500" }, { id: "older", en: "Over 90 days", ar: "أكثر من ٩٠ يومًا", look: "bg-rose-500" }];
export const LINE: Record<PartyLine["kind"], Bi> = { invoice: { en: "Invoice", ar: "فاتورة" }, payment: { en: "Payment", ar: "دفعة" }, return: { en: "Return", ar: "مرتجع" }, opening: { en: "Owed before the books", ar: "رصيد أول المدة" }, goods: { en: "Goods received", ar: "بضاعة مستلمة" }, bill: { en: "Bill", ar: "فاتورة شراء" } };
export const accountName = (a: { name: string | null; lastDigits?: string | null; kindName?: Bi }, isAr: boolean) => (a.name ? `${a.name}${a.lastDigits ? ` (${a.lastDigits})` : ""}` : isAr ? a.kindName?.ar ?? "" : a.kindName?.en ?? "");

// ── The same tables in Excel ──
export function ageingSheet(side: Side, a: Ageing, isAr: boolean): XlsxSheet {
  const t = say(isAr); const sum = (k: (typeof AGES)[number]["id"] | "total") => Math.round(a.rows.reduce((s, r) => s + Number(r[k]), 0) * 100) / 100;
  const rows: unknown[][] = a.rows.map((r) => [r.name ?? t("No name", "بدون اسم"), r.phone ?? "", ...AGES.map((x) => Number(r[x.id])), Number(r.total), r.lastPaid]);
  rows.push([t("Total", "الإجمالي"), "", ...AGES.map((x) => sum(x.id)), sum("total"), null]);
  const strong = [rows.length - 1];
  if (Math.abs(a.noName) >= 0.01) { rows.push([t("In the books without a name", "في الدفاتر بدون اسم"), "", null, null, null, null, null, Number(a.noName), null], [t("Total in the books", "إجمالي الدفاتر"), "", null, null, null, null, null, Number(a.books), null]); strong.push(rows.length - 1); }
  return { name: side === "customers" ? t("Customer ageing", "أعمار ديون العملاء") : t("Supplier ageing", "أعمار مستحقات الموردين"), rtl: isAr, strong, rows,
    columns: [{ header: side === "customers" ? t("Customer", "العميل") : t("Supplier", "المورد"), width: 32 }, { header: t("Phone", "الهاتف"), width: 16 }, ...AGES.map((x) => ({ header: t(x.en, x.ar), type: "money" as const, width: 16 })), { header: t("Total", "الإجمالي"), type: "money", width: 16 }, { header: t("Last payment", "آخر دفعة"), type: "date", width: 13 }] };
}
/** One statement after another on one sheet: opening balance, every movement, closing balance. */
export function statementsSheet(side: Side, list: PartyStatement[], p: { from: string; to: string }, isAr: boolean): XlsxSheet {
  const t = say(isAr); const rows: unknown[][] = []; const strong: number[] = [];
  for (const s of list) {
    strong.push(rows.length); rows.push([s.party.name, p.from, t("Opening balance", "رصيد أول المدة"), "", null, null, Number(s.opening)]);
    for (const l of s.lines) rows.push([s.party.name, l.day, t(LINE[l.kind]?.en ?? l.kind, LINE[l.kind]?.ar ?? l.kind), l.ref, Number(l.debit) || null, Number(l.credit) || null, Number(l.balance)]);
    strong.push(rows.length); rows.push([s.party.name, p.to, t("Closing balance", "رصيد آخر المدة"), "", Number(s.debit), Number(s.credit), Number(s.closing)]);
  }
  return { name: side === "customers" ? t("Customer statements", "كشوف حساب العملاء") : t("Supplier statements", "كشوف حساب الموردين"), rtl: isAr, strong, rows,
    columns: [{ header: side === "customers" ? t("Customer", "العميل") : t("Supplier", "المورد"), width: 28 }, { header: t("Date", "التاريخ"), type: "date", width: 13 }, { header: t("Type", "البيان"), width: 20 }, { header: t("Reference", "المرجع"), width: 26 }, { header: t("Debit", "مدين"), type: "money", width: 16 }, { header: t("Credit", "دائن"), type: "money", width: 16 }, { header: t("Balance", "الرصيد"), type: "money", width: 16 }] };
}
export function moneySheet(list: { name: string; s: MoneyStatement }[], p: { from: string; to: string }, isAr: boolean): XlsxSheet {
  const t = say(isAr); const rows: unknown[][] = []; const strong: number[] = [];
  for (const { name, s } of list) {
    strong.push(rows.length); rows.push([name, p.from, t("Opening balance", "رصيد أول المدة"), "", null, null, Number(s.opening), ""]);
    for (const l of s.lines) rows.push([name, l.day, l.memo, l.party ?? "", Number(l.in) || null, Number(l.out) || null, Number(l.balance), l.matched ? t("Yes", "نعم") : ""]);
    strong.push(rows.length); rows.push([name, p.to, t("Closing balance", "رصيد آخر المدة"), "", Number(s.in), Number(s.out), Number(s.closing), ""]);
  }
  return { name: t("Bank and cash", "البنك والنقدية"), rtl: isAr, strong, rows, columns: [{ header: t("Account", "الحساب"), width: 26 }, { header: t("Date", "التاريخ"), type: "date", width: 13 }, { header: t("Description", "البيان"), width: 38 }, { header: t("Name", "الاسم"), width: 24 },
    { header: t("In", "وارد"), type: "money", width: 16 }, { header: t("Out", "منصرف"), type: "money", width: 16 }, { header: t("Balance", "الرصيد"), type: "money", width: 16 }, { header: t("Matched with the bank", "مطابق للبنك"), width: 18 }] };
}
export function matchSheet(name: string, m: Match, isAr: boolean): XlsxSheet {
  const t = say(isAr); const total = (l: { amount: number }[]) => Math.round(l.reduce((s, r) => s + Number(r.amount), 0) * 100) / 100;
  const block = (label: string, l: { day: string; memo: string; amount: number }[]): unknown[][] => l.map((r) => [label, r.day, r.memo, Number(r.amount)]);
  const only = t("Only in Raqimo", "في رقيمو فقط"), bank = t("Only at the bank", "في البنك فقط");
  const rows = [[t("Balance in Raqimo", "الرصيد في رقيمو"), null, name, Number(m.books)], ...block(only, m.onlyBooks), [only, null, t("Total", "الإجمالي"), total(m.onlyBooks)], ...block(bank, m.onlyBank), [bank, null, t("Total", "الإجمالي"), total(m.onlyBank)],
    [t("The bank should show", "المفروض يظهر في البنك"), null, "", Number(m.bankShouldBe)], ...block(t("Agreed", "متطابق"), m.matched)];
  const a = 1 + m.onlyBooks.length, b = a + 1 + m.onlyBank.length;
  return { name: t("Bank matching", "التسوية البنكية"), rtl: isAr, rows, strong: [0, a, b, b + 1], columns: [{ header: t("Group", "المجموعة"), width: 24 }, { header: t("Date", "التاريخ"), type: "date", width: 13 }, { header: t("Description", "البيان"), width: 44 }, { header: t("Amount", "المبلغ"), type: "money", width: 18 }] };
}
export function centersSheet(d: { rows: CenterRow[]; noCenter: number }, isAr: boolean): XlsxSheet {
  const t = say(isAr); const sum = (k: "expenses" | "materials" | "total") => Math.round(d.rows.reduce((s, r) => s + Number(r[k]), 0) * 100) / 100;
  const rows: unknown[][] = d.rows.flatMap((r) => [[r.name, "", Number(r.expenses), Number(r.materials), Number(r.total)], ...r.accounts.map((a) => [r.name, isAr ? a.name.ar : a.name.en, null, null, Number(a.amount)])]);
  const strong: number[] = []; let i = 0; for (const r of d.rows) { strong.push(i); i += 1 + r.accounts.length; }
  rows.push([t("Total", "الإجمالي"), "", sum("expenses"), sum("materials"), sum("total")], [t("Expenses without a cost centre", "مصروفات بدون مركز تكلفة"), "", null, null, Number(d.noCenter)]); strong.push(i);
  return { name: t("Cost centres", "مراكز التكلفة"), rtl: isAr, rows, strong, columns: [{ header: t("Cost centre", "مركز التكلفة"), width: 30 }, { header: t("Account", "الحساب"), width: 32 }, { header: t("Expenses", "مصروفات"), type: "money", width: 16 }, { header: t("Materials", "خامات"), type: "money", width: 16 }, { header: t("Total", "الإجمالي"), type: "money", width: 16 }] };
}
export function materialsSheet(list: CenterDetail[], isAr: boolean): XlsxSheet {
  const t = say(isAr);
  return { name: t("Materials used", "حركة خامات المواقع"), rtl: isAr, rows: list.flatMap((c) => c.moves.map((m) => [c.name, m.day, m.product, Number(m.qty), Number(m.amount)])),
    columns: [{ header: t("Cost centre", "مركز التكلفة"), width: 28 }, { header: t("Date", "التاريخ"), type: "date", width: 13 }, { header: t("Product", "الصنف"), width: 34 }, { header: t("Quantity", "الكمية"), type: "number", width: 12 }, { header: t("Value", "القيمة"), type: "money", width: 16 }] };
}

/** A statement as a table, for paper. */
export function statementTable(s: PartyStatement, isAr: boolean): Table {
  const t = say(isAr); const day = (d: string) => new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  return { title: `${t("Statement of account", "كشف حساب")}: ${s.party.name}`, warn: false, columns: [t("Debit", "مدين"), t("Credit", "دائن"), t("Balance", "الرصيد")], rows: [
    { kind: "sum", label: t("Opening balance", "رصيد أول المدة"), values: [undefined, undefined, Number(s.opening)] },
    ...s.lines.map((l) => ({ kind: "line" as const, label: `${day(l.day)} · ${t(LINE[l.kind]?.en ?? l.kind, LINE[l.kind]?.ar ?? l.kind)}${l.ref ? ` ${l.ref}` : ""}`, values: [Number(l.debit) || undefined, Number(l.credit) || undefined, Number(l.balance)] })),
    { kind: "result", label: t("Closing balance", "رصيد آخر المدة"), values: [Number(s.debit), Number(s.credit), Number(s.closing)] }] };
}
