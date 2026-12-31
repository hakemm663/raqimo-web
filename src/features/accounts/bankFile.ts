/** Reads the file a bank gives (Excel or CSV). Every bank writes it differently, so the guess can always be corrected by hand. */
export interface BankColumns { header: number; day: number; memo: number; in: number; out: number; amount: number }
export interface BankLine { day: string; amount: number; memo: string }

const WORDS: Record<Exclude<keyof BankColumns, "header">, RegExp> = {
  day: /^(date|transaction ?date|posting ?date|value ?date|trans\.? ?date|book(ing)? ?date|التاريخ|تاريخ.*)$/,
  memo: /(description|details|narrative|particulars|memo|remarks|transaction ?type|البيان|الوصف|التفاصيل|وصف|بيان|ملاحظات)/,
  in: /^(credit|credits|credit ?amount|deposits?|money ?in|paid ?in|cr|دائن|ايداع|ايداعات|المبلغ الدائن|اضافه|وارد)( .*)?$/,
  out: /^(debit|debits|debit ?amount|withdrawals?|money ?out|paid ?out|dr|مدين|سحب|سحوبات|المبلغ المدين|خصم|منصرف)( .*)?$/,
  amount: /^(amount|transaction ?amount|المبلغ|القيمه|قيمه العمليه|مبلغ العمليه)( .*)?$/,
};
const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".").replace(/٬/g, ",").replace(/[\u200e\u200f\u202a-\u202e]/g, "");
const norm = (s: string) => latin(s ?? "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/[()_:*]/g, " ").replace(/\s+/g, " ").trim();

export function guessColumns(rows: string[][]): BankColumns | null {
  for (let h = 0; h < Math.min(rows.length, 40); h++) {
    const c: BankColumns = { header: h, day: -1, memo: -1, in: -1, out: -1, amount: -1 };
    (rows[h] ?? []).forEach((cell, i) => { const w = norm(cell); if (!w) return; for (const k of Object.keys(WORDS) as (keyof typeof WORDS)[]) if (c[k] < 0 && WORDS[k].test(w)) { c[k] = i; return; } });
    if (c.day >= 0 && (c.amount >= 0 || (c.in >= 0 && c.out >= 0))) return c;
  }
  return null;
}

export function readAmount(v: string | undefined): number | null {
  let s = latin(v ?? "").trim(); if (!s) return null;
  const minus = /^\(.*\)$/.test(s) || /-/.test(s) || /\bdr\b/i.test(s);
  s = s.replace(/[^\d.,]/g, ""); if (!/\d/.test(s)) return null;
  // "1.234,56" is written with a comma for the piasters; "1,234.56" with a point.
  if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); else s = s.replace(/,/g, "");
  const n = Number(s); return Number.isFinite(n) ? Math.round(n * 100) / 100 * (minus ? -1 : 1) : null;
}
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const real = (y: number, m: number, d: number) => { const x = new Date(Date.UTC(y, m - 1, d)); return y > 1999 && y < 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null; };
/** Egypt writes the day first. `monthFirst` only when the file itself shows it (12/25/2026). */
export function readDay(v: string | undefined, monthFirst = false): string | null {
  const s = latin(v ?? "").trim(); let m: RegExpExecArray | null;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return real(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(\D|$)/.exec(s))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return monthFirst ? real(y, +m[1], +m[2]) : real(y, +m[2], +m[1]); }
  if ((m = /^(\d{1,2})[-/ ]([a-z]{3})[a-z]*[-/ ,]+(\d{4}|\d{2})/i.exec(s))) { const i = MONTHS.indexOf(m[2].toLowerCase()); return i < 0 ? null : real(+m[3] < 100 ? 2000 + +m[3] : +m[3], i + 1, +m[1]); }
  // Excel keeps a date as the number of days since 30 December 1899.
  if (/^\d{5}(\.\d+)?$/.test(s) && +s > 36_526 && +s < 73_050) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86_400_000).toISOString().slice(0, 10);
  return null;
}

/** The lines, and how many rows under the header could not be read (a total or a blank row is normal). */
export function bankLines(rows: string[][], c: BankColumns): { lines: BankLine[]; skipped: number } {
  const body = rows.slice(c.header + 1).filter((r) => (r ?? []).some((x) => (x ?? "").trim()));
  const ab = body.map((r) => /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(latin(r[c.day] ?? "").trim())).filter(Boolean) as RegExpExecArray[];
  const monthFirst = ab.some((x) => +x[2] > 12) && !ab.some((x) => +x[1] > 12);
  const lines: BankLine[] = []; let skipped = 0;
  for (const r of body) {
    const day = readDay(r[c.day], monthFirst);
    const got = c.in >= 0 ? Math.abs(readAmount(r[c.in]) ?? 0) : 0, paid = c.out >= 0 ? Math.abs(readAmount(r[c.out]) ?? 0) : 0;
    const amount = c.in >= 0 || c.out >= 0 ? Math.round((got - paid) * 100) / 100 : readAmount(r[c.amount]) ?? 0;
    if (!day || !amount) { skipped++; continue; }
    lines.push({ day, amount, memo: (c.memo >= 0 ? r[c.memo] ?? "" : "").replace(/\s+/g, " ").trim().slice(0, 300) });
  }
  return { lines, skipped };
}
