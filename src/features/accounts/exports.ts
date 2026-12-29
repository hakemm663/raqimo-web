import { esc, printHtml, REPORT_CSS } from "../../lib/printReport";
import { saveFile } from "../../lib/saveFile";
import { makeXlsx, type XlsxSheet } from "../../lib/xlsx";
import { type Account, accountsApi, type Entry, type ReportId, SOURCE, type Statements, type Table, tableOf } from "./model";

export const sheetOf = (t: Table, period: string, isAr: boolean): XlsxSheet => ({
  name: t.title, rtl: isAr,
  columns: [{ header: isAr ? "الحساب" : "Account", width: 10 }, { header: period, width: 42 }, ...t.columns.map((header) => ({ header, type: "money" as const, width: 18 }))],
  rows: t.rows.map((r) => [r.code ?? "", r.label, ...t.columns.map((_, i) => r.values[i] ?? null)]),
  strong: t.rows.flatMap((r, i) => (r.kind === "line" ? [] : [i])),
});
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Everything an accountant asks for, in one file: the four reports, VAT, and every journal line (oldest first). */
export function accountantSheets(s: Statements, entries: Entry[], accounts: Account[], period: string, isAr: boolean): XlsxSheet[] {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const named = new Map(accounts.map((a) => [a.code, isAr ? a.name_ar : a.name])); const last = [...entries].sort((a, b) => a.entry_no - b.entry_no);
  const lines = last.flatMap((e) => e.lines.map((l) => [e.entry_no, e.entry_date, e.kind === "reversal" ? t("Reversal", "عكس") : SOURCE[e.source] ? t(SOURCE[e.source].en, SOURCE[e.source].ar) : e.source, e.memo, l.code, named.get(l.code) ?? "", l.debit || null, l.credit || null, e.by_name ?? "Raqimo"]));
  const sum = (k: "debit" | "credit") => Math.round(last.reduce((a, e) => a + e.lines.reduce((b, l) => b + Number(l[k]), 0), 0) * 100) / 100;
  return [...(["profit", "balance", "cash", "trial"] as ReportId[]).map((id) => sheetOf(tableOf(id, s, isAr), period, isAr)),
    { name: t("VAT", "ضريبة القيمة المضافة"), rtl: isAr, columns: [{ header: period, width: 42 }, { header: t("Amount", "المبلغ"), type: "money", width: 18 }], strong: [2],
      rows: [[t("VAT on sales", "ضريبة على المبيعات"), s.vat.onSales], [t("VAT on purchases", "ضريبة على المشتريات"), s.vat.onPurchases], [s.vat.toPay < 0 ? t("VAT to get back", "ضريبة لك") : t("VAT to pay", "ضريبة مستحقة"), Math.abs(s.vat.toPay)]] },
    { name: t("Journal", "دفتر اليومية"), rtl: isAr, strong: [lines.length], rows: [...lines, ["", "", "", t("Total", "الإجمالي"), "", "", sum("debit"), sum("credit"), ""]],
      columns: [{ header: t("No.", "رقم القيد"), type: "number", width: 10 }, { header: t("Date", "التاريخ"), type: "date", width: 13 }, { header: t("Type", "النوع"), width: 16 }, { header: t("Description", "البيان"), width: 40 }, { header: t("Account no.", "رقم الحساب"), width: 13 }, { header: t("Account", "الحساب"), width: 30 },
        { header: t("Debit", "مدين"), type: "money", width: 16 }, { header: t("Credit", "دائن"), type: "money", width: 16 }, { header: t("Written by", "كتبه"), width: 18 }] }];
}
export async function saveForAccountant(p: { from: string; to: string }, period: string, isAr: boolean) {
  const [s, accounts, entries] = await Promise.all([accountsApi.statements(p.from, p.to), accountsApi.accounts(), accountsApi.wholeJournal(p.from, p.to)]);
  return saveFile(new Blob([makeXlsx(accountantSheets(s, entries, accounts, period, isAr))], { type: XLSX }), `raqimo-accounts-${p.from}-${p.to}.xlsx`);
}
export const saveExcel = (t: Table, period: string, isAr: boolean, file: string) =>
  saveFile(new Blob([makeXlsx(sheetOf(t, period, isAr))], { type: XLSX }), `raqimo-${file}.xlsx`);

export function statementHtml(t: Table, o: { business?: string; period: string; isAr: boolean; money: (n: number) => string }): string {
  const cells = (v: (number | undefined)[]) => t.columns.map((_, i) => `<td class="v">${v[i] === undefined ? "" : `<bdi>${esc(o.money(v[i]!))}</bdi>`}</td>`).join("");
  return `<!doctype html><html lang="${o.isAr ? "ar" : "en"}" dir="${o.isAr ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc([t.title, o.business, o.period].filter(Boolean).join(" · "))}</title><style>${REPORT_CSS(o.isAr)}
.head td{font-weight:700;padding-top:14px;color:#1d4ed8}.sum td{font-weight:700;border-top:1px solid #94a3b8}.result td{font-weight:800;background:#0f172a;color:#fff;font-size:14px}.line td:first-child{padding-inline-start:22px}</style></head><body>
<div class="accent"></div><header><h1>${esc(t.title)}</h1><div class="meta">${o.business ? `<b><bdi>${esc(o.business)}</bdi></b>` : ""}${esc(o.period)}</div></header>
<table><thead><tr><th></th>${t.columns.map((c) => `<th class="v">${esc(c)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr class="${r.kind}"><td>${esc(r.label)}</td>${cells(r.values)}</tr>`).join("")}</tbody></table>
<footer>${o.isAr ? "أُنشئ بواسطة رقيمو · raqmio.com" : "Created with Raqimo · raqmio.com"}</footer></body></html>`;
}
export const printStatement = (t: Table, o: Parameters<typeof statementHtml>[1]) => printHtml(statementHtml(t, o));
