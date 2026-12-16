/**
 * A till receipt sized for 80 mm thermal printers (it also prints fine on A4).
 * ReceiptPaper renders it in its own iframe with this small stylesheet, so the
 * app's theme and layout never leak onto the paper. Every value arrives
 * already formatted and is written as text, never as HTML.
 */

export interface ReceiptLine { name: string; qty: string; amount: string }
export interface ReceiptRow { label: string; value: string; strong?: boolean }

export interface ReceiptDoc {
  rtl: boolean;
  title: string;          // "Sales receipt"
  business: string;
  meta: string[];         // order number, date/time, cashier, customer…
  lines: ReceiptLine[];
  rows: ReceiptRow[];     // total, paid by, cash received, change…
  footer: string[];
}

const CSS = `
  @page { size: 80mm auto; margin: 4mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 12px/1.45 "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif; color: #000; background: #fff; }
  .r { width: 72mm; margin: 0 auto; }
  h1 { font-size: 16px; margin: 0 0 2px; text-align: center; }
  .t { text-align: center; font-weight: 600; margin-bottom: 6px; }
  .m { text-align: center; font-size: 11px; }
  hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 2px 0; vertical-align: top; }
  td.q { width: 14mm; text-align: center; white-space: nowrap; }
  td.a { text-align: end; white-space: nowrap; padding-inline-start: 4px; }
  .row { display: flex; justify-content: space-between; gap: 8px; padding: 1px 0; }
  .row.s { font-size: 15px; font-weight: 700; }
  .f { text-align: center; font-size: 11px; margin-top: 8px; white-space: pre-line; overflow-wrap: anywhere; }
`;

function el<K extends keyof HTMLElementTagNameMap>(d: Document, tag: K, cls?: string, text?: string) {
  const e = d.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Fills `doc` with the receipt. */
export function renderReceipt(doc: Document, r: ReceiptDoc) {
  doc.documentElement.setAttribute("dir", r.rtl ? "rtl" : "ltr");
  doc.documentElement.setAttribute("lang", r.rtl ? "ar" : "en");
  const style = el(doc, "style");
  style.textContent = CSS;
  doc.head.appendChild(style);
  const root = el(doc, "div", "r");
  root.appendChild(el(doc, "h1", undefined, r.business));
  root.appendChild(el(doc, "div", "t", r.title));
  for (const m of r.meta) if (m) root.appendChild(el(doc, "div", "m", m));
  root.appendChild(el(doc, "hr"));
  const table = el(doc, "table");
  for (const l of r.lines) {
    const tr = el(doc, "tr");
    tr.appendChild(el(doc, "td", undefined, l.name));
    tr.appendChild(el(doc, "td", "q", l.qty));
    tr.appendChild(el(doc, "td", "a", l.amount));
    table.appendChild(tr);
  }
  root.appendChild(table);
  root.appendChild(el(doc, "hr"));
  for (const row of r.rows) {
    const div = el(doc, "div", row.strong ? "row s" : "row");
    div.appendChild(el(doc, "span", undefined, row.label));
    div.appendChild(el(doc, "span", undefined, row.value));
    root.appendChild(div);
  }
  for (const f of r.footer) root.appendChild(el(doc, "div", "f", f));
  doc.body.appendChild(root);
}
