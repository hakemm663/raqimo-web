import React from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { motion } from "motion/react";
import type { AskChart } from "../../../lib/ai/askContract";
import { Button } from "../../ui/button";

type T = (en: string, ar: string) => string;
const csvCell = (v: string | number) => { const s = String(v); return /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `"'${s.replace(/"/g, '""')}"` : `"${s.replace(/"/g, '""')}"`; };
/** Opens in Excel with Arabic intact (the first character is the UTF-8 mark). Names can not run as formulas. */
export const chartCsv = (c: AskChart, head: [string, string]) => `\uFEFF${[head, ...c.points.map((p) => [p.label, p.value] as [string, number])].map((r) => r.map(csvCell).join(",")).join("\r\n")}`;

/** Bars from the rows the answer was read from. The numbers are the server's, never the model's. */
export const AnswerCharts: React.FC<{ charts: AskChart[]; isAr: boolean; t: T }> = ({ charts, isAr, t }) => {
  const num = (n: number) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { maximumFractionDigits: 2 });
  const save = (c: AskChart) => {
    const url = URL.createObjectURL(new Blob([chartCsv(c, [c.title, c.unit === "money" ? t("Amount", "المبلغ") : t("Quantity", "الكمية")])], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `raqimo-${c.id}.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const print = (c: AskChart) => {
    const w = window.open("", "_blank", "width=820,height=900");
    if (!w) return;
    const d = w.document; const top = Math.max(...c.points.map((p) => Math.abs(p.value)), 1);
    d.documentElement.dir = isAr ? "rtl" : "ltr"; d.title = c.title;
    const css = d.createElement("style"); css.textContent = "body{font:14px system-ui,sans-serif;margin:32px;color:#0b1220}h1{font-size:20px}table{width:100%;border-collapse:collapse}td{padding:8px 4px;border-bottom:1px solid #e5e9f0}td:last-child{text-align:end;font-variant-numeric:tabular-nums;font-weight:700}i{display:block;height:8px;border-radius:4px;background:#1fa6c9;-webkit-print-color-adjust:exact;print-color-adjust:exact}"; d.head.append(css);
    const h = d.createElement("h1"); h.textContent = c.title; const tb = d.createElement("table");
    for (const p of c.points) { const tr = tb.insertRow(); tr.insertCell().textContent = p.label; const b = d.createElement("i"); b.style.width = `${(Math.abs(p.value) / top) * 100}%`; const m = tr.insertCell(); m.style.width = "45%"; m.append(b); tr.insertCell().textContent = num(p.value); }
    d.body.append(h, tb); w.focus(); setTimeout(() => w.print(), 150);
  };
  return <>{charts.map((c) => {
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
  })}</>;
};
