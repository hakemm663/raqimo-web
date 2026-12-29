/**
 * Prints a report as a clean A4 page: heading, business, date, a table with bars, total, page numbers.
 * The browser's own "Save as PDF" makes the file, so Arabic is joined correctly.
 */
export interface Report {
  title: string; business?: string; isAr: boolean;
  head: [name: string, value: string]; rows: Array<{ label: string; value: number }>;
  format: (n: number) => string;
  /** Only when adding the rows up means something. */
  total?: string;
}
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** One look for every printed page. */
export const REPORT_CSS = (isAr: boolean) => `
@page{size:A4;margin:15mm 14mm 17mm;@bottom-center{content:counter(page) " / " counter(pages);font:9px system-ui,sans-serif;color:#64748b}}
*{box-sizing:border-box;margin:0}body{font:13px/1.5 ${isAr ? "Cairo," : ""}system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.accent{height:5px;border-radius:9px;background:linear-gradient(90deg,#2680EB,#14B8A6 60%,#10B981);margin-bottom:18px}
header{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:18px}h1{font-size:22px;line-height:1.25}.meta{color:#475569;font-size:12px;text-align:end;white-space:nowrap}.meta b{display:block;color:#0f172a;font-size:14px}
table{width:100%;border-collapse:collapse}thead{display:table-header-group}thead tr{background:#0f172a}thead th{color:#fff!important}th{font-size:11px;text-align:start;padding:8px 10px}tr{break-inside:avoid}td{padding:9px 10px;border-bottom:1px solid #e2e8f0;vertical-align:middle}
.n{width:7%;color:#64748b}.v{width:20%;text-align:end;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}.s{width:11%;text-align:end;color:#475569;white-space:nowrap}.b{width:26%}
.b i{display:block;height:8px;border-radius:9px;background:#2680EB;min-width:3px}.b i.neg{background:#be123c}
.total{display:flex;justify-content:space-between;margin-top:14px;margin-inline-start:auto;width:52%;padding:10px 12px;border-radius:9px;background:#0f172a;color:#fff;font-weight:700;font-size:15px;break-inside:avoid}
footer{margin-top:18px;text-align:center;color:#64748b;font-size:10px}
`;

export function reportHtml(r: Report, now = new Date()): string {
  const t = (en: string, ar: string) => (r.isAr ? ar : en);
  const top = Math.max(...r.rows.map((x) => Math.abs(x.value)), 1);
  const sum = r.rows.reduce((a, x) => a + x.value, 0);
  const share = !!r.total && sum > 0 && r.rows.every((x) => x.value >= 0);
  const date = new Intl.DateTimeFormat(r.isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo" }).format(now);
  const pct = (n: number) => new Intl.NumberFormat(r.isAr ? "ar-EG" : "en-US", { style: "percent", maximumFractionDigits: 1 }).format(n);
  return `<!doctype html><html lang="${r.isAr ? "ar" : "en"}" dir="${r.isAr ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc([r.title, r.business].filter(Boolean).join(" · "))}</title><style>${REPORT_CSS(r.isAr)}</style></head><body><div class="accent"></div><header><h1 dir="auto">${esc(r.title)}</h1><div class="meta">${r.business ? `<b><bdi>${esc(r.business)}</bdi></b>` : ""}${date}</div></header>
<table><thead><tr><th class="n">#</th><th>${esc(r.head[0])}</th><th class="b"></th>${share ? `<th class="s">${t("Share", "النسبة")}</th>` : ""}<th class="v">${esc(r.head[1])}</th></tr></thead><tbody>${
    r.rows.map((x, i) => `<tr><td class="n">${new Intl.NumberFormat(r.isAr ? "ar-EG" : "en-US").format(i + 1)}</td><td><bdi>${esc(x.label)}</bdi></td><td class="b"><i class="${x.value < 0 ? "neg" : ""}" style="width:${((Math.abs(x.value) / top) * 100).toFixed(1)}%"></i></td>${share ? `<td class="s">${pct(x.value / sum)}</td>` : ""}<td class="v"><bdi>${esc(r.format(x.value))}</bdi></td></tr>`).join("")
  }</tbody></table>${r.total && r.rows.length > 1 ? `<div class="total"><span>${esc(r.total)}</span><bdi>${esc(r.format(sum))}</bdi></div>` : ""}<footer>${t("Created with Raqimo · raqmio.com", "أُنشئ بواسطة رقيمو · raqmio.com")}</footer></body></html>`;
}

export const printReport = (r: Report) => printHtml(reportHtml(r));

export function printHtml(html: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:794px;height:1123px;opacity:0;border:0;left:-9999px;top:0;pointer-events:none";
  frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1;
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) return;
    w.onafterprint = () => setTimeout(() => frame.remove(), 500);
    w.focus(); w.print();
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}
