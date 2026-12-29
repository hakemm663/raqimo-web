import { describe, expect, it } from "vitest";
import { blockedByMeta, cartToOrder, isHiddenCard, isUnsent, isPhoneCard, phoneIn, readAppointment, maxProducts, readAbout, readCard, statusFile } from "../../src/os/social/chatCards";
import { previewText } from "../../src/os/social/chatKind";

const line = { productId: "p1", name: "Shirt", qty: 2, price: 100, image: null, current: 120 };
describe("chat cards", () => {
  it("reads only whole cards; anything else falls back to the text", () => {
    expect(readCard({ card: "cart", lines: [line], total: 200, currency: "EGP", note: null })?.card).toBe("cart");
    expect(readCard({ card: "products", items: [{ name: "Shirt" }] })?.card).toBe("products");
    for (const bad of [null, undefined, "x", [], {}, { card: "cart" }, { card: "order", lines: [] }, { card: "products", items: {} }]) expect(readCard(bad)).toBeNull();
    expect(readAbout({ about: { name: "Shirt" } })?.name).toBe("Shirt"); expect(readAbout({ about: "Shirt" })).toBeNull();
  });
  it("makes an order at today's price and keeps an unknown item by name", () => {
    expect(cartToOrder([line, { ...line, productId: null, name: "#ZZ", qty: 1, current: null, price: 50 }])).toEqual([
      { productId: "p1", description: "Shirt", quantity: 2, unitPrice: 120 }, { description: "#ZZ", quantity: 1, unitPrice: 50 }]);
  });
  it("allows five products on WhatsApp without a catalogue and ten elsewhere", () => {
    expect(maxProducts("whatsapp", false)).toBe(5); expect(maxProducts("whatsapp", true)).toBe(10); expect(maxProducts("instagram", false)).toBe(10);
  });
  it("names the file by what it is", () => { expect(statusFile("https://x/a", "video/mp4")).toBe("status.mp4"); expect(statusFile("https://x/a.png?x=1", "")).toBe("status.png"); });
  it("says order and products in the chat list", () => { expect(previewText("[order]", false)).toBe("Order"); expect(previewText("[product]", true)).toBe("منتجات"); });
});

describe("cards from Instagram and Messenger", () => {
  const at = "2026-12-28T22:48:45.000Z"; const row = (x: object) => ({ kind: "other", direction: "in", created_at: at, body: null, ...x });
  it("knows a hidden card, old or new, and never hides a WhatsApp message", () => {
    expect(isHiddenCard(row({}), "instagram")).toBe(true); expect(isHiddenCard(row({ kind: "text", body: "x", payload: { card: "unsupported" } }), "instagram")).toBe(true);
    expect(isHiddenCard(row({}), "whatsapp")).toBe(false); expect(isHiddenCard(row({ media_url: "https://x" }), "instagram")).toBe(false); expect(isHiddenCard(row({ kind: "text", body: "hi" }), "instagram")).toBe(false);
  });
  it("reads a phone number alone, in both digits, and nothing else", () => {
    expect(phoneIn("01012345678")).toBe("201012345678"); expect(phoneIn("٠١٠١٢٣٤٥٦٧٨")).toBe("201012345678"); expect(phoneIn("+20 101 234 5678")).toBe("201012345678"); expect(phoneIn("+966 50 123 4567")).toBe("966501234567");
    for (const no of [null, "", "call 01012345678", "1234567890123", "2026-12-29 10", "01912345678"]) expect(phoneIn(no)).toBeNull();
  });
  it("drops only the empty card that comes right after a phone number", () => {
    const phone = row({ kind: "text", body: "01012345678" });
    expect(isPhoneCard(row({}), phone, "instagram")).toBe(true);
    expect(isPhoneCard(row({ created_at: "2026-12-28T23:48:45.000Z" }), phone, "instagram")).toBe(false); expect(isPhoneCard(row({ direction: "out" }), phone, "instagram")).toBe(false); expect(isPhoneCard(row({}), row({ kind: "text", body: "hi" }), "instagram")).toBe(false); expect(isPhoneCard(row({}), undefined, "instagram")).toBe(false);
  });
  it("reads an appointment only with a real time, and knows Meta's block", () => {
    expect(readAppointment({ card: "appointment", start: at })?.start).toBe(at); expect(readAppointment({ card: "appointment", start: "soon" })).toBeNull();
    expect(blockedByMeta("Meta only lets this app message its admins until App Review approves messaging.")).toBe(true); expect(blockedByMeta(null)).toBe(false);
  });
});

it("an unsent message is named and keeps nothing", () => {
  expect(isUnsent({ payload: { card: "unsent" } })).toBe(true);
  expect(isUnsent({ payload: null })).toBe(false);
  expect(previewText("This message was unsent.\nx", false)).toBe("Message unsent");
});
