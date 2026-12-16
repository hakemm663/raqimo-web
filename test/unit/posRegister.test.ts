import { describe, expect, it } from "vitest";
import {
  addToCart, billOf, cartBill, itemName, styleStock, tilesOf, variantLabels, cartTotal, changeDue, discountAmount, exchangeSplit, saleBill, findByCode, loadHeld, pickQty, returnable, returnValue, roomFor, saveHeld, setQuantity,
  type PosProduct,
} from "../../src/features/pos/register";
import { renderReceipt } from "../../src/features/pos/printReceipt";
import { vatPercent } from "../../src/lib/vat";

const tee: PosProduct = { id: "p1", name: "Cotton T-shirt", unit_price: 450, sku: "6221234567890", track_stock: true, stock_qty: 2 };
const polo: PosProduct = { id: "p2", name: "Polo shirt", unit_price: 620, sku: "ELB-M-PL02", track_stock: true, stock_qty: 0, allow_negative_stock: true };
const svc: PosProduct = { id: "p3", name: "Gift wrapping", unit_price: 25 };
const all = [tee, polo, svc];

describe("POS register", () => {
  it("finds a product by its exact barcode, or by the only partial match", () => {
    expect(findByCode(all, " 6221234567890 ")?.id).toBe("p1");
    expect(findByCode(all, "elb-m-pl02")?.id).toBe("p2");
    expect(findByCode(all, "gift")?.id).toBe("p3");
    expect(findByCode(all, "shirt")).toBeNull(); // two matches: ask the cashier to be precise
    expect(findByCode(all, "")).toBeNull();
  });

  it("never sells more than the shelf holds, unless the product allows it", () => {
    let cart = addToCart([], tee).cart;
    cart = addToCart(cart, tee).cart;
    expect(cart).toEqual([{ productId: "p1", description: "Cotton T-shirt", quantity: 2, unitPrice: 450, sku: "6221234567890" }]);
    expect(addToCart(cart, tee).added).toBe(false);
    expect(roomFor(tee, cart)).toBe(0);
    expect(addToCart(cart, polo).added).toBe(true);
    expect(roomFor(svc, cart)).toBe(Infinity);
  });

  it("clamps typed quantities between 1 and what is in stock", () => {
    const cart = addToCart([], tee).cart;
    expect(setQuantity(cart, 0, 9, all)[0].quantity).toBe(2);
    expect(setQuantity(cart, 0, 0, all)[0].quantity).toBe(1);
    expect(setQuantity(cart, 0, Number("abc"), all)[0].quantity).toBe(1);
  });

  it("works out the total and the change", () => {
    const cart = [{ description: "A", quantity: 3, unitPrice: 19.99 }, { description: "B", quantity: 1, unitPrice: 0.04 }];
    expect(cartTotal(cart)).toBe(60.01);
    expect(changeDue(900, 1000)).toBe(100);
    expect(changeDue(900, 900)).toBe(0);
    expect(changeDue(900, 500)).toBeNull();
    expect(changeDue(900, null)).toBeNull();
  });

  it("bills VAT on top like the invoice does", () => {
    expect(billOf(962, 14)).toEqual({ subtotal: 962, vatRate: 14, vat: 134.68, total: 1096.68 });
    expect(billOf(450, 0)).toEqual({ subtotal: 450, vatRate: 0, vat: 0, total: 450 });
    expect(billOf(0.05, 14).vat).toBe(0.01);
    expect(billOf(100, 250).vatRate).toBe(100);
  });

  it("keeps held sales per business and ignores broken storage", () => {
    const store = new Map<string, string>();
    const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    saveHeld(s, "b1", [{ id: "h1", at: "2026-12-16T10:00:00Z", lines: [{ description: "A", quantity: 1, unitPrice: 5 }], customerId: "" }]);
    expect(loadHeld(s, "b1")).toHaveLength(1);
    expect(loadHeld(s, "b2")).toEqual([]);
    store.set("raqimo.pos.held.b3", "{not json");
    expect(loadHeld(s, "b3")).toEqual([]);
  });
});

describe("receipt", () => {
  it("writes every value as text, right-to-left in Arabic", () => {
    const doc = document.implementation.createHTMLDocument("r");
    renderReceipt(doc, {
      rtl: true, title: "إيصال بيع", business: "<b>Shop</b>", meta: ["رقم ORD-1", ""],
      lines: [{ name: "تيشيرت", qty: "×2", amount: "EGP 900" }],
      rows: [{ label: "الإجمالي", value: "EGP 900", strong: true }], footer: ["شكرًا"],
    });
    expect(doc.documentElement.dir).toBe("rtl");
    expect(doc.querySelector("h1")?.textContent).toBe("<b>Shop</b>");
    expect(doc.querySelector("h1 b")).toBeNull();
    expect(doc.querySelectorAll("tr")).toHaveLength(1);
    expect(doc.querySelectorAll(".m")).toHaveLength(1);
    expect(doc.querySelector(".row.s")?.textContent).toContain("EGP 900");
  });
});

describe("returns and exchanges", () => {
  const line = { orderItemId: "i1", description: "Cotton T-shirt", unitPrice: 450, quantity: 3, returned: 1, take: 0 };
  it("only lets back what was sold and not returned yet", () => {
    expect(returnable(line)).toBe(2);
    expect(pickQty(line, 5)).toBe(2);
    expect(pickQty(line, -1)).toBe(0);
    expect(pickQty(line, 1.7)).toBe(1);
  });
  it("values the return with the sale's VAT", () => {
    expect(returnValue([{ ...line, take: 2 }], 14)).toEqual({ subtotal: 900, vatRate: 14, vat: 126, total: 1026, vatMixed: false });
  });
  it("spends the credit first, then asks for the rest or gives the difference back", () => {
    expect(exchangeSplit(600, 513)).toEqual({ applied: 513, due: 87, back: 0 });
    expect(exchangeSplit(400, 513)).toEqual({ applied: 400, due: 0, back: 113 });
    expect(exchangeSplit(513, 513)).toEqual({ applied: 513, due: 0, back: 0 });
  });
});

describe("sale discount", () => {
  it("takes a percentage or an amount, capped at the subtotal", () => {
    expect(discountAmount(900, "pct", 10)).toBe(90);
    expect(discountAmount(900, "pct", 150)).toBe(900);
    expect(discountAmount(900, "amount", 1000)).toBe(900);
    expect(discountAmount(900, "amount", -5)).toBe(0);
  });
  it("charges VAT after the discount, like the invoice", () => {
    expect(saleBill(900, 90, 14)).toEqual({ subtotal: 900, discount: 90, net: 810, vatRate: 14, vat: 113.4, total: 923.4 });
    expect(saleBill(962, 0, 14).total).toBe(1096.68);
  });
});

describe("sizes and colours", () => {
  const style: PosProduct = { id: "s1", name: "Linen shirt", unit_price: 600 };
  const m: PosProduct = { id: "v1", name: "Linen shirt", unit_price: 600, parent_id: "s1", variant_label: "M · Black", track_stock: true, stock_qty: 3, sku: "LS-M-BK" };
  const l: PosProduct = { id: "v2", name: "Linen shirt", unit_price: 650, parent_id: "s1", variant_label: "L · Black", track_stock: true, stock_qty: 0 };
  const orphan: PosProduct = { id: "v9", name: "Old style", unit_price: 100, parent_id: "gone", variant_label: "S" };

  it("shows one tile per style and keeps plain products and orphans as their own tiles", () => {
    const tiles = tilesOf([style, m, l, tee, orphan]);
    expect(tiles.map((x) => (x.kind === "style" ? `style:${x.style.id}:${x.variants.length}` : x.product.id))).toEqual(["style:s1:2", "p1", "v9"]);
    expect(styleStock([m, l])).toBe(3);
  });
  it("names the line with its size and colour, and scanning a size's barcode adds that size", () => {
    expect(itemName(m)).toBe("Linen shirt · M · Black");
    expect(findByCode([style, m, l], "ls-m-bk")?.id).toBe("v1");
    expect(addToCart([], m).cart[0].description).toBe("Linen shirt · M · Black");
  });
  it("builds the size × colour grid", () => {
    expect(variantLabels("S, M", "Black، White")).toEqual(["S · Black", "S · White", "M · Black", "M · White"]);
    expect(variantLabels("S, M, M", "")).toEqual(["S", "M"]);
    expect(variantLabels("", "Red")).toEqual(["Red"]);
  });
});

describe("VAT per item", () => {
  const med = { id: "m", name: "Panadol", unit_price: 100, vat_rate: 0 };
  const cream = { id: "c", name: "Cream", unit_price: 100 };
  it("a 0% medicine next to a 14% cream: VAT only on the cream", () => {
    let cart = addToCart([], med).cart;
    cart = addToCart(cart, cream).cart;
    const b = cartBill(cart, 0, 14);
    expect(b).toMatchObject({ subtotal: 200, vat: 14, total: 214, vatMixed: true });
  });
  it("spreads a discount over the lines like the invoice", () => {
    const cart = addToCart(addToCart([], med).cart, cream).cart;
    // 20 off 200 → each line keeps 90%: VAT = 100 × 14% × 0.9.
    expect(cartBill(cart, 20, 14)).toMatchObject({ net: 180, vat: 12.6, total: 192.6 });
  });
  it("a product at the business rate is not a mixed bill", () => {
    const cart = addToCart([], { ...cream, vat_rate: 14 }).cart;
    expect(cartBill(cart, 0, 14)).toMatchObject({ vat: 14, vatMixed: false });
    expect(cartBill(cart, 0, 14)).toMatchObject(saleBill(100, 0, 14));
  });
  it("returns refund each line's own VAT", () => {
    const picks = [
      { orderItemId: "1", description: "Panadol", unitPrice: 100, quantity: 1, returned: 0, take: 1, vatRate: 0 },
      { orderItemId: "2", description: "Cream", unitPrice: 100, quantity: 1, returned: 0, take: 1, vatRate: 14 },
    ];
    expect(returnValue(picks.slice(0, 1), 14)).toMatchObject({ vat: 0, total: 100, vatMixed: true });
    expect(returnValue(picks, 14)).toMatchObject({ vat: 14, total: 214 });
    expect(returnValue(picks.slice(1), 14)).toMatchObject({ vat: 14, vatMixed: false });
  });
  it("prints no single % on a mixed invoice", () => {
    expect(vatPercent(200, 0, 14, 14)).toBeNull();
    expect(vatPercent(200, 20, 14, 25.2)).toBe(14);
    expect(vatPercent(100, 0, 0, 0)).toBe(0);
  });
});
