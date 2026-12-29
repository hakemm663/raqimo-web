import React, { useMemo, useState } from "react";
import { CalendarDays, Check, Copy, ExternalLink, Phone, Package, ReceiptText, Search, Send, ShoppingCart } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { ProductThumb } from "../../features/catalog/ProductThumb";
import type { PosProduct } from "../../features/pos/register";
import { useCrm } from "../crm/shared";
import { btnGhost, btnPrimary, Empty, ErrorBox, input, Loading, Modal, useLoad } from "../hr/ui";
import { BrandIcon } from "./brands";
import { AboutProduct, Appointment, cartToOrder, ChatCard, maxProducts, nativeInbox } from "./chatCards";
import { Conversation, ok, socialApi } from "./socialApi";

const price = (n: number, currency: string, isAr: boolean) =>
  `${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} ${isAr && currency === "EGP" ? "جنيه" : currency}`;

export const ORDER_WORD: Record<string, [string, string]> = {
  draft: ["To check", "للمراجعة"], confirmed: ["Confirmed", "مؤكد"], fulfilling: ["Being prepared", "بيتجهز"], ready: ["Ready", "جاهز"], dispatched: ["On its way", "في الطريق"], delivered: ["Delivered", "اتسلم"],
};

/** The product a customer is asking about, above their words. */
export const AboutLine: React.FC<{ a: AboutProduct }> = ({ a }) => {
  const { isAr } = useCrm();
  return (
    <div className="mb-1.5 flex items-center gap-2 rounded-xl border border-border bg-card p-1.5 text-card-foreground">
      <ProductThumb name={a.name} image={a.image} className="size-10" />
      <span className="min-w-0 text-xs"><b className="block truncate" dir="auto">{a.name}</b>{a.price != null && <span className="text-muted-foreground">{price(a.price, a.currency, isAr)}</span>}</span>
    </div>
  );
};

/** Products, a cart or an order as the customer sees it in the app. */
export const CardView: React.FC<{ card: ChatCard; onMakeOrder?: () => void; making?: boolean }> = ({ card: c, onMakeOrder, making }) => {
  const { t, isAr } = useCrm();
  if (c.card === "products") return (
    <div className="min-w-0 max-w-full space-y-1.5">
      {c.text && <p className="whitespace-pre-wrap" dir="auto">{c.text}</p>}
      <ul className="flex max-w-full snap-x gap-2 overflow-x-auto pb-1" tabIndex={c.items.length > 2 ? 0 : undefined} aria-label={t("Products", "المنتجات")}>
        {c.items.map((p, i) => (
          <li key={p.productId ?? i} className="w-36 shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
            <ProductThumb name={p.name} image={p.image} className="h-28 w-full rounded-none" />
            <div className="space-y-0.5 p-2 text-xs"><b className="line-clamp-2" dir="auto">{p.name}</b>{p.price != null && <p className="text-muted-foreground">{price(p.price, c.currency, isAr)}</p>}</div>
          </li>
        ))}
      </ul>
    </div>
  );
  const cart = c.card === "cart";
  return (
    <div className="w-72 max-w-full space-y-2 rounded-xl border border-border bg-card p-3 text-xs text-card-foreground">
      <p className="flex items-center gap-1.5 font-bold">
        {cart ? <ShoppingCart className="size-4 shrink-0" aria-hidden="true" /> : <ReceiptText className="size-4 shrink-0" aria-hidden="true" />}
        <span className="min-w-0 flex-1 truncate">{cart ? t("Cart from WhatsApp", "سلة من واتساب") : c.number}</span>
        {!cart && <span className="font-normal text-muted-foreground">{t(...(ORDER_WORD[c.status] ?? ORDER_WORD.draft))}</span>}
      </p>
      <ul className="space-y-1.5">
        {c.lines.map((l, i) => (
          <li key={i} className="flex items-center gap-2">
            <ProductThumb name={l.name} image={l.image} className="size-8" />
            <span className="min-w-0 flex-1 truncate" dir="auto">{l.qty} × {l.name}</span>
            {l.price != null && <span className="shrink-0 tabular-nums">{price(Math.round(l.price * l.qty * 100) / 100, c.currency, isAr)}</span>}
          </li>
        ))}
      </ul>
      {c.total != null && <p className="flex justify-between border-t border-border pt-2 font-bold"><span>{t("Total", "الإجمالي")}</span><span className="tabular-nums">{price(c.total, c.currency, isAr)}</span></p>}
      {cart && c.note && <p className="text-muted-foreground" dir="auto">{c.note}</p>}
      {cart && c.lines.some((l) => l.current != null && l.price != null && l.current !== l.price) && <p className="text-muted-foreground">{t("Your price has changed since. The order uses today's price.", "السعر اتغير بعدها. الطلب هيتعمل بسعر النهارده.")}</p>}
      {onMakeOrder && cart && <button className={`${btnPrimary} min-h-11 w-full`} disabled={making} onClick={onMakeOrder}><Check className="size-3.5" />{making ? t("Making it…", "جارٍ الإنشاء…") : t("Make it an order", "حوّلها لطلب")}</button>}
      {!cart && c.url && <a href={c.url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border font-bold">{t("Invoice", "الفاتورة")}<ExternalLink className="size-3" /></a>}
    </div>
  );
};

const APPOINTMENT: Record<Appointment["status"], [string, string]> = {
  requested: ["Appointment request", "طلب موعد"], confirmed: ["Appointment confirmed", "تم تأكيد الموعد"], declined: ["Appointment declined", "تم رفض الموعد"], cancelled: ["Appointment cancelled", "تم إلغاء الموعد"],
};
const cardBox = "w-72 max-w-full space-y-2 rounded-xl border border-border bg-card p-3 text-xs text-card-foreground";
const cardLink = "flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border font-bold hover:bg-muted";

export const AppointmentCard: React.FC<{ a: Appointment; platform: string }> = ({ a, platform }) => {
  const { t, isAr } = useCrm(); const locale = isAr ? "ar-EG" : "en-GB";
  const at = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(locale, { timeZone: a.timezone, ...o });
  const clock = { hour: "numeric", minute: "2-digit", hour12: true } as const;
  return (
    <div className={cardBox}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"><CalendarDays className="size-5" aria-hidden="true" /></span>
        <p className="min-w-0"><b className="block">{t(...APPOINTMENT[a.status])}</b>
          <span className="block text-muted-foreground">{at(a.start, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
          <span className="block text-muted-foreground">{at(a.start, clock)}{a.end ? ` - ${at(a.end, clock)}` : ""}</span></p>
      </div>
      {a.status === "requested" && <a className={cardLink} href={nativeInbox(platform)} target="_blank" rel="noreferrer">{t("Confirm it in Messenger", "أكده من ماسنجر")}<ExternalLink className="size-3" /></a>}
    </div>
  );
};

/** Instagram tells other apps that a card arrived, never what is in it. */
export const HiddenCard: React.FC<{ platform: string; mine: boolean }> = ({ platform, mine }) => {
  const { t } = useCrm(); const ig = platform === "instagram"; const app = ig ? t("Instagram", "إنستجرام") : t("Messenger", "ماسنجر");
  return (
    <div className={cardBox}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white shadow-sm"><BrandIcon brand={ig ? "instagram" : "messenger"} size={20} /></span>
        <p className="min-w-0"><b className="block">{mine ? t(`You sent a card in ${app}`, `بعت كارت من ${app}`) : t(`A card from ${app}`, `كارت من ${app}`)}</b>
          <span className="block text-muted-foreground">{t(`Like an appointment. ${app} does not share what is in it.`, `زي موعد. ${app} مش بيشارك محتواه.`)}</span></p>
      </div>
      <a className={cardLink} href={nativeInbox(platform)} target="_blank" rel="noreferrer">{t(`Open in ${app}`, `افتح ${app}`)}<ExternalLink className="size-3" /></a>
    </div>
  );
};

/** Under a phone number, like Instagram does: write on WhatsApp or call. */
export const PhoneActions: React.FC<{ phone: string }> = ({ phone }) => {
  const { t } = useCrm();
  return (
    <div className="mt-2 grid w-56 max-w-full gap-1.5 text-xs">
      <a className={`${cardLink} bg-card text-card-foreground`} href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"><BrandIcon brand="whatsapp" size={14} />{t("WhatsApp message", "رسالة واتساب")}</a>
      <a className={`${cardLink} bg-card text-card-foreground`} href={`tel:+${phone}`}><Phone className="size-3.5" />{t("Call", "اتصال")}</a>
    </div>
  );
};

/** Meta blocks Raqimo for this customer: copy the reply and answer in Meta's own inbox. It then shows here by itself. */
export const AnswerThere: React.FC<{ platform: string; text: string }> = ({ platform, text }) => {
  const { t, pushToast } = useCrm(); const ig = platform === "instagram"; const app = ig ? t("Instagram", "إنستجرام") : t("Messenger", "ماسنجر");
  return (
    <div className="space-y-1.5 text-start text-xs">
      <p className="text-foreground/80">{t(`Your account is fine. Meta has not approved Raqimo's messaging yet, so answer this customer in ${app} for now.`, `حسابك سليم. Meta لسه موافقتش على الرسائل في رقيمو، فرد على العميل ده من ${app} دلوقتي.`)}</p>
      <a className={`${btnPrimary} min-h-11`} href={nativeInbox(platform)} target="_blank" rel="noreferrer"
        onClick={() => { navigator.clipboard?.writeText(text).then(() => pushToast(t("Reply copied. Paste it there.", "تم نسخ الرد. الصقه هناك."), "success"), () => pushToast(t("Could not copy. Copy the reply yourself.", "تعذر النسخ. انسخ الرد بنفسك."), "warning")); }}>
        <Copy className="size-3.5" />{t(`Copy reply and open ${app}`, `انسخ الرد وافتح ${app}`)}</a>
    </div>
  );
};

/** One order per cart, however many times the button is pressed. It starts as "to check": stock does not move yet. */
export const orderFromCart = (messageId: string, c: Conversation, card: Extract<ChatCard, { card: "cart" }>) =>
  ok(apiRequest<{ id: string; order_number: string }>("/commerce/orders", { method: "POST", body: JSON.stringify({ customerId: c.customer?.id ?? null, channel: c.platform === "whatsapp" ? "whatsapp" : "social", status: "draft", currency: card.currency, clientKey: `cart:${messageId}`, ...(card.note ? { notes: card.note } : {}), items: cartToOrder(card.lines) }) }));

type Item = PosProduct & { is_active?: boolean; name_ar?: string | null };
const load = async () => {
  const all: Item[] = [];
  for (let offset = 0; offset < 2000; offset += 500) {
    const page = await ok(apiRequest<Item[]>(`/products?limit=500&offset=${offset}`));
    all.push(...page);
    if (page.length < 500) break;
  }
  return all.filter((p) => p.is_active !== false);
};

/** Choose products and send them as cards. */
export const ProductPicker: React.FC<{ conv: Conversation; text: string; onClose: () => void; onSent: () => void }> = ({ conv, text, onClose, onSent }) => {
  const { t, isAr, fail, money } = useCrm();
  const list = useLoad(load, []);
  const [q, setQ] = useState(""); const [ids, setIds] = useState<string[]>([]); const [note, setNote] = useState(text); const [busy, setBusy] = useState(false);
  const key = useMemo(() => crypto.randomUUID(), [ids.join(), note]); // eslint-disable-line react-hooks/exhaustive-deps
  const catalog = !!conv.channel?.catalog_id; const max = maxProducts(conv.platform, catalog);
  const shown = useMemo(() => { const w = q.trim().toLowerCase(); return (list.data ?? []).filter((p) => !w || `${p.name} ${p.name_ar ?? ""} ${p.sku ?? ""} ${p.variant_label ?? ""}`.toLowerCase().includes(w)).slice(0, 60); }, [list.data, q]);
  const send = async () => {
    setBusy(true);
    try { await socialApi.sendProducts(conv.id, { productIds: ids, text: note.trim() || undefined, clientKey: key }); onSent(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("Send products", "إرسال منتجات")} onClose={onClose} wide>
      <p className="text-xs text-white/65">{conv.platform === "whatsapp"
        ? catalog ? t("They go as WhatsApp products: the customer opens one, adds it to the cart and sends you the order.", "بتوصل كمنتجات واتساب: العميل بيفتح المنتج ويضيفه للسلة ويبعتلك الطلب.")
          : t("Each one goes as a picture with its price and two buttons: \"I want this\" and \"I have a question\".", "كل منتج بيوصل بصورته وسعره وزرارين: «عايز أطلبه» و«عندي سؤال».")
        : t("They go as cards side by side, each with its price and two buttons.", "بتوصل كروت جنب بعض، كل كارت بسعره وزرارين.")}</p>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : !list.data ? <Loading /> : list.data.length === 0 ? (
        <Empty icon={<Package className="size-5" />} title={t("No products yet", "لا توجد منتجات بعد")} hint={t("Add your products first, then send them from any chat.", "أضف منتجاتك الأول، وبعدها ابعتها من أي محادثة.")} action={<a className={`${btnPrimary} min-h-11`} href="/app/products">{t("Open products", "افتح المنتجات")}</a>} />
      ) : (<>
        <label className="relative block"><Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-white/40" /><input className={`${input} min-h-11 ps-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search products", "ابحث في المنتجات")} aria-label={t("Search products", "ابحث في المنتجات")} /></label>
        <ul className="grid max-h-[45vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {shown.map((p) => { const at = ids.indexOf(p.id); const on = at >= 0; return (
            <li key={p.id}><button type="button" aria-pressed={on} disabled={!on && ids.length >= max} onClick={() => setIds(on ? ids.filter((x) => x !== p.id) : [...ids, p.id])}
              className={`relative w-full overflow-hidden rounded-2xl border text-start cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-cyan-500 ring-2 ring-cyan-500/40" : "border-white/10"} rq-inset`}>
              <ProductThumb name={p.name} image={p.image_url} className="h-24 w-full rounded-none" />
              {on && <span className="absolute end-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-brand-gradient text-[11px] font-black text-white">{at + 1}</span>}
              <span className="block space-y-0.5 p-2 text-xs"><b className="line-clamp-2 text-white" dir="auto">{(isAr && p.name_ar) || p.name}{p.variant_label ? ` · ${p.variant_label}` : ""}</b><span className="block text-white/60">{Number(p.unit_price) > 0 ? money(Number(p.unit_price)) : t("No price", "بلا سعر")}</span></span>
            </button></li>); })}
          {shown.length === 0 && <li className="col-span-full py-6 text-center text-xs text-white/60">{t("Nothing matches.", "لا توجد نتائج.")}</li>}
        </ul>
        <input className={`${input} min-h-11`} dir="auto" maxLength={700} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("A line above them (optional)", "جملة فوقهم (اختياري)")} aria-label={t("A line above them (optional)", "جملة فوقهم (اختياري)")} />
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-white/60" role="status">{t(`${ids.length} of ${max}`, `${ids.length} من ${max}`)}</p>
          <button className={`${btnPrimary} min-h-11`} disabled={busy || !ids.length} onClick={() => void send()}><Send className="size-3.5 rtl:-scale-x-100" />{busy ? t("Sending…", "جارٍ الإرسال…") : t("Send", "إرسال")}</button>
        </div>
      </>)}
    </Modal>
  );
};

/** Send one of this customer's orders: lines, total, where it is now, and the invoice. */
export const OrderPicker: React.FC<{ conv: Conversation; onClose: () => void; onSent: () => void }> = ({ conv, onClose, onSent }) => {
  const { t, isAr, fail } = useCrm();
  const list = useLoad(() => socialApi.chatOrders(conv.id), [conv.id]);
  const [busy, setBusy] = useState<string | null>(null);
  const [keys] = useState(() => new Map<string, string>());
  const send = async (id: string) => {
    if (!keys.has(id)) keys.set(id, crypto.randomUUID());
    setBusy(id);
    try { await socialApi.sendOrder(conv.id, { orderId: id, clientKey: keys.get(id) }); onSent(); } catch (e) { keys.delete(id); fail(e); } finally { setBusy(null); }
  };
  return (
    <Modal title={t("Send an order", "إرسال طلب")} onClose={onClose}>
      <p className="text-xs text-white/65">{t("The customer gets the items, the total, where the order is now, and a button to the invoice when there is one.", "العميل بيوصله الأصناف والإجمالي وحالة الطلب، وزرار الفاتورة لو موجودة.")}</p>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : !list.data ? <Loading /> : list.data.length === 0 ? (
        <Empty icon={<ReceiptText className="size-5" />} title={t("No orders for this customer", "لا توجد طلبات لهذا العميل")} hint={t("Make an order for them first. It then shows here.", "اعمل له طلب الأول وهيظهر هنا.")} />
      ) : (
        <ul className="space-y-2">{list.data.map((o) => (
          <li key={o.id} className="flex items-center gap-3 rounded-2xl border border-white/5 p-3 rq-inset">
            <span className="min-w-0 flex-1 text-xs"><b className="block truncate text-white">{o.order_number}</b><span className="text-white/60">{t(...(ORDER_WORD[o.status] ?? ORDER_WORD.draft))} · {price(Number(o.total), o.currency_code, isAr)}</span></span>
            <button className={`${btnGhost} min-h-11`} disabled={busy !== null} onClick={() => void send(o.id)}><Send className="size-3.5 rtl:-scale-x-100" />{busy === o.id ? t("Sending…", "جارٍ الإرسال…") : t("Send", "إرسال")}</button>
          </li>))}
        </ul>
      )}
    </Modal>
  );
};
