import { apiRequest } from "../../lib/api";

export type Bi = { en: string; ar: string };
export interface Books { on: boolean; start?: string; currency?: string; closedThrough?: string | null; lockedThrough?: string | null; entries?: number; problems?: number; today?: string; yearMonth?: number }
export interface Line { code: string; name: Bi; amount: number; before?: number }
export interface Section { lines: Line[]; total: number; before?: number }
export interface Sum { amount: number; before?: number }
export interface Statements {
  period: { from: string; to: string }; before: { from: string; to: string } | null;
  profitLoss: { income: Section; goods: Section; gross: Sum; expenses: Section; net: Sum };
  balanceSheet: { assets: Section; owed: Section; equity: Section; openProfit: Sum; balanced: boolean };
  cashFlow: { start: number; moves: { bucket: string; amount: number }[]; end: number; balanced: boolean };
  vat: { onSales: number; onPurchases: number; toPay: number };
  trialBalance: { code: string; name: Bi; opening: number; debit: number; credit: number; closing: number }[];
  /** The accountant's order. A server from before this version does not send it. */
  incomeStatement?: { id: IncomeId; kind: "line" | "less" | "sum" | "result"; amount: number; lines?: { code: string; name: Bi; amount: number }[] }[];
  ageing: { suppliers: { current: number; d30: number; d60: number; d90: number; total: number } };
}
export type IncomeId = "sales" | "returns" | "discounts" | "netSales" | "openingStock" | "purchases" | "closingStock" | "cost" | "gross" | "selling" | "admin" | "operating" | "otherIncome" | "beforeTax" | "tax" | "net";
export const INCOME: Record<IncomeId, Bi> = {
  sales: { en: "Sales", ar: "المبيعات" }, returns: { en: "Less: sales returns", ar: "يطرح: مردودات المبيعات" }, discounts: { en: "Less: discounts given", ar: "يطرح: خصومات ممنوحة" }, netSales: { en: "Net sales", ar: "صافي المبيعات" },
  openingStock: { en: "Opening stock", ar: "مخزون أول المدة" }, purchases: { en: "Add: net purchases", ar: "يضاف: صافي المشتريات" }, closingStock: { en: "Less: closing stock", ar: "يطرح: مخزون آخر المدة" }, cost: { en: "Cost of sales", ar: "تكلفة المبيعات" }, gross: { en: "Gross profit", ar: "مجمل الربح" },
  admin: { en: "Less: general and administrative expenses", ar: "يطرح: مصروفات إدارية وعمومية" }, selling: { en: "Less: selling and distribution expenses", ar: "يطرح: مصروفات بيع وتوزيع" }, operating: { en: "Operating profit", ar: "ربح التشغيل" },
  otherIncome: { en: "Add: other income", ar: "يضاف: إيرادات أخرى" }, beforeTax: { en: "Profit before tax", ar: "الربح قبل الضريبة" }, tax: { en: "Less: income tax", ar: "يطرح: ضريبة الدخل" }, net: { en: "Net profit", ar: "صافي الربح" },
};
export interface Entry { id: string; entry_no: number; entry_date: string; source: string; kind: string; memo: string; by_name: string | null; lines: { code: string; debit: number; credit: number }[] }
export interface LedgerRow { entry_id: string; entry_no: number; entry_date: string; memo: string; debit: number; credit: number; balance: number }
export interface Account { code: string; name: string; name_ar: string; is_active: boolean }
export interface Checks {
  balanced: boolean; problems: number; customersMatch: boolean; stockMatch: boolean; cash: number; bank: number; wallets: number; cards: number; customersOwe: number; suppliersOwed: number;
  billsUnpaid: number; vatToPay: number; stockValue: number; productsWithoutCost: number; otherCurrency: number; openingGiven: boolean;
}

/** The server explains in English; these are the ones a person can meet here. */
export const AR_ERROR: Record<string, string> = {
  accounting_not_ready: "الحسابات غير متاحة على هذا الخادم بعد.", books_off: "شغّل الحسابات أولًا.", period_closed: "هذا الشهر مقفل.", month_not_over: "يمكن إقفال الشهر بعد انتهائه.", books_problems: "بعض المستندات لم تدخل الحسابات بعد.",
  entry_unbalanced: "المدين لا يساوي الدائن.", entry_lines: "كل سطر يحتاج حسابًا ومبلغًا واحدًا.", account_managed: "هذا الحساب يحسبه رقيمو من مستنداتك.", account_unknown: "اختر حسابًا من القائمة.", already_reversed: "هذا القيد معكوس بالفعل.",
  entry_from_document: "هذا القيد من مستند. صحّح المستند وستتبعه الحسابات.", year_locked: "هذه السنة مقفلة. افتح السنة أولًا.", months_open: "أقفل كل شهور السنة أولًا.", year_order: "أقفل السنوات بالترتيب.", reason_required: "اكتب السبب.", memo_required: "اكتب سبب القيد.",
  main_account: "هذا حسابك الأساسي من نوعه، فيبقى مفعّلًا. يمكنك تغيير اسمه.", amounts_differ: "المبلغان غير متساويين.", already_matched: "هذا السطر مطابق بالفعل.", not_found: "لم نجد هذا السجل.", invalid_range: "راجع المبلغ والتاريخ.", conflict: "هذا الاسم موجود بالفعل.",
  network: "تعذّر الاتصال. راجع الإنترنت وحاول مرة أخرى.", timeout: "استغرق الاتصال وقتًا طويلًا. حاول مرة أخرى.",
};
export async function ok<T>(p: Promise<{ success: boolean; data?: T; error?: string; code?: string }>, right: (d: T) => boolean = () => true): Promise<T> {
  const r = await p;
  if (!r.success || r.data == null || !right(r.data)) {
    const ar = typeof document !== "undefined" && document.documentElement.lang === "ar";
    throw new Error(ar ? AR_ERROR[r.code ?? ""] ?? "تعذّر إتمام الطلب. حاول مرة أخرى." : r.error || "Could not load your accounts.");
  }
  return r.data;
}
export const send = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });
export const span = (from: string, to: string) => `from=${from}&to=${to}`;
export const accountsApi = {
  state: () => ok(apiRequest<Books>("/accounting/state"), (d) => typeof d.on === "boolean"),
  start: (start?: string) => ok(apiRequest<Books>("/accounting/start", send("POST", start ? { start } : {}))),
  statements: (from: string, to: string) => ok(apiRequest<Statements>(`/accounting/statements?${span(from, to)}&compare=true`), (d) => !!d.profitLoss && !!d.balanceSheet),
  accounts: () => ok(apiRequest<{ data: Account[] }>("/accounting/accounts")).then((r) => (Array.isArray(r) ? (r as Account[]) : r.data)),
  ledger: (code: string, from: string, to: string) => ok(apiRequest<{ data: LedgerRow[]; total: number }>(`/accounting/accounts/${code}?${span(from, to)}&limit=200`)),
  journal: (from: string, to: string, offset = 0) => ok(apiRequest<{ data: Entry[]; total: number }>(`/accounting/journal?${span(from, to)}&limit=30&offset=${offset}`)),
  /** All entries of a period, page by page. Stops with an error when a page is missing: half a journal must never look whole. */
  wholeJournal: async (from: string, to: string): Promise<Entry[]> => {
    const all = new Map<string, Entry>();
    for (let offset = 0, total = 1; offset < total; offset += 200) {
      const page = await ok(apiRequest<{ data: Entry[]; total: number }>(`/accounting/journal?${span(from, to)}&limit=200&offset=${offset}`));
      total = Number(page.total) || 0; for (const e of page.data) all.set(e.id, e);
      if (offset + 200 >= total && all.size < total) throw new Error(document.documentElement.lang === "ar" ? "تغيّر دفتر اليومية أثناء القراءة. حاول مرة أخرى." : "The journal changed while it was read. Please try again.");
    }
    return [...all.values()];
  },
  post: (b: { key: string; date: string; memo: string; lines: { code: string; debit?: number; credit?: number }[] }) => ok(apiRequest<{ id: string }>("/accounting/journal", send("POST", b))),
  reverse: (id: string, date: string, reason: string) => ok(apiRequest<{ id: string }>(`/accounting/journal/${id}/reverse`, send("POST", { date, reason }))),
  opening: (balances: Record<string, number>) => ok(apiRequest<Record<string, number>>("/accounting/opening", send("PUT", { balances }))),
  checks: (to: string) => ok(apiRequest<Checks>(`/accounting/checks?to=${to}`)),
  close: (month: string) => ok(apiRequest<Books>("/accounting/close", send("POST", { month }))),
  reopen: (month: string, reason: string) => ok(apiRequest<Books>("/accounting/reopen", send("POST", { month, reason }))),
  closeYear: (yearEnd: string) => ok(apiRequest<Books>("/accounting/close-year", send("POST", { yearEnd }))),
  reopenYear: (reason: string) => ok(apiRequest<Books>("/accounting/reopen-year", send("POST", { reason }))),
};

// ── Time. Days are plain YYYY-MM-DD text, so no time zone can move them. ──
export type Kind = "month" | "quarter" | "year";
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const parts = (day: string) => [Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1] as const;
/** The month, quarter or year a day is in. Quarters and years follow the month the business starts its year. */
export function periodOf(kind: Kind, day: string, yearMonth = 1): { from: string; to: string } {
  const [y, m] = parts(day); const len = kind === "month" ? 1 : kind === "quarter" ? 3 : 12;
  const back = (((m - (yearMonth - 1)) % len) + len) % len;
  return { from: iso(y, m - back, 1), to: iso(y, m - back + len, 0) };
}
export const step = (from: string, kind: Kind, by: number) => { const [y, m] = parts(from); return iso(y, m + by * (kind === "month" ? 1 : kind === "quarter" ? 3 : 12), 1); };
export type MonthState = "locked" | "closed" | "ready" | "waiting" | "now";
/** Every month since the first day, newest first. "ready" is the one to close next. */
export function months(b: Books): { from: string; to: string; state: MonthState }[] {
  const out: { from: string; to: string; state: MonthState }[] = []; if (!b.start || !b.today) return out;
  let next = true;
  for (let d = b.start; d <= b.today; d = step(d, "month", 1)) {
    const p = periodOf("month", d);
    const state: MonthState = b.lockedThrough && p.to <= b.lockedThrough ? "locked" : b.closedThrough && p.to <= b.closedThrough ? "closed" : p.to >= b.today ? "now" : next ? "ready" : "waiting";
    if (state === "ready") next = false;
    out.push({ ...p, state });
  }
  return out.reverse();
}
/** The year that can be closed now: every month in it is closed and it is not locked yet. */
export function yearToClose(b: Books): string | null {
  if (!b.start || !b.closedThrough) return null;
  const [y, m] = parts(b.lockedThrough ?? b.start); const first = b.lockedThrough ? iso(y, m + 1, 1) : b.start;
  const end = periodOf("year", first, b.yearMonth ?? 1).to;
  return end <= b.closedThrough ? end : null;
}
export const periodName = (p: { from: string; to: string }, kind: Kind, isAr: boolean) => {
  const f = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-GB", { ...o, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  if (kind === "month") return f(p.from, { month: "long", year: "numeric" });
  if (kind === "year" && p.from.slice(5) === "01-01") return f(p.from, { year: "numeric" });
  return `${f(p.from, { month: "short", ...(p.from.slice(0, 4) === p.to.slice(0, 4) ? {} : { year: "numeric" }) })} – ${f(p.to, { month: "short", year: "numeric" })}`;
};

export const BUCKET: Record<string, Bi> = {
  opening: { en: "Already there", ar: "رصيد أول المدة" }, customers: { en: "From customers", ar: "من العملاء" }, refunds: { en: "Refunds to customers", ar: "مبالغ ردّت للعملاء" },
  salaries: { en: "Salaries", ar: "الرواتب" }, suppliers: { en: "To suppliers", ar: "للموردين" }, expenses: { en: "Other expenses", ar: "مصروفات أخرى" }, taxes: { en: "Taxes", ar: "الضرائب" },
  investing: { en: "Equipment and furniture", ar: "أصول ومعدات" }, financing: { en: "Owner and loans", ar: "المالك والقروض" },
};
export const SOURCE: Record<string, Bi> = {
  invoice: { en: "Invoice", ar: "فاتورة" }, payment: { en: "Payment", ar: "دفعة" }, return: { en: "Return", ar: "مرتجع" }, expense: { en: "Expense", ar: "مصروف" }, expense_paid: { en: "Bill paid", ar: "سداد مستحق" },
  stock: { en: "Stock", ar: "مخزون" }, order: { en: "Goods", ar: "بضاعة" }, stock_open: { en: "First stock", ar: "مخزون أول" }, opening: { en: "Opening", ar: "افتتاحي" }, manual: { en: "By hand", ar: "يدوي" },
  supplier_payment: { en: "Supplier payment", ar: "سداد مورد" }, transfer: { en: "Transfer", ar: "تحويل" },
  spread: { en: "Monthly share", ar: "نصيب الشهر" }, year: { en: "Year", ar: "إقفال سنة" },
};

/** What is wrong with an entry written by hand, or null when it can be saved. */
export function entryProblem(lines: { code: string; debit: number; credit: number }[]): "lines" | "unbalanced" | null {
  const used = lines.filter((l) => l.code && (l.debit > 0) !== (l.credit > 0));
  if (used.length < 2 || used.length !== lines.filter((l) => l.code || l.debit || l.credit).length) return "lines";
  return Math.round(used.reduce((s, l) => s + l.debit - l.credit, 0) * 100) === 0 ? null : "unbalanced";
}

// ── The same rows on screen, in Excel and on paper ──
export type ReportId = "income" | "profit" | "balance" | "cash" | "trial";
export interface Row { kind: "head" | "line" | "sum" | "result"; label: string; code?: string; values: (number | undefined)[] }
export interface Table { title: string; columns: string[]; rows: Row[]; warn: boolean }
export function tableOf(id: ReportId, s: Statements, isAr: boolean): Table {
  const t = (en: string, ar: string) => (isAr ? ar : en); const n = (b: Bi) => (isAr ? b.ar : b.en);
  const sect = (head: string, sum: string, x: Section): Row[] => x.lines.length === 0 ? [] : [{ kind: "head", label: head, values: [] },
    ...x.lines.map((l): Row => ({ kind: "line", label: n(l.name), code: l.code, values: [l.amount, l.before] })), { kind: "sum", label: sum, values: [x.total, x.before] }];
  if (id === "income") return { title: t("Income statement", "قائمة الدخل"), columns: [t("Amount", "المبلغ")], warn: false, rows: (s.incomeStatement ?? []).flatMap((r): Row[] => [
    ...(r.id === "cost" ? [] : (r.lines ?? []).map((l): Row => ({ kind: "line", label: n(l.name), code: l.code, values: [l.amount] }))),
    { kind: r.kind === "result" ? "result" : r.kind === "sum" || r.lines?.length ? "sum" : "line", label: r.id === "net" && r.amount < 0 ? t("Net loss", "صافي الخسارة") : n(INCOME[r.id]), values: [r.amount] }]) };
  const two = [t("This period", "هذه الفترة"), t("Before", "الفترة السابقة")];
  if (id === "profit") { const p = s.profitLoss; return { title: t("Profit and loss", "الأرباح والخسائر"), columns: two, warn: false, rows: [
    ...sect(t("Income", "الإيرادات"), t("Total income", "إجمالي الإيرادات"), p.income), ...sect(t("Cost of what was sold", "تكلفة المبيعات"), t("Total cost", "إجمالي التكلفة"), p.goods),
    ...(p.goods.lines.length ? [{ kind: "sum", label: t("Profit before expenses", "مجمل الربح"), values: [p.gross.amount, p.gross.before] } as Row] : []),
    ...sect(t("Expenses", "المصروفات"), t("Total expenses", "إجمالي المصروفات"), p.expenses),
    { kind: "result", label: (p.net.amount < 0 ? t("Loss", "صافي الخسارة") : t("Profit", "صافي الربح")), values: [p.net.amount, p.net.before] }] }; }
  if (id === "balance") { const b = s.balanceSheet; return { title: t("Balance sheet", "الميزانية"), columns: two, warn: !b.balanced, rows: [
    ...sect(t("What the business has", "ما تملكه المنشأة"), t("Total", "الإجمالي"), b.assets), ...sect(t("What it owes", "ما عليها"), t("Total owed", "إجمالي الالتزامات"), b.owed),
    ...sect(t("The owner's share", "حقوق المالك"), t("Total before this year's profit", "الإجمالي قبل ربح السنة"), b.equity),
    { kind: "sum", label: t("Profit of the open year", "ربح السنة المفتوحة"), values: [b.openProfit.amount, b.openProfit.before] },
    { kind: "result", label: t("Owed + the owner's share", "الالتزامات + حقوق المالك"), values: [round(b.owed.total + b.equity.total + b.openProfit.amount), s.before ? round((b.owed.before ?? 0) + (b.equity.before ?? 0) + (b.openProfit.before ?? 0)) : undefined] }] }; }
  if (id === "cash") { const c = s.cashFlow; return { title: t("Cash flow", "التدفقات النقدية"), columns: [t("Amount", "المبلغ")], warn: !c.balanced, rows: [
    { kind: "sum", label: t("Money at the start", "النقدية أول الفترة"), values: [c.start] }, ...c.moves.map((m): Row => ({ kind: "line", label: n(BUCKET[m.bucket] ?? BUCKET.expenses), values: [m.amount] })),
    { kind: "result", label: t("Money at the end", "النقدية آخر الفترة"), values: [c.end] }] }; }
  const all = s.trialBalance; const sum = (k: "opening" | "debit" | "credit" | "closing") => round(all.reduce((a, r) => a + r[k], 0));
  return { title: t("Trial balance", "ميزان المراجعة"), columns: [t("Start", "أول المدة"), t("Debit", "مدين"), t("Credit", "دائن"), t("End", "آخر المدة")], warn: sum("closing") !== 0 || sum("debit") !== sum("credit"), rows: [
    ...all.map((r): Row => ({ kind: "line", label: n(r.name), code: r.code, values: [r.opening, r.debit, r.credit, r.closing] })), { kind: "result", label: t("Total", "الإجمالي"), values: [sum("opening"), sum("debit"), sum("credit"), sum("closing")] }] };
}
const round = (v: number) => Math.round(v * 100) / 100 || 0;
