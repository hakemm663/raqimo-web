/**
 * Writes a real Excel file without a library: an .xlsx is a zip of small XML files. Numbers and
 * dates stay numbers and dates, so they add up and sort; text is always text, so a customer
 * called "=1+1" cannot run as a formula.
 */
export type CellType = "text" | "money" | "number" | "date";
export interface XlsxColumn { header: string; type?: CellType; width?: number }
/** `strong`: rows (from 0) written in bold, such as totals. */
export interface XlsxSheet { name: string; rtl?: boolean; columns: XlsxColumn[]; rows: unknown[][]; strong?: number[] }

const enc = new TextEncoder();
// Control characters are not allowed in XML at all, and Excel refuses the whole file for one.
const esc = (v: unknown) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 0 → A, 26 → AA */
export const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

/** Excel counts days from 1899-12-30. */
const excelDate = (v: unknown): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ""));
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86_400_000) + 25_569 : null;
};
const STYLE: Record<CellType, number> = { text: 0, money: 2, number: 0, date: 3 }, STRONG: Record<CellType, number> = { text: 4, money: 5, number: 4, date: 3 };

/** Text is kept once in a shared list: the form Excel itself writes, and the only one some phone viewers read. */
type Shared = { at: Map<string, number>; count: number };
const shared = (S: Shared, v: string) => { S.count++; let i = S.at.get(v); if (i === undefined) { i = S.at.size; S.at.set(v, i); } return i; };

function sheetXml(s: XlsxSheet, S: Shared): string {
  const strong = new Set((s.strong ?? []).map((i) => i + 2));
  const cell = (v: unknown, r: number, c: number, type: CellType) => {
    const ref = `${colName(c)}${r}`;
    // Written although empty: the preview on a Mac hides all rows below one that does not start at column A.
    if (v === null || v === undefined || v === "") return `<c r="${ref}"/>`;
    const n = type === "date" ? excelDate(v) : type === "text" ? null : Number(v);
    if (n !== null && Number.isFinite(n)) return `<c r="${ref}" s="${(strong.has(r) ? STRONG : STYLE)[type]}"><v>${n}</v></c>`;
    return `<c r="${ref}"${strong.has(r) ? ` s="${STRONG.text}"` : ""} t="s"><v>${shared(S, esc(v))}</v></c>`;
  };
  const last = `${colName(s.columns.length - 1)}${s.rows.length + 1}`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${last}"/><sheetViews><sheetView workbookViewId="0"${s.rtl ? ' rightToLeft="1"' : ""}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${
    s.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width ?? 16}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="22" customHeight="1">${
    s.columns.map((c, i) => `<c r="${colName(i)}1" s="1" t="s"><v>${shared(S, esc(c.header))}</v></c>`).join("")}</row>${
    s.rows.map((row, r) => `<row r="${r + 2}">${s.columns.map((c, i) => cell(row[i], r + 2, i, c.type ?? "text")).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${last}"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`
    .replace("<dimension", "<sheetPr><pageSetUpPr fitToPage=\"1\"/></sheetPr><dimension");
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="3"><font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** A zip with stored (uncompressed) entries. */
function zip(files: Array<[string, string]>): Uint8Array<ArrayBuffer> {
  const local: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  for (const [path, body] of files) {
    const name = enc.encode(path), data = enc.encode(body), crc = crc32(data);
    const head = (sig: number, extra: number) => {
      const h = new DataView(new ArrayBuffer(30 + extra)); let p = 0;
      const u16 = (v: number) => { h.setUint16(p, v, true); p += 2; }, u32 = (v: number) => { h.setUint32(p, v, true); p += 4; };
      u32(sig); if (extra) u16(20); u16(20); u16(0x0800); u16(0); u16(0); u16(0x21); u32(crc); u32(data.length); u32(data.length); u16(name.length); u16(0);
      if (extra) { u16(0); u16(0); u16(0); u32(0); u32(offset); }
      return new Uint8Array(h.buffer);
    };
    const l = head(0x04034b50, 0);
    central.push(head(0x02014b50, 16), name);
    local.push(l, name, data);
    offset += l.length + name.length + data.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, offset, true);
  const parts = [...local, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
  let at = 0; for (const b of parts) { out.set(b, at); at += b.length; }
  return out;
}

/** One sheet, or several in one file. */
export function makeXlsx(input: XlsxSheet | XlsxSheet[]): Uint8Array<ArrayBuffer> {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006";
  const sheets = Array.isArray(input) ? input : [input];
  // Excel: at most 31 characters and none of these.
  const nameOf = (s: XlsxSheet) => esc(s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Raqimo");
  const each = (f: (s: XlsxSheet, n: number) => string) => sheets.map((s, i) => f(s, i + 1)).join("");
  const S: Shared = { at: new Map(), count: 0 }; const pages = sheets.map((s) => sheetXml(s, S));
  const made = `${new Date().toISOString().slice(0, 19)}Z`;
  return zip([
    ["[Content_Types].xml", `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${each((_s, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`],
    ["_rels/.rels", `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="${P}/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${R}/extended-properties" Target="docProps/app.xml"/></Relationships>`],
    ["docProps/core.xml", `${X}<cp:coreProperties xmlns:cp="${P}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>Raqimo</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${made}</dcterms:created></cp:coreProperties>`],
    ["docProps/app.xml", `${X}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Raqimo</Application></Properties>`],
    ["xl/workbook.xml", `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>${each((s, n) => `<sheet name="${nameOf(s)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="${P}/relationships">${each((_s, n) => `<Relationship Id="rId${n}" Type="${R}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId${sheets.length + 2}" Type="${R}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`],
    ["xl/styles.xml", STYLES],
    ["xl/sharedStrings.xml", `${X}<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${S.count}" uniqueCount="${S.at.size}">${[...S.at.keys()].map((v) => `<si><t xml:space="preserve">${v}</t></si>`).join("")}</sst>`],
    ...pages.map((x, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, x]),
  ]);
}
