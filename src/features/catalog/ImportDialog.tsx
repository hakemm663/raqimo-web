import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Download, FileSpreadsheet, ImagePlus, Upload } from "lucide-react";
import { btnGhost, btnPrimary, Modal } from "../../os/hr/ui";
import { useCrm } from "../../os/crm/shared";
import { raqimoApi } from "../../lib/api";
import {
  chunkByName, Field, ImportRow, isYes, mapColumns, matchPhoto, Mapping, readSheet, Sheet, SheetError, SheetPhoto, templateCsv,
  toCsv, toImportRows,
} from "./sheet";
import { pool, uploadProductPhoto } from "./photos";
import { isMedicineCollection } from "./presets";
import { ProductThumb } from "./ProductThumb";

/**
 * Bring a shop's products in from Excel or CSV: name, barcode, price, size,
 * colour, collection, stock and photo. Photos come from the sheet itself
 * (pictures placed on a row), from photo files picked alongside (matched by
 * the file name in the image column) or from links. Nothing stops on a bad
 * row: the report lists each one with its row number, and the rows to fix can
 * be downloaded and imported again.
 */

type Issue = { row: number; name: string; code: string; detail?: string };
type Result = { created: number; styles: number; failed: Issue[]; warnings: Issue[]; photos: number; photoIssues: Issue[] };

const FIELD_LABEL: Record<Field, [string, string]> = {
  name: ["Name", "الاسم"], nameAr: ["Arabic name", "الاسم بالعربي"], sku: ["Barcode", "الباركود"], price: ["Price", "السعر"],
  cost: ["Cost", "التكلفة"], size: ["Size", "المقاس"], colour: ["Colour", "اللون"], collection: ["Collection", "المجموعة"],
  stock: ["Stock", "الكمية"], image: ["Photo", "الصورة"], batch: ["Batch", "التشغيلة"], expiry: ["Expiry", "الصلاحية"],
  rx: ["Prescription", "روشتة"], unit: ["Sold per", "يُباع بالـ"], vat: ["VAT %", "الضريبة %"],
};
const FIELD_HEADER: Record<Field, string> = {
  name: "name", nameAr: "name_ar", sku: "barcode", price: "price", cost: "cost", size: "size", colour: "colour",
  collection: "collection", stock: "stock", image: "image", batch: "batch", expiry: "expiry", rx: "prescription", vat: "vat", unit: "unit",
};

export function issueText(t: (en: string, ar: string) => string, i: Issue): string {
  const d = i.detail ?? "";
  switch (i.code) {
    case "name_missing": return t("No name.", "لا يوجد اسم.");
    case "name_too_long": return t("Name is longer than 200 letters.", "الاسم أطول من 200 حرف.");
    case "price_invalid": return d ? t(`Price “${d}” isn't a number.`, `السعر «${d}» ليس رقمًا.`) : t("No price.", "لا يوجد سعر.");
    case "stock_invalid": return t(`Stock “${d}” isn't a whole number.`, `الكمية «${d}» ليست عددًا صحيحًا.`);
    case "sku_too_long": return t("Barcode is longer than 64 characters.", "الباركود أطول من 64 حرفًا.");
    case "label_too_long": return t("Size and colour together are longer than 80 letters.", "المقاس واللون معًا أطول من 80 حرفًا.");
    case "collection_too_long": return t("Collection is longer than 80 letters.", "المجموعة أطول من 80 حرفًا.");
    case "sku_repeated": return t(`Same barcode as row ${d}.`, `نفس باركود الصف ${d}.`);
    case "sku_taken": return t(`Barcode already used by ${d}.`, `الباركود مستخدم بالفعل لـ ${d}.`);
    case "exists": return t("Already in your products — edit it there.", "موجود بالفعل في منتجاتك — عدّله من هناك.");
    case "needs_label": return t("Other rows give this name a size or colour — give this row one too.", "صفوف أخرى بنفس الاسم لها مقاس أو لون — أضف واحدًا لهذا الصف.");
    case "label_repeated": return t(`Repeats row ${d}.`, `تكرار للصف ${d}.`);
    case "label_taken": return t(`This product already has ${d}.`, `هذا المنتج لديه ${d} بالفعل.`);
    case "style_has_stock": return t(`It counts ${d} in stock as one item — set that to 0 first, then add sizes.`, `يعدّ ${d} في المخزون كصنف واحد — اجعله صفرًا أولًا ثم أضف المقاسات.`);
    case "expiry_invalid": return t(`Expiry “${d}” isn't a date — use 31/03/2027 or 03/2027.`, `الصلاحية «${d}» ليست تاريخًا — اكتب 31/03/2027 أو 03/2027.`);
    case "vat_invalid": return t(`VAT “${d}” isn't a rate from 0 to 100 — write 0 or 14.`, `الضريبة «${d}» ليست نسبة من 0 إلى 100 — اكتب 0 أو 14.`);
    case "batch_too_long": return t("Batch number is longer than 60 characters.", "رقم التشغيلة أطول من 60 حرفًا.");
    case "expiry_passed": return t(`Expired on ${d} — added, but its stock wasn't counted in. Don't sell it.`, `انتهت صلاحيته في ${d} — أُضيف لكن لم تُحسب كميته. لا تبِعه.`);
    case "save_failed": return t(`Not saved${d ? `: ${d}` : "."}`, `لم يُحفظ${d ? `: ${d}` : "."}`);
    case "image_invalid": return t("Photo link isn't a valid web address — added without a photo.", "رابط الصورة غير صالح — أُضيف بدون صورة.");
    case "cost_invalid": return t(`Cost “${d}” isn't a number — added without a cost.`, `التكلفة «${d}» ليست رقمًا — أُضيف بدون تكلفة.`);
    case "stock_not_saved": return t("Added, but its stock count wasn't recorded — set it in Inventory.", "أُضيف لكن لم تُسجَّل كميته — اضبطها من المخزون.");
    case "photo_link": return t(`The photo link didn't work${d ? ` (${d})` : ""}. Add the photo on the product.`, `رابط الصورة لم يعمل${d ? ` (${d})` : ""}. أضف الصورة من صفحة المنتج.`);
    case "photo_missing": return t(`Photo “${d}” wasn't among the picked files.`, `الصورة «${d}» ليست ضمن الملفات المختارة.`);
    case "photo_type": return t(`Photo ${d ?? ""} must be JPG, PNG, WebP or AVIF.`, `الصورة ${d ?? ""} يجب أن تكون JPG أو PNG أو WebP أو AVIF.`);
    case "photo_big": return t(`Photo ${d ?? ""} is over 5 MB.`, `الصورة ${d ?? ""} أكبر من 5 ميجابايت.`);
    case "photo_failed": return t(`Photo didn't upload${d ? ` (${d})` : ""}.`, `لم تُرفع الصورة${d ? ` (${d})` : ""}.`);
    default: return d || i.code;
  }
}

const download = (name: string, text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const isLink = (s?: string) => /^https?:\/\//i.test(s ?? "");

export const ImportDialog: React.FC<{ onClose: () => void; onDone: () => void; pharmacy?: boolean }> = ({ onClose, onDone, pharmacy = false }) => {
  const { t, money } = useCrm();
  const [file, setFile] = useState<File | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [step, setStep] = useState<"pick" | "review" | "saving" | "done">("pick");
  const [progress, setProgress] = useState({ done: 0, total: 0, photos: false });
  const [result, setResult] = useState<Result | null>(null);

  // At a pharmacy, a medicine row without its own VAT goes in at 0% (VAT-exempt).
  const rows = useMemo(() => (sheet && mapping ? toImportRows(sheet.rows, mapping) : [])
    .map((r) => (pharmacy && r.vat === undefined && isMedicineCollection(r.collection) ? { ...r, vat: "0" } : r)), [sheet, mapping, pharmacy]);
  const photoFor = (r: ImportRow): { blob: Blob; name: string } | null => {
    const placed: SheetPhoto | undefined = sheet?.photos.get(r.row - 1);
    if (placed) return { blob: placed.blob, name: placed.name };
    const f = matchPhoto(r.image, files);
    return f ? { blob: f, name: f.name } : null;
  };
  const missingPhotos = rows.filter((r) => r.image && !isLink(r.image) && !photoFor(r));
  const withPhoto = rows.filter((r) => photoFor(r) || isLink(r.image)).length;

  const pick = async (f: File | null) => {
    setFile(f); setSheet(null); setMapping(null); setProblem(null);
    if (!f) return;
    try {
      const s = await readSheet(f);
      const m = mapColumns(s.rows);
      if (!m) { setProblem(t("Couldn't find the header row. The first rows need at least a “name” column and a “price” column — download the template to see the layout.", "لم نجد صف العناوين. يجب أن يحتوي أول صف على عمود «الاسم» وعمود «السعر» على الأقل — نزّل النموذج لترى الشكل.")); return; }
      if (toImportRows(s.rows, m).length === 0) { setProblem(t("The sheet has headers but no products under them.", "الملف به عناوين لكن لا منتجات تحتها.")); return; }
      setSheet(s); setMapping(m); setStep("review");
    } catch (e) {
      const code = e instanceof SheetError ? e.code : "not_xlsx";
      setProblem(code === "pdf"
        ? t("PDF can't be read reliably — it keeps text by position, not by column, so names, sizes and prices get mixed. Open the PDF in Excel or Google Sheets, save it as .xlsx or .csv, and upload that.", "لا يمكن قراءة PDF بدقة — فهو يحفظ النص بمكانه وليس بالأعمدة، فتختلط الأسماء والمقاسات والأسعار. افتحه في Excel أو Google Sheets واحفظه .xlsx أو .csv ثم ارفعه.")
        : code === "xls"
          ? t("This is the old Excel format (.xls). Open it in Excel and use Save as → .xlsx, then upload that.", "هذه صيغة Excel القديمة (.xls). افتحه في Excel واختر حفظ باسم ← .xlsx ثم ارفعه.")
          : t("That file couldn't be read. Upload an Excel (.xlsx) or CSV file.", "تعذّرت قراءة الملف. ارفع ملف Excel (.xlsx) أو CSV."));
    }
  };

  const run = async () => {
    setStep("saving");
    const res: Result = { created: 0, styles: 0, failed: [], warnings: [], photos: 0, photoIssues: [] };
    const made: { row: number; id: string }[] = [];
    const styles = new Set<string>();
    const chunks = chunkByName(rows);
    setProgress({ done: 0, total: rows.length, photos: false });
    let done = 0;
    for (const chunk of chunks) {
      const r = await raqimoApi.importProducts(chunk);
      if (r.success && r.data) {
        res.created += r.data.created.length;
        r.data.created.forEach((c) => { made.push({ row: c.row, id: c.id }); if (c.styleId) styles.add(c.styleId); });
        res.failed.push(...r.data.failed);
        res.warnings.push(...r.data.warnings);
      } else {
        for (const row of chunk) res.failed.push({ row: row.row, name: row.name ?? "", code: "save_failed", detail: r.error });
      }
      done += chunk.length;
      setProgress({ done, total: rows.length, photos: false });
    }
    res.styles = styles.size;

    // Photos for what went in.
    const byRow = new Map(rows.map((r) => [r.row, r]));
    const jobs = made.map((m) => ({ m, src: byRow.get(m.row)! })).filter(({ src }) => sheet?.photos.has(src.row - 1) || (src.image && !isLink(src.image)));
    setProgress({ done: 0, total: jobs.length, photos: true });
    await pool(jobs, 4, async ({ m, src }) => {
      const photo = photoFor(src);
      if (!photo) { res.photoIssues.push({ row: src.row, name: src.name ?? "", code: "photo_missing", detail: src.image }); return; }
      const up = await uploadProductPhoto(m.id, photo.blob, photo.name);
      if (up.ok) res.photos++;
      else res.photoIssues.push({ row: src.row, name: src.name ?? "", code: up.code, detail: up.detail ?? photo.name });
    }, (n) => setProgress({ done: n, total: jobs.length, photos: true }));
    // A linked photo is copied into Raqimo once and shown on every row that uses it; the app never shows other sites' images.
    const linked = new Map<string, ImportRow[]>();
    for (const m of made) {
      const r = byRow.get(m.row)!;
      if (isLink(r.image) && !sheet?.photos.has(r.row - 1) && !res.warnings.some((w) => w.row === r.row && w.code === "image_invalid")) linked.set(r.image!.trim(), [...(linked.get(r.image!.trim()) ?? []), r]);
    }
    setProgress({ done: 0, total: linked.size, photos: true });
    await pool([...linked], 4, async ([url, users]) => {
      const got = await raqimoApi.productImageFromLink(url);
      if (got.success) res.photos += users.length;
      else res.photoIssues.push({ row: users[0].row, name: users[0].name ?? "", code: "photo_link", detail: got.error });
    }, (n) => setProgress({ done: n, total: linked.size, photos: true }));

    const sort = (a: Issue, b: Issue) => a.row - b.row;
    res.failed.sort(sort); res.warnings.sort(sort); res.photoIssues.sort(sort);
    setResult(res); setStep("done");
    onDone();
  };

  const fixSheet = () => {
    if (!result) return;
    const why = new Map<number, string>();
    for (const i of [...result.failed]) why.set(i.row, issueText(t, i));
    const fields = Object.keys(FIELD_HEADER) as Field[];
    const lines = rows.filter((r) => why.has(r.row)).map((r) => [...fields.map((f) => r[f] ?? ""), `${t("row", "صف")} ${r.row}: ${why.get(r.row)}`]);
    download("raqimo-products-to-fix.csv", toCsv([[...fields.map((f) => FIELD_HEADER[f]), "problem"], ...lines]));
  };

  // Object URLs for the preview, released when the preview changes.
  const preview = rows.slice(0, 6);
  const [thumbs, setThumbs] = useState<Map<number, string>>(new Map());
  useEffect(() => {
    const m = new Map<number, string>();
    for (const r of preview) { const p = photoFor(r); if (p) m.set(r.row, URL.createObjectURL(p.blob)); }
    setThumbs(m);
    return () => m.forEach((u) => URL.revokeObjectURL(u));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, mapping, files]);

  const IssueList: React.FC<{ items: Issue[]; tone: "bad" | "warn" }> = ({ items, tone }) => (
    <ul className="max-h-48 overflow-y-auto divide-y divide-white/5 text-xs rounded-xl bg-white/[.03] px-3">
      {items.map((i, k) => (
        <li key={`${i.row}-${i.code}-${k}`} className="py-2 flex gap-3">
          <span className="text-white/40 tabular-nums shrink-0 w-14">{t("Row", "صف")} {i.row}</span>
          <span className="min-w-0"><b className="text-white">{i.name || "—"}</b> <span className={tone === "bad" ? "text-rose-300" : "text-amber-300"}>{issueText(t, i)}</span></span>
        </li>
      ))}
    </ul>
  );

  return (
    <Modal title={t("Import products from Excel or CSV", "استيراد المنتجات من Excel أو CSV")} onClose={step === "saving" ? () => {} : onClose} wide>
      {step === "pick" && (<>
        <p className="text-xs text-white/60">{t(
          "One row per product, or per size/colour: rows with the same name and a size or colour become one product with its sizes, each with its own barcode and stock. Columns: name, barcode, price, size, colour, collection, stock, image (a link, a photo file name, or a picture placed on the row). Cost and Arabic name are optional.",
          "صف لكل منتج، أو لكل مقاس/لون: الصفوف التي لها نفس الاسم مع مقاس أو لون تصبح منتجًا واحدًا بمقاساته، لكل منها باركود ومخزون. الأعمدة: الاسم، الباركود، السعر، المقاس، اللون، المجموعة، الكمية، الصورة (رابط، أو اسم ملف صورة، أو صورة موضوعة على الصف). التكلفة والاسم بالعربي اختياريان.")}</p>
        {pharmacy && <p className="text-xs text-cyan-300/90">{t(
          "Pharmacy columns: batch, expiry (31/03/2027 or 03/2027 — a month means its last day), prescription (yes/no) and VAT % (medicines without one go in at 0%). Each row's stock goes in as that batch, and the till sells the earliest expiry first.",
          "أعمدة الصيدلية: التشغيلة، الصلاحية (31/03/2027 أو 03/2027 — الشهر يعني آخر يوم فيه)، والروشتة (نعم/لا)، والضريبة % (الأدوية بدونها تدخل بـ 0%). كمية كل صف تدخل كتشغيلة، والكاشير يبيع الأقرب انتهاءً أولًا.")}</p>}
        <button className={btnGhost} onClick={() => download(pharmacy ? "raqimo-pharmacy-template.csv" : "raqimo-products-template.csv", templateCsv(pharmacy ? "pharmacy" : "default"))}><Download className="w-3.5 h-3.5" />{t("Download the template", "تنزيل النموذج")}</button>
        <label className="block rounded-2xl border border-dashed border-white/15 p-5 text-center cursor-pointer hover:border-white/30">
          <FileSpreadsheet className="w-6 h-6 mx-auto text-white/50" />
          <span className="block text-sm font-bold text-white mt-2">{file ? file.name : t("Choose the Excel or CSV file", "اختر ملف Excel أو CSV")}</span>
          <span className="block text-[11px] text-white/45">.xlsx · .csv</span>
          <input type="file" className="sr-only" accept=".xlsx,.xlsm,.csv,.pdf,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => void pick(e.target.files?.[0] ?? null)} />
        </label>
        {problem && <p role="alert" className="text-xs text-amber-300 bg-amber-400/10 rounded-xl p-3 flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />{problem}</p>}
      </>)}

      {step === "review" && mapping && (<>
        <p className="text-sm text-white"><b>{t(`${rows.length} rows found`, `${rows.length} صف`)}</b> <span className="text-white/50">· {file?.name}</span></p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(FIELD_LABEL) as Field[]).map((f) => (
            <span key={f} className={`text-[11px] px-2 py-1 rounded-lg ${mapping.columns[f] !== undefined ? "bg-emerald-400/15 text-emerald-300" : "bg-white/5 text-white/35 line-through"}`}>{t(...FIELD_LABEL[f])}</span>
          ))}
        </div>
        {mapping.ignored.length > 0 && <p className="text-[11px] text-white/45">{t("Not used:", "لن تُستخدم:")} {mapping.ignored.join("، ")}</p>}
        {pharmacy && mapping.columns.expiry === undefined && <p className="text-[11px] text-amber-300">{t("No expiry column — stock comes in without batches. Add “expiry” (and “batch”) to track dates.", "لا يوجد عمود صلاحية — ستدخل الكميات بدون تشغيلات. أضف «الصلاحية» (و«التشغيلة») لتتبع التواريخ.")}</p>}
        {mapping.columns.sku === undefined && <p className="text-[11px] text-amber-300">{t("No barcode column — the cashier will tap these to sell them instead of scanning.", "لا يوجد عمود باركود — سيضغط الكاشير عليها بدل المسح.")}</p>}

        <div className="rounded-xl bg-white/[.03] p-3 space-y-2">
          <p className="text-xs text-white/70 flex items-center gap-2"><ImagePlus className="w-3.5 h-3.5" />
            {t(`${withPhoto} of ${rows.length} rows have a photo`, `${withPhoto} من ${rows.length} صف لها صورة`)}
            {sheet && sheet.photos.size > 0 && <span className="text-white/45">· {t(`${sheet.photos.size} placed in the sheet`, `${sheet.photos.size} داخل الملف`)}</span>}</p>
          {mapping.columns.image !== undefined && (
            <label className="text-[11px] text-white/55 flex flex-wrap items-center gap-2">
              <span>{t("Photo files named in the image column:", "ملفات الصور المذكورة في عمود الصورة:")}</span>
              <span className={btnGhost + " !py-1"}>{files.length ? t(`${files.length} picked`, `${files.length} مختارة`) : t("Pick photos", "اختر الصور")}</span>
              <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
            </label>
          )}
          {missingPhotos.length > 0 && <p className="text-[11px] text-amber-300">{t(`${missingPhotos.length} rows name a photo that isn't picked yet (e.g. “${missingPhotos[0].image}”). They'll be added with a default picture.`, `${missingPhotos.length} صف تذكر صورة لم تُختر بعد (مثل «${missingPhotos[0].image}»). ستُضاف بصورة افتراضية.`)}</p>}
        </div>

        <ul className="divide-y divide-white/5">
          {preview.map((r) => (
            <li key={r.row} className="flex items-center gap-3 py-2">
              <ProductThumb name={r.name ?? ""} collection={r.collection} image={thumbs.get(r.row) ?? (isLink(r.image) ? r.image : null)} className="w-10 h-10" />
              <span className="min-w-0 flex-1">
                <b className="text-sm text-white block truncate">{r.name || <span className="text-rose-300">{t("No name", "بلا اسم")}</span>}{(r.size || r.colour) && <span className="text-white/55 font-normal"> · {[r.size, r.colour].filter(Boolean).join(" · ")}</span>}</b>
                <span className="text-[11px] text-white/45">{t("Row", "صف")} {r.row}{r.sku && <> · <span className="font-mono">{r.sku}</span></>}{r.collection && <> · {r.collection}</>}{r.stock && <> · {t(`${r.stock} in stock`, `${r.stock} متوفر`)}</>}{r.expiry && <> · {t("exp", "ينتهي")} {r.expiry}</>}{r.batch && <> · {r.batch}</>}{r.vat !== undefined && <> · {t(`VAT ${r.vat.replace(/%$/, "")}%`, `ضريبة ${r.vat.replace(/%$/, "")}%`)}</>}{isYes(r.rx) && <> · <b className="text-rose-300">Rx</b></>}</span>
              </span>
              <span className="text-sm font-black text-white tabular-nums">{r.price && Number.isFinite(Number(r.price.replace(/,/g, ""))) ? money(Number(r.price.replace(/,/g, ""))) : r.price ?? "—"}</span>
            </li>
          ))}
        </ul>
        {rows.length > preview.length && <p className="text-[11px] text-white/45">{t(`…and ${rows.length - preview.length} more.`, `…و${rows.length - preview.length} أخرى.`)}</p>}
        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={() => { setStep("pick"); setFile(null); setSheet(null); }}>{t("Choose another file", "اختر ملفًا آخر")}</button>
          <button className={btnPrimary} onClick={() => void run()}><Upload className="w-3.5 h-3.5" />{t(`Import ${rows.length} rows`, `استيراد ${rows.length} صف`)}</button>
        </div>
      </>)}

      {step === "saving" && (
        <div className="py-6 space-y-3" aria-live="polite">
          <p className="text-sm text-white font-bold">{progress.photos ? t("Uploading photos…", "جارٍ رفع الصور…") : t("Adding products…", "جارٍ إضافة المنتجات…")}</p>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-cyan-400 transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 100}%` }} /></div>
          <p className="text-xs text-white/50 tabular-nums">{progress.done} / {progress.total}</p>
        </div>
      )}

      {step === "done" && result && (<>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-emerald-400/10 p-3"><b className="text-xl text-emerald-300 block tabular-nums">{result.created}</b><span className="text-[11px] text-white/60">{t("added", "أُضيف")}{result.styles > 0 && t(` · ${result.styles} with sizes`, ` · ${result.styles} بمقاسات`)}</span></div>
          <div className={`rounded-xl p-3 ${result.failed.length ? "bg-rose-400/10" : "bg-white/5"}`}><b className={`text-xl block tabular-nums ${result.failed.length ? "text-rose-300" : "text-white/60"}`}>{result.failed.length}</b><span className="text-[11px] text-white/60">{t("not added", "لم يُضف")}</span></div>
          <div className="rounded-xl bg-white/5 p-3"><b className="text-xl text-white block tabular-nums">{result.photos}</b><span className="text-[11px] text-white/60">{t("photos", "صور")}</span></div>
        </div>
        {result.failed.length > 0 && (<>
          <p className="text-xs font-bold text-white">{t("Not added — fix these and import them again", "لم تُضف — صحّحها واستوردها مرة أخرى")}</p>
          <IssueList items={result.failed} tone="bad" />
          <button className={btnGhost} onClick={fixSheet}><Download className="w-3.5 h-3.5" />{t("Download the rows to fix", "تنزيل الصفوف المطلوب تصحيحها")}</button>
        </>)}
        {(result.warnings.length > 0 || result.photoIssues.length > 0) && (<>
          <p className="text-xs font-bold text-white">{t("Added, with a note", "أُضيفت مع ملاحظة")}</p>
          <IssueList items={[...result.warnings, ...result.photoIssues].sort((a, b) => a.row - b.row)} tone="warn" />
          {result.photoIssues.length > 0 && <p className="text-[11px] text-white/45">{t("Products without a photo show a default picture; add one any time from the product's edit button.", "المنتجات بدون صورة تظهر بصورة افتراضية؛ أضف صورة في أي وقت من زر التعديل.")}</p>}
        </>)}
        <div className="flex justify-end"><button className={btnPrimary} onClick={onClose}><Check className="w-3.5 h-3.5" />{t("Done", "تم")}</button></div>
      </>)}
    </Modal>
  );
};
