import React from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import type { AskChart } from "../../../lib/ai/askContract";
import { printReport } from "../../../lib/printReport";
import { saveFile } from "../../../lib/saveFile";
import { makeXlsx, type XlsxSheet } from "../../../lib/xlsx";
import { Button } from "../../ui/button";

type T = (en: string, ar: string) => string;
/** The rows of one chart as a sheet: names as text, values as numbers. */
export const chartSheet = (c: AskChart, head: [string, string], rtl: boolean): XlsxSheet => ({
  name: c.title, rtl, columns: [{ header: head[0], width: 42 }, { header: head[1], type: c.unit === "money" ? "money" : "number", width: 18 }],
  rows: c.points.map((p) => [p.label, p.value]),
});

/** Bars from the rows the answer was read from. The numbers are the server's, never the model's. */
export const AnswerCharts: React.FC<{ charts: AskChart[]; isAr: boolean; t: T; businessName?: string }> = ({ charts, isAr, t, businessName }) => {
  const num = (n: number) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { maximumFractionDigits: 2 });
  const head = (c: AskChart): [string, string] => [t("Name", "الاسم"), c.unit === "money" ? t("Amount", "المبلغ") : t("Quantity", "الكمية")];
  const save = (c: AskChart) =>
    saveFile(new Blob([makeXlsx(chartSheet(c, head(c), isAr))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `raqimo-${c.id}.xlsx`);
  const print = (c: AskChart) =>
    printReport({ title: c.title, business: businessName, isAr, head: head(c), rows: c.points, format: num, total: t("Total", "الإجمالي") });
  return <MotionConfig reducedMotion="user">{charts.map((c) => {
    const top = Math.max(...c.points.map((p) => Math.abs(p.value)), 1);
    return (
      <figure key={c.id} className="rounded-2xl border border-border bg-card p-4" data-testid="answer-chart">
        <figcaption className="mb-3 flex items-center justify-between gap-2"><b className="text-sm">{c.title}</b>
          <span className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => save(c)}><FileSpreadsheet data-icon="inline-start" />Excel</Button><Button variant="ghost" size="sm" onClick={() => print(c)}><Printer data-icon="inline-start" />PDF</Button></span></figcaption>
        <ul className="space-y-2.5">{c.points.map((p, i) => (
          <li key={`${p.label}-${i}`} className="text-xs">
            <span className="mb-1 flex justify-between gap-3"><span className="min-w-0 truncate" dir="auto">{p.label}</span><b className="shrink-0 tabular-nums">{num(p.value)}</b></span>
            <span className="block h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><motion.i className={`block h-full origin-left rounded-full rtl:origin-right ${i === 0 ? "bg-brand-teal" : "bg-brand-teal/50"}`} style={{ width: `${(Math.abs(p.value) / top) * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }} /></span>
          </li>
        ))}</ul>
      </figure>
    );
  })}</MotionConfig>;
};
