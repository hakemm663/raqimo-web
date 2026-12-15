import React, { useMemo, useState } from "react";
import { ShoppingBag, Plus, Minus, Trash2, Boxes, Receipt, PackagePlus, Search } from "lucide-react";
import { PageHeader, GlassCard, Chips, StatusBadge, EmptyState, StatCard } from "../../../components/v2/ui";
import { apiRequest } from "../../../lib/api";
import { osApi, Order } from "../../../lib/osApi";
import { Body, Field, Modal, ActionError, GhostButton, inputCls, label, STATUS_TONE, useAccess, useAction, useLang, useLoad } from "../shared";

interface Product { id: string; name: string; unit_price: number; track_stock?: boolean; stock_qty?: number; sku?: string | null }
const products = () => apiRequest<Product[]>("/products?limit=100");
const customers = () => apiRequest<{ id: string; name: string }[]>("/customers?limit=100&sort=recent");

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
      <PageHeader breadcrumb={t("OPERATIONS", "العمليات")} title={t("Orders & stock", "الطلبات والمخزون")}
        subtitle={t("Sell at the counter or take orders from WhatsApp — stock and invoices follow automatically.", "بِع من الكاشير أو استقبل طلبات واتساب — يتحدث المخزون والفواتير تلقائيًا.")}
        icon={<ShoppingBag className="w-5 h-5" />} />
      <Chips value={tab} onChange={(v) => setTab(v as typeof tab)} items={[
        ...(sells ? [{ id: "pos", label: counter ? t("Quick sale", "بيع سريع") : t("New order", "طلب جديد") }] : []),
        { id: "orders", label: t("Orders", "الطلبات") },
        ...(can("inventory") ? [{ id: "stock", label: t("Stock", "المخزون") }] : []),
      ]} />
      {tab === "pos" && sells && <Pos counter={counter} onDone={() => setTab("orders")} />}
      {tab === "orders" && <Orders />}
      {tab === "stock" && <Stock />}
    </div>
  );
};

type Line = { productId?: string; description: string; quantity: number; unitPrice: number };

const Pos: React.FC<{ counter: boolean; onDone: () => void }> = ({ counter, onDone }) => {
  const { t, money, isAr } = useLang();
  const list = useLoad(products);
  const people = useLoad(customers);
  const [customerId, setCustomerId] = useState("");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [method, setMethod] = useState("cash");
  const [channel, setChannel] = useState(counter ? "pos" : "whatsapp");
  const [receipt, setReceipt] = useState<{ total: number; currency: string; order: string | null } | null>(null);
  const act = useAction();
  const shown = useMemo(() => (list.data ?? []).filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || (p.sku ?? "").includes(q)).slice(0, 30), [list.data, q]);
  const total = cart.reduce((a, l) => a + l.quantity * l.unitPrice, 0);
  const addProduct = (p: Product) => setCart((c) => {
    const i = c.findIndex((l) => l.productId === p.id);
    if (i >= 0) return c.map((l, j) => (j === i ? { ...l, quantity: l.quantity + 1 } : l));
    return [...c, { productId: p.id, description: p.name, quantity: 1, unitPrice: Number(p.unit_price) }];
  });
  const qty = (i: number, d: number) => setCart((c) => c.map((l, j) => (j === i ? { ...l, quantity: Math.max(1, l.quantity + d) } : l)));
  const checkout = async (paid: boolean) => {
    const created = await act.run(() => osApi.commerce.createOrder({ channel, status: "confirmed", customerId: customerId || undefined, items: cart }));
    if (!created.success || !created.data) return;
    const done = await act.run(() => osApi.commerce.checkout(created.data!.id, { mode: paid ? "paid_now" : "sent", paymentMethod: method }));
    if (done.success && done.data) { setReceipt({ total: done.data.receipt.total, currency: done.data.receipt.currency, order: done.data.order.order_number }); setCart([]); setCustomerId(""); void list.reload(); }
  };
  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-4">
      <GlassCard className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute top-3 start-3 rqx-sub" aria-hidden="true" />
          <input className={`${inputCls} ps-9`} placeholder={t("Search products or scan SKU…", "ابحث عن منتج أو امسح الكود…")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("Search products", "بحث")} autoFocus />
        </div>
        <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !list.data?.length}
          emptyNode={<EmptyState icon={<Boxes className="w-6 h-6" />} title={t("Add products first", "أضف منتجاتك أولًا")} body={t("Your catalog appears here for one-tap selling.", "سيظهر كتالوجك هنا للبيع بلمسة.")} />}>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
            {shown.map((p) => {
              const out = p.track_stock && Number(p.stock_qty) <= 0;
              return (
                <button key={p.id} onClick={() => addProduct(p)} className="rqx-glass rqx-interactive text-start p-3 rounded-2xl">
                  <p className="font-semibold rqx-strong text-sm line-clamp-2">{p.name}</p>
                  <p className="rqx-sub text-xs mt-1">{money(p.unit_price)}</p>
                  {p.track_stock && <p className={`text-[11px] mt-1 ${out ? "text-rose-400" : "rqx-sub"}`}>{out ? t("Out of stock", "نفد") : `${p.stock_qty} ${t("in stock", "متوفر")}`}</p>}
                </button>
              );
            })}
          </div>
        </Body>
      </GlassCard>
      <GlassCard className="space-y-3 lg:sticky lg:top-24 self-start">
        <h2 className="font-bold rqx-strong flex items-center gap-2"><Receipt className="w-4 h-4" />{counter ? t("Current sale", "البيع الحالي") : t("New order", "طلب جديد")}</h2>
        {!cart.length && <p className="rqx-sub text-sm">{t("Tap products to add them.", "اضغط على المنتجات لإضافتها.")}</p>}
        <ul className="space-y-2">
          {cart.map((l, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="flex-1 min-w-0 truncate rqx-strong text-sm">{l.description}</span>
              <GhostButton aria-label="−" onClick={() => qty(i, -1)} className="!px-2"><Minus className="w-3 h-3" /></GhostButton>
              <span className="w-6 text-center rqx-strong text-sm">{l.quantity}</span>
              <GhostButton aria-label="+" onClick={() => qty(i, 1)} className="!px-2"><Plus className="w-3 h-3" /></GhostButton>
              <span className="w-24 text-end rqx-strong text-sm">{money(l.quantity * l.unitPrice)}</span>
              <button aria-label={t("Remove", "حذف")} onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4 rqx-sub" /></button>
            </li>
          ))}
        </ul>
        <div className="flex justify-between items-center pt-2 border-t border-white/10">
          <span className="rqx-sub">{t("Total", "الإجمالي")}</span><span className="text-2xl font-extrabold rqx-strong">{money(total)}</span>
        </div>
        <Field label={t("Customer", "العميل")}>
          <select className={inputCls} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">{counter ? t("Walk-in customer", "عميل بدون اسم") : t("Choose a customer", "اختر العميل")}</option>
            {(people.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("Paid by", "طريقة الدفع")}>
            <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
              {[["cash", "Cash", "نقدي"], ["card", "Card", "بطاقة"], ["instapay", "InstaPay", "إنستاباي"], ["mobile_wallet", "Wallet", "محفظة"]].map(([v, en, ar]) => <option key={v} value={v}>{isAr ? ar : en}</option>)}
            </select>
          </Field>
          <Field label={t("Channel", "القناة")}>
            <select className={inputCls} value={channel} onChange={(e) => setChannel(e.target.value)}>
              {(counter ? ["pos", "whatsapp", "social", "online", "manual"] : ["whatsapp", "social", "online", "manual"]).map((c) => <option key={c} value={c}>{label(isAr, c)}</option>)}
            </select>
          </Field>
        </div>
        <ActionError error={act.error} />
        {counter ? (
          <>
            <button className="rqx-btn w-full justify-center" disabled={!cart.length || act.busy} onClick={() => checkout(true)}>{t("Charge & finish", "تحصيل وإنهاء")} · {money(total)}</button>
            <GhostButton className="w-full justify-center" disabled={!cart.length || act.busy} onClick={() => checkout(false)}>{t("Save as order (pay later)", "حفظ كطلب (دفع لاحق)")}</GhostButton>
          </>
        ) : (
          <>
            <button className="rqx-btn w-full justify-center" disabled={!cart.length || act.busy} onClick={() => checkout(false)}>{t("Save order", "حفظ الطلب")} · {money(total)}</button>
            <GhostButton className="w-full justify-center" disabled={!cart.length || act.busy} onClick={() => checkout(true)}>{t("Already paid — save as paid", "مدفوع بالفعل — حفظ كمدفوع")}</GhostButton>
          </>
        )}
      </GlassCard>
      <Modal open={!!receipt} onClose={() => setReceipt(null)} title={counter ? t("Sale complete", "تم البيع") : t("Order saved", "تم حفظ الطلب")} footer={<>
        <GhostButton onClick={() => { setReceipt(null); onDone(); }}>{t("View orders", "عرض الطلبات")}</GhostButton>
        <button className="rqx-btn" onClick={() => setReceipt(null)}>{counter ? t("New sale", "بيع جديد") : t("Another order", "طلب آخر")}</button>
      </>}>
        <p className="rqx-strong text-3xl font-extrabold">{receipt ? money(receipt.total, receipt.currency) : ""}</p>
        <p className="rqx-sub">{t("Order", "الطلب")} {receipt?.order} · {t("invoice created and stock updated.", "تم إنشاء الفاتورة وتحديث المخزون.")}</p>
      </Modal>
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
        <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
          {[["cash", "Cash", "نقدي"], ["card", "Card", "بطاقة"], ["instapay", "InstaPay", "إنستاباي"], ["mobile_wallet", "Wallet", "محفظة"], ["bank_transfer", "Bank transfer", "تحويل بنكي"]].map(([v, en, ar]) => <option key={v} value={v}>{isAr ? ar : en}</option>)}
        </select>
      </Field>
      <ActionError error={act.error} />
    </Modal>
  );
};

const Stock: React.FC = () => {
  const { t, isAr, date } = useLang();
  const { canWrite } = useAccess();
  const writable = canWrite("inventory");
  const low = useLoad(() => osApi.commerce.lowStock());
  const moves = useLoad(() => osApi.commerce.movements());
  const prods = useLoad(products);
  const [f, setF] = useState({ productId: "", qty: "", reason: "purchase", note: "" });
  const act = useAction();
  const save = async () => {
    const n = Number(f.qty);
    const r = await act.run(() => osApi.commerce.addStock({ productId: f.productId, qtyChange: f.reason === "adjustment" ? n : Math.abs(n), reason: f.reason as "purchase", note: f.note || undefined }));
    if (r.success) { setF({ productId: "", qty: "", reason: "purchase", note: "" }); void low.reload(); void moves.reload(); void prods.reload(); }
  };
  const tracked = (prods.data ?? []).filter((p) => p.track_stock);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <StatCard label={t("Tracked products", "منتجات متتبعة")} value={tracked.length} />
        <StatCard label={t("Running low", "على وشك النفاد")} tone={low.data?.length ? "warning" : "default"} value={low.data?.length ?? "—"} />
      </div>
      {writable && (
        <GlassCard className="grid sm:grid-cols-[1fr_120px_160px_1fr_auto] gap-2 items-end">
          <Field label={t("Product", "المنتج")}>
            <select className={inputCls} value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}>
              <option value="">—</option>
              {(prods.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}{p.track_stock ? ` (${p.stock_qty})` : ""}</option>)}
            </select>
          </Field>
          <Field label={t("Quantity", "الكمية")}><input className={inputCls} inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value.replace(/[^\d.-]/g, "") })} /></Field>
          <Field label={t("Reason", "السبب")}>
            <select className={inputCls} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
              <option value="purchase">{t("Received stock", "استلام بضاعة")}</option>
              <option value="return">{t("Customer return", "مرتجع")}</option>
              <option value="adjustment">{t("Count correction (±)", "تصحيح جرد (±)")}</option>
            </select>
          </Field>
          <Field label={t("Note", "ملاحظة")}><input className={inputCls} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <button className="rqx-btn" disabled={!f.productId || !Number(f.qty) || act.busy} onClick={save}><PackagePlus className="w-4 h-4" />{t("Record", "تسجيل")}</button>
        </GlassCard>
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
                  <td className="p-3 rqx-sub">{({ purchase: t("Received", "استلام"), sale: t("Sale", "بيع"), return: t("Return", "مرتجع"), adjustment: t("Correction", "تصحيح") } as Record<string, string>)[m.reason] ?? m.reason}{m.note ? ` · ${m.note}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      </Body>
    </div>
  );
};
