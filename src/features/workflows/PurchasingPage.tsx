import React, { useMemo, useState } from "react";
import { Check, PackagePlus, Plus, Send, Trash2, Truck, X } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { SelectField } from "../../components/ui/select-field";
import { raqimoApi } from "../../lib/api";
import { Drawer, useCrm } from "../../os/crm/shared";
import { Badge, btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { supplyApi, type PurchaseOrder, type Suggestion, type Supplier } from "./api";

const STATUS: Record<PurchaseOrder["status"], { l: [string, string]; tone: "green" | "amber" | "grey" | "cyan" }> = {
  draft: { l: ["Draft", "مسودة"], tone: "grey" }, approved: { l: ["Approved", "معتمد"], tone: "cyan" }, sent: { l: ["Sent to supplier", "أُرسل للمورد"], tone: "cyan" },
  part_received: { l: ["Part arrived", "وصل جزء"], tone: "amber" }, received: { l: ["Arrived", "وصل"], tone: "green" }, cancelled: { l: ["Cancelled", "ملغي"], tone: "grey" },
};
interface Product { id: string; name: string; cost_price?: number | null }
const rows = <T,>(d: any): T[] => (Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []) as T[];
const useProducts = () => useLoad(async () => { const r: any = await raqimoApi.listProducts({ limit: 500 } as any); if (!r.success) throw new Error(r.error); return rows<Product>(r.data); }, []);
/** "About 3 a day", or a month for slow items; nobody reads "0.071 a day". */
const pace = (perDay: number, t: (en: string, ar: string) => string) => {
  if (!(perDay > 0)) return t("No sales in the last 4 weeks.", "لا مبيعات في آخر 4 أسابيع.");
  if (perDay >= 1) return t(`You sell about ${Math.round(perDay)} a day.`, `تبيع حوالي ${Math.round(perDay)} يوميًا.`);
  return t(`You sell about ${Math.max(1, Math.round(perDay * 30))} a month.`, `تبيع حوالي ${Math.max(1, Math.round(perDay * 30))} شهريًا.`);
};
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

const SupplierForm: React.FC<{ initial: Supplier | null; onClose: () => void; onSaved: () => void }> = ({ initial, onClose, onSaved }) => {
  const { t, fail, pushToast } = useCrm();
  const [f, setF] = useState({ name: initial?.name ?? "", contactName: initial?.contact_name ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "", paymentTerms: initial?.payment_terms ?? "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.name.trim()) return pushToast(t("Write the supplier's name.", "اكتب اسم المورد."), "error");
    setBusy(true);
    try { await supplyApi.saveSupplier(initial?.id ?? null, Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]).filter(([k, v]) => v || (initial && k !== "email")))); pushToast(t("Saved.", "تم الحفظ."), "success"); onSaved(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={initial ? t("Edit supplier", "تعديل المورد") : t("Add a supplier", "إضافة مورد")} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Name *", "الاسم *")}><input autoFocus className={input} maxLength={160} value={f.name} onChange={set("name")} /></Field>
        <Field label={t("Contact person", "الشخص المسؤول")}><input className={input} maxLength={160} value={f.contactName} onChange={set("contactName")} /></Field>
        <Field label={t("Phone", "الهاتف")}><input className={input} type="tel" dir="ltr" maxLength={40} value={f.phone} onChange={set("phone")} /></Field>
        <Field label={t("Email", "البريد")}><input className={input} type="email" dir="ltr" maxLength={160} value={f.email} onChange={set("email")} /></Field>
        <Field label={t("Payment terms", "شروط الدفع")}><input className={input} maxLength={200} value={f.paymentTerms} onChange={set("paymentTerms")} placeholder={t("Cash on delivery", "نقدًا عند الاستلام")} /></Field>
      </div>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}>{t("Save", "حفظ")}</button></div>
    </Modal>
  );
};

/** What one supplier sells you, at what cost and how fast. This is what the suggestions use. */
const SupplierDrawer: React.FC<{ id: string; canWrite: boolean; onClose: () => void; onChanged: () => void }> = ({ id, canWrite, onClose, onChanged }) => {
  const { t, money, fail, pushToast } = useCrm();
  const s = useLoad(() => supplyApi.supplier(id), [id]);
  const products = useProducts();
  const [f, setF] = useState({ productId: "", unitCost: "", leadDays: "3" });
  const [edit, setEdit] = useState(false);
  const add = async () => {
    if (!f.productId || !(Number(f.unitCost) >= 0) || f.unitCost === "") return pushToast(t("Pick a product and its cost.", "اختر المنتج وتكلفته."), "error");
    try { await supplyApi.setProduct(id, { productId: f.productId, unitCost: Number(f.unitCost), leadDays: Number(f.leadDays || 3), preferred: true }); setF({ productId: "", unitCost: "", leadDays: f.leadDays }); void s.reload(); onChanged(); } catch (e) { fail(e); }
  };
  const x = s.data;
  return (
    <Drawer title={x?.name ?? "…"} subtitle={x && [x.contact_name, x.payment_terms].filter(Boolean).join(" · ")} onClose={onClose} actions={x && canWrite ? <button className={btnGhost} onClick={() => setEdit(true)}>{t("Edit", "تعديل")}</button> : undefined}>
      {s.error ? <ErrorBox message={s.error} onRetry={s.reload} /> : !x ? <Loading /> : <>
        <dl className="grid grid-cols-2 gap-3 text-xs">{[[t("Phone", "الهاتف"), x.phone], [t("Email", "البريد"), x.email]].map(([k, v]) => <div key={k as string} className="rounded-2xl rq-panel border border-white/5 p-3"><dt className="text-white/50">{k}</dt><dd className="mt-0.5 break-words font-bold text-white" dir="ltr">{v || "—"}</dd></div>)}</dl>
        <section className="space-y-2"><h3 className="text-xs font-black text-white">{t("What they sell you", "ما يبيعه لك")}</h3>
          {(x.products ?? []).length === 0 ? <p className="text-xs text-white/50">{t("Add a product so Raqimo knows its cost and how long it takes.", "أضف منتجًا ليعرف رقيمو تكلفته ومدة وصوله.")}</p> : <ul className="divide-y divide-white/5">{x.products!.map((p) => <li key={p.id} className="flex items-baseline justify-between gap-3 py-2 text-xs"><span className="min-w-0 break-words text-white" dir="auto">{p.product?.name ?? "—"}</span><span className="shrink-0 text-white/60"><b className="tabular-nums text-white">{money(Number(p.unit_cost))}</b> · {t(`${p.lead_days} days`, `${p.lead_days} أيام`)}</span></li>)}</ul>}
        </section>
        {canWrite && <div className="grid gap-2 rounded-2xl rq-inset border border-white/5 p-3 sm:grid-cols-[1fr_7rem_6rem_auto] sm:items-end">
          <Field label={t("Product", "المنتج")}><SelectField className={input} value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}><option value="">{t("Pick…", "اختر…")}</option>{(products.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField></Field>
          <Field label={t("Cost each", "تكلفة الوحدة")}><input className={input} type="number" min={0} step="0.01" value={f.unitCost} onChange={(e) => setF({ ...f, unitCost: e.target.value })} /></Field>
          <Field label={t("Days", "الأيام")}><input className={input} type="number" min={0} max={365} value={f.leadDays} onChange={(e) => setF({ ...f, leadDays: e.target.value })} /></Field>
          <button className={`${btnPrimary} min-h-10`} onClick={add}><Plus className="size-3.5" />{t("Add", "إضافة")}</button>
        </div>}
      </>}
      {edit && x && <SupplierForm initial={x} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); void s.reload(); onChanged(); }} />}
    </Drawer>
  );
};

interface Line { productId: string; description: string; quantity: string; unitCost: string }
const OrderForm: React.FC<{ from: Suggestion | null; suppliers: Supplier[]; onClose: () => void; onSaved: () => void }> = ({ from, suppliers, onClose, onSaved }) => {
  const { t, money, fail, pushToast } = useCrm();
  const products = useProducts();
  const [supplierId, setSupplierId] = useState(from?.supplier_id ?? "");
  const [lines, setLines] = useState<Line[]>([from ? { productId: from.product_id, description: from.name, quantity: String(from.suggested_qty), unitCost: String(from.unit_cost ?? "") } : { productId: "", description: "", quantity: "1", unitCost: "" }]);
  const [busy, setBusy] = useState(false);
  const total = lines.reduce((a, l) => a + Number(l.quantity || 0) * Number(l.unitCost || 0), 0);
  const patch = (i: number, p: Partial<Line>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...p } : l)));
  const save = async () => {
    const items = lines.filter((l) => l.productId && Number(l.quantity) > 0).map((l) => ({ productId: l.productId, description: l.description, quantity: Number(l.quantity), unitCost: Number(l.unitCost || 0) }));
    if (!items.length) return pushToast(t("Add at least one product.", "أضف منتجًا واحدًا على الأقل."), "error");
    setBusy(true);
    try { await supplyApi.createOrder({ supplierId: supplierId || undefined, items }); pushToast(t("Purchase order saved as a draft.", "تم حفظ أمر الشراء كمسودة."), "success"); onSaved(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal wide title={t("New purchase order", "أمر شراء جديد")} onClose={onClose}>
      <Field label={t("Supplier", "المورد")}><SelectField className={input} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">{t("Not chosen yet", "لم يُحدد بعد")}</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField></Field>
      <div className="space-y-2">{lines.map((l, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 sm:grid-cols-[1fr_6rem_7rem_auto]">
          <div className="col-span-3 sm:col-span-1"><Field label={t("Product", "المنتج")}><SelectField className={input} value={l.productId} onChange={(e) => { const p = products.data?.find((x) => x.id === e.target.value); patch(i, { productId: e.target.value, description: p?.name ?? "", unitCost: l.unitCost || String(p?.cost_price ?? "") }); }}>
            <option value="">{t("Pick…", "اختر…")}</option>{from && !products.data?.some((p) => p.id === from.product_id) && <option value={from.product_id}>{from.name}</option>}{(products.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectField></Field></div>
          <Field label={t("How many", "الكمية")}><input className={input} type="number" min={0} value={l.quantity} onChange={(e) => patch(i, { quantity: e.target.value })} /></Field>
          <Field label={t("Cost each", "تكلفة الوحدة")}><input className={input} type="number" min={0} step="0.01" value={l.unitCost} onChange={(e) => patch(i, { unitCost: e.target.value })} /></Field>
          <button className={`${btnGhost} min-h-9`} disabled={lines.length === 1} aria-label={t("Remove line", "حذف السطر")} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 className="size-3.5" /></button>
        </div>
      ))}</div>
      <button className={btnGhost} onClick={() => setLines([...lines, { productId: "", description: "", quantity: "1", unitCost: "" }])}><Plus className="size-3.5" />{t("Another product", "منتج آخر")}</button>
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-white/60">{t("Total", "الإجمالي")} <b className="text-base tabular-nums text-white">{money(total)}</b></span><span className="flex gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}>{t("Save draft", "حفظ كمسودة")}</button></span></div>
    </Modal>
  );
};

/** What really came off the truck: good ones enter stock, damaged ones are written down, the rest stays expected. */
const ReceiveForm: React.FC<{ po: PurchaseOrder; onClose: () => void; onSaved: () => void }> = ({ po, onClose, onSaved }) => {
  const { t, fail, pushToast } = useCrm();
  const open = po.items.map((i) => ({ ...i, left: Math.max(0, Number(i.quantity) - Number(i.received_qty)) })).filter((i) => i.left > 0);
  const [v, setV] = useState<Record<string, { good: string; bad: string }>>(() => Object.fromEntries(open.map((i) => [i.id, { good: String(i.left), bad: "0" }])));
  // One key per delivery: a double tap or a retry adds nothing.
  const key = useMemo(newKey, []);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await supplyApi.receive(po.id, { key, lines: open.map((i) => ({ itemId: i.id, received: Number(v[i.id].good || 0), rejected: Number(v[i.id].bad || 0) })) }); pushToast(t("Stock updated.", "تم تحديث المخزون."), "success"); onSaved(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal wide title={t(`What arrived from ${po.number}?`, `ما الذي وصل من ${po.number}؟`)} onClose={onClose}>
      <div className="space-y-2">{open.map((i) => (
        <div key={i.id} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_7rem_7rem]">
          <p className="col-span-2 min-w-0 break-words text-xs font-bold text-white sm:col-span-1" dir="auto">{i.description}<span className="block font-normal text-white/50">{t(`${i.left} expected`, `المتوقع ${i.left}`)}</span></p>
          <Field label={t("Good", "سليم")}><input className={input} type="number" min={0} value={v[i.id].good} onChange={(e) => setV({ ...v, [i.id]: { ...v[i.id], good: e.target.value } })} /></Field>
          <Field label={t("Damaged", "تالف")}><input className={input} type="number" min={0} value={v[i.id].bad} onChange={(e) => setV({ ...v, [i.id]: { ...v[i.id], bad: e.target.value } })} /></Field>
        </div>
      ))}</div>
      <p className="text-[11px] text-white/50">{t("Damaged items are not added to stock.", "الأصناف التالفة لا تُضاف للمخزون.")}</p>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={busy} onClick={save}><Check className="size-3.5" />{t("Add to stock", "إضافة للمخزون")}</button></div>
    </Modal>
  );
};

export const PurchasingPage: React.FC = () => {
  const { t, isAr, money, role, fail, pushToast } = useCrm();
  const manager = role === "owner" || role === "admin";
  const canWrite = manager || role === "staff";
  const [tab, setTab] = useState<"buy" | "orders" | "suppliers">("buy");
  const buy = useLoad(() => supplyApi.suggestions(), []);
  const orders = useLoad(() => supplyApi.orders(), []);
  const suppliers = useLoad(() => supplyApi.suppliers(), []);
  const [form, setForm] = useState<Suggestion | "new" | null>(null);
  const [supplier, setSupplier] = useState<string | "new" | null>(null);
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null);
  const refresh = () => { void buy.reload(); void orders.reload(); void suppliers.reload(); };
  const status = async (o: PurchaseOrder, s: "approved" | "sent" | "cancelled") => { try { await supplyApi.setStatus(o.id, s); pushToast(t("Saved.", "تم الحفظ."), "success"); refresh(); } catch (e) { fail(e); } };
  const totalOf = (o: PurchaseOrder) => o.items.reduce((a, i) => a + Number(i.line_total), 0);
  const whats = (o: PurchaseOrder) => {
    const phone = (o.supplier?.phone ?? "").replace(/\D/g, "").replace(/^0(?=1)/, "20");
    const text = `${o.number}\n${o.items.map((i) => `${Number(i.quantity)} × ${i.description}`).join("\n")}`;
    return phone.length >= 10 ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null;
  };
  const retry = t("Retry", "إعادة المحاولة");
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title={t("Purchasing", "المشتريات")} subtitle={t("What to buy, from whom, and what arrived.", "ماذا تشتري، وممن، وما الذي وصل.")}
        actions={canWrite && <><button className={`${btnGhost} min-h-11`} onClick={() => setSupplier("new")}><Plus className="size-3.5" />{t("Supplier", "مورد")}</button><button className={`${btnPrimary} min-h-11`} onClick={() => setForm("new")}><Plus className="size-3.5" />{t("Purchase order", "أمر شراء")}</button></>} />
      <div className="rqx-seg w-fit" role="tablist">{([["buy", t("To buy", "المطلوب"), buy.data?.length], ["orders", t("Orders", "الأوامر")], ["suppliers", t("Suppliers", "الموردون")]] as const).map(([k, l, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => setTab(k)}>{l}{n ? <span className="tabular-nums opacity-80">{n}</span> : null}</button>)}</div>

      {tab === "buy" && (buy.error ? <ErrorBox message={buy.error} onRetry={buy.reload} retryLabel={retry} /> : !buy.data ? <div className={card}><Loading /></div> : buy.data.length === 0 ? (
        <div className={card}><Empty icon={<Check className="size-5" />} title={t("Nothing to buy now", "لا يوجد ما تشتريه الآن")} hint={t("Raqimo watches what you sell and tells you here before something runs out.", "يراقب رقيمو مبيعاتك ويخبرك هنا قبل نفاد أي صنف.")} /></div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{buy.data.map((s) => {
          const days = s.days_left === null ? null : Number(s.days_left);
          const late = days !== null && days <= Number(s.lead_days);
          return (
            <li key={s.product_id} className={`${card} flex min-w-0 flex-col gap-3`}>
              <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 break-words text-sm font-black text-white" dir="auto">{s.name}</h2>{days !== null && <Badge tone={late ? "rose" : "amber"}>{days < 1 ? t("Runs out today", "ينفد اليوم") : t(`${Math.floor(days)} days left`, `يكفي ${Math.floor(days)} يوم`)}</Badge>}</div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-white/10"><i className={`block h-full rounded-full ${late ? "bg-rose-400" : "bg-amber-400"}`} style={{ width: `${Math.max(3, Math.min(100, ((days ?? 0) / (Number(s.lead_days) + 14)) * 100))}%` }} /></div>
              <p className="text-xs text-white/60">{t(`${Number(s.on_hand) - Number(s.held)} free to sell.`, `المتاح للبيع ${Number(s.on_hand) - Number(s.held)}.`)} {pace(Number(s.per_day), t)}</p>
              <p className="text-xs text-white/60">{s.supplier_name ? t(`${s.supplier_name} delivers in about ${s.lead_days} days.`, `${s.supplier_name} يوصل خلال ${s.lead_days} أيام تقريبًا.`) : t("No supplier saved for this product.", "لا يوجد مورد محفوظ لهذا المنتج.")}</p>
              <div className="mt-auto flex items-center justify-between gap-3"><span className="text-xs text-white/60">{t("Buy", "اشترِ")} <b className="text-base tabular-nums text-white">{Number(s.suggested_qty)}</b>{s.unit_cost ? <> · {money(Number(s.unit_cost) * Number(s.suggested_qty))}</> : null}</span>{canWrite && <button className={`${btnPrimary} min-h-11`} onClick={() => setForm(s)}><PackagePlus className="size-3.5" />{t("Prepare", "تجهيز")}</button>}</div>
            </li>
          );
        })}</ul>
      ))}

      {tab === "orders" && (orders.error ? <ErrorBox message={orders.error} onRetry={orders.reload} retryLabel={retry} /> : !orders.data ? <div className={card}><Loading /></div> : orders.data.length === 0 ? (
        <div className={card}><Empty icon={<Truck className="size-5" />} title={t("No purchase orders yet", "لا توجد أوامر شراء")} hint={t("Make one here, or say yes when Raqimo asks to buy something.", "أنشئ أمرًا هنا، أو وافق عندما يسألك رقيمو عن الشراء.")} /></div>
      ) : (
        <ul className="space-y-3">{orders.data.map((o) => {
          const link = whats(o);
          return (
            <li key={o.id} className={`${card} space-y-3`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0"><h2 className="text-sm font-black text-white"><bdi>{o.number}</bdi> · {o.supplier?.name ?? t("No supplier", "بدون مورد")}</h2><p className="text-[11px] text-white/50">{[o.reason, o.expected_date && t(`Expected ${fmtDate(o.expected_date, isAr)}`, `متوقع ${fmtDate(o.expected_date, isAr)}`)].filter(Boolean).join(" · ")}</p></div>
                <span className="flex items-center gap-3"><b className="text-sm tabular-nums text-white">{money(totalOf(o), o.currency_code)}</b><Badge tone={STATUS[o.status].tone}>{t(...STATUS[o.status].l)}</Badge></span>
              </div>
              <ul className="space-y-1">{o.items.map((i) => <li key={i.id} className="flex justify-between gap-3 text-xs"><span className="min-w-0 break-words text-white/75" dir="auto">{Number(i.quantity)} × {i.description}</span>{Number(i.received_qty) > 0 && <span className="shrink-0 tabular-nums text-emerald-400">{t(`${Number(i.received_qty)} arrived`, `وصل ${Number(i.received_qty)}`)}{Number(i.rejected_qty) > 0 && <span className="text-rose-400"> · {t(`${Number(i.rejected_qty)} damaged`, `${Number(i.rejected_qty)} تالف`)}</span>}</span>}</li>)}</ul>
              {canWrite && <div className="flex flex-wrap gap-2">
                {o.status === "draft" && manager && <button className={`${btnPrimary} min-h-11`} onClick={() => status(o, "approved")}><Check className="size-3.5" />{t("Approve", "اعتماد")}</button>}
                {o.status === "approved" && link && <a className={`${btnGhost} min-h-11`} href={link} target="_blank" rel="noreferrer"><Send className="size-3.5" />{t("Write to supplier", "مراسلة المورد")}</a>}
                {o.status === "approved" && <button className={`${btnPrimary} min-h-11`} onClick={() => status(o, "sent")}><Check className="size-3.5" />{t("Mark as sent", "تم الإرسال")}</button>}
                {["approved", "sent", "part_received"].includes(o.status) && <button className={`${btnGhost} min-h-11`} onClick={() => setReceiving(o)}><Truck className="size-3.5" />{t("It arrived", "وصلت البضاعة")}</button>}
                {["draft", "approved", "sent"].includes(o.status) && manager && <button className={`${btnDanger} min-h-11`} onClick={() => status(o, "cancelled")}><X className="size-3.5" />{t("Cancel order", "إلغاء الأمر")}</button>}
              </div>}
            </li>
          );
        })}</ul>
      ))}

      {tab === "suppliers" && (suppliers.error ? <ErrorBox message={suppliers.error} onRetry={suppliers.reload} retryLabel={retry} /> : !suppliers.data ? <div className={card}><Loading /></div> : suppliers.data.length === 0 ? (
        <div className={card}><Empty icon={<Truck className="size-5" />} title={t("Add your first supplier", "أضف أول مورد")} hint={t("With their prices and delivery days, Raqimo can tell you when to order and what it costs.", "بأسعاره ومدة التوصيل يخبرك رقيمو متى تطلب وكم التكلفة.")} action={canWrite ? <button className={btnPrimary} onClick={() => setSupplier("new")}><Plus className="size-3.5" />{t("Add a supplier", "إضافة مورد")}</button> : undefined} /></div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{suppliers.data.map((s) => <li key={s.id}><button className={`${card} w-full cursor-pointer text-start`} onClick={() => setSupplier(s.id)}><b className="block break-words text-sm text-white" dir="auto">{s.name}</b><span className="text-xs text-white/55" dir="auto">{[s.contact_name, s.phone].filter(Boolean).join(" · ") || t("No phone saved", "لا يوجد هاتف")}</span></button></li>)}</ul>
      ))}

      {form && <OrderForm from={form === "new" ? null : form} suppliers={suppliers.data ?? []} onClose={() => setForm(null)} onSaved={() => { setForm(null); setTab("orders"); refresh(); }} />}
      {supplier === "new" && <SupplierForm initial={null} onClose={() => setSupplier(null)} onSaved={() => { setSupplier(null); setTab("suppliers"); refresh(); }} />}
      {supplier && supplier !== "new" && <SupplierDrawer id={supplier} canWrite={canWrite} onClose={() => setSupplier(null)} onChanged={refresh} />}
      {receiving && <ReceiveForm po={receiving} onClose={() => setReceiving(null)} onSaved={() => { setReceiving(null); refresh(); }} />}
    </div>
  );
};
