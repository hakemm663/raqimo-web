import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  cellNumber, chunkByName, isYes, mapColumns, matchPhoto, readCsv, readXlsx, templateCsv, toImportRows, type ImportRow,
} from "../../src/features/catalog/sheet";
import { glyphHue, productGlyph } from "../../src/features/catalog/glyph";
import { defaultVatFor } from "../../src/features/catalog/presets";
import { collectionsOf, matches, type PosProduct } from "../../src/features/pos/register";

/** A minimal zip (deflated entries, no CRC check needed by the reader). */
function zip(files: Record<string, string | Uint8Array>): ArrayBuffer {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = typeof content === "string" ? enc.encode(content) : content;
    const data = new Uint8Array(deflateRawSync(raw));
    const n = enc.encode(name);
    const local = new Uint8Array(30 + n.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(8, 8, true);
    lv.setUint32(18, data.length, true); lv.setUint32(22, raw.length, true); lv.setUint16(26, n.length, true);
    local.set(n, 30); local.set(data, 30 + n.length);
    const central = new Uint8Array(46 + n.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, 8, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, raw.length, true); cv.setUint16(28, n.length, true);
    cv.setUint32(42, offset, true); central.set(n, 46);
    locals.push(local); centrals.push(central); offset += local.length;
  }
  const cdSize = centrals.reduce((a, c) => a + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, centrals.length, true); ev.setUint16(10, centrals.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const parts = [...locals, ...centrals, end];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out.buffer;
}

const R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const workbook = () => zip({
  "xl/workbook.xml": `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ${R}><sheets><sheet name="Products" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
  "xl/sharedStrings.xml": `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Name</t></si><si><t>Barcode</t></si><si><t>السعر</t></si><si><r><t>Linen </t></r><r><t>shirt</t></r></si><si><t>M</t></si><si><t>Size</t></si></sst>`,
  "xl/worksheets/sheet1.xml": `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ${R}><sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>5</v></c></row>
    <row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3"><v>6.221234567898E+12</v></c><c r="C3"><v>450</v></c><c r="D3" t="s"><v>4</v></c></row>
    <row r="4"><c r="A4" t="inlineStr"><is><t>Cap</t></is></c><c r="C4"><v>120.5</v></c></row>
  </sheetData><drawing r:id="rId9"/></worksheet>`,
  "xl/worksheets/_rels/sheet1.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId9" Target="../drawings/drawing1.xml"/></Relationships>`,
  "xl/drawings/drawing1.xml": `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ${R}><xdr:twoCellAnchor><xdr:from><xdr:col>4</xdr:col><xdr:row>2</xdr:row></xdr:from><xdr:pic><xdr:blipFill><a:blip r:embed="rId1"/></xdr:blipFill></xdr:pic></xdr:twoCellAnchor></xdr:wsDr>`,
  "xl/drawings/_rels/drawing1.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="../media/image1.png"/></Relationships>`,
  "xl/media/image1.png": new Uint8Array([137, 80, 78, 71, 1, 2, 3]),
});

describe("reading an Excel sheet", () => {
  it("reads cells, shared and rich text, long barcodes and a photo placed on a row", async () => {
    const sheet = await readXlsx(workbook());
    expect(sheet.rows[0]).toEqual(["Name", "Barcode", "السعر", "Size"]);
    expect(sheet.rows[1]).toEqual([]);
    expect(sheet.rows[2]).toEqual(["Linen shirt", "6221234567898", "450", "M"]);
    expect(sheet.rows[3]).toEqual(["Cap", "", "120.5"]);
    const photo = sheet.photos.get(2);
    expect(photo).toMatchObject({ name: "image1.png", type: "image/png" });
    expect(photo!.blob.size).toBe(7);

    const m = mapColumns(sheet.rows)!;
    expect(m.columns).toMatchObject({ name: 0, sku: 1, price: 2, size: 3 });
    expect(toImportRows(sheet.rows, m)).toEqual([
      { row: 3, name: "Linen shirt", sku: "6221234567898", price: "450", size: "M" },
      { row: 4, name: "Cap", price: "120.5" },
    ]);
  });

  it("refuses a file that isn't a zip", async () => {
    await expect(readXlsx(new TextEncoder().encode("not a workbook").buffer as ArrayBuffer)).rejects.toThrow("not_xlsx");
  });

  it("turns Excel's scientific barcodes back into digits", () => {
    expect(cellNumber("6.221234567898E+12")).toBe("6221234567898");
    expect(cellNumber("450")).toBe("450");
  });
});

describe("reading a CSV sheet", () => {
  it("handles quotes, commas inside quotes, BOM and semicolons", () => {
    expect(readCsv('﻿name,price\r\n"Shirt, linen",450\n"Say ""hi""",10\n')).toEqual([["name", "price"], ["Shirt, linen", "450"], ['Say "hi"', "10"]]);
    expect(readCsv("Name;Price\nCap;120,5")).toEqual([["Name", "Price"], ["Cap", "120,5"]]);
  });
  it("round-trips the template", () => {
    const rows = readCsv(templateCsv());
    const m = mapColumns(rows)!;
    expect(Object.keys(m.columns).sort()).toEqual(["collection", "colour", "cost", "image", "name", "nameAr", "price", "size", "sku", "stock", "unit"]);
    expect(m.ignored).toEqual([]);
    expect(toImportRows(rows, m)).toHaveLength(3);
  });
});

describe("finding the columns", () => {
  it("finds the header below a title row, in Arabic too", () => {
    const m = mapColumns([["Summer stock list"], ["اسم المنتج", "الباركود", "سعر البيع", "اللون", "المقاس", "الكمية", "Notes"]])!;
    expect(m.headerRow).toBe(1);
    expect(m.columns).toEqual({ name: 0, sku: 1, price: 2, colour: 3, size: 4, stock: 5 });
    expect(m.ignored).toEqual(["Notes"]);
  });
  it("gives up without a name and a price column", () => {
    expect(mapColumns([["Barcode", "Qty"], ["1", "2"]])).toBeNull();
  });
  it("skips blank rows but keeps the sheet's row numbers", () => {
    const rows = [["name", "price"], ["", ""], ["Cap", "10"]];
    expect(toImportRows(rows, mapColumns(rows)!)).toEqual([{ row: 3, name: "Cap", price: "10" }]);
  });
});

describe("sending in parts", () => {
  const r = (row: number, name: string): ImportRow => ({ row, name, price: "1" });
  it("keeps a product's sizes in the same request", () => {
    const rows = [r(2, "A"), r(3, "B"), r(4, "a"), r(5, "C")];
    expect(chunkByName(rows, 3).map((c) => c.map((x) => x.row))).toEqual([[2, 4, 3], [5]]);
  });
  it("splits a product with more sizes than fit", () => {
    const rows = Array.from({ length: 5 }, (_, i) => r(i + 2, "Tee"));
    expect(chunkByName(rows, 2).map((c) => c.length)).toEqual([2, 2, 1]);
  });
});

describe("matching photo files", () => {
  const f = (name: string) => new File(["x"], name, { type: "image/jpeg" });
  it("matches by file name, with or without extension or folder", () => {
    const files = [f("Linen-Black.JPG"), f("cap.webp")];
    expect(matchPhoto("linen-black.jpg", files)?.name).toBe("Linen-Black.JPG");
    expect(matchPhoto("photos/cap", files)?.name).toBe("cap.webp");
    expect(matchPhoto("missing.jpg", files)).toBeNull();
    expect(matchPhoto("https://x.test/cap.webp", files)).toBeNull();
  });
});

describe("default product pictures", () => {
  it("chooses from the name, then the collection, in English or Arabic", () => {
    expect(productGlyph("Linen shirt")).toBe("shirt");
    expect(productGlyph("فستان سهرة")).toBe("shirt");
    expect(productGlyph("Running sneakers")).toBe("shoe");
    expect(productGlyph("Panadol Extra 500mg")).toBe("pill");
    expect(productGlyph("Cough syrup")).toBe("drop");
    expect(productGlyph("Vanilla ice cream")).toBe("icecream");
    expect(productGlyph("Face cream")).toBe("beauty");
    expect(productGlyph("Iced latte")).toBe("coffee");
    expect(productGlyph("قهوة تركي")).toBe("coffee");
    expect(productGlyph("Laptop sleeve")).toBe("package");
    expect(productGlyph("Model 22", "Jackets")).toBe("shirt");
    expect(productGlyph("Item 7")).toBe("package");
  });
  it("gives the same product the same colour", () => {
    expect(glyphHue("Linen shirt")).toBe(glyphHue("linen SHIRT"));
  });
});

describe("till collections and search", () => {
  const p = (name: string, extra: Partial<PosProduct> = {}): PosProduct => ({ id: name, name, unit_price: 1, ...extra });
  it("lists collections, most used first", () => {
    expect(collectionsOf([p("a", { collection: "Shirts" }), p("b", { collection: "shirts" }), p("c", { collection: "Belts" }), p("d")])).toEqual(["Shirts", "Belts"]);
  });
  it("filters by collection and searches size, barcode and collection", () => {
    const tee = p("Tee", { collection: "Shirts", variant_label: "M · Black", sku: "6221" });
    expect(matches(tee, "", "shirts")).toBe(true);
    expect(matches(tee, "", "Belts")).toBe(false);
    expect(matches(tee, "black", null)).toBe(true);
    expect(matches(tee, "622", null)).toBe(true);
    expect(matches(tee, "shirts", null)).toBe(true);
    expect(matches(tee, "dress", null)).toBe(false);
  });
});

describe("pharmacy", () => {
  it("counts days to expiry against the local calendar day", async () => {
    const { daysLeft, expiryBuckets } = await import("../../src/features/catalog/expiry");
    const now = new Date(2027, 2, 1, 22, 30); // 1 Mar 2027, late evening
    expect(daysLeft("2027-03-01", now)).toBe(0);
    expect(daysLeft("2027-02-28", now)).toBe(-1);
    expect(daysLeft("2027-03-31", now)).toBe(30);
    const b = (expiry_date: string) => ({ expiry_date });
    const g = expiryBuckets([b("2027-02-01"), b("2027-03-10"), b("2027-03-31"), b("2027-04-01"), b("2027-06-01")], now);
    expect([g.expired.length, g.soon.length, g.later.length]).toEqual([1, 2, 1]);
  });
  it("names prescription-only items in the cart once", async () => {
    const { rxInCart } = await import("../../src/features/pos/register");
    const products = [{ id: "a", name: "Augmentin", unit_price: 120, rx_only: true }, { id: "b", name: "Panadol", unit_price: 45 }];
    const line = (productId: string, description: string) => ({ productId, description, unitPrice: 1, quantity: 1 });
    expect(rxInCart([line("a", "Augmentin"), line("b", "Panadol"), line("a", "Augmentin")], products)).toEqual(["Augmentin"]);
    expect(rxInCart([line("b", "Panadol")], products)).toEqual([]);
  });
  it("reads pharmacy columns and offers a pharmacy template", () => {
    const rows = readCsv(templateCsv("pharmacy"));
    const m = mapColumns(rows)!;
    expect(m.columns).toMatchObject({ batch: 7, expiry: 8, rx: 9 });
    expect(toImportRows(rows, m)[0]).toMatchObject({ name: "Augmentin 1g 14 tablets", batch: "B2391", expiry: "09/2027", rx: "yes" });
    expect(mapColumns([["اسم الصنف", "السعر", "تاريخ الصلاحية", "رقم التشغيلة", "روشتة"]])!.columns).toEqual({ name: 0, price: 1, expiry: 2, batch: 3, rx: 4 });
  });
  it("draws medicine and care products", () => {
    expect(productGlyph("Body lotion")).toBe("beauty");
    expect(productGlyph("Item", "العناية بالشعر")).toBe("beauty");
    expect(productGlyph("Item", "Medicines")).toBe("pill");
    expect(productGlyph("Item", "مستلزمات طبية")).toBe("bandage");
  });
});

describe("prescription cell", () => {
  it("reads yes the way the backend does", () => {
    for (const v of ["yes", "Y", "TRUE", "1", "x", "✓", "Rx", "نعم", "روشتة"]) expect(isYes(v)).toBe(true);
    for (const v of [undefined, "", "no", "0", "لا", "maybe"]) expect(isYes(v)).toBe(false);
  });
});

describe("VAT", () => {
  it("finds a VAT column in English or Arabic", () => {
    expect(mapColumns([["Name", "Price", "VAT %"]])?.columns.vat).toBe(2);
    expect(mapColumns([["الاسم", "السعر", "الضريبة"]])?.columns.vat).toBe(2);
  });
  it("the pharmacy template has a VAT column, 0 for medicines", () => {
    const rows = readCsv(templateCsv("pharmacy"));
    const vat = rows[0].indexOf("vat");
    expect(vat).toBeGreaterThan(-1);
    expect(rows.slice(1).filter((r) => r[5] === "Medicines").every((r) => r[vat] === "0")).toBe(true);
  });
  it("medicines at a pharmacy start at 0%; other shops and shelves use the business rate", () => {
    expect(defaultVatFor("pharmacy", "Medicines")).toBe(0);
    expect(defaultVatFor("pharmacy", "أدوية")).toBe(0);
    expect(defaultVatFor("pharmacy", "Skin care")).toBeNull();
    expect(defaultVatFor("retail", "Medicines")).toBeNull();
  });
});
