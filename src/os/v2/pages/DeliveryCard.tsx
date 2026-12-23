import React from "react";
import { CheckCircle2, Clock, Link2, MapPin, Navigation, PackageCheck, Phone, XCircle } from "lucide-react";
import { SelectField } from "../../../components/ui/select-field";
import { Avatar } from "../../../components/v2/Avatar";
import { GlassCard, StatusBadge } from "../../../components/v2/ui";
import { arDigits } from "../../../utils/digits";
import type { Delivery } from "../../../lib/osApi";
import { label, STATUS_TONE, useLang } from "../shared";

const STEPS = [["assigned", "Courier", "مندوب"], ["picked_up", "Picked up", "استُلمت"], ["in_transit", "On the way", "في الطريق"], ["delivered", "Delivered", "سُلّمت"]] as const;

interface Props {
  d: Delivery; courier: string | null | undefined; couriers: { userId: string; fullName: string | null; email: string | null }[];
  dispatcher: boolean; isCourier: boolean; busy: boolean; copied: boolean;
  onAssign: (id: string) => void; onProgress: (s: "picked_up" | "in_transit") => void; onClose: (ok: boolean) => void; onCopy: () => void;
}

/** One delivery: who and where, how far it got, who carries it, and the single next step as the main button. */
export const DeliveryCard: React.FC<Props> = ({ d, courier, couriers, dispatcher, isCourier, busy, copied, onAssign, onProgress, onClose, onCopy }) => {
  const { t: raw, isAr, time } = useLang();
  const t = (en: string, ar: string) => (isAr ? arDigits(raw(en, ar)) : en);
  const step = STEPS.findIndex(([k]) => k === d.status), stopped = d.status === "failed" || d.status === "cancelled";
  const onRoad = d.status === "picked_up" || d.status === "in_transit", acts = isCourier || dispatcher;
  const name = d.recipient_name ?? t("Customer", "العميل"), place = [d.address, d.city].filter(Boolean).join(", ");
  const maps = d.dest_lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${d.dest_lat},${d.dest_lng}` : place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : null;
  return (
    <GlassCard className="space-y-4 h-full">
      <div className="flex items-start gap-3">
        <Avatar name={name} kind="person" size={42} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold rqx-strong truncate">{name}</p>
          <p className="text-[13px] rqx-muted flex items-start gap-1.5" dir="auto"><MapPin className="size-3.5 mt-1 shrink-0" aria-hidden="true" />{place || t("No address yet", "بدون عنوان بعد")}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0"><StatusBadge tone={STATUS_TONE[d.status] ?? "info"}>{label(isAr, d.status)}</StatusBadge>
          {d.order?.order_number && <span className="text-xs rqx-muted tabular-nums" dir="ltr">{d.order.order_number}</span>}</div>
      </div>

      {stopped ? d.failure_reason && <p className="text-[13px] rqx-negative">{d.failure_reason}</p> : (
        <ol className="grid grid-cols-4 gap-1.5" aria-label={t("Progress", "التقدم")}>{STEPS.map(([k, en, ar], i) => (
          <li key={k} aria-current={i === step ? "step" : undefined}><span className={`block h-1.5 rounded-full ${i <= step ? "bg-brand-gradient" : "bg-slate-400/25"}`} aria-hidden="true" />
            <span className={`block mt-1.5 text-[11px] ${i <= step ? "rqx-strong font-semibold" : "rqx-muted"}`}>{t(en, ar)}</span></li>))}</ol>
      )}

      {(!isCourier || onRoad) && (
        <div className="flex items-center gap-3 p-3 rounded-2xl rq-inset border">
          {courier && !(dispatcher && d.status === "pending") ? <>
            <Avatar name={courier} kind="person" size={30} />
            <p className="min-w-0 flex-1 text-[13px]"><b className="block rqx-strong truncate">{courier}</b>{d.last_seen_at && <span className="text-xs rqx-muted">{t(`Seen at ${time(d.last_seen_at)}`, `آخر ظهور ${time(d.last_seen_at)}`)}</span>}</p>
          </> : <p className="flex-1 text-[13px] rqx-warning font-semibold">{t("Nobody is on this delivery", "لا يوجد مندوب لهذه التوصيلة")}</p>}
          {onRoad && (d.arrived_at ? <span className="text-[13px] font-bold rqx-positive">{t("At the door", "عند العميل")}</span>
            : d.eta_minutes != null && <span className="inline-flex items-center gap-1.5 text-[13px] font-bold rqx-strong"><Clock className="size-4" aria-hidden="true" />{t(`${d.eta_minutes} min`, `${d.eta_minutes} دقيقة`)}</span>)}
          {dispatcher && ["pending", "assigned"].includes(d.status) && (
            <SelectField aria-label={t("Courier", "المندوب")} className="rqx-chip is-sm" value={d.courier_user_id ?? ""} onChange={(e) => onAssign(e.target.value)}>
              <option value="">{t("Choose courier", "اختر المندوب")}</option>
              {couriers.map((m) => <option key={m.userId} value={m.userId}>{m.fullName || m.email}</option>)}
            </SelectField>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {acts && d.status === "assigned" && <button className="rqx-btn" disabled={busy} onClick={() => onProgress("picked_up")}><PackageCheck className="size-4" aria-hidden="true" />{t("Picked up", "تم الاستلام")}</button>}
        {acts && d.status === "picked_up" && <button className="rqx-btn" disabled={busy} onClick={() => onProgress("in_transit")}><Navigation className="size-4" aria-hidden="true" />{t("Start the trip", "ابدأ التوصيل")}</button>}
        {acts && d.status === "in_transit" && <button className="rqx-btn" onClick={() => onClose(true)}><CheckCircle2 className="size-4" aria-hidden="true" />{t("Delivered", "تم التسليم")}</button>}
        {d.recipient_phone && <a className="rqx-chip" href={`tel:${d.recipient_phone}`}><Phone className="size-3.5" aria-hidden="true" />{t("Call", "اتصال")}</a>}
        {maps && !["delivered", "cancelled"].includes(d.status) && <a className="rqx-chip" target="_blank" rel="noreferrer" href={maps}><Navigation className="size-3.5" aria-hidden="true" />{t("Directions", "الاتجاهات")}</a>}
        {!isCourier && d.tracking_url && <button className="rqx-chip" onClick={onCopy}><Link2 className="size-3.5" aria-hidden="true" />{copied ? t("Copied", "تم النسخ") : t("Tracking link", "رابط التتبع")}</button>}
        {acts && onRoad && <button className="rqx-chip" onClick={() => onClose(false)}><XCircle className="size-3.5" aria-hidden="true" />{t("Couldn't deliver", "تعذّر التسليم")}</button>}
      </div>
    </GlassCard>
  );
};
