import { SelectField } from "@/src/components/ui/select-field";
import React, { useState } from "react";
import { ShoppingBag, Boxes, Receipt, PackagePlus } from "lucide-react";
import { PageHeader, GlassCard, Chips, StatusBadge, EmptyState, StatCard } from "../../../components/v2/ui";
import { apiRequest } from "../../../lib/api";
import { osApi, Order } from "../../../lib/osApi";
import { PosRegister } from "./PosRegister";
import { ExpiryPanel, ReceiveBatches } from "./StockBatches";
import { Body, Field, Modal, ActionError, GhostButton, inputCls, label, STATUS_TONE, useAccess, useAction, useLang, useLoad } from "../shared";

interface Product { id: string; name: string; unit_price: number; track_stock?: boolean; stock_qty?: number; sku?: string | null;
  variant_label?: string | null; parent_id?: string | null; track_batches?: boolean }
const products = () => apiRequest<Product[]>("/products?limit=500");

const NEXT: Record<string, string[]> = {
  confirmed: ["fulfilling", "ready", "delivered", "cancelled"], fulfilling: ["ready", "delivered", "cancelled"],
  ready: ["delivered", "cancelled"], dispatched: ["delivered", "cancelled"], draft: ["confirmed", "cancelled"],
};

/** Orders (counter / WhatsApp / social), quick POS sale, and stock. */
export const CommercePage: React.FC<{ initial?: "orders" | "pos" | "stock" }> = ({ initial = "orders" }) => {
  const { t } = useLang();
  const { can, canWrite } = useAccess();
  const [tab, setTab] = useState(initial);
  // A counter (POS) sells and takes payment on the spot; a store without one
  // still needs to take an order from WhatsApp, social or its website.
  const counter = can("pos");
  const sells = counter || canWrite("orders");
  return (
    <div className="space-y-6">
      <PageHeader breadcrumb={t("OPERATIONS", "العمليات")} title={tab === "stock" ? t("Stock", "المخزون") : t("Orders", "الطلبات")}
        subtitle={t("Sell at the counter or take orders from WhatsApp — stock and invoices follow automatically.", "بِع من الكاشير أو استقبل طلبات واتساب — يتحدث المخزون والفواتير تلقائيًا.")}
        icon={<ShoppingBag className="w-5 h-5" />} />
      <Chips value={tab} onChange={(v) => setTab(v as typeof tab)} items={[
        ...(sells ? [{ id: "pos", label: counter ? t("Quick sale", "بيع سريع") : t("New order", "طلب جديد") }] : []),
        { id: "orders", label: t("Orders", "الطلبات") },
        ...(can("inventory") ? [{ id: "stock", label: t("Stock", "المخزون") }] : []),
      ]} />
      {tab === "pos" && sells && <PosRegister counter={counter} onDone={() => setTab("orders")} />}
      {tab === "orders" && <Orders />}
      {tab === "stock" && <Stock />}
    </div>
  );
};


const Orders: React.FC = () => {
  const { t, isAr, money, date } = useLang();
  const { canWrite } = useAccess();
  const writable = canWrite("orders");
  const [status, setStatus] = useState("open");
  const list = useLoad(() => osApi.commerce.orders({ status: status === "open" || status === "all" ? undefined : status }), [status]);
  const act = useAction();
  const [paying, setPaying] = useState<Order | null>(null);
  const rows = (list.data ?? []).filter((o) => status !== "open" || !["delivered", "cancelled"].includes(o.status));
  const move = async (o: Order, s: string) => { const r = await act.run(() => osApi.commerce.setStatus(o.id, s)); if (r.success) void list.reload(); };
  return (
    <div className="space-y-4">
      <Chips value={status} onChange={setStatus} items={[
        { id: "open", label: t("To fulfil", "للتجهيز") }, { id: "delivered", label: t("Delivered", "تم التسليم") },
        { id: "cancelled", label: t("Cancelled", "ملغاة") }, { id: "all", label: t("All", "الكل") },
      ]} />
      <ActionError error={act.error} />
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !rows.length}
        emptyNode={<EmptyState icon={<ShoppingBag className="w-6 h-6" />} title={t("No orders here", "لا توجد طلبات")} body={t("Sales from the counter, WhatsApp and social land here.", "مبيعات الكاشير وواتساب والسوشيال تظهر هنا.")} />}>
        <ul className="space-y-2.5">
          {rows.map((o) => (
            <li key={o.id}>
              <GlassCard className="!p-4 space-y-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <p className="font-semibold rqx-strong">{o.order_number}</p>
                  <StatusBadge tone={STATUS_TONE[o.status] ?? "info"}>{label(isAr, o.status)}</StatusBadge>
                  <span className="rqx-sub text-xs">{label(isAr, o.channel)} · {date(o.created_at)}{o.customer?.name ? ` · ${o.customer.name}` : ""}</span>
                  <span className="ms-auto font-bold rqx-strong">{money(o.total, o.currency_code)}</span>
                </div>
                <p className="rqx-sub text-xs">{(o.items ?? []).map((i) => `${i.quantity}× ${i.description}`).join(" · ")}</p>
                {writable && (
                  <div className="flex flex-wrap gap-1.5">
                    {(NEXT[o.status] ?? []).map((s) => <GhostButton key={s} disabled={act.busy} onClick={() => move(o, s)}>{label(isAr, s)}</GhostButton>)}
                    {!o.invoice_id && !["draft", "cancelled"].includes(o.status) && <button className="rqx-btn !py-1.5 !text-xs" onClick={() => setPaying(o)}><Receipt className="w-3.5 h-3.5" />{t("Invoice / take payment", "فاتورة / تحصيل")}</button>}
                    {o.invoice_id && <StatusBadge tone="positive">{t("Invoiced", "تمت الفوترة")}</StatusBadge>}
                  </div>
                )}
              </GlassCard>
            </li>
          ))}
        </ul>
      </Body>
      <CheckoutModal order={paying} onClose={() => setPaying(null)} onDone={list.reload} />
    </div>
  );
};

const CheckoutModal: React.FC<{ order: Order | null; onClose: () => void; onDone: () => void }> = ({ order, onClose, onDone }) => {
  const { t, money, isAr } = useLang();
  const [method, setMethod] = useState("cash");
  const act = useAction();
  const go = async (mode: "paid_now" | "sent") => {
    if (!order) return;
    const r = await act.run(() => osApi.commerce.checkout(order.id, { mode, paymentMethod: method }));
    if (r.success) { onClose(); onDone(); }
  };
  return (
    <Modal open={!!order} onClose={onClose} title={`${t("Invoice", "فاتورة")} ${order?.order_number ?? ""}`} footer={<>
      <GhostButton disabled={act.busy} onClick={() => go("sent")}>{t("Send invoice (pay later)", "إرسال فاتورة (دفع لاحق)")}</GhostButton>
      <button className="rqx-btn" disabled={act.busy} onClick={() => go("paid_now")}>{t("Paid now", "تم الدفع الآن")}</button>
    </>}>
      <p className="text-2xl font-extrabold rqx-strong">{order ? money(order.total, order.currency_code) : ""}</p>
      <Field label={t("If paid now — how?", "إذا دُفع الآن — كيف؟")}>
        <SelectField className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
          {[["cash", "Cash", "نقدي"], ["card", "Card", "بطاقة"], ["instapay", "InstaPay", "إنستاباي"], ["mobile_wallet", "Wallet", "محفظة"], ["bank_transfer", "Bank transfer", "تحويل بنكي"]].map(([v, en, ar]) => <option key={v} value={v}>{isAr ? ar : en}</option>)}
        </SelectField>
      </Field>
      <ActionError error={act.error} />
    </Modal>
  );
};

const Stock: React.FC = () => {
  const { t, date } = useLang();
  const { canWrite, ctx } = useAccess();
  const writable = canWrite("inventory");
  const [batchKey, setBatchKey] = useState(0);
  const low = useLoad(() => osApi.commerce.lowStock());
  const moves = useLoad(() => osApi.commerce.movements());
  const prods = useLoad(products);
  const [f, setF] = useState({ productId: "", qty: "", reason: "purchase", note: "" });
  const act = useAction();
  const save = async () => {
    const n = Number(f.qty);
    const r = await act.run(() => osApi.commerce.addStock({ productId: f.productId, qtyChange: f.reason === "adjustment" ? n : Math.abs(n), reason: f.reason as "purchase", note: f.note || undefined }));
    if (r.success) { setF({ productId: "", qty: "", reason: "purchase", note: "" }); refresh(); }
  };
  const tracked = (prods.data ?? []).filter((p) => p.track_stock);
  // Pharmacies (and any shop with a product that tracks batches) see expiry first.
  const batched = ctx?.business.type === "pharmacy" || (prods.data ?? []).some((p) => p.track_batches);
  const picked = (prods.data ?? []).find((p) => p.id === f.productId);
  const refresh = () => { void low.reload(); void moves.reload(); void prods.reload(); setBatchKey((k) => k + 1); };
  return (
    <div className="space-y-4">
      {batched && <ExpiryPanel writable={writable} refreshKey={batchKey} onChanged={refresh} />}
      {batched && writable && <ReceiveBatches products={prods.data ?? []} onDone={refresh} />}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <StatCard label={t("Tracked products", "منتجات متتبعة")} value={tracked.length} />
        <StatCard label={t("Running low", "على وشك النفاد")} tone={low.data?.length ? "warning" : "default"} value={low.data?.length ?? "—"} />
      </div>
      {writable && (
        <GlassCard className="grid sm:grid-cols-[1fr_120px_160px_1fr_auto] gap-2 items-end">
          <Field label={t("Product", "المنتج")}>
            <SelectField className={inputCls} value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}>
              <option value="">—</option>
              {(prods.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}{p.variant_label ? ` · ${p.variant_label}` : ""}{p.track_stock ? ` (${p.stock_qty})` : ""}</option>)}
            </SelectField>
          </Field>
          <Field label={t("Quantity", "الكمية")}><input className={inputCls} inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value.replace(/[^\d.-]/g, "") })} /></Field>
          <Field label={t("Reason", "السبب")}>
            <SelectField className={inputCls} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
              <option value="purchase">{t("Received stock", "استلام بضاعة")}</option>
              <option value="return">{t("Customer return", "مرتجع")}</option>
              <option value="adjustment">{t("Count correction (±)", "تصحيح جرد (±)")}</option>
            </SelectField>
          </Field>
          <Field label={t("Note", "ملاحظة")}><input className={inputCls} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <button className="rqx-btn" disabled={!f.productId || !Number(f.qty) || act.busy} onClick={save}><PackagePlus className="w-4 h-4" />{t("Record", "تسجيل")}</button>
        </GlassCard>
      )}
      {picked?.track_batches && f.reason === "purchase" && (
        <p className="text-xs text-amber-400">{t("This product tracks expiry dates — receive it with “Receive a delivery” above so the batch and date are recorded.", "هذا المنتج يتتبع الصلاحية — استلمه من «استلام شحنة» بالأعلى ليُسجَّل رقم التشغيلة والتاريخ.")}</p>
      )}
      <ActionError error={act.error} />
      {!!low.data?.length && (
        <GlassCard className="space-y-2">
          <h3 className="font-bold rqx-strong">{t("Reorder soon", "أعد الطلب قريبًا")}</h3>
          {low.data.map((p) => (
            <div key={p.id} className="flex justify-between text-sm"><span className="rqx-strong">{p.name}</span><StatusBadge tone="warning">{p.stock_qty} / {p.low_stock_threshold ?? 5}</StatusBadge></div>
          ))}
        </GlassCard>
      )}
      <Body loading={moves.loading} error={moves.error} onRetry={moves.reload} empty={!moves.loading && !moves.data?.length}
        emptyNode={<EmptyState icon={<Boxes className="w-6 h-6" />} title={t("No stock movements yet", "لا حركات مخزون بعد")} body={t("Record received stock — every sale then takes it out automatically.", "سجّل البضاعة المستلمة — وكل بيع يخصمها تلقائيًا.")} />}>
        <GlassCard className="!p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="rqx-sub text-xs text-start"><th className="p-3 text-start">{t("Date", "التاريخ")}</th><th className="p-3 text-start">{t("Product", "المنتج")}</th><th className="p-3 text-start">{t("Change", "التغيير")}</th><th className="p-3 text-start">{t("Reason", "السبب")}</th></tr></thead>
            <tbody>
              {(moves.data ?? []).map((m) => (
                <tr key={m.id} className="border-t border-white/5">
                  <td className="p-3 rqx-sub">{date(m.created_at)}</td>
                  <td className="p-3 rqx-strong">{m.product?.name ?? "—"}</td>
                  <td className={`p-3 font-semibold ${m.qty_change > 0 ? "text-emerald-400" : "text-rose-400"}`}>{m.qty_change > 0 ? "+" : ""}{m.qty_change}</td>
                  <td className="p-3 rqx-sub">{({ purchase: t("Received", "استلام"), sale: t("Sale", "بيع"), order_reserve: t("Sale", "بيع"), order_release: t("Cancelled", "إلغاء"), return: t("Return", "مرتجع"), adjustment: t("Correction", "تصحيح") } as Record<string, string>)[m.reason] ?? m.reason}{m.note ? ` · ${m.note}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      </Body>
    </div>
  );
};
