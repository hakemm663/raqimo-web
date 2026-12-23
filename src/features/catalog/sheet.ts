/**
 * Reads a shop's product sheet in the browser — Excel (.xlsx) or CSV — into
 * plain text rows for POST /products/import. No library: an .xlsx is a zip of
 * XML, unzipped with the browser's DecompressionStream. Photos pasted onto the
 * sheet (Excel drawings) come back keyed by the row they sit on.
 *
 * PDF is deliberately not read: a PDF stores text by position, not by column,
 * so names, sizes, barcodes and prices can't be told apart reliably.
 */

export interface SheetPhoto { name: string; type: string; blob: Blob }
export interface Sheet { rows: string[][]; photos: Map<number, SheetPhoto> }

// ── zip ──────────────────────────────────────────────────────────────────────

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const source = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(data); c.close(); } });
  const stream = source.pipeThrough(new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Entries of a zip by path; contents are unzipped on demand. */
export function unzip(buf: ArrayBuffer): Map<string, () => Promise<Uint8Array>> {
  const v = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new SheetError("not_xlsx");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = new Map<string, () => Promise<Uint8Array>>();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new SheetError("not_xlsx");
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), comment = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    out.set(name, async () => {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const raw = u8.subarray(start, start + size);
      if (method === 0) return raw;
      if (method === 8) return inflate(raw);
      throw new SheetError("not_xlsx");
    });
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

export class SheetError extends Error {
  constructor(public code: "not_xlsx" | "pdf" | "xls" | "unknown_type" | "empty") { super(code); }
}

// ── xlsx ─────────────────────────────────────────────────────────────────────

const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml");
const byTag = (d: Document | Element, tag: string) => Array.from(d.getElementsByTagNameNS("*", tag));
const colIndex = (ref: string) => {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};
/** Excel keeps a long barcode as a number, sometimes as "6.2212345E+12": give back its digits. */
export const cellNumber = (v: string) => {
  if (!/e/i.test(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) && Number.isInteger(n) ? BigInt(Math.round(n)).toString() : v;
};
const join = (base: string, target: string) => {
  if (target.startsWith("/")) return target.slice(1);
  const parts = base.split("/").slice(0, -1);
  for (const seg of target.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
};
const relsOf = async (files: Map<string, () => Promise<Uint8Array>>, path: string) => {
  const relPath = join(path, `_rels/${path.split("/").pop()}.rels`);
  const get = files.get(relPath);
  const map = new Map<string, string>();
  if (!get) return map;
  for (const r of byTag(xml(new TextDecoder().decode(await get())), "Relationship")) {
    map.set(r.getAttribute("Id") ?? "", join(path, r.getAttribute("Target") ?? ""));
  }
  return map;
};
const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif", gif: "image/gif" };

export async function readXlsx(buf: ArrayBuffer): Promise<Sheet> {
  const files = unzip(buf);
  const text = async (p: string) => { const g = files.get(p); return g ? new TextDecoder().decode(await g()) : null; };

  // First sheet, as the workbook lists it.
  const wb = await text("xl/workbook.xml");
  if (!wb) throw new SheetError("not_xlsx");
  const first = byTag(xml(wb), "sheet")[0];
  const rid = first?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? first?.getAttribute("r:id");
  const sheetPath = (await relsOf(files, "xl/workbook.xml")).get(rid ?? "") ?? "xl/worksheets/sheet1.xml";
  const sheetXml = await text(sheetPath);
  if (!sheetXml) throw new SheetError("not_xlsx");

  const shared: string[] = [];
  const ss = await text("xl/sharedStrings.xml");
  if (ss) for (const si of byTag(xml(ss), "si")) shared.push(byTag(si, "t").map((t) => t.textContent ?? "").join(""));

  const doc = xml(sheetXml);
  const rows: string[][] = [];
  for (const r of byTag(doc, "row")) {
    const at = Number(r.getAttribute("r") ?? rows.length + 1) - 1;
    const line: string[] = [];
    for (const c of byTag(r, "c")) {
      const i = colIndex(c.getAttribute("r") ?? "");
      const t = c.getAttribute("t");
      const v = byTag(c, "v")[0]?.textContent ?? "";
      let val = "";
      if (t === "s") val = shared[Number(v)] ?? "";
      else if (t === "inlineStr") val = byTag(c, "t").map((x) => x.textContent ?? "").join("");
      else if (t === "b") val = v === "1" ? "TRUE" : "FALSE";
      else if (t === "str" || t === "e") val = v;
      else val = cellNumber(v);
      line[i >= 0 ? i : line.length] = val;
    }
    rows[at] = Array.from(line, (x) => x ?? "");
  }

  // Photos placed on the sheet: drawing anchors say which row each sits on.
  const photos = new Map<number, SheetPhoto>();
  const sheetRels = await relsOf(files, sheetPath);
  for (const d of byTag(doc, "drawing")) {
    const drawingPath = sheetRels.get(d.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? d.getAttribute("r:id") ?? "");
    const dx = drawingPath ? await text(drawingPath) : null;
    if (!drawingPath || !dx) continue;
    const media = await relsOf(files, drawingPath);
    const ddoc = xml(dx);
    for (const anchor of [...byTag(ddoc, "twoCellAnchor"), ...byTag(ddoc, "oneCellAnchor")]) {
      const from = byTag(anchor, "from")[0];
      const row = Number(byTag(from ?? anchor, "row")[0]?.textContent ?? NaN);
      const blip = byTag(anchor, "blip")[0];
      const target = media.get(blip?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "embed") ?? blip?.getAttribute("r:embed") ?? "");
      const get = target ? files.get(target) : undefined;
      if (!Number.isFinite(row) || !get || photos.has(row)) continue;
      const name = target!.split("/").pop() ?? "photo";
      const type = IMAGE_TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
      photos.set(row, { name, type, blob: new Blob([(await get()) as BlobPart], { type }) });
    }
  }
  return { rows: Array.from(rows, (r) => r ?? []), photos };
}

// ── csv ──────────────────────────────────────────────────────────────────────

/** RFC 4180 with quotes; comma, semicolon or tab, whichever the header uses most. */
export function readCsv(src: string): string[][] {
  const s = src.replace(/^﻿/, "");
  const head = s.split(/\r?\n/, 1)[0] ?? "";
  const sep = [",", ";", "\t"].map((c) => [c, head.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export async function readSheet(file: File): Promise<Sheet> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf" || file.type === "application/pdf") throw new SheetError("pdf");
  if (ext === "xls") throw new SheetError("xls");
  if (ext === "csv" || ext === "txt" || file.type === "text/csv") return { rows: readCsv(await file.text()), photos: new Map() };
  if (ext === "xlsx" || ext === "xlsm") return readXlsx(await file.arrayBuffer());
  throw new SheetError("unknown_type");
}

// ── columns ──────────────────────────────────────────────────────────────────

export type Field = "name" | "nameAr" | "sku" | "price" | "cost" | "size" | "colour" | "collection" | "stock" | "image" | "batch" | "expiry" | "rx" | "vat" | "unit";

/** Header words shops actually use, English and Arabic. Matching ignores case, spaces and punctuation. */
const ALIASES: Record<Field, string[]> = {
  name: ["name", "product", "productname", "item", "itemname", "title", "الاسم", "اسمالمنتج", "المنتج", "الصنف", "اسمالصنف"],
  nameAr: ["namear", "arabicname", "nameinarabic", "الاسمبالعربي", "الاسمالعربي", "اسمعربي"],
  sku: ["barcode", "sku", "code", "ean", "upc", "itemcode", "productcode", "الباركود", "باركود", "الكود", "كود", "رمز"],
  price: ["price", "sellingprice", "saleprice", "retailprice", "unitprice", "السعر", "سعرالبيع", "سعر"],
  cost: ["cost", "costprice", "purchaseprice", "buyprice", "التكلفة", "سعرالشراء", "سعرالتكلفة"],
  size: ["size", "sizes", "المقاس", "مقاس", "المقاسات", "الحجم"],
  colour: ["colour", "color", "colours", "colors", "اللون", "لون", "الألوان"],
  collection: ["collection", "category", "group", "department", "type", "المجموعة", "مجموعة", "الفئة", "القسم", "التصنيف", "الكولكشن"],
  stock: ["stock", "qty", "quantity", "onhand", "instock", "count", "الكمية", "كمية", "المخزون", "العدد"],
  image: ["image", "photo", "picture", "img", "imageurl", "photourl", "الصورة", "صورة"],
  batch: ["batch", "batchno", "batchnumber", "lot", "lotno", "lotnumber", "التشغيلة", "رقمالتشغيلة", "تشغيلة", "باتش", "لوت"],
  expiry: ["expiry", "expirydate", "exp", "expdate", "expires", "expiration", "expirationdate", "bestbefore", "الصلاحية", "تاريخالصلاحية", "انتهاءالصلاحية", "تاريخالانتهاء", "ينتهي"],
  rx: ["rx", "prescription", "prescriptiononly", "rxonly", "روشتة", "بروشتة", "بوصفة", "وصفةطبية", "يحتاجروشتة"],
  unit: ["unit", "uom", "soldper", "packtype", "الوحدة", "وحدة", "وحدةالبيع", "يباعبال"],
  vat: ["vat", "vatrate", "vat%", "tax", "taxrate", "tax%", "ضريبة", "الضريبة", "ضريبةالقيمةالمضافة", "نسبةالضريبة"],
};
const norm = (s: string) => s.toLowerCase().replace(/[\s_\-./()#:]+/g, "").replace(/[أإآ]/g, "ا");
const LOOKUP = new Map<string, Field>();
for (const [f, words] of Object.entries(ALIASES) as [Field, string[]][]) for (const w of words) LOOKUP.set(norm(w), f);

export interface Mapping { columns: Partial<Record<Field, number>>; headerRow: number; ignored: string[] }

/** Finds the header row (first of the top 10 rows naming a product and a price) and what each column holds. */
export function mapColumns(rows: string[][]): Mapping | null {
  for (let h = 0; h < Math.min(rows.length, 10); h++) {
    const columns: Partial<Record<Field, number>> = {};
    const ignored: string[] = [];
    (rows[h] ?? []).forEach((cell, i) => {
      const f = LOOKUP.get(norm(cell ?? ""));
      if (f && columns[f] === undefined) columns[f] = i;
      else if ((cell ?? "").trim()) ignored.push(cell.trim());
    });
    if (columns.name !== undefined && columns.price !== undefined) return { columns, headerRow: h, ignored };
  }
  return null;
}

export type ImportRow = { row: number } & Partial<Record<Field, string>>;

/** Same reading of a yes/no cell as the backend's import (products.import.ts parseYes). */
export const isYes = (v: string | undefined) =>
  /^(y|yes|true|1|x|✓|✔|rx|نعم|ايوه|أيوه|اه|روشتة|بروشتة)$/i.test((v ?? "").trim());

/** Rows under the header, as text, with the sheet's own row numbers (1-based). Blank rows are skipped. */
export function toImportRows(rows: string[][], m: Mapping): ImportRow[] {
  const out: ImportRow[] = [];
  for (let i = m.headerRow + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    if (!r.some((c) => (c ?? "").trim())) continue;
    const item: ImportRow = { row: i + 1 };
    for (const [f, col] of Object.entries(m.columns) as [Field, number][]) {
      const v = (r[col] ?? "").trim();
      if (v) item[f] = v.slice(0, f === "image" ? 2000 : 1000);
    }
    out.push(item);
  }
  return out;
}

/** Keep a product's sizes in the same request, at most `size` rows each. */
export function chunkByName(rows: ImportRow[], size = 300): ImportRow[][] {
  const groups = new Map<string, ImportRow[]>();
  for (const r of rows) {
    const k = (r.name ?? "").trim().toLowerCase();
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out: ImportRow[][] = [];
  let cur: ImportRow[] = [];
  for (const g of groups.values()) {
    if (cur.length && cur.length + g.length > size) { out.push(cur); cur = []; }
    for (let i = 0; i < g.length; i += size) {
      const part = g.slice(i, i + size);
      if (part.length === size) out.push(part); else cur.push(...part);
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** A picked photo file for a row's image cell: by file name, with or without extension. */
export function matchPhoto(cell: string | undefined, files: readonly File[]): File | null {
  const want = (cell ?? "").trim().split(/[\\/]/).pop()?.toLowerCase();
  if (!want || /^https?:/i.test(cell ?? "")) return null;
  const bare = (n: string) => n.toLowerCase().replace(/\.[a-z0-9]+$/, "");
  return files.find((f) => f.name.toLowerCase() === want) ?? files.find((f) => bare(f.name) === bare(want)) ?? null;
}

const csvCell = (v: string) => (/[",\n\r;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const toCsv = (rows: string[][]) => "﻿" + rows.map((r) => r.map((c) => csvCell(c ?? "")).join(",")).join("\r\n");

/** The sheet to start from: headers plus example rows — a pharmacy gets batch, expiry, prescription and VAT columns. */
export const TEMPLATE_HEADERS = ["name", "name_ar", "barcode", "price", "cost", "size", "colour", "collection", "stock", "unit", "image"];
export const PHARMACY_HEADERS = ["name", "name_ar", "barcode", "price", "cost", "collection", "stock", "batch", "expiry", "prescription", "vat", "image"];
export const templateCsv = (kind: "pharmacy" | "default" = "default") => kind === "pharmacy" ? toCsv([
  PHARMACY_HEADERS,
  ["Augmentin 1g 14 tablets", "أوجمنتين 1 جم 14 قرص", "6221025000011", "120", "95", "Medicines", "20", "B2391", "09/2027", "yes", "0", ""],
  ["Panadol Extra 24 tablets", "بنادول إكسترا 24 قرص", "6221025000028", "45", "36", "Medicines", "50", "P7710", "31/03/2028", "no", "0", ""],
  ["Vitamin C serum 30ml", "سيروم فيتامين سي 30 مل", "6221025000035", "350", "220", "Skin care", "8", "VC-04", "12/2027", "", "14", "vitc-serum.jpg"],
]) : toCsv([
  TEMPLATE_HEADERS,
  ["Linen shirt", "قميص كتان", "6221000000011", "450", "250", "M", "Black", "Shirts", "6", "piece", "linen-black.jpg"],
  ["Linen shirt", "قميص كتان", "6221000000028", "450", "250", "L", "Black", "Shirts", "4", "piece", "linen-black.jpg"],
  ["Leather belt", "حزام جلد", "6221000000035", "300", "140", "", "", "Accessories", "10", "piece", "https://example.com/belt.jpg"],
]);
