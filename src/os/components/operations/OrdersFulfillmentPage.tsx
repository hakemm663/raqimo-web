import React, { useEffect, useState } from "react";
import {
  ShoppingBag,
  PackageCheck,
  Plus,
  Truck,
  FolderKanban,
  FileText,
  CheckCircle2,
  XCircle,
  RotateCcw,
  X,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { OrderStatus } from "../../types/operations";

export const OrdersPage: React.FC = () => {
  const {
    data,
    language,
    formatMoney,
    createOrder,
    advanceOrderStatus,
    createProjectFromServiceOrder,
    openEntity,
  } = useWorkspace();

  const isAr = language === "ar";
  const [createOpen, setCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState(data.contacts[0]?.id || "ct_test");
  const [warehouseId, setWarehouseId] = useState(data.warehouses[0]?.id || "wh_main");
  const [productId, setProductId] = useState(data.catalog[0]?.id || "prd_pos");
  const [quantity, setQuantity] = useState("2");
  const [deliveryFee, setDeliveryFee] = useState("20");
  const [notes, setNotes] = useState("");
  const [confirmNow, setConfirmNow] = useState(true);

  useEffect(() => {
    if (!createOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCreateOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createOpen]);

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const item = data.catalog.find((c) => c.id === productId);
    if (!item) return;
    const res = createOrder({
      customerId,
      warehouseId,
      items: [
        {
          id: `oi_${Date.now()}`,
          productId: item.id,
          title: item.name,
          kind: item.kind,
          quantity: Math.max(1, Number(quantity) || 1),
          unitPriceUSD: item.sellingPriceUSD,
          discountUSD: 0,
          taxPercent: item.taxPercent,
        },
      ],
      deliveryFeeUSD: Number(deliveryFee) || 0,
      notes: notes.trim() || "Created from Raqimo Orders Hub",
      confirmImmediately: confirmNow,
    });
    if (res.ok) {
      setNotes("");
      setCreateOpen(false);
    }
  };

  const nextActionMap: Partial<Record<OrderStatus, { next: OrderStatus; labelEn: string; labelAr: string }>> = {
    Draft: { next: "Confirmed", labelEn: "Confirm & Reserve", labelAr: "تأكيد وحجز المخزون" },
    Confirmed: { next: "Ready for Fulfillment", labelEn: "Mark Ready", labelAr: "جاهز للتجهيز" },
    Processing: { next: "Ready for Fulfillment", labelEn: "Mark Ready", labelAr: "جاهز للتجهيز" },
    "Ready for Fulfillment": { next: "Dispatched", labelEn: "Dispatch & Deduct", labelAr: "شحن وخصم المخزون" },
    Dispatched: { next: "Delivered", labelEn: "Mark Delivered", labelAr: "تأكيد التوصيل" },
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<ShoppingBag className="w-5 h-5" />}
        breadcrumb={isAr ? "العمليات / الطلبات" : "Operations / Orders"}
        title={isAr ? "إدارة الطلبات ودورة المخزون والفوترة" : "Orders Lifecycle & Stock Sync"}
        subtitle={
          isAr
            ? "يحجز المخزون عند التأكيد، ويخصمه عند الشحن، ويعيده عند الإلغاء مع توليد الفاتورة والتوصيل."
            : "Reserves stock on Confirm, deducts on Dispatch, restores on Cancel/Return, and auto-links Invoices & Deliveries."
        }
        actions={
          <button
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? "إنشاء طلب جديد" : "Create Order"}</span>
          </button>
        }
      />

      <div className="space-y-4">
        {data.orders.map((ord) => {
          const customer = data.contacts.find((c) => c.id === ord.customerId);
          const nextStep = nextActionMap[ord.status];
          const hasServiceItem = ord.items.some((i) => i.kind === "service");

          return (
            <div key={ord.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black font-mono text-cyan-400">{ord.orderNumber}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white text-[10px] font-bold">
                      {ord.status}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        ord.paymentStatus === "paid"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-amber-500/15 text-amber-400"
                      }`}
                    >
                      {ord.paymentStatus}
                    </span>
                  </div>
                  <p className="text-xs text-white/70 mt-1">
                    {customer?.name || "Customer"} · {ord.createdAt}
                  </p>
                </div>

                <div className="text-end">
                  <p className="text-lg font-black font-mono text-white">{formatMoney(ord.totalUSD)}</p>
                  <p className="text-[10px] text-white/50">
                    {ord.items.length} line(s) · {isAr ? "شحن:" : "Delivery:"} {formatMoney(ord.deliveryFeeUSD)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ord.items.map((item) => (
                  <div key={item.id} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-center justify-between text-xs">
                    <span className="text-white font-medium truncate">
                      {item.quantity}x {item.title}
                    </span>
                    <span className="font-mono text-white/70 shrink-0">{formatMoney(item.unitPriceUSD * item.quantity)}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {ord.invoiceId && (
                    <button
                      onClick={() => openEntity("invoice", ord.invoiceId!)}
                      className="px-2.5 py-1 rounded-xl bg-white/5 text-cyan-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" /> Linked Invoice
                    </button>
                  )}
                  {ord.projectId ? (
                    <button
                      onClick={() => openEntity("project", ord.projectId!)}
                      className="px-2.5 py-1 rounded-xl bg-white/5 text-emerald-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <FolderKanban className="w-3 h-3" /> Service Project
                    </button>
                  ) : hasServiceItem ? (
                    <button
                      onClick={() => createProjectFromServiceOrder(ord.id)}
                      className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <FolderKanban className="w-3 h-3" /> Launch Service Project
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {nextStep && (
                    <button
                      onClick={() => advanceOrderStatus(ord.id, nextStep.next)}
                      className="px-3.5 py-1.5 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>{isAr ? nextStep.labelAr : nextStep.labelEn}</span>
                    </button>
                  )}
                  {!["Cancelled", "Returned", "Delivered"].includes(ord.status) && (
                    <button
                      onClick={() => advanceOrderStatus(ord.id, "Cancelled")}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{isAr ? "إلغاء وإرجاع المخزون" : "Cancel & Restore"}</span>
                    </button>
                  )}
                  {ord.status === "Delivered" && (
                    <button
                      onClick={() => advanceOrderStatus(ord.id, "Returned")}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isAr ? "تسجيل مرتجع" : "Mark Returned"}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {createOpen && (
        <div
          className="rq-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? "إنشاء طلب بيع جديد" : "Create New Order"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <form onSubmit={handleCreateOrder} className="w-full max-w-md p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{isAr ? "إنشاء طلب بيع جديد" : "Create New Order"}</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close create order modal"
                className="text-white/50 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              aria-label={isAr ? "العميل" : "Customer"}
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              {data.contacts.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              aria-label={isAr ? "المستودع" : "Warehouse"}
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              {data.warehouses.map((w) => (
                <option key={w.id} value={w.id}>{isAr ? w.nameAr : w.name}</option>
              ))}
            </select>
            <select
              aria-label={isAr ? "المنتج" : "Product"}
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              {data.catalog.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatMoney(p.sellingPriceUSD)})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="number"
                min={1}
                aria-label={isAr ? "الكمية" : "Quantity"}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Qty"
                className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
              />
              <input
                type="number"
                min={0}
                aria-label={isAr ? "رسوم التوصيل" : "Delivery fee"}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                placeholder={`${isAr ? "التوصيل" : "Delivery"} (${data.businessProfile.defaultCurrency})`}
                className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmNow}
                onChange={(e) => setConfirmNow(e.target.checked)}
                className="accent-cyan-500"
              />
              <span>{isAr ? "تأكيد فوري وحجز المخزون وإصدار فاتورة" : "Confirm immediately (reserve stock + generate invoice)"}</span>
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold cursor-pointer">
              {isAr ? "إنشاء الطلب" : "Create Order"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export const FulfillmentPage: React.FC = () => {
  const { data, language, advanceOrderStatus } = useWorkspace();
  const isAr = language === "ar";

  const queue = data.orders.filter((o) =>
    ["Confirmed", "Processing", "Ready for Fulfillment"].includes(o.status)
  );

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<PackageCheck className="w-5 h-5" />}
        breadcrumb={isAr ? "العمليات / التجهيز والتغليف" : "Operations / Fulfillment"}
        title={isAr ? "طابور التجهيز والتغليف بالمستودع" : "Warehouse Fulfillment & Packing Queue"}
        subtitle={
          isAr
            ? "الطلبات المؤكدة والجاهزة للتحضير والتسليم لمندوب الشحن."
            : "Pick, pack, and dispatch confirmed physical orders directly from warehouse stock."
        }
      />

      {queue.length === 0 ? (
        <div className="p-8 rounded-3xl bg-[#0F0F0F] border border-white/5 text-center text-xs text-white/50">
          {isAr ? "كل الطلبات المؤكدة تم شحنها!" : "All confirmed orders have been dispatched."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {queue.map((ord) => (
            <div key={ord.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-cyan-400 text-sm">{ord.orderNumber}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                  {ord.status}
                </span>
              </div>
              <div className="space-y-1.5 text-xs">
                {ord.items.map((i) => (
                  <div key={i.id} className="flex items-center gap-2 text-white/80">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{i.quantity}x {i.title}</span>
                  </div>
                ))}
              </div>
              <button
                onClick={() => advanceOrderStatus(ord.id, "Dispatched")}
                className="w-full py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>{isAr ? "تسليم للمندوب وشحن" : "Mark Packed & Dispatch"}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
