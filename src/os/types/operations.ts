export type ProductKind = "physical" | "service";

export interface CatalogItem {
  id: string;
  name: string;
  nameAr: string;
  sku: string;
  barcode?: string;
  kind: ProductKind;
  category: string;
  brand: string;
  unit: string;
  costPriceUSD: number;
  sellingPriceUSD: number;
  taxPercent: number;
  active: boolean;
  trackStock: boolean;
  reorderThreshold: number;
  supplierName?: string;
  description: string;
  variants?: string[];
  serviceTaskTemplates?: string[];
}

export interface Warehouse {
  id: string;
  name: string;
  nameAr: string;
  city: string;
  address: string;
  managerEmployeeId: string;
}

export interface InventoryRecord {
  id: string;
  productId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
  damaged: number;
  updatedAt: string;
}

export type StockMovementType =
  | "purchase_receipt"
  | "reservation"
  | "release_reservation"
  | "deduction"
  | "adjustment"
  | "transfer"
  | "stocktake"
  | "return_restore";

export interface StockMovement {
  id: string;
  productId: string;
  warehouseId: string;
  targetWarehouseId?: string;
  type: StockMovementType;
  quantityDelta: number;
  referenceCode: string;
  reason: string;
  performedById: string;
  createdAt: string;
}

export type OrderStatus =
  | "Draft"
  | "Confirmed"
  | "Processing"
  | "Ready for Fulfillment"
  | "Dispatched"
  | "Delivered"
  | "Cancelled"
  | "Returned";

export interface OrderItem {
  id: string;
  productId: string;
  title: string;
  kind: ProductKind;
  quantity: number;
  unitPriceUSD: number;
  discountUSD: number;
  taxPercent: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  companyId?: string;
  dealId?: string;
  campaignId?: string;
  warehouseId: string;
  status: OrderStatus;
  items: OrderItem[];
  deliveryFeeUSD: number;
  totalUSD: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  invoiceId?: string;
  projectId?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type DeliveryStatus =
  | "Pending Assignment"
  | "Picked & Packed"
  | "In Transit"
  | "Delayed"
  | "Delivered"
  | "Failed";

export interface DeliveryRecord {
  id: string;
  trackingCode: string;
  orderId: string;
  customerId: string;
  assignedEmployeeId: string;
  address: string;
  city: string;
  status: DeliveryStatus;
  etaLabel: string;
  deliveryFeeUSD: number;
  proofOfDeliveryNote?: string;
  failureReason?: string;
  simulatedPosition: { x: number; y: number }; // 0-100 deterministic simulated map percentage
  /** Real GPS position reported by the courier app (Google Maps). */
  position?: { lat: number; lng: number };
  timeline: Array<{ timestamp: string; labelEn: string; labelAr: string }>;
}
