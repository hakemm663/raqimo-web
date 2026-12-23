import { SelectField } from "@/src/components/ui/select-field";
import React, { useEffect, useRef, useState } from "react";
import { Truck, Plus, Link2, Phone, Navigation, CheckCircle2, XCircle, PackageCheck } from "lucide-react";
import { PageHeader, GlassCard, Chips, StatusBadge, EmptyState } from "../../../components/v2/ui";
import { RaqimoMap, type MapPin, type MapCircle } from "../../../components/maps/RaqimoMap";
import { useApp } from "../../../context/AppContext";
import { osApi, Delivery } from "../../../lib/osApi";
import { Body, Field, Modal, ActionError, GhostButton, inputCls, label, STATUS_TONE, currentPosition, useAccess, useAction, useLang, useLoad, useTeam } from "../shared";

/**
 * Dispatch board for owners/staff, and the road view for couriers (their own
 * deliveries, one-tap progress, live GPS while a delivery is on the way).
 */
export const DeliveriesPage: React.FC = () => {
  const { t, isAr, time } = useLang();
  const { isDark } = useApp() as unknown as { isDark: boolean };
  const { ctx, role, canWrite } = useAccess();
  const myId = ctx?.me.userId ?? null;
  const shop = ctx?.business.geofence ?? null;
  const isCourier = role === "courier";
  const dispatcher = canWrite("deliveries") && !isCourier;
  const { team, nameOf } = useTeam();
  const [state, setState] = useState("active");
  const list = useLoad(() => osApi.deliveries.list({ state, courier: isCourier ? "me" : undefined }), [state, isCourier]);
  const [creating, setCreating] = useState(false);
  const [closing, setClosing] = useState<{ d: Delivery; ok: boolean } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const act = useAction();
  const rows = list.data ?? [];
  const couriers = team.filter((m) => m.role === "courier" || m.role === "staff" || m.role === "admin" || m.role === "owner");

  // Live GPS: while I carry a delivery (courier, or an owner delivering
  // themselves), ping every 20 s. The server turns pings into ETA + arrival.
  const onTheWay = rows.filter((d) => (d.status === "picked_up" || d.status === "in_transit") && (isCourier || (!!myId && d.courier_user_id === myId)));
  const pingIds = onTheWay.map((d) => d.id).join(",");
  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (!pingIds) return;
    const tick = async () => {
      const pos = await currentPosition(10_000);
      if (pos) for (const id of pingIds.split(",")) void osApi.deliveries.ping(id, pos.lat, pos.lng);
    };
    void tick();
    timer.current = window.setInterval(tick, 20_000);
    return () => { if (timer.current) window.clearInterval(timer.current); };
  }, [pingIds]);

  // Dispatch board: follow couriers live while anything is on the road.
  const moving = rows.some((d) => ["assigned", "picked_up", "in_transit"].includes(d.status));
  useEffect(() => {
    if (!moving) return;
    const id = window.setInterval(() => void list.reload(), 15_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving]);

  const progress = async (d: Delivery, status: "picked_up" | "in_transit") => {
    const pos = await currentPosition(5000);
    const r = await act.run(() => osApi.deliveries.progress(d.id, { status, ...(pos ?? {}) }));
    if (r.success) void list.reload();
  };
  const assign = async (d: Delivery, courierUserId: string) => { const r = await act.run(() => osApi.deliveries.assign(d.id, courierUserId || null)); if (r.success) void list.reload(); };
  const copy = async (d: Delivery) => { if (!d.tracking_url) return; await navigator.clipboard?.writeText(d.tracking_url); setCopied(d.id); setTimeout(() => setCopied(null), 1800); };

  const onRoad = (d: Delivery) => d.status === "picked_up" || d.status === "in_transit";
  const tripPins: MapPin[] = rows.flatMap((d) => {
    const out: MapPin[] = [];
    if (onRoad(d) && d.last_lat != null && d.last_lng != null) out.push({ id: `${d.id}-c`, kind: "courier", lat: d.last_lat, lng: d.last_lng, label: `${nameOf(d.courier_user_id) ?? t("Courier", "المندوب")}${d.eta_minutes != null ? ` · ${d.eta_minutes} ${t("min", "د")}` : ""}` });
    if (d.dest_lat != null && d.dest_lng != null && !["delivered", "cancelled"].includes(d.status)) out.push({ id: `${d.id}-d`, kind: "dest", lat: d.dest_lat, lng: d.dest_lng, label: d.recipient_name ?? undefined, tone: d.status === "failed" ? "late" : undefined });
    return out;
  });
  const pins: MapPin[] = tripPins.length && shop ? [{ id: "shop", kind: "shop", lat: shop.lat, lng: shop.lng, label: t("Shop", "المحل") }, ...tripPins] : tripPins;
  const circles: MapCircle[] = tripPins.length && shop ? [{ id: "shop-zone", lat: shop.lat, lng: shop.lng, radiusM: shop.radiusM, tone: "hub" }] : [];
  const lead = rows.find((d) => onRoad(d) && d.last_lat != null && d.dest_lat != null);
  const route = lead ? [...(shop ? [{ lat: shop.lat, lng: shop.lng }] : []), { lat: lead.last_lat!, lng: lead.last_lng! }, { lat: lead.dest_lat!, lng: lead.dest_lng! }] : [];

  return (
    <div className="space-y-6">
      <PageHeader breadcrumb={t("OPERATIONS", "العمليات")} title={isCourier ? t("My deliveries", "توصيلاتي") : t("Deliveries", "التوصيل")}
        subtitle={isCourier ? t("Your route for today. Your location is shared only while a delivery is on the way.", "مسارك اليوم. يُشارك موقعك فقط أثناء التوصيل.") : t("Dispatch, follow couriers live, and send customers a tracking link.", "وزّع الطلبات، وتابع المندوبين مباشرة، وأرسل للعميل رابط تتبع.")}
        icon={<Truck className="w-5 h-5" />}
        actions={dispatcher ? <button className="rqx-btn" onClick={() => setCreating(true)}><Plus className="w-4 h-4" />{t("New delivery", "توصيلة جديدة")}</button> : undefined} />
      {!!pins.length && <GlassCard className="!p-0 overflow-hidden"><RaqimoMap pins={pins} circles={circles} route={route} isAr={isAr} isDark={isDark} className="h-80" /></GlassCard>}
      <Chips value={state} onChange={setState} items={[{ id: "active", label: t("Active", "نشطة") }, { id: "done", label: t("Finished", "منتهية") }, { id: "all", label: t("All", "الكل") }]} />
      {!!onTheWay.length && <p className="rqx-sub text-xs flex items-center gap-1.5"><Navigation className="w-3.5 h-3.5" />{t("Sharing your live location with the customer.", "تتم مشاركة موقعك مع العميل.")}</p>}
      <ActionError error={act.error} />
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !rows.length}
        emptyNode={<EmptyState icon={<Truck className="w-6 h-6" />} title={isCourier ? t("No deliveries assigned", "لا توجد توصيلات مسندة") : t("No deliveries here", "لا توجد توصيلات")}
          body={isCourier ? t("You'll get a notification when one is assigned to you.", "سيصلك إشعار عند إسناد توصيلة لك.") : t("Dispatch an order to a courier — the customer gets a live tracking link.", "أرسل طلبًا مع مندوب — ويحصل العميل على رابط تتبع مباشر.")} />}>
        <ul className="grid lg:grid-cols-2 gap-3">
          {rows.map((d) => (
            <li key={d.id}>
              <GlassCard className="space-y-3 h-full">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold rqx-strong">{d.recipient_name ?? t("Customer", "العميل")}{d.order?.order_number ? <span className="rqx-sub font-normal"> · {d.order.order_number}</span> : null}</p>
                    <p className="rqx-sub text-sm">{[d.address, d.city].filter(Boolean).join(", ") || t("No address", "بدون عنوان")}</p>
                  </div>
                  <StatusBadge tone={STATUS_TONE[d.status] ?? "info"}>{label(isAr, d.status)}</StatusBadge>
                </div>
                <p className="rqx-sub text-xs">
                  {nameOf(d.courier_user_id) ? `${t("Courier", "المندوب")}: ${nameOf(d.courier_user_id)}` : t("No courier yet", "لم يُسند لمندوب")}
                  {d.last_seen_at ? ` · ${t("seen", "آخر ظهور")} ${time(d.last_seen_at)}` : ""}
                  {onRoad(d) && d.eta_minutes != null && !d.arrived_at ? ` · ${t("ETA", "الوصول خلال")} ${d.eta_minutes} ${t("min", "دقيقة")}` : ""}
                  {onRoad(d) && d.arrived_at ? ` · ${t("At the door", "عند العميل")}` : ""}
                  {d.dest_source === "customer" ? ` · ${t("customer pinned location", "العميل حدد موقعه")}` : ""}
                  {d.failure_reason ? ` · ${d.failure_reason}` : ""}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {d.recipient_phone && <a className="rqx-chip" href={`tel:${d.recipient_phone}`}><Phone className="w-3.5 h-3.5" />{t("Call", "اتصال")}</a>}
                  {(d.dest_lat != null || d.address) && <a className="rqx-chip" target="_blank" rel="noreferrer" href={d.dest_lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${d.dest_lat},${d.dest_lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([d.address, d.city].filter(Boolean).join(", "))}`}><Navigation className="w-3.5 h-3.5" />{t("Directions", "الاتجاهات")}</a>}
                  {!isCourier && d.tracking_url && <GhostButton onClick={() => copy(d)}><Link2 className="w-3.5 h-3.5" />{copied === d.id ? t("Copied", "تم النسخ") : t("Tracking link", "رابط التتبع")}</GhostButton>}
                  {dispatcher && ["pending", "assigned"].includes(d.status) && (
                    <SelectField aria-label={t("Courier", "المندوب")} className="rqx-chip" value={d.courier_user_id ?? ""} onChange={(e) => assign(d, e.target.value)}>
                      <option value="">{t("Assign courier…", "إسناد لمندوب…")}</option>
                      {couriers.map((m) => <option key={m.userId} value={m.userId}>{m.fullName || m.email}</option>)}
                    </SelectField>
                  )}
                  {(isCourier || dispatcher) && d.status === "assigned" && <button className="rqx-btn !py-1.5 !text-xs" disabled={act.busy} onClick={() => progress(d, "picked_up")}><PackageCheck className="w-3.5 h-3.5" />{t("Picked up", "تم الاستلام")}</button>}
                  {(isCourier || dispatcher) && d.status === "picked_up" && <button className="rqx-btn !py-1.5 !text-xs" disabled={act.busy} onClick={() => progress(d, "in_transit")}><Navigation className="w-3.5 h-3.5" />{t("On the way", "في الطريق")}</button>}
                  {(isCourier || dispatcher) && ["picked_up", "in_transit"].includes(d.status) && <>
                    <button className="rqx-btn !py-1.5 !text-xs" onClick={() => setClosing({ d, ok: true })}><CheckCircle2 className="w-3.5 h-3.5" />{t("Delivered", "تم التسليم")}</button>
                    <GhostButton onClick={() => setClosing({ d, ok: false })}><XCircle className="w-3.5 h-3.5" />{t("Couldn't deliver", "تعذّر التسليم")}</GhostButton>
                  </>}
                </div>
              </GlassCard>
            </li>
          ))}
        </ul>
      </Body>
      <CloseDeliveryModal state={closing} onClose={() => setClosing(null)} onDone={list.reload} />
      <NewDeliveryModal open={creating} onClose={() => setCreating(false)} onDone={list.reload} couriers={couriers} shop={shop} isDark={isDark} />
    </div>
  );
};

const CloseDeliveryModal: React.FC<{ state: { d: Delivery; ok: boolean } | null; onClose: () => void; onDone: () => void }> = ({ state, onClose, onDone }) => {
  const { t } = useLang();
  const [note, setNote] = useState("");
  const act = useAction();
  const save = async () => {
    if (!state) return;
    const pos = await currentPosition(5000);
    const r = await act.run(() => osApi.deliveries.progress(state.d.id, state.ok
      ? { status: "delivered", proofNote: note || undefined, ...(pos ?? {}) }
      : { status: "failed", failureReason: note, ...(pos ?? {}) }));
    if (r.success) { setNote(""); onClose(); onDone(); }
  };
  return (
    <Modal open={!!state} onClose={onClose} title={state?.ok ? t("Confirm delivery", "تأكيد التسليم") : t("Why couldn't it be delivered?", "لماذا تعذّر التسليم؟")} footer={<>
      <GhostButton onClick={onClose}>{t("Back", "رجوع")}</GhostButton>
      <button className="rqx-btn" disabled={act.busy || (!state?.ok && !note.trim())} onClick={save}>{state?.ok ? t("Mark delivered", "تأكيد التسليم") : t("Report", "إبلاغ")}</button>
    </>}>
      <Field label={state?.ok ? t("Proof (optional)", "إثبات (اختياري)") : t("Reason", "السبب")} hint={state?.ok ? t("Who received it, cash collected…", "من استلم، المبلغ المحصل…") : t("No answer, wrong address, refused…", "لا يرد، عنوان خاطئ، رفض الاستلام…")}>
        <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
      </Field>
      <ActionError error={act.error} />
    </Modal>
  );
};

const NewDeliveryModal: React.FC<{
  open: boolean; onClose: () => void; onDone: () => void;
  couriers: { userId: string; fullName: string | null; email: string | null }[];
  shop: { lat: number; lng: number; radiusM: number } | null; isDark: boolean;
}> = ({ open, onClose, onDone, couriers, shop, isDark }) => {
  const { t, money, isAr } = useLang();
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const orders = useLoad(() => (open ? osApi.commerce.orders({}) : Promise.resolve({ success: true, data: [] })), [open]);
  const [f, setF] = useState({ orderId: "", courierUserId: "", recipientName: "", recipientPhone: "", address: "", city: "" });
  const act = useAction();
  const save = async () => {
    const r = await act.run(() => osApi.deliveries.create({
      orderId: f.orderId || undefined, courierUserId: f.courierUserId || undefined, recipientName: f.recipientName || undefined,
      recipientPhone: f.recipientPhone || undefined, address: f.address || undefined, city: f.city || undefined,
      ...(pin ? { destLat: pin.lat, destLng: pin.lng } : {}),
    }));
    if (r.success) { setF({ orderId: "", courierUserId: "", recipientName: "", recipientPhone: "", address: "", city: "" }); setPin(null); onClose(); onDone(); }
  };
  const ready = (orders.data ?? []).filter((o) => ["confirmed", "fulfilling", "ready"].includes(o.status));
  return (
    <Modal open={open} onClose={onClose} title={t("New delivery", "توصيلة جديدة")} footer={<>
      <GhostButton onClick={onClose}>{t("Cancel", "إلغاء")}</GhostButton>
      <button className="rqx-btn" disabled={act.busy || (!f.orderId && !f.address.trim())} onClick={save}>{t("Dispatch", "إرسال")}</button>
    </>}>
      <Field label={t("Order", "الطلب")} hint={t("Recipient details fill in from the order's customer.", "تُملأ بيانات المستلم من عميل الطلب.")}>
        <SelectField className={inputCls} value={f.orderId} onChange={(e) => setF({ ...f, orderId: e.target.value })}>
          <option value="">{t("— No order (manual) —", "— بدون طلب —")}</option>
          {ready.map((o) => <option key={o.id} value={o.id}>{o.order_number} · {o.customer?.name ?? ""} · {money(o.total, o.currency_code)}</option>)}
        </SelectField>
      </Field>
      <Field label={t("Courier", "المندوب")}>
        <SelectField className={inputCls} value={f.courierUserId} onChange={(e) => setF({ ...f, courierUserId: e.target.value })}>
          <option value="">{t("Assign later", "لاحقًا")}</option>
          {couriers.map((m) => <option key={m.userId} value={m.userId}>{m.fullName || m.email}</option>)}
        </SelectField>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Recipient", "المستلم")}><input className={inputCls} value={f.recipientName} onChange={(e) => setF({ ...f, recipientName: e.target.value })} /></Field>
        <Field label={t("Phone", "الهاتف")}><input className={inputCls} inputMode="tel" value={f.recipientPhone} onChange={(e) => setF({ ...f, recipientPhone: e.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-[1fr_140px] gap-3">
        <Field label={t("Address", "العنوان")}><input className={inputCls} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label={t("City", "المدينة")}><input className={inputCls} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
      </div>
      <Field label={t("Drop-off pin (optional)", "موقع التسليم (اختياري)")} hint={pin
        ? t("Pinned — the ETA and arrival alert will use it. Tap again to move it.", "تم التحديد — يُستخدم لحساب وقت الوصول. اضغط مرة أخرى لتغييره.")
        : t("Tap the map where the customer is. They can also share it from the tracking link.", "اضغط على مكان العميل في الخريطة. ويمكنه أيضًا مشاركته من رابط التتبع.")}>
        <RaqimoMap
          pins={[...(shop ? [{ id: "shop", kind: "shop" as const, lat: shop.lat, lng: shop.lng, label: t("Shop", "المحل") }] : []), ...(pin ? [{ id: "pin", kind: "dest" as const, ...pin }] : [])]}
          isAr={isAr} isDark={isDark} className="h-48" onPick={setPin} />
      </Field>
      <ActionError error={act.error} />
    </Modal>
  );
};
