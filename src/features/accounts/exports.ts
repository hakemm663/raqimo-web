import { esc, printHtml, REPORT_CSS } from "../../lib/printReport";
import { saveFile } from "../../lib/saveFile";
import { makeXlsx, type XlsxSheet } from "../../lib/xlsx";
import type { Table } from "./model";

export const sheetOf = (t: Table, period: string, isAr: boolean): XlsxSheet => ({
  name: t.title, rtl: isAr,
  columns: [{ header: isAr ? "الحساب" : "Account", width: 10 }, { header: period, width: 42 }, ...t.columns.map((header) => ({ header, type: "money" as const, width: 18 }))],
  rows: t.rows.map((r) => [r.code ?? "", r.label, ...t.columns.map((_, i) => r.values[i] ?? null)]),
});
export const saveExcel = (t: Table, period: string, isAr: boolean, file: string) =>
  saveFile(new Blob([makeXlsx(sheetOf(t, period, isAr))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `raqimo-${file}.xlsx`);

export function statementHtml(t: Table, o: { business?: string; period: string; isAr: boolean; money: (n: number) => string }): string {
  const cells = (v: (number | undefined)[]) => t.columns.map((_, i) => `<td class="v">${v[i] === undefined ? "" : `<bdi>${esc(o.money(v[i]!))}</bdi>`}</td>`).join("");
  return `<!doctype html><html lang="${o.isAr ? "ar" : "en"}" dir="${o.isAr ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc([t.title, o.business, o.period].filter(Boolean).join(" · "))}</title><style>${REPORT_CSS(o.isAr)}
.head td{font-weight:700;padding-top:14px;color:#1d4ed8}.sum td{font-weight:700;border-top:1px solid #94a3b8}.result td{font-weight:800;background:#0f172a;color:#fff;font-size:14px}.line td:first-child{padding-inline-start:22px}</style></head><body>
<div class="accent"></div><header><h1>${esc(t.title)}</h1><div class="meta">${o.business ? `<b><bdi>${esc(o.business)}</bdi></b>` : ""}${esc(o.period)}</div></header>
<table><thead><tr><th></th>${t.columns.map((c) => `<th class="v">${esc(c)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr class="${r.kind}"><td>${esc(r.label)}</td>${cells(r.values)}</tr>`).join("")}</tbody></table>
<footer>${o.isAr ? "أُنشئ بواسطة رقيمو · raqmio.com" : "Created with Raqimo · raqmio.com"}</footer></body></html>`;
}
export const printStatement = (t: Table, o: Parameters<typeof statementHtml>[1]) => printHtml(statementHtml(t, o));
