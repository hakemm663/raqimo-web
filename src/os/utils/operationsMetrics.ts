import {
  CatalogItem,
  DeliveryRecord,
  InventoryRecord,
  Order,
  OrderItem,
  OrderStatus,
} from "../types/operations";
import { AgingBucket } from "../types";
import { DemoInvoice } from "../types/shared";

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Draft: ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Ready for Fulfillment", "Dispatched", "Cancelled"],
  Processing: ["Ready for Fulfillment", "Dispatched", "Cancelled"],
  "Ready for Fulfillment": ["Dispatched", "Cancelled"],
  Dispatched: ["Delivered", "Returned", "Cancelled"],
  Delivered: ["Returned"],
  Cancelled: [],
  Returned: [],
};

export function canTransitionOrder(fromStatus: OrderStatus, toStatus: OrderStatus): boolean {
  if (fromStatus === toStatus) return false;
  return (ALLOWED_ORDER_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

export function computeOrderBreakdownUSD(
  items: OrderItem[],
  deliveryFeeUSD: number
): {
  subtotalUSD: number;
  discountUSD: number;
  taxUSD: number;
  deliveryFeeUSD: number;
  totalUSD: number;
} {
  let subtotalUSD = 0;
  let discountUSD = 0;
  let taxUSD = 0;

  for (const item of items) {
    const gross = Math.max(0, item.unitPriceUSD * item.quantity);
    const disc = Math.min(gross, Math.max(0, item.discountUSD));
    const net = Math.max(0, gross - disc);
    const tax = net * (Math.max(0, item.taxPercent) / 100);
    subtotalUSD += gross;
    discountUSD += disc;
    taxUSD += tax;
  }

  const fee = Math.max(0, deliveryFeeUSD);
  const totalUSD = Math.round((subtotalUSD - discountUSD + taxUSD + fee) * 100) / 100;

  return {
    subtotalUSD: Math.round(subtotalUSD * 100) / 100,
    discountUSD: Math.round(discountUSD * 100) / 100,
    taxUSD: Math.round(taxUSD * 100) / 100,
    deliveryFeeUSD: Math.round(fee * 100) / 100,
    totalUSD,
  };
}

export function computeOrderTotalUSD(items: OrderItem[], deliveryFeeUSD: number): number {
  return computeOrderBreakdownUSD(items, deliveryFeeUSD).totalUSD;
}

export function detectDuplicateInvoice(
  invoices: DemoInvoice[],
  criteria: { dealId?: string; orderId?: string }
): DemoInvoice | undefined {
  return invoices.find((inv) => {
    if (inv.status === "cancelled") return false;
    if (criteria.orderId && inv.orderId === criteria.orderId) return true;
    if (criteria.dealId && inv.dealId === criteria.dealId) return true;
    return false;
  });
}

export function computeInvoiceSummary(invoices: DemoInvoice[]) {
  const activeInvoices = invoices.filter((i) => i.status !== "cancelled");
  const invoicedUSD = activeInvoices.reduce((s, i) => s + Number(i.amount || 0), 0);
  const collectedUSD = activeInvoices.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  const outstandingUSD = activeInvoices.reduce(
    (s, i) => s + Math.max(0, Number(i.amount || 0) - Number(i.paidAmount || 0)),
    0
  );
  const outstandingCount = activeInvoices.filter((i) => i.amount > i.paidAmount).length;
  const collectionRate = invoicedUSD > 0 ? Math.round((collectedUSD / invoicedUSD) * 100) : 0;

  return {
    activeCount: activeInvoices.length,
    invoicedUSD: Math.round(invoicedUSD * 100) / 100,
    collectedUSD: Math.round(collectedUSD * 100) / 100,
    outstandingUSD: Math.round(outstandingUSD * 100) / 100,
    outstandingCount,
    collectionRate,
  };
}

export function computeReceivablesAging(invoices: DemoInvoice[], todayISO: string): AgingBucket[] {
  const buckets: Record<string, { amount: number; invoice_count: number }> = {
    not_due: { amount: 0, invoice_count: 0 },
    no_due_date: { amount: 0, invoice_count: 0 },
    "1_30": { amount: 0, invoice_count: 0 },
    "31_60": { amount: 0, invoice_count: 0 },
    "61_90": { amount: 0, invoice_count: 0 },
    "90_plus": { amount: 0, invoice_count: 0 },
  };

  const todayMs = Date.parse(`${todayISO}T12:00:00Z`);

  for (const inv of invoices) {
    if (inv.status === "cancelled") continue;
    const owed = Math.max(0, Number(inv.amount || 0) - Number(inv.paidAmount || 0));
    if (owed <= 0) continue;

    if (!inv.dueDate) {
      buckets.no_due_date.amount += owed;
      buckets.no_due_date.invoice_count += 1;
      continue;
    }

    const dueMs = Date.parse(`${inv.dueDate}T12:00:00Z`);
    const daysLate = Math.floor((todayMs - dueMs) / (1000 * 60 * 60 * 24));
    let key = "not_due";
    if (daysLate >= 91) key = "90_plus";
    else if (daysLate >= 61) key = "61_90";
    else if (daysLate >= 31) key = "31_60";
    else if (daysLate >= 1) key = "1_30";

    buckets[key].amount += owed;
    buckets[key].invoice_count += 1;
  }

  return Object.entries(buckets).map(([bucket, data]) => ({
    bucket,
    amount: Math.round(data.amount * 100) / 100,
    invoice_count: data.invoice_count,
  }));
}

export function getProductAvailableStock(
  productId: string,
  inventory: InventoryRecord[],
  warehouseId?: string
): { onHand: number; reserved: number; damaged: number; available: number } {
  const rows = inventory.filter(
    (r) => r.productId === productId && (!warehouseId || r.warehouseId === warehouseId)
  );
  const onHand = rows.reduce((s, r) => s + r.onHand, 0);
  const reserved = rows.reduce((s, r) => s + r.reserved, 0);
  const damaged = rows.reduce((s, r) => s + r.damaged, 0);
  return {
    onHand,
    reserved,
    damaged,
    available: Math.max(0, onHand - reserved - damaged),
  };
}

export function computeOperationsMetrics(
  catalog: CatalogItem[],
  inventory: InventoryRecord[],
  orders: Order[],
  deliveries: DeliveryRecord[]
) {
  const physicalProducts = catalog.filter((c) => c.kind === "physical" && c.active);
  const services = catalog.filter((c) => c.kind === "service" && c.active);

  let inventoryValuationUSD = 0;
  const lowStockProducts: Array<{ product: CatalogItem; available: number }> = [];

  for (const prod of physicalProducts) {
    const stats = getProductAvailableStock(prod.id, inventory);
    inventoryValuationUSD += stats.onHand * prod.costPriceUSD;
    if (prod.trackStock && stats.available <= prod.reorderThreshold) {
      lowStockProducts.push({ product: prod, available: stats.available });
    }
  }

  const activeOrders = orders.filter(
    (o) => !["Delivered", "Cancelled", "Returned"].includes(o.status)
  ).length;
  const awaitingFulfillment = orders.filter(
    (o) => o.status === "Confirmed" || o.status === "Processing" || o.status === "Ready for Fulfillment"
  ).length;

  const delayedDeliveries = deliveries.filter((d) => d.status === "Delayed" || d.status === "Failed").length;
  const completedDeliveries = deliveries.filter((d) => d.status === "Delivered").length;
  const activeDeliveries = deliveries.filter(
    (d) => d.status === "In Transit" || d.status === "Picked & Packed" || d.status === "Delayed"
  ).length;

  return {
    totalPhysicalProducts: physicalProducts.length,
    totalServices: services.length,
    inventoryValuationUSD: Math.round(inventoryValuationUSD * 100) / 100,
    lowStockCount: lowStockProducts.length,
    lowStockProducts,
    activeOrders,
    awaitingFulfillment,
    delayedDeliveries,
    completedDeliveries,
    activeDeliveries,
  };
}

export function validateStockTransition(
  currentOnHand: number,
  currentReserved: number,
  deltaOnHand: number,
  deltaReserved: number,
  allowNegativeStock: boolean
): { ok: boolean; error?: string } {
  const nextOnHand = currentOnHand + deltaOnHand;
  const nextReserved = currentReserved + deltaReserved;
  if (!allowNegativeStock && nextOnHand < 0) {
    return { ok: false, error: "Negative stock is not allowed under current workspace rules." };
  }
  if (!allowNegativeStock && nextReserved > nextOnHand) {
    return { ok: false, error: "Cannot reserve more units than available on hand." };
  }
  if (nextReserved < 0) {
    return { ok: false, error: "Reserved quantity cannot become negative." };
  }
  return { ok: true };
}
