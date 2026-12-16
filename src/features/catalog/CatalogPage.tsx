import React, { useEffect, useState } from "react";
import { Check, Edit3, Package, Plus, ScanLine, Search, Trash2 } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { Select, useCrm } from "../../os/crm/shared";
import { raqimoApi } from "../../lib/api";
import { verticalFor, VERTICALS } from "../verticals/registry";
import { ProductsTab } from "../../components/tabs/ProductsTab";

/**
 * The business's catalog (`/products`): what it sells, named for the vertical
 * ("Services", "Menu", "Medicines & items"…). Sales figures underneath come from
 * `/products/insights`, which the invoice trigger keeps up to date.
 */

const UNITS = ["unit", "piece", "service", "hour", "day", "kg", "litre"] as const;
const UNIT_LABEL: Record<(typeof UNITS)[number], [string, string]> = {
  unit: ["Unit", "وحدة"], piece: ["Piece", "قطعة"], service: ["Service", "خدمة"], hour: ["Hour", "ساعة"],
  day: ["Day", "يوم"], kg: ["Kilogram", "كيلوجرام"], litre: ["Litre", "لتر"],
};

interface Product { id: string; name: string; name_ar: string | null; unit: string | null; unit_price: number; cost_price: number | null; vat_rate: number | null; is_active: boolean;
  sku?: string | null; track_stock?: boolean; stock_qty?: number; low_stock_threshold?: number | null; allow_negative_stock?: boolean }

const unwrap = async <T,>(p: Promise<{ success: boolean; data?: T; error?: string }>) => {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not complete the request.");
  return r.data as T;
};

const ProductForm: React.FC<{ initial: Product | null; isService: boolean; noun: { en: string; ar: string }; onClose: () => void; onSaved: () => void }> = ({ initial, isService, noun, onClose, onSaved }) => {
  const { t, currency, fail, pushToast } = useCrm();
  const [f, setF] = useState({
    name: initial?.name ?? "", nameAr: initial?.name_ar ?? "", unit: initial?.unit ?? (isService ? "service" : "piece"),
    unitPrice: initial ? String(initial.unit_price) : "", costPrice: initial?.cost_price != null ? String(initial.cost_price) : "",
    vatRate: initial?.vat_rate != null ? String(initial.vat_rate) : "",
    sku: initial?.sku ?? "", reorderAt: initial?.low_stock_threshold != null ? String(initial.low_stock_threshold) : "",
  });
  const [trackStock, setTrackStock] = useState(initial?.track_stock ?? !isService);
  const [allowNegative, setAllowNegative] = useState(initial?.allow_negative_stock ?? false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) return pushToast(t("Add a name.", "اكتب الاسم."), "error");
    if (f.unitPrice === "" || Number(f.unitPrice) < 0) return pushToast(t("Add a price (0 or more).", "اكتب السعر (صفر أو أكثر)."), "error");
    const body: Record<string, unknown> = { name: f.name.trim(), unit: f.unit, unitPrice: Number(f.unitPrice) };
    if (f.nameAr.trim()) body.nameAr = f.nameAr.trim();
    if (f.costPrice !== "") body.costPrice = Number(f.costPrice);
    if (f.vatRate !== "") body.vatRate = Math.min(100, Math.max(0, Number(f.vatRate)));
    if (!isService) {
      if (f.sku.trim() || initial?.sku) body.sku = f.sku.trim();
      body.trackStock = trackStock;
      body.allowNegativeStock = allowNegative;
      if (f.reorderAt !== "") body.lowStockThreshold = Math.max(0, Math.floor(Number(f.reorderAt)));
    }
    setBusy(true);
    try {
      await unwrap(initial ? raqimoApi.updateProduct(initial.id, body) : raqimoApi.createProduct(body));
      pushToast(t("Saved.", "تم الحفظ."), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t(`Edit ${noun.en.toLowerCase()}`, `تعديل ${noun.ar}`) : t(`Add ${noun.en.toLowerCase()}`, `إضافة ${noun.ar}`)} onClose={onClose} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Name *", "الاسم *")}><input className={input} value={f.name} onChange={set("name")} autoFocus maxLength={200} /></Field>
        <Field label={t("Name in Arabic", "الاسم بالعربية")}><input className={input} dir="rtl" value={f.nameAr} onChange={set("nameAr")} maxLength={200} /></Field>
        <Field label={t(`Price (${currency}) *`, `السعر (${currency}) *`)}><input className={input} type="number" min={0} step="0.01" value={f.unitPrice} onChange={set("unitPrice")} /></Field>
        <Field label={t("Sold per", "يُباع بالـ")}>
          <Select value={f.unit} onChange={set("unit")}>{UNITS.map((u) => <option key={u} value={u}>{t(...UNIT_LABEL[u])}</option>)}</Select>
        </Field>
        <Field label={t(`Cost to you (${currency})`, `التكلفة عليك (${currency})`)} hint={t("Optional. Only you see it; it shows your profit per sale.", "اختياري. يظهر لك فقط لحساب ربحك.")}>
          <input className={input} type="number" min={0} step="0.01" value={f.costPrice} onChange={set("costPrice")} />
        </Field>
        <Field label={t("VAT %", "ضريبة القيمة المضافة %")} hint={t("Leave empty to use your business default.", "اتركه فارغًا لاستخدام الإعداد الافتراضي.")}>
          <input className={input} type="number" min={0} max={100} step="0.01" value={f.vatRate} onChange={set("vatRate")} />
        </Field>
        {!isService && <>
          <Field label={t("Barcode / SKU", "الباركود / الكود")} hint={t("Scan the item's barcode into this box. The till sells by scanning it.", "امسح باركود الصنف داخل هذه الخانة. الكاشير يبيع بمسحه.")}>
            <span className="relative block">
              <ScanLine className="w-3.5 h-3.5 text-white/40 absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
              <input className={`${input} ps-8 font-mono`} value={f.sku} onChange={set("sku")} maxLength={64} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
            </span>
          </Field>
          <Field label={t("Reorder at", "حد إعادة الطلب")} hint={t("Raqimo warns you when stock reaches this number (default 5).", "ينبهك رقيمو عندما يصل المخزون لهذا الرقم (الافتراضي 5).")}>
            <input className={input} type="number" min={0} step="1" value={f.reorderAt} onChange={set("reorderAt")} disabled={!trackStock} />
          </Field>
          <label className="flex items-start gap-2 text-sm text-white/80 cursor-pointer sm:col-span-2">
            <input type="checkbox" className="mt-1" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />
            <span>{t("Count stock for this item", "احسب مخزون هذا الصنف")}<span className="block text-[11px] text-white/45">{t("Sales take it out and returns put it back. Add your starting count from Orders → Stock.", "البيع يخصم والمرتجع يعيد. أضف الكمية الحالية من الطلبات ← المخزون.")}</span></span>
          </label>
          {trackStock && (
            <label className="flex items-start gap-2 text-sm text-white/80 cursor-pointer sm:col-span-2">
              <input type="checkbox" className="mt-1" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} />
              <span>{t("Keep selling when the count reaches zero", "استمر في البيع عند وصول المخزون لصفر")}</span>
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
    const r = await raqimoApi.listProducts({ search: query || undefined, limit: 100 });
    if (!r.success) throw new Error(r.error || "Could not load.");
    const rows: Product[] = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
    return { rows, total: r.pagination?.total ?? rows.length };
  }, [query]);
  const [editing, setEditing] = useState<Product | null | "new">(null);
  const [removing, setRemoving] = useState<Product | null>(null);
  const [insightsKey, setInsightsKey] = useState(0);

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

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      <PageHeader icon={<Package className="w-5 h-5" />} breadcrumb={t(terms.products.en, terms.products.ar)} title={t(terms.products.en, terms.products.ar)}
        subtitle={isService
          ? t("The services you sell and their prices. Pick them on proposals and invoices instead of typing.", "الخدمات التي تبيعها وأسعارها. اخترها في العروض والفواتير بدل كتابتها.")
          : t("What you sell and its price. Pick items on invoices instead of typing them.", "ما تبيعه وسعره. اختر الأصناف في الفواتير بدل كتابتها.")}
        actions={canWrite ? <button className={btnPrimary} onClick={() => setEditing("new")}><Plus className="w-3.5 h-3.5" />{t(`Add ${noun.en.toLowerCase()}`, `إضافة ${noun.ar}`)}</button> : undefined} />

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
            action={!query && canWrite ? <button className={btnPrimary + " mt-2"} onClick={() => setEditing("new")}><Plus className="w-3.5 h-3.5" />{t(`Add ${noun.en.toLowerCase()}`, `إضافة ${noun.ar}`)}</button> : undefined} />
        ) : (
          <ul className="divide-y divide-white/5">
            {rows.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <b className="text-sm text-white block truncate">{nm(p)}</b>
                  <span className="text-[11px] text-white/45">{t("per", "لكل")} {UNIT_LABEL[p.unit as (typeof UNITS)[number]] ? t(...UNIT_LABEL[p.unit as (typeof UNITS)[number]]).toLowerCase() : p.unit}
                    {p.cost_price != null && <> · {t("cost", "التكلفة")} {money(p.cost_price)}</>}
                    {p.sku && <> · <span className="font-mono">{p.sku}</span></>}
                    {p.track_stock && <> · <span className={Number(p.stock_qty) <= Number(p.low_stock_threshold ?? 5) ? "text-amber-400" : ""}>{t(`${p.stock_qty} in stock`, `${p.stock_qty} متوفر`)}</span></>}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-black text-white tabular-nums">{money(p.unit_price)}</span>
                  {canWrite && <button aria-label={t(`Edit ${p.name}`, `تعديل ${p.name}`)} className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer" onClick={() => setEditing(p)}><Edit3 className="w-3.5 h-3.5" /></button>}
                  {canDelete && <button aria-label={t(`Remove ${p.name}`, `حذف ${p.name}`)} className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-rose-400 cursor-pointer" onClick={() => setRemoving(p)}><Trash2 className="w-3.5 h-3.5" /></button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ProductsTab key={insightsKey} embedded />

      {editing && <ProductForm initial={editing === "new" ? null : editing} isService={isService} noun={noun} onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); void list.reload(); setInsightsKey((k) => k + 1); }} />}
      {removing && (
        <Modal title={t(`Remove ${removing.name}?`, `حذف ${removing.name}؟`)} onClose={() => setRemoving(null)}>
          <p className="text-xs text-white/60">{t("If it is on any invoice it is archived (hidden from pickers, kept on past invoices). Otherwise it is deleted.", "إن كان في أي فاتورة فسيُؤرشف (يُخفى من الاختيار ويبقى في الفواتير السابقة)، وإلا فسيُحذف.")}</p>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setRemoving(null)}>{t("Keep", "إبقاء")}</button><button className={btnDanger} onClick={remove}>{t("Remove", "حذف")}</button></div>
        </Modal>
      )}
    </div>
  );
};
