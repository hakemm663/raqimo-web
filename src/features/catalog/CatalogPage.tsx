import React, { useEffect, useState } from "react";
import { Check, ChevronDown, Edit3, FileSpreadsheet, ImagePlus, Layers, Package, Plus, ScanLine, Search, Trash2, X } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { Select, useCrm } from "../../os/crm/shared";
import { raqimoApi } from "../../lib/api";
import { verticalFor, VERTICALS } from "../verticals/registry";
import { ProductsTab } from "../../components/tabs/ProductsTab";
import { variantLabels } from "../pos/register";
import { ImportDialog, issueText } from "./ImportDialog";
import { ProductThumb } from "./ProductThumb";
import { PHOTO_MAX_BYTES, PHOTO_TYPES, uploadProductPhoto } from "./photos";
import { collectionPresets, defaultVatFor, tracksExpiry } from "./presets";
import { daysLeft } from "./expiry";

/**
 * The business's catalog (`/products`): what it sells, named for the vertical
 * ("Services", "Menu", "Medicines & items"…). Sales figures underneath come from
 * `/products/insights`, which the invoice trigger keeps up to date.
 */

/** "exp 2027-03-31", amber within 60 days, red once passed. */
export const ExpiryText: React.FC<{ date: string }> = ({ date }) => {
  const { t } = useCrm();
  const days = daysLeft(date);
  const tone = days < 0 ? "text-rose-400" : days <= 60 ? "text-amber-400" : "";
  const d = <bdi dir="ltr">{date}</bdi>;
  return <span className={`${tone} whitespace-nowrap`}>{days < 0 ? t("expired", "منتهي") : t("exp", "ينتهي")} {d}</span>;
};

const UNITS = ["unit", "piece", "service", "hour", "day", "kg", "litre"] as const;
const UNIT_LABEL: Record<(typeof UNITS)[number], [string, string]> = {
  unit: ["Unit", "وحدة"], piece: ["Piece", "قطعة"], service: ["Service", "خدمة"], hour: ["Hour", "ساعة"],
  day: ["Day", "يوم"], kg: ["Kilogram", "كيلوجرام"], litre: ["Litre", "لتر"],
};

interface Product { id: string; name: string; name_ar: string | null; description?: string | null; unit: string | null; unit_price: number; cost_price: number | null; vat_rate: number | null; is_active: boolean;
  sku?: string | null; track_stock?: boolean; stock_qty?: number; low_stock_threshold?: number | null; allow_negative_stock?: boolean;
  parent_id?: string | null; variant_label?: string | null; image_url?: string | null; collection?: string | null;
  track_batches?: boolean; rx_only?: boolean; next_expiry?: string | null }

const unwrap = async <T,>(p: Promise<{ success: boolean; data?: T; error?: string }>) => {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not complete the request.");
  return r.data as T;
};

const ProductForm: React.FC<{ initial: Product | null; isService: boolean; businessType?: string | null; noun: { en: string; ar: string }; onClose: () => void; onSaved: () => void }> = ({ initial, isService, businessType, noun, onClose, onSaved }) => {
  const { t, isAr, currency, fail, pushToast } = useCrm();
  const presets = collectionPresets(businessType);
  const [batches, setBatches] = useState(initial?.track_batches ?? (!initial && tracksExpiry(businessType)));
  const [rx, setRx] = useState(initial?.rx_only ?? false);
  const [f, setF] = useState({
    name: initial?.name ?? "", nameAr: initial?.name_ar ?? "", unit: initial?.unit ?? (isService ? "service" : "piece"),
    unitPrice: initial ? String(initial.unit_price) : "", costPrice: initial?.cost_price != null ? String(initial.cost_price) : "",
    vatRate: initial?.vat_rate != null ? String(initial.vat_rate) : "",
    sku: initial?.sku ?? "", reorderAt: initial?.low_stock_threshold != null ? String(initial.low_stock_threshold) : "",
    collection: initial?.collection ?? "", description: initial?.description ?? "",
  });
  // Photo: a newly picked file, or the current one marked for removal.
  const [photo, setPhoto] = useState<File | null>(null);
  const [dropPhoto, setDropPhoto] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photo) { setPhotoUrl(null); return; }
    const u = URL.createObjectURL(photo); setPhotoUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return pushToast(issueText(t, { row: 0, name: "", code: "photo_type", detail: file.name }), "error");
    if (file.size > PHOTO_MAX_BYTES) return pushToast(issueText(t, { row: 0, name: "", code: "photo_big", detail: file.name }), "error");
    setPhoto(file); setDropPhoto(false);
  };
  const [trackStock, setTrackStock] = useState(initial?.track_stock ?? !isService);
  const [allowNegative, setAllowNegative] = useState(initial?.allow_negative_stock ?? false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  // Medicines at a pharmacy start at 0% VAT; a rate the owner typed is never overwritten.
  const [vatAuto, setVatAuto] = useState(false);
  const pickCollection = (v: string) => {
    const d = defaultVatFor(businessType, v);
    let vatRate = f.vatRate;
    if (d != null && f.vatRate === "") { vatRate = String(d); setVatAuto(true); }
    else if (d == null && vatAuto) { vatRate = ""; setVatAuto(false); }
    setF({ ...f, collection: v, vatRate });
  };
  const save = async () => {
    if (!f.name.trim()) return pushToast(t("Add a name.", "اكتب الاسم."), "error");
    if (f.unitPrice === "" || Number(f.unitPrice) < 0) return pushToast(t("Add a price (0 or more).", "اكتب السعر (صفر أو أكثر)."), "error");
    const body: Record<string, unknown> = { name: f.name.trim(), unit: f.unit, unitPrice: Number(f.unitPrice) };
    if (f.nameAr.trim()) body.nameAr = f.nameAr.trim();
    if (f.description.trim() || initial?.description) body.description = f.description.trim();
    if (f.costPrice !== "") body.costPrice = Number(f.costPrice);
    if (f.collection.trim() || initial?.collection) body.collection = f.collection.trim();
    if (f.vatRate !== "") body.vatRate = Math.min(100, Math.max(0, Number(f.vatRate)));
    if (!isService) {
      if (f.sku.trim() || initial?.sku) body.sku = f.sku.trim();
      body.trackStock = trackStock;
      body.allowNegativeStock = allowNegative;
      if (batches !== !!initial?.track_batches) body.trackBatches = batches;
      if (rx !== !!initial?.rx_only) body.rxOnly = rx;
      if (f.reorderAt !== "") body.lowStockThreshold = Math.max(0, Math.floor(Number(f.reorderAt)));
    }
    setBusy(true);
    try {
      const saved = await unwrap<Product>(initial ? raqimoApi.updateProduct(initial.id, body) : raqimoApi.createProduct(body));
      const id = saved?.id ?? initial?.id;
      if (id && photo) {
        const up = await uploadProductPhoto(id, photo, photo.name);
        if (!up.ok) pushToast(issueText(t, { row: 0, name: "", code: up.code, detail: up.detail }), "error");
      } else if (id && dropPhoto && initial?.image_url) {
        await raqimoApi.removeProductImage(id);
      }
      pushToast(t("Saved.", "تم الحفظ."), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t(`Edit ${noun.en.toLowerCase()}`, `تعديل ${noun.ar}`) : t(`Add ${noun.en.toLowerCase()}`, `إضافة ${noun.ar}`)} onClose={onClose} wide>
      <div className="flex items-center gap-3">
        <ProductThumb name={f.name || "?"} collection={f.collection} image={photoUrl ?? (dropPhoto ? null : initial?.image_url)} className="w-16 h-16" />
        <div className="flex flex-wrap gap-2">
          <label className={btnGhost + " cursor-pointer"}><ImagePlus className="w-3.5 h-3.5" />{(photoUrl || (!dropPhoto && initial?.image_url)) ? t("Change photo", "تغيير الصورة") : t("Add a photo", "إضافة صورة")}
            <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp,image/avif" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          </label>
          {(photoUrl || (!dropPhoto && initial?.image_url)) && <button className={btnGhost} onClick={() => { setPhoto(null); setDropPhoto(true); }}><X className="w-3.5 h-3.5" />{t("Remove photo", "إزالة الصورة")}</button>}
          <span className="basis-full text-[11px] text-white/45">{t("JPG, PNG, WebP or AVIF, up to 5 MB. Without one, a picture is chosen from the name.", "JPG أو PNG أو WebP أو AVIF حتى 5 ميجابايت. بدونها تُختار صورة من الاسم.")}</span>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Name *", "الاسم *")}><input className={input} value={f.name} onChange={set("name")} autoFocus maxLength={200} /></Field>
        <Field label={t("Name in Arabic", "الاسم بالعربية")}><input className={input} dir="rtl" value={f.nameAr} onChange={set("nameAr")} maxLength={200} /></Field>
        <Field label={t("What the customer gets", "ما يحصل عليه العميل")} hint={t("Features, what's included, who it's for. Raqimo AI uses this to answer and sell.", "المميزات وما يشمله ولمن يناسب. يستخدمه ذكاء رقيمو للرد والبيع.")}>
          <textarea className={`${input} min-h-[88px] resize-y`} value={f.description} onChange={(e) => setF((p) => ({ ...p, description: e.target.value }))} maxLength={4000} />
        </Field>
        <Field label={t(`Price (${currency}) *`, `السعر (${currency}) *`)}><input className={input} type="number" min={0} step="0.01" value={f.unitPrice} onChange={set("unitPrice")} /></Field>
        <Field label={t("Sold per", "يُباع بالـ")}>
          <Select value={f.unit} onChange={set("unit")}>{UNITS.map((u) => <option key={u} value={u}>{t(...UNIT_LABEL[u])}</option>)}</Select>
        </Field>
        <Field label={t(`Cost to you (${currency})`, `التكلفة عليك (${currency})`)} hint={t("Optional. Only you see it; it shows your profit per sale.", "اختياري. يظهر لك فقط لحساب ربحك.")}>
          <input className={input} type="number" min={0} step="0.01" value={f.costPrice} onChange={set("costPrice")} />
        </Field>
        <Field label={t("VAT %", "ضريبة القيمة المضافة %")} hint={vatAuto
          ? t("Medicines are VAT-exempt, so this starts at 0%. Type a rate if this item is taxed.", "الأدوية معفاة من الضريبة، لذلك تبدأ بـ 0%. اكتب نسبة إذا كان هذا الصنف خاضعًا للضريبة.")
          : t("Leave empty to use your business rate. The till charges each item at its own rate.", "اتركه فارغًا لاستخدام نسبة نشاطك. الكاشير يحسب كل صنف بنسبته.")}>
          <input className={input} type="number" min={0} max={100} step="0.01" value={f.vatRate} onChange={(e) => { setVatAuto(false); setF({ ...f, vatRate: e.target.value }); }} />
        </Field>
        {!isService && <>
          <Field label={t("Barcode / SKU", "الباركود / الكود")} hint={t("Scan the item's barcode into this box. The till sells by scanning it.", "امسح باركود الصنف داخل هذه الخانة. الكاشير يبيع بمسحه.")}>
            <span className="relative block">
              <ScanLine className="w-3.5 h-3.5 text-white/40 absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
              <input className={`${input} ps-8 font-mono`} value={f.sku} onChange={set("sku")} maxLength={64} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
            </span>
          </Field>
          <Field label={t("Collection", "المجموعة")} hint={t("Groups it at the till, e.g. Shirts, Summer 2027, Vitamins.", "يجمّعه في شاشة الكاشير، مثل: قمصان، صيف 2027، فيتامينات.")}>
            <input className={input} value={f.collection} onChange={(e) => pickCollection(e.target.value)} maxLength={80} list="rq-collections" />
            {presets.length > 0 && (
              <span className="flex flex-wrap gap-1 mt-1.5">
                {presets.map(([en, ar]) => { const v = isAr ? ar : en; return (
                  <button key={en} type="button" onClick={() => pickCollection(v)}
                    className={`text-[11px] px-2 py-0.5 rounded-lg border ${f.collection === v ? "border-cyan-400/60 bg-cyan-400/15 text-white" : "border-white/10 text-white/55 hover:text-white"}`}>{v}</button>
                ); })}
              </span>
            )}
          </Field>
          <Field label={t("Reorder at", "حد إعادة الطلب")} hint={t("Raqimo warns you when stock reaches this number (default 5).", "ينبهك رقيمو عندما يصل المخزون لهذا الرقم (الافتراضي 5).")}>
            <input className={input} type="number" min={0} step="1" value={f.reorderAt} onChange={set("reorderAt")} disabled={!trackStock} />
          </Field>
          <label className="flex items-start gap-2 text-sm text-white/80 cursor-pointer sm:col-span-2">
            <input type="checkbox" className="mt-1" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />
            <span>{t("Count stock for this item", "احسب مخزون هذا الصنف")}<span className="block text-[11px] text-white/45">{t("Sales take it out and returns put it back. Add your starting count from the Stock tab.", "البيع يخصم والمرتجع يعيد. أضف الكمية الحالية من تبويب المخزون.")}</span></span>
          </label>
          {trackStock && (
            <label className="flex items-start gap-2 text-sm text-white/80 cursor-pointer sm:col-span-2">
              <input type="checkbox" className="mt-1" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} />
              <span>{t("Keep selling when the count reaches zero", "استمر في البيع عند وصول المخزون لصفر")}</span>
            </label>
          )}
          {trackStock && !initial?.parent_id && (
            <label className="flex items-start gap-2 text-sm text-white/80 cursor-pointer sm:col-span-2">
              <input type="checkbox" className="mt-1" checked={batches} onChange={(e) => setBatches(e.target.checked)} />
              <span>{t("Track batches & expiry dates", "تتبع التشغيلات وتواريخ الصلاحية")}<span className="block text-[11px] text-white/45">{t("Receive stock with its batch number and expiry from Stock. The till sells the earliest expiry first, never an expired one, and you're alerted 30 and 7 days before.", "استلم البضاعة برقم التشغيلة والصلاحية من المخزون. الكاشير يبيع الأقرب انتهاءً أولًا ولا يبيع منتهي الصلاحية، وتُنبَّه قبلها بـ30 و7 أيام.")}</span></span>
            </label>
          )}
          {(tracksExpiry(businessType) || rx) && (
            <label className="flex items-start gap-2 text-sm text-white/80 cursor-pointer sm:col-span-2">
              <input type="checkbox" className="mt-1" checked={rx} onChange={(e) => setRx(e.target.checked)} />
              <span>{t("Prescription only (Rx)", "يُصرف بروشتة فقط (Rx)")}<span className="block text-[11px] text-white/45">{t("The till asks the cashier to confirm the prescription before charging.", "يطلب الكاشير تأكيد الروشتة قبل التحصيل.")}</span></span>
            </label>
          )}
        </>}
      </div>
      <div className="flex justify-end gap-2">
        <button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button>
        <button className={btnPrimary} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{t("Save", "حفظ")}</button>
      </div>
    </Modal>
  );
};

/**
 * Sizes & colours of one style (a clothes shop's "Linen shirt"): sizes × colours
 * become rows, each its own product with its own barcode, price and opening
 * stock. The style itself stops counting stock — its sizes do.
 */
type VRow = { label: string; sku: string; price: string; stock: string };
const VariantsForm: React.FC<{ style: Product; existing: Product[]; onClose: () => void; onSaved: () => void }> = ({ style, existing, onClose, onSaved }) => {
  const { t, money, fail, pushToast } = useCrm();
  const [sizes, setSizes] = useState("");
  const [colours, setColours] = useState("");
  const [rows, setRows] = useState<VRow[]>([]);
  const [busy, setBusy] = useState(false);
  const taken = new Set(existing.map((v) => (v.variant_label ?? "").toLowerCase()));
  const blocked = style.track_stock && Number(style.stock_qty) > 0;
  const build = () => {
    const keep = new Map(rows.map((r) => [r.label, r]));
    const next = variantLabels(sizes, colours).filter((l) => !taken.has(l.toLowerCase()))
      .map((l) => keep.get(l) ?? { label: l, sku: "", price: String(style.unit_price), stock: "" });
    setRows(next);
  };
  const patch = (i: number, k: keyof VRow) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)));
  const save = async () => {
    if (!rows.length) return pushToast(t("Type the sizes or colours, then press Make the list.", "اكتب المقاسات أو الألوان ثم اضغط إنشاء القائمة."), "error");
    if (rows.some((r) => r.price === "" || Number(r.price) < 0)) return pushToast(t("Every row needs a price (0 or more).", "كل صف يحتاج سعرًا (صفر أو أكثر)."), "error");
    setBusy(true);
    try {
      await unwrap(raqimoApi.createVariants(style.id, rows.map((r) => ({
        label: r.label, unitPrice: Number(r.price),
        ...(r.sku.trim() ? { sku: r.sku.trim() } : {}),
        ...(r.stock !== "" && Number(r.stock) > 0 ? { openingStock: Math.floor(Number(r.stock)) } : {}),
      }))));
      pushToast(t(`${rows.length} added.`, `تمت إضافة ${rows.length}.`), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={t(`Sizes & colours · ${style.name}`, `المقاسات والألوان · ${style.name_ar || style.name}`)} onClose={onClose} wide>
      {blocked ? (
        <p className="text-xs text-amber-300 bg-amber-400/10 rounded-xl p-3">{t(
          `${style.name} still counts ${style.stock_qty} in stock as one item. Set its count to 0 first (Inventory → adjust), then add the sizes with their own counts.`,
          `${style.name_ar || style.name} ما زال يعدّ ${style.stock_qty} في المخزون كصنف واحد. اجعل العدد صفرًا أولًا (المخزون ← تعديل)، ثم أضف المقاسات بأعدادها.`)}</p>
      ) : (<>
        <p className="text-xs text-white/55">{t("Each size/colour gets its own barcode, price and stock. The cashier taps the style, then picks one.", "لكل مقاس/لون باركود وسعر ومخزون خاص. الكاشير يضغط على الموديل ثم يختار.")}</p>
        {existing.length > 0 && <p className="text-[11px] text-white/45">{t("Already added:", "مضاف بالفعل:")} {existing.map((v) => v.variant_label).join("، ")}</p>}
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t("Sizes (comma separated)", "المقاسات (مفصولة بفاصلة)")}><input className={input} value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="S, M, L, XL" /></Field>
          <Field label={t("Colours (comma separated)", "الألوان (مفصولة بفاصلة)")}><input className={input} value={colours} onChange={(e) => setColours(e.target.value)} placeholder={t("Black, White", "أسود، أبيض")} /></Field>
        </div>
        <button className={btnGhost} onClick={build} disabled={!sizes.trim() && !colours.trim()}><Layers className="w-3.5 h-3.5" />{t("Make the list", "إنشاء القائمة")}</button>
        {rows.length > 0 && (
          <div className="space-y-2 max-h-[45vh] overflow-y-auto pe-1">
            <div className="hidden sm:grid grid-cols-[1fr_1.2fr_.8fr_.7fr_auto] gap-2 text-[11px] text-white/45 font-bold">
              <span>{t("Option", "الخيار")}</span><span>{t("Barcode / code", "الباركود / الكود")}</span><span>{t("Price", "السعر")}</span><span>{t("In stock now", "المتوفر الآن")}</span><span className="w-8" />
            </div>
            {rows.map((r, i) => (
              <div key={r.label} className="grid grid-cols-2 sm:grid-cols-[1fr_1.2fr_.8fr_.7fr_auto] gap-2 items-center">
                <b className="text-sm text-white col-span-2 sm:col-span-1 truncate">{r.label}</b>
                <input className={input} value={r.sku} onChange={patch(i, "sku")} placeholder={t("Scan or type", "امسح أو اكتب")} aria-label={t(`Barcode for ${r.label}`, `باركود ${r.label}`)} />
                <input className={input} type="number" min={0} step="0.01" value={r.price} onChange={patch(i, "price")} aria-label={t(`Price for ${r.label}`, `سعر ${r.label}`)} />
                <input className={input} type="number" min={0} step="1" value={r.stock} onChange={patch(i, "stock")} placeholder="0" aria-label={t(`Stock for ${r.label}`, `مخزون ${r.label}`)} />
                <button className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-rose-400 cursor-pointer justify-self-end" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={t(`Drop ${r.label}`, `إزالة ${r.label}`)}><X className="w-3.5 h-3.5" /></button>
              </div>
            ))}
            <p className="text-[11px] text-white/45">{t(`${rows.length} options · from ${money(Math.min(...rows.map((r) => Number(r.price) || 0)))}`, `${rows.length} خيار · من ${money(Math.min(...rows.map((r) => Number(r.price) || 0)))}`)}</p>
          </div>
        )}
      </>)}
      <div className="flex justify-end gap-2">
        <button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button>
        {!blocked && <button className={btnPrimary} onClick={save} disabled={busy || !rows.length}><Check className="w-3.5 h-3.5" />{busy ? t("Saving…", "جارٍ الحفظ…") : t("Add them", "إضافتها")}</button>}
      </div>
    </Modal>
  );
};

export const CatalogPage: React.FC = () => {
  const { t, isAr, money, role, fail, pushToast } = useCrm();
  const { businessType } = useWorkspace();
  const terms = (verticalFor(businessType) ?? VERTICALS.other).terms;
  const isService = terms.products.en === "Services";
  const canWrite = role === "owner" || role === "admin" || role === "accountant";
  const canDelete = role === "owner" || role === "admin";
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { const h = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(h); }, [q]);
  const list = useLoad(async () => {
    const r = await raqimoApi.listProducts({ search: query || undefined, limit: 500 });
    if (!r.success) throw new Error(r.error || "Could not load.");
    const rows: Product[] = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
    return { rows, total: r.pagination?.total ?? rows.length };
  }, [query]);
  const [editing, setEditing] = useState<Product | null | "new">(null);
  const [removing, setRemoving] = useState<Product | null>(null);
  const [insightsKey, setInsightsKey] = useState(0);
  const [sizing, setSizing] = useState<Product | null>(null);
  const [importing, setImporting] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const remove = async () => {
    if (!removing) return;
    try {
      const r = await unwrap<any>(raqimoApi.deleteProduct(removing.id));
      pushToast(r?.archived ? t("Archived — it stays on past invoices.", "تمت الأرشفة — يبقى في الفواتير السابقة.") : t("Deleted.", "تم الحذف."), "success");
      setRemoving(null); void list.reload();
    } catch (e) { fail(e); }
  };
  const rows = list.data?.rows ?? [];
  const noun = terms.product;
  const nm = (p: Product) => (isAr ? p.name_ar || p.name : p.name);
  // Sizes/colours sit under their style; a size whose style didn't match the search shows on its own.
  const kidsOf = new Map<string, Product[]>();
  for (const p of rows) if (p.parent_id) kidsOf.set(p.parent_id, [...(kidsOf.get(p.parent_id) ?? []), p]);
  const ids = new Set(rows.map((p) => p.id));
  const top = rows.filter((p) => !p.parent_id || !ids.has(p.parent_id));
  const canSize = canDelete && !isService;
  const row = (p: Product, child = false) => {
    const kids = child ? [] : kidsOf.get(p.id) ?? [];
    const stock = kids.reduce((a, k) => a + (k.track_stock ? Number(k.stock_qty) : 0), 0);
    const label = child ? p.variant_label ?? nm(p) : p.variant_label && p.parent_id ? `${nm(p)} · ${p.variant_label}` : nm(p);
    return (
      <li key={p.id} className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-2.5 ${child ? "ps-6" : ""}`}>
        <span className="min-w-0 flex-1 basis-56 flex items-center gap-3">
        <ProductThumb name={p.name} collection={p.collection} image={p.image_url ?? (child ? rows.find((x) => x.id === p.parent_id)?.image_url : null)} className={child ? "w-9 h-9" : "w-11 h-11"} />
        <span className="min-w-0">
          {kids.length > 0 ? (
            <button className="flex items-center gap-1.5 text-sm font-bold text-white cursor-pointer max-w-full" aria-expanded={!!open[p.id]} onClick={() => setOpen({ ...open, [p.id]: !open[p.id] })}>
              <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open[p.id] ? "" : "-rotate-90 rtl:rotate-90"}`} /><span className="truncate">{label}</span>
            </button>
          ) : <b className={`text-sm block truncate ${child ? "text-white/85" : "text-white"}`}>{label}</b>}
          <span className="text-[11px] text-white/45">
            {!child && p.collection && <>{p.collection} · </>}
            {kids.length > 0 ? <>{t(`${kids.length} sizes/colours`, `${kids.length} مقاس/لون`)} · {t(`${stock} in stock`, `${stock} متوفر`)}</> : <>
            {t("per", "لكل")} {UNIT_LABEL[p.unit as (typeof UNITS)[number]] ? t(...UNIT_LABEL[p.unit as (typeof UNITS)[number]]).toLowerCase() : p.unit}
            {p.cost_price != null && <> · {t("cost", "التكلفة")} {money(p.cost_price)}</>}
            {p.sku && <> · <span className="font-mono">{p.sku}</span></>}
            {p.track_stock && <> · <span className={Number(p.stock_qty) <= Number(p.low_stock_threshold ?? 5) ? "text-amber-400" : ""}>{t(`${p.stock_qty} in stock`, `${p.stock_qty} متوفر`)}</span></>}
            {p.next_expiry && <> · <ExpiryText date={p.next_expiry} /></>}
            {p.vat_rate != null && <> · <span className="whitespace-nowrap">{t(`VAT ${Number(p.vat_rate)}%`, `ضريبة ${Number(p.vat_rate)}%`)}</span></>}
            {p.rx_only && <> · <b className="text-rose-300">Rx</b></>}</>}</span>
        </span>
        </span>
        <span className="flex items-center gap-2 shrink-0 ms-auto">
          <span className="text-sm font-black text-white tabular-nums">{money(p.unit_price)}</span>
          {canSize && !p.parent_id && !["service", "hour", "day"].includes(p.unit ?? "") && <button aria-label={t(`Sizes & colours of ${p.name}`, `مقاسات وألوان ${p.name}`)} title={t("Sizes & colours", "المقاسات والألوان")} className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer" onClick={() => setSizing(p)}><Layers className="w-3.5 h-3.5" /></button>}
          {canWrite && <button aria-label={t(`Edit ${label}`, `تعديل ${label}`)} className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer" onClick={() => setEditing(p)}><Edit3 className="w-3.5 h-3.5" /></button>}
          {canDelete && <button aria-label={t(`Remove ${label}`, `حذف ${label}`)} className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-rose-400 cursor-pointer" onClick={() => setRemoving(p)}><Trash2 className="w-3.5 h-3.5" /></button>}
        </span>
      </li>
    );
  };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      <PageHeader icon={<Package className="w-5 h-5" />} breadcrumb={t(terms.products.en, terms.products.ar)} title={t(terms.products.en, terms.products.ar)}
        subtitle={isService
          ? t("The services you sell and their prices. Pick them on proposals and invoices instead of typing.", "الخدمات التي تبيعها وأسعارها. اخترها في العروض والفواتير بدل كتابتها.")
          : t("What you sell and its price. Pick items on invoices instead of typing them.", "ما تبيعه وسعره. اختر الأصناف في الفواتير بدل كتابتها.")}
        actions={canWrite ? <span className="flex flex-wrap gap-2">
          {canSize && <button className={btnGhost} onClick={() => setImporting(true)}><FileSpreadsheet className="w-3.5 h-3.5" />{t("Import from Excel", "استيراد من Excel")}</button>}
          <button className={btnPrimary} onClick={() => setEditing("new")}><Plus className="w-3.5 h-3.5" />{t(`Add ${noun.en.toLowerCase()}`, `إضافة ${noun.ar}`)}</button>
        </span> : undefined} />

      <section className={card + " space-y-3"}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-black text-white">{t(`Your ${terms.products.en.toLowerCase()}`, terms.products.ar)}{list.data ? <span className="text-white/40 font-bold"> · {list.data.total}</span> : null}</h2>
          <label className="relative w-full max-w-64">
            <Search className="w-3.5 h-3.5 text-white/40 absolute top-1/2 -translate-y-1/2 start-3" />
            <input className={`${input} ps-8`} placeholder={t("Search", "بحث")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("Search", "بحث")} />
          </label>
        </div>
        {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
          <Empty icon={<Package className="w-5 h-5" />}
            title={query ? t("Nothing matches", "لا نتائج") : t(`No ${terms.products.en.toLowerCase()} yet`, `لا ${terms.products.ar} بعد`)}
            hint={query ? undefined : isService
              ? t("Add what you charge for — a logo design, a monthly retainer, an hour of consulting — with its price.", "أضف ما تتقاضى عليه — تصميم شعار، باقة شهرية، ساعة استشارة — مع سعره.")
              : t("Add what you sell with its price. Items you put on invoices are also added here automatically.", "أضف ما تبيعه مع سعره. ما تضعه في الفواتير يُضاف هنا تلقائيًا أيضًا.")}
            action={!query && canWrite ? <span className="flex flex-wrap justify-center gap-2 mt-2">
              <button className={btnPrimary} onClick={() => setEditing("new")}><Plus className="w-3.5 h-3.5" />{t(`Add ${noun.en.toLowerCase()}`, `إضافة ${noun.ar}`)}</button>
              {canSize && <button className={btnGhost} onClick={() => setImporting(true)}><FileSpreadsheet className="w-3.5 h-3.5" />{t("Import from Excel", "استيراد من Excel")}</button>}
            </span> : undefined} />
        ) : (
          <ul className="divide-y divide-white/5">
            {top.map((p) => (
              <React.Fragment key={p.id}>
                {row(p)}
                {open[p.id] && (kidsOf.get(p.id) ?? []).map((k) => row(k, true))}
              </React.Fragment>
            ))}
          </ul>
        )}
      </section>

      <ProductsTab key={insightsKey} embedded />

      {editing && <ProductForm initial={editing === "new" ? null : editing} isService={isService} businessType={businessType} noun={noun} onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); void list.reload(); setInsightsKey((k) => k + 1); }} />}
      {importing && <ImportDialog pharmacy={tracksExpiry(businessType)} onClose={() => setImporting(false)} onDone={() => { void list.reload(); setInsightsKey((k) => k + 1); }} />}
      <datalist id="rq-collections">{[...new Set(rows.map((p) => p.collection).filter(Boolean))].map((c) => <option key={c!} value={c!} />)}</datalist>
      {sizing && <VariantsForm style={sizing} existing={kidsOf.get(sizing.id) ?? []} onClose={() => setSizing(null)}
        onSaved={() => { setOpen({ ...open, [sizing.id]: true }); setSizing(null); void list.reload(); }} />}
      {removing && (
        <Modal title={t(`Remove ${removing.name}?`, `حذف ${removing.name}؟`)} onClose={() => setRemoving(null)}>
          <p className="text-xs text-white/60">{t("If it is on any invoice it is archived (hidden from pickers, kept on past invoices). Otherwise it is deleted.", "إن كان في أي فاتورة فسيُؤرشف (يُخفى من الاختيار ويبقى في الفواتير السابقة)، وإلا فسيُحذف.")}</p>
          {(kidsOf.get(removing.id)?.length ?? 0) > 0 && <p className="text-xs text-amber-300">{t(`Its ${kidsOf.get(removing.id)!.length} sizes/colours are removed with it, the same way.`, `تُحذف معه مقاساته وألوانه (${kidsOf.get(removing.id)!.length}) بنفس الطريقة.`)}</p>}
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setRemoving(null)}>{t("Keep", "إبقاء")}</button><button className={btnDanger} onClick={remove}>{t("Remove", "حذف")}</button></div>
        </Modal>
      )}
    </div>
  );
};
