/** What a product, cart or order message carries. Written by the server when it was sent, so an old card never changes. */
export interface CardLine { productId: string | null; name: string; qty: number; price: number | null; image: string | null; current?: number | null }
export interface CardProduct { productId: string | null; name: string; description: string | null; price: number | null; image: string | null }
export type ChatCard =
  | { card: "products"; items: CardProduct[]; currency: string; text: string | null; form?: "catalog" | "cards" }
  | { card: "cart"; lines: CardLine[]; total: number | null; currency: string; note: string | null }
  | { card: "order"; orderId: string | null; number: string; status: string; lines: CardLine[]; total: number; currency: string; url: string | null };
export interface AboutProduct { productId: string; name: string; price: number | null; currency: string; image: string | null }

const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The card in a message, or null when it is missing or not whole (then the plain text is shown). */
export function readCard(payload: unknown): ChatCard | null {
  if (!obj(payload)) return null;
  if (payload.card === "products" && Array.isArray(payload.items) && payload.items.length) return payload as unknown as ChatCard;
  if ((payload.card === "cart" || payload.card === "order") && Array.isArray(payload.lines) && payload.lines.length) return payload as unknown as ChatCard;
  return null;
}
export function readAbout(payload: unknown): AboutProduct | null {
  return obj(payload) && obj(payload.about) && typeof payload.about.name === "string" ? (payload.about as unknown as AboutProduct) : null;
}

/** A customer's cart as the lines of a new order: our price today, never an old one from the catalogue. */
export const cartToOrder = (lines: CardLine[]) =>
  lines.map((l) => ({ ...(l.productId ? { productId: l.productId } : {}), description: l.name.slice(0, 300), quantity: l.qty, unitPrice: l.current ?? l.price ?? 0 }));

/** WhatsApp without a catalogue sends one message per product; everything else takes a row of ten. */
export const maxProducts = (platform: string, hasCatalog: boolean) => (platform === "whatsapp" && !hasCatalog ? 5 : 10);

/** A name for a file going to the phone's share sheet. */
export const statusFile = (url: string, type: string) => {
  const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/quicktime": "mov" } as Record<string, string>)[type] ?? (/\.([a-z0-9]{2,4})$/i.exec(url.split(/[?#]/)[0])?.[1] ?? "jpg");
  return `status.${ext}`;
};

export interface Appointment { card: "appointment"; status: "requested" | "confirmed" | "declined" | "cancelled"; start: string; end: string | null; timezone: string }
export function readAppointment(payload: unknown): Appointment | null {
  return obj(payload) && payload.card === "appointment" && !Number.isNaN(Date.parse(String(payload.start))) ? (payload as unknown as Appointment) : null;
}
type Row = { kind: string; direction: string; created_at: string; body: string | null; media_url?: string | null; payload?: unknown };
/** A card Instagram or Messenger keeps to itself. Messages saved before the server knew the word have kind "other". */
export const isHiddenCard = (m: Row, platform: string) =>
  platform !== "whatsapp" && ((obj(m.payload) && m.payload.card === "unsupported") || (m.kind === "other" && !m.body && !m.media_url));

/** Taken back by its sender: the server keeps no content. */
export const isUnsent = (m: { payload?: unknown }) => obj(m.payload) && m.payload.card === "unsent";

/** A message that is only a phone number, ready for wa.me and tel: (Egyptian numbers get +20), or null. */
export function phoneIn(body: string | null | undefined): string | null {
  const raw = (body ?? "").trim().replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  if (!/^\+?[\d\s()-]{10,20}$/.test(raw)) return null;
  const d = raw.replace(/\D/g, "");
  if (/^01[0125]\d{8}$/.test(d)) return `20${d.slice(1)}`;
  if (/^201[0125]\d{8}$/.test(d)) return d;
  return raw.startsWith("+") && d.length >= 10 && d.length <= 15 ? d : null;
}
/** Instagram adds its own card right under a phone number. Raqimo shows the number with buttons, so the empty card says nothing new. */
export const isPhoneCard = (m: Row, before: Row | undefined, platform: string) =>
  !!before && isHiddenCard(m, platform) && before.direction === m.direction && !!phoneIn(before.body) && Math.abs(Date.parse(m.created_at) - Date.parse(before.created_at)) <= 15_000;

/** Meta refuses Raqimo for this customer until its app review is done. The business can still answer in Meta's own inbox. */
export const blockedByMeta = (error: string | null | undefined) => /App Review/.test(error ?? "");
export const nativeInbox = (platform: string) => (platform === "instagram" ? "https://www.instagram.com/direct/inbox/" : "https://business.facebook.com/latest/inbox/messenger");
