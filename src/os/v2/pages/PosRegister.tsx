import { SelectField } from "@/src/components/ui/select-field";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Boxes, Camera, Minus, Pause, Percent, Plus, Printer, Receipt, Repeat, RotateCcw, ScanLine, Trash2, X } from "lucide-react";
import { EmptyState, GlassCard } from "../../../components/v2/ui";
import { apiRequest, type ApiResponse } from "../../../lib/api";
import { osApi, Order, PosReceipt } from "../../../lib/osApi";
import { ActionError, Body, Field, GhostButton, Modal, inputCls, label, useAccess, useAction, useLang, useLoad } from "../shared";
import {
  CartLine, DiscountMode, HeldSale, PosProduct, Tile, addToCart, collectionsOf, itemName, matches, rxInCart, styleStock, tilesOf, cartCount, discountAmount, cartBill, cartTotal, changeDue, exchangeSplit, findByCode, loadHeld, roomFor, saveHeld, setQuantity,
} from "../../../features/pos/register";
import type { ReceiptDoc } from "../../../features/pos/printReceipt";
import { ReceiptPaper, type ReceiptPaperHandle } from "../../../features/pos/ReceiptPaper";
import { ExchangeDraft, ReturnDialog, methodLabel } from "./PosReturns";
import { CustomerPicker, type TillCustomer } from "./PosCustomer";
import { ProductThumb } from "../../../features/catalog/ProductThumb";
import { daysLeft } from "../../../features/catalog/expiry";

/** The whole catalogue, 500 at a time (up to 5,000), so tapping and searching work offline-fast. */
const products = async (): Promise<ApiResponse<PosProduct[]>> => {
  const all: PosProduct[] = [];
  for (let offset = 0; offset < 5000; offset += 500) {
    const page = await apiRequest<PosProduct[]>(`/products?limit=500&offset=${offset}`);
    if (!page.success) return offset ? { success: true, data: all } : page;
    all.push(...(page.data ?? []));
    if ((page.data ?? []).length < 500) break;
  }
  return { success: true, data: all };
};

const METHODS: [string, string, string][] = [["cash", "Cash", "نقدي"], ["card", "Card", "بطاقة"], ["instapay", "InstaPay", "إنستاباي"], ["mobile_wallet", "Wallet", "محفظة"]];

type Swap = { returnNumber: string; from: string | null; credit: number; back: number; backMethod: string | null };
type Done = { order: Order; receipt: PosReceipt | null; method: string | null; tendered: number | null; change: number | null; customer: string | null; swap: Swap | null };

/** Earliest expiry on a till tile: amber within 60 days, red once a batch on the shelf has passed it. */
const ExpiryHint: React.FC<{ date: string }> = ({ date: d }) => {
  const { t } = useLang();
  const days = daysLeft(d);
  if (days > 60) return null;
  return <p className={`text-[11px] px-1 ${days < 0 ? "text-rose-400" : "text-amber-400"}`}>{days < 0 ? t("Has expired stock", "به مخزون منتهي") : t(`Expires in ${days} days`, `ينتهي خلال ${days} يوم`)}</p>;
};

/**
 * The till: scan or tap to ring up, park a sale for the next customer, take
 * cash and give change, then print the receipt. `counter` is false for stores
 * without a POS (they take WhatsApp/online orders here instead).
 */
export const PosRegister: React.FC<{ counter: boolean; onDone?: () => void; onSold?: () => void }> = ({ counter, onDone, onSold }) => {
  const { t, money, isAr, date, time } = useLang();
  const { ctx } = useAccess();
  const businessId = ctx?.business.id ?? "";
  const list = useLoad(products);
  const all = list.data ?? [];
  const [customer, setCustomer] = useState<TillCustomer | null>(null);
  const customerId = customer?.id ?? "";
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [method, setMethod] = useState("cash");
  const [channel, setChannel] = useState(counter ? "pos" : "whatsapp");
  const [tendered, setTendered] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [held, setHeld] = useState<HeldSale[]>([]);
  const [showHeld, setShowHeld] = useState(false);
  const [camera, setCamera] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [showReturns, setShowReturns] = useState(false);
  const [exchange, setExchange] = useState<ExchangeDraft | null>(null);
  const [discMode, setDiscMode] = useState<DiscountMode>("pct");
  const [discValue, setDiscValue] = useState("");
  const [showDisc, setShowDisc] = useState(false);
  const [chooser, setChooser] = useState<Extract<Tile, { kind: "style" }> | null>(null);
  const [coll, setColl] = useState<string | null>(null);
  const [rxOk, setRxOk] = useState(false);
  const scanRef = useRef<HTMLInputElement>(null);
  const act = useAction();

  useEffect(() => { if (businessId) setHeld(loadHeld(localStorage, businessId)); }, [businessId]);
  const persistHeld = (next: HeldSale[]) => { setHeld(next); if (businessId) saveHeld(localStorage, businessId, next); };

  const rxNames = rxInCart(cart, all);
  const collections = useMemo(() => collectionsOf(all.filter((p) => !p.parent_id)), [all]);
  const tiles = useMemo(() => tilesOf(all.filter((p) => matches(p, q, coll))), [all, q, coll]);
  const shown = tiles.slice(0, 120);
  // VAT on top at the business rate (0 = not VAT-registered), as the invoice bills it.
  // A discount on the whole sale (not with an exchange); VAT is charged after it, like the invoice.
  const discount = exchange ? 0 : discountAmount(cartTotal(cart), discMode, Number(discValue));
  const bill = cartBill(cart, discount, ctx?.business.vatRate ?? 0);
  const total = bill.total;
  // Exchange: the returned goods' credit pays first; the rest is due or given back.
  const split = exchange ? exchangeSplit(total, exchange.credit) : null;
  const toPay = split ? split.due : total;
  const cash = method === "cash" && counter && toPay > 0;
  const tenderedNum = tendered.trim() === "" ? null : Number(tendered);
  const change = changeDue(toPay, tenderedNum);
  const short = cash && tenderedNum !== null && change === null;

  const add = (p: PosProduct) => {
    const r = addToCart(cart, p);
    if (!r.added) { setNotice({ tone: "bad", text: t(`${itemName(p)}: no more in stock.`, `${itemName(p)}: لا يوجد مخزون إضافي.`) }); return; }
    setCart(r.cart);
    const left = roomFor(p, r.cart);
    setNotice({ tone: "ok", text: `${itemName(p)} · ${money(p.unit_price)}${Number.isFinite(left) ? ` · ${t(`${left} left`, `متبقي ${left}`)}` : ""}` });
  };

  const scan = async (code: string) => {
    let p = findByCode(all, code);
    // The till keeps the first 100 products; a larger catalogue is searched on the server.
    if (!p && code.trim()) {
      const r = await apiRequest<PosProduct[]>(`/products?limit=20&search=${encodeURIComponent(code.trim())}`);
      const found = r.success && Array.isArray(r.data) ? r.data : [];
      p = findByCode(found, code);
      if (p) list.setData([...all.filter((x) => x.id !== p!.id), p]);
    }
    if (p) {
      const kids = all.filter((x) => x.parent_id === p!.id);
      if (kids.length) setChooser({ kind: "style", style: p, variants: kids }); else add(p);
      setQ(""); return;
    }
    scanRef.current?.select();
    setNotice({ tone: "bad", text: t(`No single product matches “${code.trim()}”.`, `لا يوجد منتج واحد مطابق لـ «${code.trim()}».`) });
  };

  const reset = () => { setRxOk(false); setCart([]); setCustomer(null); setTendered(""); setNotice(null); setQ(""); setExchange(null); setDiscValue(""); setShowDisc(false); };

  const hold = () => {
    if (!cart.length) return;
    persistHeld([...held, { id: `h_${Date.now()}`, at: new Date().toISOString(), lines: cart, customerId, customerName: customer?.name ?? null, customerPhone: customer?.phone ?? null }]);
    reset();
    setNotice({ tone: "ok", text: t("Sale held — serve the next customer.", "تم تعليق البيع — خدمة العميل التالي.") });
  };
  const resume = (h: HeldSale) => {
    if (cart.length) persistHeld([...held.filter((x) => x.id !== h.id), { id: `h_${Date.now()}`, at: new Date().toISOString(), lines: cart, customerId, customerName: customer?.name ?? null, customerPhone: customer?.phone ?? null }]);
    else persistHeld(held.filter((x) => x.id !== h.id));
    setCart(h.lines); setCustomer(h.customerId ? { id: h.customerId, name: h.customerName ?? "", phone: h.customerPhone } : null); setTendered(""); setShowHeld(false); setNotice(null);
  };

  const checkout = async (paid: boolean) => {
    if (!cart.length || act.busy || (paid && short)) return;
    if (rxNames.length && !rxOk) { setNotice({ tone: "bad", text: t("Confirm the prescription first.", "أكّد الروشتة أولًا.") }); return; }
    if (exchange && !paid) return;
    const created = await act.run(() => osApi.commerce.createOrder({
      channel, status: "confirmed", customerId: customerId || undefined,
      items: cart.map(({ productId, description, quantity, unitPrice }) => ({ productId, description, quantity, unitPrice })),
    }));
    if (!created.success || !created.data) return;
    const orderId = created.data.id;
    let swap: Swap | null = null;
    let due: number | null = null;
    let order: Order = created.data;
    if (exchange) {
      // One step on the server: the return, the new invoice, and its payments.
      const x = await act.run(() => osApi.commerce.exchange({ returnOrderId: exchange.orderId, lines: exchange.lines, newOrderId: orderId, method, reason: exchange.reason }));
      if (!x.success || !x.data) { setNotice({ tone: "bad", text: t(`Order ${created.data!.order_number ?? ""} was saved but the exchange did not go through — nothing was charged. Find it in Orders.`, `تم حفظ الطلب ${created.data!.order_number ?? ""} لكن لم يكتمل الاستبدال — لم يتم تحصيل أي مبلغ. ستجده في الطلبات.`) }); return; }
      swap = { returnNumber: x.data.return.returnNumber, from: exchange.invoiceNumber, credit: x.data.creditApplied, back: x.data.refund, backMethod: x.data.refund > 0 ? method : null };
      due = x.data.due;
    } else {
      const r = await act.run(() => osApi.commerce.checkout(orderId, { mode: paid ? "paid_now" : "sent", paymentMethod: method, discount: discount || undefined }));
      if (!r.success || !r.data) return;
      order = r.data.order;
    }
    const name = customer?.name || null;
    // The receipt prints the invoice as billed in Postgres (number, VAT, payments).
    const rec = await osApi.commerce.receipt(orderId);
    const billed = rec.success && rec.data ? rec.data : null;
    const paidTotal = due ?? billed?.total ?? total;
    const tookCash = paid && cash && paidTotal > 0;
    setDone({
      order, receipt: billed, method: paid ? method : null, customer: name, swap,
      tendered: tookCash ? tenderedNum : null, change: tookCash ? changeDue(paidTotal, tenderedNum) : null,
    });
    reset();
    void list.reload();
    onSold?.();
  };

  // F2 = scan field, F9 = charge. Only while no dialog is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || camera || showHeld || showReturns || chooser) return;
      if (e.key === "F2") { e.preventDefault(); scanRef.current?.focus(); scanRef.current?.select(); }
      if (e.key === "F9" && counter) { e.preventDefault(); void checkout(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const paper = useRef<ReceiptPaperHandle>(null);
  const methodName = (m: string) => METHODS.find((x) => x[0] === m)?.[isAr ? 2 : 1] ?? methodLabel(isAr, m);
  const receiptOf = (d: Done): ReceiptDoc => {
    const o = d.order;
    const r = d.receipt;
    const cur = r?.currency ?? o.currency_code;
    const shop = r?.business;
    const lines = r?.items.length
      ? r.items.map((l) => ({ name: l.description, qty: `×${l.quantity}`, amount: money(l.lineTotal, cur) }))
      : (o.items ?? []).map((l) => ({ name: l.description, qty: `×${l.quantity}`, amount: money(l.line_total ?? l.quantity * l.unit_price, cur) }));
    const paidRows = d.method
      ? (r?.payments.length ? r.payments : [{ method: d.method, amount: r?.total ?? o.total }]).map((p) => ({
          label: d.swap && p.method === "other" ? `${t("Exchange credit", "رصيد الاستبدال")} · ${d.swap.returnNumber}` : `${t("Paid", "المدفوع")} · ${methodName(p.method)}`,
          value: money(p.amount, cur),
        }))
      : [{ label: t("Payment", "الدفع"), value: t("Pay later", "دفع لاحق") }];
    const backRows = d.swap && d.swap.back > 0
      ? [{ label: `${t("Given back", "تم رده")} · ${methodName(d.swap.backMethod ?? "cash")}`, value: money(d.swap.back, cur) }]
      : [];
    return {
      rtl: isAr,
      title: counter ? t("Sales receipt", "إيصال بيع") : t("Order", "طلب"),
      business: (isAr ? shop?.nameAr || shop?.name : shop?.name) || ctx?.business.name || "Raqimo",
      meta: [
        [shop?.address, shop?.phone].filter(Boolean).join(" · "),
        shop?.taxNumber ? `${t("Tax reg. no.", "رقم التسجيل الضريبي")}: ${shop.taxNumber}` : "",
        r?.invoiceNumber ? `${t("Invoice", "فاتورة")} ${r.invoiceNumber}` : `${t("No.", "رقم")} ${o.order_number ?? ""}`,
        `${date(r?.issuedAt ?? o.created_at)} · ${time(r?.issuedAt ?? o.created_at)}`,
        ctx?.me.displayName ? `${t("Cashier", "الكاشير")}: ${ctx.me.displayName}` : "",
        d.customer ? `${t("Customer", "العميل")}: ${d.customer}` : "",
        d.swap ? `${t("Exchange for", "استبدال من")} ${d.swap.from ?? ""} (${d.swap.returnNumber})` : "",
      ],
      lines,
      rows: [
        ...(r && (r.vatAmount > 0 || r.discount > 0) ? [
          { label: t("Subtotal", "المجموع الفرعي"), value: money(r.subtotal, cur) },
          ...(r.discount > 0 ? [{ label: t("Discount", "الخصم"), value: `−${money(r.discount, cur)}` }] : []),
        ] : []),
        ...(r && r.vatAmount > 0 ? [
          { label: r.vatMixed ? t("VAT", "ضريبة القيمة المضافة") : t(`VAT (${r.vatRate}%)`, `ضريبة القيمة المضافة (${r.vatRate}%)`), value: money(r.vatAmount, cur) },
        ] : []),
        { label: t("Total", "الإجمالي"), value: money(r?.total ?? o.total, cur), strong: true },
        ...paidRows,
        ...backRows,
        ...(d.tendered !== null ? [{ label: t("Cash received", "المبلغ المستلم"), value: money(d.tendered, o.currency_code) }] : []),
        ...(d.change !== null ? [{ label: t("Change", "الباقي"), value: money(d.change, o.currency_code) }] : []),
      ],
      footer: [ctx?.business.receiptFooter?.trim() || t("Thank you for your visit", "شكرًا لزيارتكم"), "Raqimo"],
    };
  };
  const receipt = useMemo(() => (done ? receiptOf(done) : null), [done, isAr]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grid lg:grid-cols-[1fr_400px] gap-4">
      <GlassCard className="space-y-3">
        <div className="flex gap-2">
          <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); void scan(q); }}>
            <ScanLine className="w-4 h-4 absolute top-3 start-3 rqx-sub" aria-hidden="true" />
            <input ref={scanRef} className={`${inputCls} ps-9`} value={q} onChange={(e) => setQ(e.target.value)} autoFocus
              placeholder={t("Scan a barcode, or type a SKU or name (F2)", "امسح الباركود أو اكتب الكود أو الاسم (F2)")}
              aria-label={t("Scan or search products", "مسح أو بحث المنتجات")} />
          </form>
          {typeof window !== "undefined" && "BarcodeDetector" in window && (
            <GhostButton onClick={() => setCamera(true)} aria-label={t("Scan with camera", "المسح بالكاميرا")}><Camera className="w-4 h-4" /><span className="hidden sm:inline">{t("Camera", "كاميرا")}</span></GhostButton>
          )}
        </div>
        {notice && (
          <p role="status" className={`text-sm rounded-xl px-3 py-2 border ${notice.tone === "ok" ? "border-emerald-400/30 text-emerald-400 bg-emerald-400/5" : "border-rose-400/30 text-rose-400 bg-rose-400/5"}`}>{notice.text}</p>
        )}
        <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !all.length}
          emptyNode={<EmptyState icon={<Boxes className="w-6 h-6" />} title={t("Add products first", "أضف منتجاتك أولًا")} body={t("Your catalog appears here for one-tap selling. Give each product its barcode as the SKU to sell by scanning.", "سيظهر كتالوجك هنا للبيع بلمسة. ضع باركود كل منتج في خانة الكود لتبيع بالمسح.")} />}>
          {collections.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label={t("Collections", "المجموعات")}>
              {[null, ...collections].map((c) => (
                <button key={c ?? "*"} onClick={() => setColl(c)} aria-pressed={coll === c}
                  className={`shrink-0 text-xs px-3 py-1.5 rounded-full border transition ${coll === c ? "border-cyan-400/60 bg-cyan-400/15 rqx-strong" : "border-white/10 rqx-sub hover:border-white/25"}`}>
                  {c ?? t("All", "الكل")}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
            {shown.map((tile) => {
              if (tile.kind === "style") {
                const { style, variants } = tile;
                const left = styleStock(variants);
                const out = left <= 0;
                const prices = [...new Set(variants.map((v) => Number(v.unit_price)))].sort((a, b) => a - b);
                return (
                  <button key={style.id} onClick={() => setChooser(tile)} disabled={out} className="rqx-glass rqx-interactive text-start p-2 rounded-2xl disabled:opacity-50 flex flex-col justify-start">
                    <ProductThumb name={style.name} collection={style.collection} image={style.image_url ?? variants.find((v) => v.image_url)?.image_url} className="w-full h-24 mb-2" />
                    <p className="font-semibold rqx-strong text-sm line-clamp-2 px-1">{style.name}</p>
                    <p className="rqx-sub text-xs mt-1 px-1">{prices.length > 1 ? `${money(prices[0])} – ${money(prices[prices.length - 1])}` : money(prices[0])}</p>
                    <p className="rqx-sub text-[11px] px-1">{t(`${variants.length} sizes/colours`, `${variants.length} مقاس/لون`)}</p>
                    <p className={`text-[11px] mt-1 px-1 ${out ? "text-rose-400" : "rqx-sub"}`}>{out ? t("Out of stock", "نفد") : Number.isFinite(left) ? `${left} ${t("in stock", "متوفر")}` : ""}</p>
                  </button>
                );
              }
              const p = tile.product;
              const out = p.track_stock && !p.allow_negative_stock && Number(p.stock_qty) <= 0;
              return (
                <button key={p.id} onClick={() => add(p)} disabled={out} className="rqx-glass rqx-interactive text-start p-2 rounded-2xl disabled:opacity-50 flex flex-col justify-start">
                  <ProductThumb name={p.name} collection={p.collection} image={p.image_url} className="w-full h-24 mb-2" />
                  <p className="font-semibold rqx-strong text-sm line-clamp-2 px-1">{itemName(p)}{p.rx_only && <span className="mx-1.5 text-[10px] font-bold text-rose-400 align-middle">Rx</span>}</p>
                  <p className="rqx-sub text-xs mt-1 px-1">{money(p.unit_price)}</p>
                  {p.sku && <p className="rqx-sub text-[11px] font-mono truncate px-1">{p.sku}</p>}
                  {p.track_stock && <p className={`text-[11px] mt-1 px-1 ${out ? "text-rose-400" : "rqx-sub"}`}>{out ? t("Out of stock", "نفد") : `${p.stock_qty} ${t("in stock", "متوفر")}`}</p>}
                  {p.next_expiry && !out && <ExpiryHint date={p.next_expiry} />}
                </button>
              );
            })}
          </div>
          {!shown.length && <p className="rqx-sub text-sm">{t("Nothing matches this search.", "لا شيء يطابق البحث.")}</p>}
          {tiles.length > shown.length && <p className="rqx-sub text-xs">{t(`Showing ${shown.length} of ${tiles.length} — search or pick a collection to find the rest.`, `يظهر ${shown.length} من ${tiles.length} — ابحث أو اختر مجموعة لإيجاد الباقي.`)}</p>}
        </Body>
      </GlassCard>

      <GlassCard className="space-y-3 lg:sticky! lg:top-4 self-start">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-bold rqx-strong flex items-center gap-2 whitespace-nowrap"><Receipt className="w-4 h-4 shrink-0" />
              {counter ? t("Current sale", "البيع الحالي") : t("New order", "طلب جديد")}
            </h2>
            {cart.length > 0 && <p className="rqx-sub text-xs">{cartCount(cart) === 1 ? t("1 item", "قطعة واحدة") : t(`${cartCount(cart)} items`, `${cartCount(cart)} قطعة`)}</p>}
          </div>
          <div className="flex flex-wrap justify-end items-center gap-1">
            {counter && <GhostButton className="!px-2.5 !py-1 text-xs" onClick={() => setShowReturns(true)}><RotateCcw className="w-3.5 h-3.5" />{t("Returns", "مرتجع")}</GhostButton>}
            {counter && held.length > 0 && <GhostButton className="!px-2.5 !py-1 text-xs" onClick={() => setShowHeld(true)}>{t("Held", "المعلقة")} ({held.length})</GhostButton>}
            {cart.length > 0 && <GhostButton className="!px-2.5 !py-1 text-xs" onClick={reset}>{t("Clear", "إفراغ")}</GhostButton>}
          </div>
        </div>
        {exchange && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-amber-400 flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" />{t("Exchange", "استبدال")} · {exchange.invoiceNumber}</p>
              <button aria-label={t("Cancel the exchange", "إلغاء الاستبدال")} onClick={() => setExchange(null)}><X className="w-4 h-4 rqx-sub hover:text-rose-400" /></button>
            </div>
            <p className="rqx-sub text-xs truncate">{t("Coming back", "المرتجع")}: {exchange.items.join("، ")}</p>
            <p className="rqx-sub text-xs">{t("Credit", "الرصيد")} {money(exchange.credit, exchange.currency)} · {t("now scan the new items.", "امسح الأصناف الجديدة الآن.")}</p>
          </div>
        )}
        {!cart.length && <p className="rqx-sub text-sm">{t("Scan or tap products to add them.", "امسح أو اضغط على المنتجات لإضافتها.")}</p>}
        <ul className="space-y-2 max-h-[40vh] overflow-y-auto">
          {cart.map((l, i) => (
            <li key={`${l.productId ?? l.description}-${i}`} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="line-clamp-2 break-words rqx-strong text-sm leading-snug" title={l.description}>{l.description}{rxNames.includes(l.description) && <span className="mx-1.5 text-[10px] font-bold text-rose-400">Rx</span>}</p>
                <p className="rqx-sub text-[11px]">{money(l.unitPrice)}</p>
              </div>
              <GhostButton aria-label={t("One less", "أقل")} onClick={() => setCart(setQuantity(cart, i, l.quantity - 1, all))} className="!px-2"><Minus className="w-3 h-3" /></GhostButton>
              <input className="w-12 text-center rounded-lg border px-1 py-1 text-sm rqx-strong bg-transparent" inputMode="numeric" value={l.quantity}
                aria-label={t("Quantity", "الكمية")} onChange={(e) => setCart(setQuantity(cart, i, Number(e.target.value), all))} />
              <GhostButton aria-label={t("One more", "أكثر")} onClick={() => setCart(setQuantity(cart, i, l.quantity + 1, all))} className="!px-2"><Plus className="w-3 h-3" /></GhostButton>
              <span className="w-20 text-end rqx-strong text-sm">{money(l.quantity * l.unitPrice)}</span>
              <button aria-label={t("Remove", "حذف")} onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4 rqx-sub hover:text-rose-400" /></button>
            </li>
          ))}
        </ul>
        <div className="flex justify-between items-center pt-2 border-t border-white/10">
          <span className="rqx-sub">{t("Total", "الإجمالي")}</span><span className="text-2xl font-extrabold rqx-strong">{money(total)}</span>
        </div>
        {(bill.vat > 0 || bill.discount > 0) && (
          <p className="rqx-sub text-xs flex flex-wrap justify-between gap-x-3 -mt-2">
            <span>{t("Subtotal", "المجموع الفرعي")} {money(bill.subtotal)}</span>
            {bill.discount > 0 && <span className="text-amber-400">{t("Discount", "الخصم")} −{money(bill.discount)}</span>}
            {bill.vat > 0 && <span>{bill.vatMixed ? t("VAT", "الضريبة") : t(`VAT ${bill.vatRate}%`, `الضريبة ${bill.vatRate}%`)} {money(bill.vat)}</span>}
          </p>
        )}
        {cart.length > 0 && !exchange && (showDisc ? (
          <div className="flex items-center gap-1.5">
            <input className={`${inputCls} flex-1`} inputMode="decimal" autoFocus value={discValue} aria-label={t("Discount", "الخصم")}
              onChange={(e) => setDiscValue(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder={discMode === "pct" ? t("Discount %", "نسبة الخصم %") : t("Discount amount", "قيمة الخصم")} />
            <div role="radiogroup" aria-label={t("Discount type", "نوع الخصم")} className="flex rounded-xl border border-white/10 overflow-hidden text-xs font-semibold">
              {(["pct", "amount"] as const).map((m) => (
                <button key={m} role="radio" aria-checked={discMode === m} onClick={() => setDiscMode(m)}
                  className={`px-2.5 py-2 ${discMode === m ? "bg-cyan-400/10 text-cyan-300" : "rqx-sub"}`}>{m === "pct" ? "%" : (ctx?.business.currency ?? "EGP")}</button>
              ))}
            </div>
            <button aria-label={t("Remove discount", "إزالة الخصم")} onClick={() => { setDiscValue(""); setShowDisc(false); }}><X className="w-4 h-4 rqx-sub hover:text-rose-400" /></button>
          </div>
        ) : (
          <button className="text-xs text-cyan-400 hover:underline flex items-center gap-1 -mt-1" onClick={() => setShowDisc(true)}><Percent className="w-3 h-3" />{t("Add a discount", "إضافة خصم")}</button>
        ))}
        {split && cart.length > 0 && (
          <div className="text-sm space-y-0.5">
            <p className="flex justify-between"><span className="rqx-sub">{t("Exchange credit", "رصيد الاستبدال")}</span><span className="text-amber-400">−{money(split.applied)}</span></p>
            {split.back > 0
              ? <p className="flex justify-between font-bold"><span className="rqx-strong">{t("Give back", "رُد للعميل")}</span><span className="text-amber-400">{money(split.back)}</span></p>
              : <p className="flex justify-between font-bold"><span className="rqx-strong">{t("To pay", "المطلوب")}</span><span className="rqx-strong">{money(split.due)}</span></p>}
          </div>
        )}
        <div>
          <p className="rqx-label block mb-1.5">{t("Customer", "العميل")}</p>
          <CustomerPicker value={customer} onChange={setCustomer} required={!counter} />
        </div>
        <div role="radiogroup" aria-label={t("Paid by", "طريقة الدفع")} className="grid grid-cols-4 gap-1.5">
          {METHODS.map(([v, en, ar]) => (
            <button key={v} role="radio" aria-checked={method === v} onClick={() => setMethod(v)}
              className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${method === v ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-300" : "border-white/10 rqx-sub"}`}>{isAr ? ar : en}</button>
          ))}
        </div>
        {cash && (
          <div className="grid grid-cols-2 gap-2 items-end">
            <Field label={t("Cash received", "المبلغ المستلم")}>
              <input className={inputCls} inputMode="decimal" value={tendered} onChange={(e) => setTendered(e.target.value.replace(/[^\d.]/g, ""))} placeholder={String(toPay || "")} />
            </Field>
            <div className="pb-2.5 text-end">
              <p className="rqx-sub text-xs">{t("Change", "الباقي")}</p>
              <p className={`font-bold ${short ? "text-rose-400" : "rqx-strong"}`}>{short ? t("Not enough", "غير كافٍ") : money(change ?? 0)}</p>
            </div>
          </div>
        )}
        {!counter && (
          <Field label={t("Channel", "القناة")}>
            <SelectField className={inputCls} value={channel} onChange={(e) => setChannel(e.target.value)}>
              {["whatsapp", "social", "online", "manual"].map((c) => <option key={c} value={c}>{label(isAr, c)}</option>)}
            </SelectField>
          </Field>
        )}
        {rxNames.length > 0 && (
          <label className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-sm cursor-pointer">
            <input type="checkbox" className="mt-1" checked={rxOk} onChange={(e) => setRxOk(e.target.checked)} />
            <span className="rqx-strong">{t("Prescription checked", "تم التحقق من الروشتة")}
              <span className="block rqx-sub text-xs">{t("Prescription only:", "بروشتة فقط:")} {rxNames.join("، ")}</span></span>
          </label>
        )}
        <ActionError error={act.error} />
        {counter ? (
          <>
            <button className="rqx-btn w-full justify-center" disabled={!cart.length || act.busy || short || (rxNames.length > 0 && !rxOk)} onClick={() => checkout(true)}>
              {split ? (split.back > 0 ? `${t("Exchange & give back", "استبدال ورد")} · ${money(split.back)}` : `${t("Exchange & charge", "استبدال وتحصيل")} · ${money(split.due)}`) : `${t("Charge & finish", "تحصيل وإنهاء")} · ${money(total)}`}
              <kbd className="text-[10px] opacity-70 ms-1">F9</kbd>
            </button>
            {!exchange && (
              <div className="grid grid-cols-2 gap-2">
                <GhostButton className="justify-center" disabled={!cart.length || act.busy} onClick={hold}><Pause className="w-3.5 h-3.5" />{t("Hold", "تعليق")}</GhostButton>
                <GhostButton className="justify-center" disabled={!cart.length || act.busy} onClick={() => checkout(false)}>{t("Pay later", "دفع لاحق")}</GhostButton>
              </div>
            )}
          </>
        ) : (
          <>
            <button className="rqx-btn w-full justify-center" disabled={!cart.length || act.busy} onClick={() => checkout(false)}>{t("Save order", "حفظ الطلب")} · {money(total)}</button>
            <GhostButton className="w-full justify-center" disabled={!cart.length || act.busy} onClick={() => checkout(true)}>{t("Already paid — save as paid", "مدفوع بالفعل — حفظ كمدفوع")}</GhostButton>
          </>
        )}
      </GlassCard>

      <Modal open={!!done} onClose={() => { setDone(null); scanRef.current?.focus(); }} title={counter ? t("Sale complete", "تم البيع") : t("Order saved", "تم حفظ الطلب")} footer={<>
        {onDone && <GhostButton onClick={() => { setDone(null); onDone(); }}>{t("View orders", "عرض الطلبات")}</GhostButton>}
        {done && <GhostButton onClick={() => paper.current?.print()}><Printer className="w-4 h-4" />{t("Print receipt", "طباعة الإيصال")}</GhostButton>}
        <button className="rqx-btn" onClick={() => { setDone(null); setTimeout(() => scanRef.current?.focus(), 0); }}>{counter ? t("New sale", "بيع جديد") : t("Another order", "طلب آخر")}</button>
      </>}>
        {done && (
          <div className="space-y-1">
            {done.swap ? (
              <>
                <p className="rqx-strong text-3xl font-extrabold">{money(Math.max(0, (done.receipt?.total ?? done.order.total) - done.swap.credit), done.order.currency_code)}</p>
                <p className="rqx-sub text-sm">{t("Collected", "تم تحصيل")} · {t("sale", "البيع")} {money(done.receipt?.total ?? done.order.total, done.order.currency_code)} − {t("exchange credit", "رصيد الاستبدال")} {money(done.swap.credit, done.order.currency_code)}</p>
              </>
            ) : <p className="rqx-strong text-3xl font-extrabold">{money(done.receipt?.total ?? done.order.total, done.receipt?.currency ?? done.order.currency_code)}</p>}
            {done.swap && done.swap.back > 0 && <p className="text-amber-400 font-semibold">{t("Give back", "رُد للعميل")}: {money(done.swap.back, done.order.currency_code)} · {methodName(done.swap.backMethod ?? "cash")}</p>}
            {done.change !== null && <p className="text-emerald-400 font-semibold">{t("Change to give", "الباقي للعميل")}: {money(done.change, done.order.currency_code)}</p>}
            <p className="rqx-sub">{done.receipt?.invoiceNumber ? `${t("Invoice", "فاتورة")} ${done.receipt.invoiceNumber}` : `${t("Order", "الطلب")} ${done.order.order_number}`} · {t("stock updated.", "تم تحديث المخزون.")}</p>
            {receipt && <div className="pt-2"><ReceiptPaper ref={paper} doc={receipt} title={t("Receipt preview", "معاينة الإيصال")} /></div>}
          </div>
        )}
      </Modal>

      <Modal open={showHeld} onClose={() => setShowHeld(false)} title={t("Held sales", "المبيعات المعلقة")}>
        <ul className="space-y-2">
          {held.map((h) => (
            <li key={h.id} className="flex items-center gap-2 rqx-glass rounded-xl px-3 py-2">
              <div className="flex-1 min-w-0">
                <p className="rqx-strong text-sm truncate">{h.lines.map((l) => l.description).join("، ")}</p>
                <p className="rqx-sub text-xs">{time(h.at)} · {cartCount(h.lines) === 1 ? t("1 item", "قطعة واحدة") : t(`${cartCount(h.lines)} items`, `${cartCount(h.lines)} قطعة`)} · {money(cartTotal(h.lines))}</p>
              </div>
              <button className="rqx-btn !py-1.5 text-xs" onClick={() => resume(h)}>{t("Resume", "استئناف")}</button>
              <button aria-label={t("Discard", "حذف")} onClick={() => persistHeld(held.filter((x) => x.id !== h.id))}><X className="w-4 h-4 rqx-sub hover:text-rose-400" /></button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={!!chooser} onClose={() => { setChooser(null); scanRef.current?.focus(); }} title={chooser ? `${chooser.style.name} · ${t("choose size / colour", "اختر المقاس / اللون")}` : ""}>
        {chooser && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {chooser.variants.map((v) => {
              const room = roomFor(v, cart);
              const out = room <= 0;
              return (
                <button key={v.id} disabled={out} onClick={() => { add(v); setChooser(null); setTimeout(() => scanRef.current?.focus(), 0); }}
                  className="rqx-glass rqx-interactive text-start p-2 rounded-2xl disabled:opacity-50 flex flex-col justify-start">
                  <ProductThumb name={v.name} collection={v.collection} image={v.image_url ?? chooser.style.image_url} className="w-full h-20 mb-2" />
                  <p className="font-bold rqx-strong">{v.variant_label}</p>
                  <p className="rqx-sub text-xs">{money(v.unit_price)}</p>
                  {v.track_stock && <p className={`text-[11px] ${out ? "text-rose-400" : "rqx-sub"}`}>{out ? t("Out of stock", "نفد") : `${Number.isFinite(room) ? room : v.stock_qty} ${t("left", "متبقي")}`}</p>}
                </button>
              );
            })}
          </div>
        )}
      </Modal>

      <ReturnDialog open={showReturns} onClose={() => { setShowReturns(false); setTimeout(() => scanRef.current?.focus(), 0); }}
        onRefunded={() => { void list.reload(); onSold?.(); }}
        onExchange={(d) => {
          setShowReturns(false); setExchange(d); setTendered("");
          setNotice({ tone: "ok", text: t("Exchange started — scan the new items, then charge.", "بدأ الاستبدال — امسح الأصناف الجديدة ثم حصّل.") });
          setTimeout(() => scanRef.current?.focus(), 0);
        }} />

      {camera && <CameraScanner onClose={() => setCamera(false)} onCode={(c) => { setCamera(false); void scan(c); }} />}
    </div>
  );
};

/** Camera scanning where the browser has BarcodeDetector (Chrome on Android, macOS, ChromeOS). */
const CameraScanner: React.FC<{ onClose: () => void; onCode: (code: string) => void }> = ({ onClose, onCode }) => {
  const { t } = useLang();
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let live = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!live || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const Detector = (window as any).BarcodeDetector;
        const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"] });
        const tick = async () => {
          if (!live || !video.current) return;
          try {
            const found = await detector.detect(video.current);
            if (found?.[0]?.rawValue) { onCode(String(found[0].rawValue)); return; }
          } catch { /* keep trying */ }
          timer = window.setTimeout(tick, 250);
        };
        void tick();
      } catch {
        if (live) setError(t("The camera could not be opened. Allow camera access, or use a USB scanner.", "تعذر فتح الكاميرا. اسمح بالوصول للكاميرا أو استخدم قارئ باركود."));
      }
    })();
    return () => { live = false; window.clearTimeout(timer); stream?.getTracks().forEach((tr) => tr.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Modal open onClose={onClose} title={t("Scan with camera", "المسح بالكاميرا")}>
      {error ? <p className="text-rose-400 text-sm">{error}</p> : (
        <video ref={video} className="w-full rounded-xl bg-black aspect-video object-cover" muted playsInline />
      )}
    </Modal>
  );
};
