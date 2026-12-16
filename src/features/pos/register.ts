/**
 * Cashier register helpers: barcode/SKU lookup, cart edits with a stock
 * guard, change due and held (parked) sales. Totals here are only what the
 * cashier sees while ringing up; the bill itself is computed in Postgres
 * (order_checkout) and the receipt prints the server's numbers.
 */

export interface PosProduct {
  id: string;
  name: string;
  unit_price: number;
  sku?: string | null;
  track_stock?: boolean;
  stock_qty?: number;
  allow_negative_stock?: boolean;
}

export interface CartLine {
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  sku?: string | null;
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * What a scan (or a typed code + Enter) adds: the product whose SKU matches
 * exactly; otherwise the only product whose name or SKU contains the text.
 * Null when nothing or more than one thing matches.
 */
export function findByCode(products: readonly PosProduct[], code: string): PosProduct | null {
  const c = norm(code);
  if (!c) return null;
  const exact = products.find((p) => p.sku && norm(p.sku) === c);
  if (exact) return exact;
  const some = products.filter((p) => norm(p.name).includes(c) || (p.sku && norm(p.sku).includes(c)));
  return some.length === 1 ? some[0] : null;
}

/** Units of this product the cart may still take (Infinity when stock is not tracked). */
export function roomFor(p: PosProduct, cart: readonly CartLine[]): number {
  if (!p.track_stock || p.allow_negative_stock) return Infinity;
  const inCart = cart.filter((l) => l.productId === p.id).reduce((a, l) => a + l.quantity, 0);
  return Math.max(0, Number(p.stock_qty ?? 0) - inCart);
}

export type AddResult = { cart: CartLine[]; added: boolean };

/** Adds one unit (or bumps the line). Refuses when the shelf is empty. */
export function addToCart(cart: readonly CartLine[], p: PosProduct, qty = 1): AddResult {
  if (roomFor(p, cart) < qty) return { cart: [...cart], added: false };
  const i = cart.findIndex((l) => l.productId === p.id);
  if (i >= 0) return { cart: cart.map((l, j) => (j === i ? { ...l, quantity: l.quantity + qty } : l)), added: true };
  return { cart: [...cart, { productId: p.id, description: p.name, quantity: qty, unitPrice: Number(p.unit_price), sku: p.sku ?? null }], added: true };
}

/** Sets a line's quantity (at least 1, at most what is in stock). */
export function setQuantity(cart: readonly CartLine[], index: number, qty: number, products: readonly PosProduct[]): CartLine[] {
  const line = cart[index];
  if (!line) return [...cart];
  const p = products.find((x) => x.id === line.productId);
  const others = cart.filter((_, j) => j !== index);
  const max = p ? roomFor(p, others) : Infinity;
  const q = Math.max(1, Math.min(Math.floor(qty) || 1, max));
  return cart.map((l, j) => (j === index ? { ...l, quantity: q } : l));
}

export const cartTotal = (cart: readonly CartLine[]) =>
  Math.round(cart.reduce((a, l) => a + l.quantity * l.unitPrice, 0) * 100) / 100;

/**
 * What the till will charge: VAT on top at the business rate, rounded the way
 * Postgres bills the invoice (recalculate_invoice_totals), so the cash the
 * cashier asks for matches the invoice to the piastre.
 */
export function billOf(subtotal: number, vatRate: number) {
  const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const rate = Math.min(100, Math.max(0, Number(vatRate) || 0));
  const vat = r2(subtotal * rate / 100);
  return { subtotal: r2(subtotal), vatRate: rate, vat, total: r2(subtotal + vat) };
}

export const cartCount = (cart: readonly CartLine[]) => cart.reduce((a, l) => a + l.quantity, 0);

/** Change to hand back; null while the cash received does not cover the total. */
export function changeDue(total: number, tendered: number | null): number | null {
  if (tendered === null || !Number.isFinite(tendered) || tendered < total) return null;
  return Math.round((tendered - total) * 100) / 100;
}

// ── Held sales: a cashier parks a sale to serve the next person ────────────
// Kept on this device only (a till is one device); nothing is billed yet.

export interface HeldSale { id: string; at: string; lines: CartLine[]; customerId: string; customerName?: string | null; customerPhone?: string | null }

const key = (businessId: string) => `raqimo.pos.held.${businessId}`;

export function loadHeld(storage: Pick<Storage, "getItem">, businessId: string): HeldSale[] {
  try {
    const raw = JSON.parse(storage.getItem(key(businessId)) ?? "[]");
    return Array.isArray(raw) ? raw.filter((h) => h && Array.isArray(h.lines) && h.lines.length) : [];
  } catch {
    return [];
  }
}

export function saveHeld(storage: Pick<Storage, "setItem">, businessId: string, held: readonly HeldSale[]) {
  storage.setItem(key(businessId), JSON.stringify(held.slice(-20)));
}

// ── Returns and exchanges ────────────────────────────────────────────────────

/** A line of the original sale and how many the customer brings back. */
export interface ReturnPick { orderItemId: string; description: string; unitPrice: number; quantity: number; returned: number; take: number }

/** How many of a sold line can still come back. */
export const returnable = (l: Pick<ReturnPick, "quantity" | "returned">) => Math.max(0, Number(l.quantity) - Number(l.returned));

/** Clamp what the cashier picked to what can still come back. */
export const pickQty = (l: ReturnPick, take: number) => Math.min(returnable(l), Math.max(0, Math.floor(Number(take) || 0)));

/** Value of the picked lines with the sale's VAT — the server's figure is final. */
export const returnValue = (picks: readonly ReturnPick[], vatRate: number) =>
  billOf(picks.reduce((a, l) => a + l.take * l.unitPrice, 0), vatRate);

/** Exchange: the credit pays the new sale first; the rest is due, or given back. */
export function exchangeSplit(total: number, credit: number) {
  const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const applied = Math.min(total, credit);
  return { applied: r2(applied), due: r2(total - applied), back: r2(credit - applied) };
}

// ── Discount on the whole sale ───────────────────────────────────────────────

export type DiscountMode = "pct" | "amount";

/** The discount in money: a percentage or an amount, never below 0 or above the subtotal. */
export function discountAmount(subtotal: number, mode: DiscountMode, value: number): number {
  const v = Math.max(0, Number(value) || 0);
  const raw = mode === "pct" ? subtotal * Math.min(100, v) / 100 : v;
  return Math.round((Math.min(subtotal, raw) + Number.EPSILON) * 100) / 100;
}

/** The bill as the invoice will be: VAT on (subtotal - discount), rounded like Postgres. */
export function saleBill(subtotal: number, discount: number, vatRate: number) {
  const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const rate = Math.min(100, Math.max(0, Number(vatRate) || 0));
  const d = r2(Math.min(Math.max(0, discount), subtotal));
  const net = r2(subtotal - d);
  const vat = r2(net * rate / 100);
  return { subtotal: r2(subtotal), discount: d, net, vatRate: rate, vat, total: r2(net + vat) };
}
