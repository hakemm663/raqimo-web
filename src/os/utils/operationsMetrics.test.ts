import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionOrder,
  computeInvoiceSummary,
  computeOperationsMetrics,
  computeOrderBreakdownUSD,
  computeOrderTotalUSD,
  computeReceivablesAging,
  detectDuplicateInvoice,
  getProductAvailableStock,
  validateStockTransition,
} from "./operationsMetrics";
import { CatalogItem, DeliveryRecord, InventoryRecord, Order } from "../types/operations";
import { DemoInvoice } from "../types/shared";

test("computeOrderTotalUSD applies line discount, tax percentage, and delivery fee accurately", () => {
  const total = computeOrderTotalUSD(
    [
      {
        id: "1",
        productId: "p1",
        title: "POS",
        kind: "physical",
        quantity: 2,
        unitPriceUSD: 500,
        discountUSD: 100,
        taxPercent: 14,
      },
    ],
    25
  );
  // (1000 - 100) * 1.14 + 25 = 1026 + 25 = 1051
  assert.equal(total, 1051);
});

test("getProductAvailableStock & validateStockTransition guard negative stock and invalid reservations", () => {
  const inventory: InventoryRecord[] = [
    { id: "i1", productId: "p1", warehouseId: "w1", onHand: 10, reserved: 3, damaged: 1, updatedAt: "2026-11-23" },
    { id: "i2", productId: "p1", warehouseId: "w2", onHand: 5, reserved: 0, damaged: 0, updatedAt: "2026-11-23" },
  ];

  const statsAll = getProductAvailableStock("p1", inventory);
  assert.equal(statsAll.onHand, 15);
  assert.equal(statsAll.reserved, 3);
  assert.equal(statsAll.damaged, 1);
  assert.equal(statsAll.available, 11);

  const w1Only = getProductAvailableStock("p1", inventory, "w1");
  assert.equal(w1Only.available, 6);

  const blockedNeg = validateStockTransition(5, 0, -6, 0, false);
  assert.equal(blockedNeg.ok, false);

  const blockedReserve = validateStockTransition(5, 2, 0, 4, false);
  assert.equal(blockedReserve.ok, false);

  const allowed = validateStockTransition(5, 2, 0, 3, false);
  assert.equal(allowed.ok, true);
});

test("computeOperationsMetrics flags low-stock physical items and ignores service packages", () => {
  const catalog: CatalogItem[] = [
    {
      id: "p1",
      name: "NFC Pack",
      nameAr: "بطاقات",
      sku: "NFC-1",
      kind: "physical",
      category: "Accessories",
      brand: "Raqimo",
      unit: "Pack",
      costPriceUSD: 30,
      sellingPriceUSD: 90,
      taxPercent: 14,
      active: true,
      trackStock: true,
      reorderThreshold: 10,
      description: "",
    },
    {
      id: "s1",
      name: "Web Setup",
      nameAr: "إعداد موقع",
      sku: "SVC-1",
      kind: "service",
      category: "Services",
      brand: "Raqimo",
      unit: "Package",
      costPriceUSD: 1000,
      sellingPriceUSD: 3000,
      taxPercent: 0,
      active: true,
      trackStock: false,
      reorderThreshold: 0,
      description: "",
    },
  ];
  const inventory: InventoryRecord[] = [
    { id: "i1", productId: "p1", warehouseId: "w1", onHand: 8, reserved: 2, damaged: 0, updatedAt: "2026-11-23" },
  ];
  const orders: Order[] = [
    {
      id: "o1",
      orderNumber: "ORD-1",
      customerId: "c1",
      warehouseId: "w1",
      status: "Confirmed",
      items: [],
      deliveryFeeUSD: 10,
      totalUSD: 10,
      paymentStatus: "unpaid",
      notes: "",
      createdAt: "2026-11-23",
      updatedAt: "2026-11-23",
    },
  ];
  const deliveries: DeliveryRecord[] = [
    {
      id: "d1",
      trackingCode: "TRK-1",
      orderId: "o1",
      customerId: "c1",
      assignedEmployeeId: "e1",
      address: "Cairo",
      city: "Cairo",
      status: "Delayed",
      etaLabel: "+30m",
      deliveryFeeUSD: 10,
      simulatedPosition: { x: 50, y: 50 },
      timeline: [],
    },
  ];

  const metrics = computeOperationsMetrics(catalog, inventory, orders, deliveries);
  assert.equal(metrics.totalPhysicalProducts, 1);
  assert.equal(metrics.totalServices, 1);
  assert.equal(metrics.inventoryValuationUSD, 240); // 8 * 30
  assert.equal(metrics.lowStockCount, 1);
  assert.equal(metrics.activeOrders, 1);
  assert.equal(metrics.delayedDeliveries, 1);
});

test("canTransitionOrder enforces valid order lifecycle transitions and blocks invalid jumps/reopens", () => {
  assert.equal(canTransitionOrder("Draft", "Confirmed"), true);
  assert.equal(canTransitionOrder("Confirmed", "Dispatched"), true);
  assert.equal(canTransitionOrder("Delivered", "Returned"), true);
  assert.equal(canTransitionOrder("Cancelled", "Confirmed"), false);
  assert.equal(canTransitionOrder("Delivered", "Cancelled"), false);
  assert.equal(canTransitionOrder("Draft", "Delivered"), false);
});

test("computeOrderBreakdownUSD isolates subtotal, discount, tax, delivery fee, and net total", () => {
  const b = computeOrderBreakdownUSD(
    [
      {
        id: "1",
        productId: "p1",
        title: "Terminal",
        kind: "physical",
        quantity: 3,
        unitPriceUSD: 200,
        discountUSD: 50,
        taxPercent: 10,
      },
    ],
    15
  );
  assert.equal(b.subtotalUSD, 600);
  assert.equal(b.discountUSD, 50);
  assert.equal(b.taxUSD, 55); // (600 - 50) * 10%
  assert.equal(b.deliveryFeeUSD, 15);
  assert.equal(b.totalUSD, 620);
});

test("detectDuplicateInvoice, computeInvoiceSummary, and computeReceivablesAging exclude cancelled invoices and bucket aging accurately", () => {
  const invoices: DemoInvoice[] = [
    {
      id: "inv_1",
      number: "INV-1",
      customerId: "c1",
      orderId: "ord_1",
      dealId: "dl_1",
      title: "Order 1",
      amount: 1000,
      paidAmount: 400,
      currency: "USD",
      status: "partial",
      issuedDate: "2026-10-01",
      dueDate: "2026-10-15", // 39 days overdue on 2026-11-23 -> 31_60
    },
    {
      id: "inv_2",
      number: "INV-2",
      customerId: "c1",
      orderId: "ord_2",
      title: "Voided Order 2",
      amount: 5000,
      paidAmount: 0,
      currency: "USD",
      status: "cancelled",
      issuedDate: "2026-11-01",
      dueDate: "2026-11-10",
    },
    {
      id: "inv_3",
      number: "INV-3",
      customerId: "c2",
      title: "Upcoming",
      amount: 500,
      paidAmount: 0,
      currency: "USD",
      status: "sent",
      issuedDate: "2026-11-20",
      dueDate: "2026-12-05", // not_due
    },
  ];

  // Cancelled invoice does NOT trigger duplicate lock so replacement invoice can be issued
  assert.equal(detectDuplicateInvoice(invoices, { orderId: "ord_2" }), undefined);
  assert.equal(detectDuplicateInvoice(invoices, { orderId: "ord_1" })?.id, "inv_1");
  assert.equal(detectDuplicateInvoice(invoices, { dealId: "dl_1" })?.id, "inv_1");

  const summary = computeInvoiceSummary(invoices);
  assert.equal(summary.activeCount, 2);
  assert.equal(summary.invoicedUSD, 1500);
  assert.equal(summary.collectedUSD, 400);
  assert.equal(summary.outstandingUSD, 1100);

  const aging = computeReceivablesAging(invoices, "2026-11-23");
  const bucket31_60 = aging.find((a) => a.bucket === "31_60");
  const bucketNotDue = aging.find((a) => a.bucket === "not_due");
  assert.equal(bucket31_60?.amount, 600);
  assert.equal(bucketNotDue?.amount, 500);
});
