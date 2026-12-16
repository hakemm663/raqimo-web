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
  /** A size/colour points to its style and says what it is ("M · Blue"). */
  parent_id?: string | null;
  variant_label?: string | null;
  /** Photo (stored or linked); without one the till draws a picture from the name. */
  image_url?: string | null;
  /** Till filter chip ("Shirts", "Vitamins"). */
  collection?: string | null;
  /** Prescription-only medicine. */
  rx_only?: boolean;
  /** Earliest expiry that still has stock (pharmacy batches). */
  next_expiry?: string | null;
  /** Its own VAT % (0 for an exempt medicine); null → the business rate. */
  vat_rate?: number | null;
}

/** What the receipt and invoice call it: "Linen shirt · M · Blue". */
export const itemName = (p: Pick<PosProduct, "name" | "variant_label">) => (p.variant_label ? `${p.name} · ${p.variant_label}` : p.name);

export interface CartLine {
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  sku?: string | null;
  /** The product's own VAT % when it has one. */
  vatRate?: number | null;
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
  return { cart: [...cart, { productId: p.id, description: itemName(p), quantity: qty, unitPrice: Number(p.unit_price), sku: p.sku ?? null, ...(p.vat_rate == null ? {} : { vatRate: Number(p.vat_rate) }) }], added: true };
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
export interface ReturnPick { orderItemId: string; description: string; unitPrice: number; quantity: number; returned: number; take: number; vatRate?: number }

/** How many of a sold line can still come back. */
export const returnable = (l: Pick<ReturnPick, "quantity" | "returned">) => Math.max(0, Number(l.quantity) - Number(l.returned));

/** Clamp what the cashier picked to what can still come back. */
export const pickQty = (l: ReturnPick, take: number) => Math.min(returnable(l), Math.max(0, Math.floor(Number(take) || 0)));

/** Value of the picked lines with each line's VAT — the server's figure is final. */
export function returnValue(picks: readonly ReturnPick[], vatRate: number) {
  const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const base = picks.reduce((a, l) => a + l.take * l.unitPrice, 0);
  if (!picks.some((l) => l.vatRate != null && l.vatRate !== vatRate)) return { ...billOf(base, vatRate), vatMixed: false };
  const vat = r2(picks.reduce((a, l) => a + l.take * l.unitPrice * (l.vatRate ?? vatRate), 0) / 100);
  return { subtotal: r2(base), vatRate, vat, total: r2(base + vat), vatMixed: true };
}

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

/**
 * The bill for a cart as Postgres will make it (order_checkout + recalc_invoice):
 * a line whose product has its own VAT rate (e.g. a 0% medicine) keeps it;
 * the rest use the business rate. When rates mix, VAT is each line's VAT with
 * the discount spread over lines by value.
 */
export function cartBill(cart: readonly CartLine[], discount: number, businessRate: number) {
  const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const clamp = (n: number) => Math.min(100, Math.max(0, Number(n) || 0));
  const def = clamp(businessRate);
  const lines = cart.map((l) => ({ amount: r2(l.quantity * l.unitPrice), rate: l.vatRate != null && clamp(l.vatRate) !== def ? clamp(l.vatRate) : null }));
  const mixed = lines.some((l) => l.rate != null);
  if (!mixed) return { ...saleBill(lines.reduce((a, l) => a + l.amount, 0), discount, def), vatMixed: false };
  const subtotal = r2(lines.reduce((a, l) => a + l.amount, 0));
  const d = r2(Math.min(Math.max(0, discount), subtotal));
  const net = r2(subtotal - d);
  const weighted = lines.reduce((a, l) => a + l.amount * (l.rate ?? def), 0);
  const vat = subtotal > 0 ? r2(weighted / 100 * net / subtotal) : 0;
  return { subtotal, discount: d, net, vatRate: def, vat, total: r2(net + vat), vatMixed: true };
}

// ── Styles with sizes/colours ────────────────────────────────────────────────

export type Tile = { kind: "single"; product: PosProduct } | { kind: "style"; style: PosProduct; variants: PosProduct[] };

/**
 * The till's product grid: one tile per style (its sizes/colours chosen in a
 * second tap) and one per plain product. A variant whose style is not loaded
 * still sells on its own.
 */
export function tilesOf(products: readonly PosProduct[]): Tile[] {
  const byParent = new Map<string, PosProduct[]>();
  for (const p of products) if (p.parent_id) byParent.set(p.parent_id, [...(byParent.get(p.parent_id) ?? []), p]);
  const ids = new Set(products.map((p) => p.id));
  const tiles: Tile[] = [];
  for (const p of products) {
    if (p.parent_id && ids.has(p.parent_id)) continue;
    const kids = byParent.get(p.id);
    tiles.push(kids?.length ? { kind: "style", style: p, variants: kids } : { kind: "single", product: p });
  }
  return tiles;
}

/** Units on the shelf across a style's sizes (Infinity if any size is not counted). */
export const styleStock = (variants: readonly PosProduct[]) =>
  variants.reduce((a, v) => (!v.track_stock || v.allow_negative_stock ? Infinity : a + Math.max(0, Number(v.stock_qty ?? 0))), 0);

/** Sizes × colours → labels like "M · Black" (either list may be empty). */
export function variantLabels(sizes: string, colours: string): string[] {
  const split = (s: string) => [...new Set(s.split(/[,،\n]+/).map((x) => x.trim()).filter(Boolean))];
  const a = split(sizes), b = split(colours);
  if (!a.length) return b;
  if (!b.length) return a;
  return a.flatMap((x) => b.map((y) => `${x} · ${y}`));
}

/** The collections to offer as till chips, most-stocked first, then by name. */
export function collectionsOf(products: readonly PosProduct[]): string[] {
  const count = new Map<string, { label: string; n: number }>();
  for (const p of products) {
    const c = p.collection?.trim();
    if (!c) continue;
    const k = c.toLowerCase();
    const cur = count.get(k) ?? { label: c, n: 0 };
    cur.n++;
    count.set(k, cur);
  }
  return [...count.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).map((x) => x.label);
}

/** Search the till: name, barcode, size/colour or collection; and the collection chip, if one is picked. */
export function matches(p: PosProduct, query: string, collection: string | null): boolean {
  if (collection && (p.collection ?? "").trim().toLowerCase() !== collection.toLowerCase()) return false;
  const s = query.trim().toLowerCase();
  if (!s) return true;
  return [p.name, p.sku, p.variant_label, p.collection].some((x) => (x ?? "").toLowerCase().includes(s));
}

/** Prescription-only items in the cart, by name — the cashier confirms the prescription before charging. */
export function rxInCart(cart: readonly CartLine[], products: readonly PosProduct[]): string[] {
  const rx = new Map(products.filter((p) => p.rx_only).map((p) => [p.id, itemName(p)]));
  return [...new Set(cart.map((l) => (l.productId ? rx.get(l.productId) : undefined)).filter((n): n is string => !!n))];
}
