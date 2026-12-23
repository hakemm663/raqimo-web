import React, { useEffect, useState } from "react";
import { Check, ChevronDown, Edit3, FileSpreadsheet, ImagePlus, Layers, MoreVertical, Package, Plus, ScanLine, Search, Trash2, X } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { Select, useCrm } from "../../os/crm/shared";
import { raqimoApi } from "../../lib/api";
import { verticalFor, VERTICALS } from "../verticals/registry";
import { Badge } from "../../components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../../components/ui/dropdown-menu";
import { SelectField } from "../../components/ui/select-field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { ProductKpis, ProductsDashboard, useProductInsights } from "./ProductsDashboard";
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

const UNITS = ["unit", "piece", "service", "hour", "day", "kg", "litre", "carton", "box", "bag", "basket", "pallet", "ton"] as const;
const UNIT_LABEL: Record<(typeof UNITS)[number], [string, string]> = {
  unit: ["Unit", "وحدة"], piece: ["Piece", "قطعة"], service: ["Service", "خدمة"], hour: ["Hour", "ساعة"],
  day: ["Day", "يوم"], kg: ["Kilogram", "كيلوجرام"], litre: ["Litre", "لتر"],
  carton: ["Carton", "كرتونة"], box: ["Box", "صندوق"], bag: ["Bag", "شيكارة"], basket: ["Basket", "قفص"], pallet: ["Pallet", "بالتة"], ton: ["Ton", "طن"],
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
    <Modal title={t(`Sizes, packs & colours · ${style.name}`, `المقاسات والعبوات والألوان · ${style.name_ar || style.name}`)} onClose={onClose} wide>
      {blocked ? (
        <p className="text-xs text-amber-300 bg-amber-400/10 rounded-xl p-3">{t(
          `${style.name} still counts ${style.stock_qty} in stock as one item. Set its count to 0 first (Inventory → adjust), then add the sizes with their own counts.`,
          `${style.name_ar || style.name} ما زال يعدّ ${style.stock_qty} في المخزون كصنف واحد. اجعل العدد صفرًا أولًا (المخزون ← تعديل)، ثم أضف المقاسات بأعدادها.`)}</p>
      ) : (<>
        <p className="text-xs text-white/55">{t("Each size/colour gets its own barcode, price and stock. The cashier taps the style, then picks one.", "لكل مقاس/لون باركود وسعر ومخزون خاص. الكاشير يضغط على الموديل ثم يختار.")}</p>
        {existing.length > 0 && <p className="text-[11px] text-white/45">{t("Already added:", "مضاف بالفعل:")} {existing.map((v) => v.variant_label).join("، ")}</p>}
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t("Sizes or packs (comma separated)", "المقاسات أو العبوات (مفصولة بفاصلة)")}><input className={input} value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="S, M, L, XL" /></Field>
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
  const insights = useProductInsights(insightsKey);
  const [tab, setTab] = useState("list");
  const [stockIs, setStockIs] = useState<"all" | "low" | "out">("all");
  const [group, setGroup] = useState("");

  const remove = async () => {
    if (!removing) return;
    try {
      const r = await unwrap<any>(raqimoApi.deleteProduct(removing.id));
      pushToast(r?.archived ? t("Archived — it stays on past invoices.", "تمت الأرشفة — يبقى في الفواتير السابقة.") : t("Deleted.", "تم الحذف."), "success");
      setRemoving(null); void list.reload(); setInsightsKey((k) => k + 1);
    } catch (e) { fail(e); }
  };
  const rows = list.data?.rows ?? [];
  const noun = terms.product;
  const nm = (p: Product) => (isAr ? p.name_ar || p.name : p.name);
  // Sizes/packs sit under their style; one whose style didn't match the search shows on its own.
  const kidsOf = new Map<string, Product[]>();
  for (const p of rows) if (p.parent_id) kidsOf.set(p.parent_id, [...(kidsOf.get(p.parent_id) ?? []), p]);
  const ids = new Set(rows.map((p) => p.id));
  const isStyle = (p: Product) => (kidsOf.get(p.id)?.length ?? 0) > 0;
  const level = (p: Product): "none" | "out" | "low" | "ok" => !p.track_stock || isStyle(p) ? "none"
    : Number(p.stock_qty) <= 0 ? "out" : Number(p.stock_qty) <= Number(p.low_stock_threshold ?? 5) ? "low" : "ok";
  const groups = [...new Set(rows.map((p) => p.collection).filter((c): c is string => !!c))].sort();
  const inGroup = (p: Product) => !group || p.collection === group;
  // Filtering by stock lists the exact sizes that need attention, not their styles.
  const top = stockIs === "all" ? rows.filter((p) => inGroup(p) && (!p.parent_id || !ids.has(p.parent_id))) : rows.filter((p) => inGroup(p) && level(p) === stockIs);
  const canSize = canDelete && !isService;
  const showStock = !isService && rows.some((p) => p.track_stock);
  const unitName = (p: Product) => (UNIT_LABEL[p.unit as (typeof UNITS)[number]] ? t(...UNIT_LABEL[p.unit as (typeof UNITS)[number]]).toLowerCase() : p.unit);
  const n = (v: number | string | null | undefined) => new Intl.NumberFormat(isAr ? "ar-EG" : "en").format(Number(v ?? 0));
  const iconBtn = "grid size-9 place-items-center rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer";
  const stockBadge = (p: Product) => {
    const kids = kidsOf.get(p.id) ?? [];
    if (kids.length) {
      const units = kids.reduce((sum, k) => sum + (k.track_stock ? Math.max(0, Number(k.stock_qty)) : 0), 0);
      const need = kids.filter((k) => ["low", "out"].includes(level(k))).length;
      return <span className="inline-flex items-center gap-2 tabular-nums text-white/75">{n(units)}{need > 0 && <Badge variant="outline" className="border-amber-500/40 text-amber-400">{t(`${n(need)} to reorder`, `${n(need)} للطلب`)}</Badge>}</span>;
    }
    const l = level(p);
    if (l === "none") return <span className="text-white/35">—</span>;
    return l === "out" ? <Badge variant="destructive">{t("Out of stock", "نفد")}</Badge>
      : <Badge variant="outline" className={l === "low" ? "border-amber-500/40 text-amber-400 tabular-nums" : "border-emerald-500/40 text-emerald-400 tabular-nums"}>{l === "low" ? t(`${n(p.stock_qty)} · low`, `${n(p.stock_qty)} · قليل`) : n(p.stock_qty)}</Badge>;
  };
  const row = (p: Product, child = false) => {
    const kids = child ? [] : kidsOf.get(p.id) ?? [];
    const name = child ? p.variant_label ?? nm(p) : p.variant_label && p.parent_id ? `${nm(p)} · ${p.variant_label}` : nm(p);
    const prices = kids.map((k) => Number(k.unit_price));
    const from = kids.length > 0 && Math.min(...prices) !== Math.max(...prices);
    const margin = !kids.length && p.cost_price != null && p.unit_price > 0 ? Math.round(((p.unit_price - p.cost_price) / p.unit_price) * 100) : null;
    const actions = [
      canSize && !child && !p.parent_id && !["service", "hour", "day"].includes(p.unit ?? "") && { key: "sizes", label: t("Sizes, packs & colours", "المقاسات والعبوات والألوان"), icon: <Layers className="size-3.5" />, run: () => setSizing(p) },
      canWrite && { key: "edit", label: t("Edit", "تعديل"), icon: <Edit3 className="size-3.5" />, run: () => setEditing(p) },
      canDelete && { key: "remove", label: t("Remove", "حذف"), icon: <Trash2 className="size-3.5" />, run: () => setRemoving(p) },
    ].filter((x) => !!x);
    return (
      <TableRow key={p.id} className="border-white/5 hover:bg-white/5">
        <TableCell className={`max-w-0 w-full whitespace-normal ${child ? "ps-8" : ""}`}>
          <div className="flex min-w-0 items-center gap-3">
            <ProductThumb name={p.name} collection={p.collection} image={p.image_url ?? (child ? rows.find((x) => x.id === p.parent_id)?.image_url : null)} className={child ? "size-9" : "size-11"} />
            <div className="min-w-0">
              {kids.length > 0 ? (
                <button className="flex min-h-6 max-w-full items-center gap-1.5 text-start text-sm font-bold text-white cursor-pointer" aria-expanded={!!open[p.id]} onClick={() => setOpen({ ...open, [p.id]: !open[p.id] })}>
                  <ChevronDown className={`size-3.5 shrink-0 transition-transform ${open[p.id] ? "" : "-rotate-90 rtl:rotate-90"}`} /><span className="truncate">{name}</span>
                </button>
              ) : <b title={name} className={`line-clamp-2 text-sm ${child ? "font-semibold text-white/85" : "text-white"}`}>{name}</b>}
              <p className="text-[11px] text-white/50">
                {kids.length > 0 ? t(kids.length === 1 ? "1 option" : `${kids.length} options`, kids.length === 1 ? "خيار واحد" : `${n(kids.length)} خيارات`) : <>{t("per", "لكل")} {unitName(p)}</>}
                {p.sku && <> · <bdi className="font-mono">{p.sku}</bdi></>}
                {p.next_expiry && <> · <ExpiryText date={p.next_expiry} /></>}
                {p.vat_rate != null && <> · <span className="whitespace-nowrap">{t(`VAT ${Number(p.vat_rate)}%`, `ضريبة ${Number(p.vat_rate)}%`)}</span></>}
                {p.rx_only && <> · <b className="text-rose-300">Rx</b></>}
              </p>
              {showStock && <p className="mt-1 text-xs md:hidden">{stockBadge(p)}</p>}
            </div>
          </div>
        </TableCell>
        <TableCell className="hidden text-xs text-white/60 lg:table-cell">{!child && p.collection}</TableCell>
        {showStock && <TableCell className="hidden text-xs md:table-cell">{stockBadge(p)}</TableCell>}
        <TableCell className="hidden text-xs tabular-nums text-white/60 lg:table-cell">{p.cost_price != null && !kids.length ? <>{money(p.cost_price)}{margin != null && <span className={`block text-[11px] ${margin < 0 ? "text-rose-400" : "text-emerald-400"}`}>{t(`${margin}% margin`, `هامش ${n(margin)}٪`)}</span>}</> : <span className="text-white/35">—</span>}</TableCell>
        <TableCell className="text-end text-sm font-black tabular-nums text-white">{from && <span className="block text-[10px] font-semibold text-white/50">{t("from", "من")}</span>}{money(kids.length ? Math.min(...prices) : p.unit_price)}</TableCell>
        <TableCell className="pe-0">
          <span className="hidden justify-end gap-1.5 sm:flex">
            {actions.map((x) => <button key={x.key} aria-label={`${x.label}: ${name}`} title={x.label} className={`${iconBtn} ${x.key === "remove" ? "hover:text-rose-400" : ""}`} onClick={x.run}>{x.icon}</button>)}
          </span>
          {actions.length > 0 && <span className="flex justify-end sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger className={iconBtn} aria-label={t(`Actions for ${name}`, `إجراءات ${name}`)}><MoreVertical className="size-4" /></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                {actions.map((x) => <DropdownMenuItem key={x.key} variant={x.key === "remove" ? "destructive" : "default"} onClick={x.run}>{x.icon}{x.label}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
          </span>}
        </TableCell>
      </TableRow>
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

      <ProductKpis data={insights.data} loading={insights.loading} services={isService} onFilter={(f) => { setTab("list"); setStockIs(f); }} />

      <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="gap-4">
        <TabsList>
          <TabsTrigger value="list" className="cursor-pointer">{t(terms.products.en, terms.products.ar)}</TabsTrigger>
          <TabsTrigger value="charts" className="cursor-pointer">{isService ? t("How they sell", "كيف تُباع") : t("Stock & sales", "المخزون والمبيعات")}</TabsTrigger>
        </TabsList>
      <TabsContent value="list">
      <section className={card + " space-y-3"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-black text-white">{t(`Your ${terms.products.en.toLowerCase()}`, terms.products.ar)}{list.data ? <span className="text-white/40 font-bold"> · {n(list.data.total)}</span> : null}</h2>
          <span className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {groups.length > 1 && <SelectField className={`${input} w-auto min-w-36`} aria-label={t("Collection", "المجموعة")} value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">{t("All collections", "كل المجموعات")}</option>{groups.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectField>}
          {showStock && <SelectField className={`${input} w-auto min-w-32`} aria-label={t("Stock", "المخزون")} value={stockIs} onChange={(e) => setStockIs(e.target.value as typeof stockIs)}>
            <option value="all">{t("Any stock", "كل المخزون")}</option><option value="low">{t("Running low", "أوشك على النفاد")}</option><option value="out">{t("Out of stock", "نفد")}</option>
          </SelectField>}
          <label className="relative min-w-44 flex-1 sm:w-56">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 start-3 z-10 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input className={`${input} ps-8`} placeholder={t("Search", "بحث")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("Search", "بحث")} />
          </label></span>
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
          top.length === 0 ? <Empty icon={<Package className="w-5 h-5" />} title={t("Nothing in this filter", "لا شيء في هذا الفلتر")}
            action={<button className={btnGhost} onClick={() => { setStockIs("all"); setGroup(""); }}>{t("Show everything", "عرض الكل")}</button>} /> :
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent [&>th]:h-9 [&>th]:text-[11px] [&>th]:font-semibold [&>th]:text-muted-foreground">
                <TableHead>{t("Name", "الاسم")}</TableHead><TableHead className="hidden lg:table-cell">{t("Collection", "المجموعة")}</TableHead>
                {showStock && <TableHead className="hidden md:table-cell">{t("In stock", "المتوفر")}</TableHead>}
                <TableHead className="hidden lg:table-cell">{t("Cost", "التكلفة")}</TableHead><TableHead className="text-end">{t("Price", "السعر")}</TableHead>
                <TableHead><span className="sr-only">{t("Actions", "إجراءات")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {top.map((p) => (
                <React.Fragment key={p.id}>
                  {row(p)}
                  {stockIs === "all" && open[p.id] && (kidsOf.get(p.id) ?? []).map((k) => row(k, true))}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
      </TabsContent>
      <TabsContent value="charts"><ProductsDashboard data={insights.data} loading={insights.loading} error={insights.error} reload={insights.reload} services={isService} /></TabsContent>
      </Tabs>

      {editing && <ProductForm initial={editing === "new" ? null : editing} isService={isService} businessType={businessType} noun={noun} onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); void list.reload(); setInsightsKey((k) => k + 1); }} />}
      {importing && <ImportDialog pharmacy={tracksExpiry(businessType)} onClose={() => setImporting(false)} onDone={() => { void list.reload(); setInsightsKey((k) => k + 1); }} />}
      <datalist id="rq-collections">{[...new Set(rows.map((p) => p.collection).filter(Boolean))].map((c) => <option key={c!} value={c!} />)}</datalist>
      {sizing && <VariantsForm style={sizing} existing={kidsOf.get(sizing.id) ?? []} onClose={() => setSizing(null)}
        onSaved={() => { setOpen({ ...open, [sizing.id]: true }); setSizing(null); void list.reload(); setInsightsKey((k) => k + 1); }} />}
      {removing && (
        <Modal title={t(`Remove ${removing.name}?`, `حذف ${removing.name}؟`)} onClose={() => setRemoving(null)}>
          <p className="text-xs text-white/60">{t("If it is on any invoice it is archived (hidden from pickers, kept on past invoices). Otherwise it is deleted.", "إن كان في أي فاتورة فسيُؤرشف (يُخفى من الاختيار ويبقى في الفواتير السابقة)، وإلا فسيُحذف.")}</p>
          {(kidsOf.get(removing.id)?.length ?? 0) > 0 && <p className="text-xs text-amber-300">{t(`Its ${kidsOf.get(removing.id)!.length} options are removed with it, the same way.`, `تُحذف معه مقاساته وألوانه (${kidsOf.get(removing.id)!.length}) بنفس الطريقة.`)}</p>}
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setRemoving(null)}>{t("Keep", "إبقاء")}</button><button className={btnDanger} onClick={remove}>{t("Remove", "حذف")}</button></div>
        </Modal>
      )}
    </div>
  );
};
