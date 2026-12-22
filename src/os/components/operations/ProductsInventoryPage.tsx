import React, { useMemo, useState } from "react";
import {
  Package,
  Boxes,
  ArrowLeftRight,
  Plus,
  AlertTriangle,
  Warehouse as WarehouseIcon,
  Wrench,
  CheckCircle2,
  X,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { computeOperationsMetrics, getProductAvailableStock } from "../../utils/operationsMetrics";
import { ProductKind, StockMovementType } from "../../types/operations";

export const ProductsCatalogPage: React.FC = () => {
  const { data, language, formatMoney, createCatalogItem, setActiveSection } = useWorkspace();
  const isAr = language === "ar";
  const [kindFilter, setKindFilter] = useState<"all" | ProductKind>("all");
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [kind, setKind] = useState<ProductKind>("physical");
  const [costPrice, setCostPrice] = useState("120");
  const [sellingPrice, setSellingPrice] = useState("240");
  const [threshold, setThreshold] = useState("5");

  const filtered = data.catalog.filter((c) => (kindFilter === "all" ? true : c.kind === kindFilter));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) return;
    createCatalogItem({
      name: name.trim(),
      nameAr: name.trim(),
      sku: sku.trim().toUpperCase(),
      kind,
      category: kind === "physical" ? "Hardware" : "Digital Services",
      brand: "Raqimo",
      unit: kind === "physical" ? "Unit" : "Package",
      costPriceUSD: Number(costPrice) || 0,
      sellingPriceUSD: Number(sellingPrice) || 0,
      taxPercent: kind === "physical" ? 14 : 0,
      active: true,
      trackStock: kind === "physical",
      reorderThreshold: kind === "physical" ? Number(threshold) || 5 : 0,
      description: "Added from Raqimo Catalog.",
    });
    setName("");
    setSku("");
    setModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<Package className="w-5 h-5" />}
        breadcrumb={isAr ? "العمليات / المنتجات والخدمات" : "Operations / Products & Services"}
        title={isAr ? "كتالوج المنتجات الفعلية والخدمات" : "Products & Services Catalog"}
        subtitle={
          isAr
            ? "فصل واضح بين المنتجات المخزنية (تُتابع كمياتها) والخدمات (تتحول إلى مشاريع ومهام)."
            : "Separates stock-tracked physical SKUs from service packages that launch Workspace projects."
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveSection("ops-inventory")}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Boxes className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isAr ? "المخزون" : "Inventory"}</span>
            </button>
            <button
              onClick={() => setModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? "إضافة صنف" : "Add Catalog Item"}</span>
            </button>
          </div>
        }
      />

      <div className="flex gap-2">
        {(
          [
            { id: "all", en: "All Catalog", ar: "الكل", icon: Package },
            { id: "physical", en: "Physical Products", ar: "منتجات مخزنية", icon: Boxes },
            { id: "service", en: "Services", ar: "خدمات", icon: Wrench },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setKindFilter(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                kindFilter === t.id
                  ? "bg-brand-gradient text-white"
                  : "bg-[#0F0F0F] border border-white/10 text-white/70 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? t.ar : t.en}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const stock = item.kind === "physical" ? getProductAvailableStock(item.id, data.inventory) : null;
          const isLow = item.trackStock && stock && stock.available <= item.reorderThreshold;
          return (
            <div key={item.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono text-cyan-400">{item.sku} · {item.category}</span>
                  <h3 className="text-sm font-bold text-white mt-0.5">{isAr ? item.nameAr : item.name}</h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase ${
                    item.kind === "physical" ? "bg-cyan-500/15 text-cyan-400" : "bg-emerald-500/15 text-emerald-400"
                  }`}
                >
                  {item.kind}
                </span>
              </div>

              <p className="text-xs text-white/60 line-clamp-2">{item.description}</p>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5 text-xs">
                <div>
                  <span className="text-[10px] text-white/50">{isAr ? "سعر البيع" : "Selling Price"}</span>
                  <p className="font-mono font-bold text-white">{formatMoney(item.sellingPriceUSD)}</p>
                </div>
                {item.kind === "physical" && stock ? (
                  <div>
                    <span className="text-[10px] text-white/50">{isAr ? "المتاح" : "Available"}</span>
                    <p className={`font-mono font-bold ${isLow ? "text-amber-400" : "text-emerald-400"}`}>
                      {stock.available} {item.unit} {isLow && "⚠"}
                    </p>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] text-white/50">{isAr ? "المهام القياسية" : "Task Templates"}</span>
                    <p className="font-mono font-bold text-cyan-400">
                      {item.serviceTaskTemplates?.length || 2} steps
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="rq-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <form onSubmit={handleAdd} className="w-full max-w-md p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{isAr ? "إضافة منتج أو خدمة" : "New Catalog Item"}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-white/50 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setKind("physical")}
                className={`py-2 rounded-xl font-bold border cursor-pointer ${
                  kind === "physical" ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-400" : "bg-white/5 border-white/10 text-white/60"
                }`}
              >
                Physical Product
              </button>
              <button
                type="button"
                onClick={() => setKind("service")}
                className={`py-2 rounded-xl font-bold border cursor-pointer ${
                  kind === "service" ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400" : "bg-white/5 border-white/10 text-white/60"
                }`}
              >
                Service Package
              </button>
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isAr ? "اسم المنتج / الخدمة" : "Item Name"}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            />
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="SKU (e.g. RQ-SCAN-01)"
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white font-mono"
            />
            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                type="number"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder={`${isAr ? "التكلفة" : "Cost"} (${data.businessProfile.defaultCurrency})`}
                className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
              />
              <input
                type="number"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder={`${isAr ? "سعر البيع" : "Sell"} (${data.businessProfile.defaultCurrency})`}
                className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
              />
              {kind === "physical" && (
                <input
                  type="number"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  placeholder="Reorder"
                  className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
                />
              )}
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold cursor-pointer">
              {isAr ? "حفظ" : "Save Catalog Item"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export const InventoryPage: React.FC<{ movementsOnly?: boolean }> = ({ movementsOnly }) => {
  const { data, language, formatMoney, recordStockMovement } = useWorkspace();
  const isAr = language === "ar";

  const metrics = useMemo(
    () => computeOperationsMetrics(data.catalog, data.inventory, data.orders, data.deliveries),
    [data.catalog, data.deliveries, data.inventory, data.orders]
  );

  const physicalItems = data.catalog.filter((c) => c.kind === "physical");
  const [prodId, setProdId] = useState(physicalItems[0]?.id || "prd_pos");
  const [whId, setWhId] = useState(data.warehouses[0]?.id || "wh_main");
  const [moveType, setMoveType] = useState<StockMovementType>("purchase_receipt");
  const [qty, setQty] = useState("10");
  const [reason, setReason] = useState("");

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(qty) || 0;
    const signedDelta =
      moveType === "deduction" || moveType === "transfer" ? -Math.abs(numeric) : Math.abs(numeric);
    const res = recordStockMovement({
      productId: prodId,
      warehouseId: whId,
      targetWarehouseId: moveType === "transfer" ? data.warehouses.find((w) => w.id !== whId)?.id : undefined,
      type: moveType,
      quantityDelta: signedDelta,
      referenceCode: `MOV-${Date.now().toString().slice(-4)}`,
      reason: reason.trim() || `${moveType} recorded manually`,
    });
    if (res.ok) setReason("");
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={movementsOnly ? <ArrowLeftRight className="w-5 h-5" /> : <Boxes className="w-5 h-5" />}
        breadcrumb={isAr ? "العمليات / المخزون والمستودعات" : "Operations / Inventory & Stock"}
        title={
          movementsOnly
            ? isAr
              ? "سجل حركات المخزون"
              : "Stock Movements Ledger"
            : isAr
            ? "المخزون والمستودعات والتنبيهات"
            : "Inventory, Warehouses & Replenishment"
        }
        subtitle={
          isAr
            ? "متابعة الرصيد الفعلي والمحجوز والمتاح مع حماية منع الرصيد السالب."
            : "Multi-warehouse On-Hand, Reserved, Damaged, and Available stock with negative-stock guardrails."
        }
      />

      {!movementsOnly && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-1.5">
              <span className="text-xs text-white/60 flex items-center justify-between">
                {isAr ? "قيمة المخزون" : "Inventory Valuation"} <Boxes className="w-4 h-4 text-cyan-400" />
              </span>
              <p className="text-2xl font-black font-mono text-white">{formatMoney(metrics.inventoryValuationUSD)}</p>
            </div>
            <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-1.5">
              <span className="text-xs text-white/60 flex items-center justify-between">
                {isAr ? "تنبيهات الانخفاض" : "Low Stock Alerts"} <AlertTriangle className="w-4 h-4 text-amber-400" />
              </span>
              <p className="text-2xl font-black font-mono text-amber-400">{metrics.lowStockCount}</p>
            </div>
            <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-1.5">
              <span className="text-xs text-white/60 flex items-center justify-between">
                {isAr ? "المستودعات" : "Warehouses"} <WarehouseIcon className="w-4 h-4 text-emerald-400" />
              </span>
              <p className="text-2xl font-black font-mono text-white">{data.warehouses.length}</p>
            </div>
            <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-1.5">
              <span className="text-xs text-white/60 flex items-center justify-between">
                {isAr ? "حركات مسجلة" : "Stock Movements"} <ArrowLeftRight className="w-4 h-4 text-blue-400" />
              </span>
              <p className="text-2xl font-black font-mono text-white">{data.stockMovements.length}</p>
            </div>
          </div>

          <div className="rounded-3xl bg-[#0F0F0F] border border-white/5 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-white/50 text-[11px]">
                    <th className="py-3 px-4 text-start">SKU</th>
                    <th className="py-3 px-3 text-start">{isAr ? "المنتج" : "Product"}</th>
                    <th className="py-3 px-3 text-end">{isAr ? "بالمستودع" : "On Hand"}</th>
                    <th className="py-3 px-3 text-end">{isAr ? "محجوز" : "Reserved"}</th>
                    <th className="py-3 px-3 text-end">{isAr ? "متاح" : "Available"}</th>
                    <th className="py-3 px-4 text-end">{isAr ? "إجراء سريع" : "Action"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {physicalItems.map((prod) => {
                    const stats = getProductAvailableStock(prod.id, data.inventory);
                    const low = stats.available <= prod.reorderThreshold;
                    return (
                      <tr key={prod.id} className="hover:bg-white/5">
                        <td className="py-3 px-4 font-mono text-cyan-400 font-bold">{prod.sku}</td>
                        <td className="py-3 px-3 font-semibold text-white">{isAr ? prod.nameAr : prod.name}</td>
                        <td className="py-3 px-3 text-end font-mono text-white">{stats.onHand}</td>
                        <td className="py-3 px-3 text-end font-mono text-amber-400">{stats.reserved}</td>
                        <td className={`py-3 px-3 text-end font-mono font-bold ${low ? "text-rose-400" : "text-emerald-400"}`}>
                          {stats.available} {low && `(≤${prod.reorderThreshold})`}
                        </td>
                        <td className="py-3 px-4 text-end">
                          <button
                            onClick={() =>
                              recordStockMovement({
                                productId: prod.id,
                                warehouseId: data.warehouses[0]?.id || "wh_main",
                                type: "purchase_receipt",
                                quantityDelta: 10,
                                referenceCode: `PO-${Date.now().toString().slice(-4)}`,
                                reason: "Quick +10 replenishment",
                              })
                            }
                            className="px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold cursor-pointer"
                          >
                            +10 Restock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Stock Movement Form + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleRecord} className="lg:col-span-4 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3 h-fit">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-cyan-400" />
            {isAr ? "تسجيل حركة مخزون" : "Record Stock Movement"}
          </h3>

          <select
            value={prodId}
            onChange={(e) => setProdId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
          >
            {physicalItems.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <select
            value={whId}
            onChange={(e) => setWhId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
          >
            {data.warehouses.map((w) => (
              <option key={w.id} value={w.id}>{isAr ? w.nameAr : w.name}</option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={moveType}
              onChange={(e) => setMoveType(e.target.value as StockMovementType)}
              className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
            >
              <option value="purchase_receipt">Purchase Receipt (+)</option>
              <option value="adjustment">Adjustment (+)</option>
              <option value="deduction">Manual Deduction (-)</option>
              <option value="transfer">Warehouse Transfer</option>
            </select>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white font-mono"
            />
          </div>

          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={isAr ? "سبب الحركة..." : "Reason / PO reference..."}
            className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
          />

          <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold cursor-pointer">
            {isAr ? "تأكيد الحركة" : "Apply Movement"}
          </button>
        </form>

        <div className="lg:col-span-8 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {isAr ? "دفتر الحركات المخزنية" : "Movement Audit Ledger"}
          </h3>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {data.stockMovements.map((m) => {
              const p = data.catalog.find((c) => c.id === m.productId);
              const wh = data.warehouses.find((w) => w.id === m.warehouseId);
              return (
                <div key={m.id} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-white">
                      {p?.name || m.productId} · <span className="text-cyan-400 font-mono">{m.referenceCode}</span>
                    </p>
                    <p className="text-[11px] text-white/50">
                      {wh?.name} · {m.type.replace("_", " ")} · {m.reason}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-black text-sm ${
                      m.quantityDelta >= 0 ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
