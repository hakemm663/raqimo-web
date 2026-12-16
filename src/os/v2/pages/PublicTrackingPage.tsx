import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Truck, CheckCircle2, Clock, XCircle, PackageCheck, MapPin, LocateFixed, Bike } from "lucide-react";
import { RaqimoMap, type MapPin as Pin, type MapCircle } from "../../../components/maps/RaqimoMap";
import { API_BASE_URL } from "../../../lib/api";
import "../../future.css";

type LatLng = { lat: number; lng: number };
type Track = {
  status: string;
  etaMinutes: number | null;
  courier: (LatLng & { seenAt: string; name?: string | null }) | null;
  destination?: (LatLng & { sharedByCustomer: boolean }) | null;
  shop?: LatLng | null;
  arrivedAt?: string | null;
  deliveredAt: string | null;
  businessName: string;
};

const STEPS = ["assigned", "picked_up", "in_transit", "delivered"] as const;
const OPEN = ["pending", "assigned", "picked_up", "in_transit"];

/**
 * Customer-facing delivery tracking at /t/:token (no sign-in). Shows the whole
 * trip — shop, courier moving live, drop-off — the ETA the server computes,
 * and lets the customer share their exact location. Refreshes every 10 s.
 */
export const PublicTrackingPage: React.FC<{ token: string }> = ({ token }) => {
  const isAr = typeof navigator !== "undefined" && !!navigator.language?.startsWith("ar");
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [data, setData] = useState<Track | null>(null);
  const [missing, setMissing] = useState(false);
  const [pick, setPick] = useState<LatLng | null>(null);
  const [pinState, setPinState] = useState<"idle" | "locating" | "saving" | "saved" | "error">("idle");

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE_URL}/public/track/${encodeURIComponent(token)}`);
      if (r.status === 404) { setMissing(true); return; }
      if (r.ok) setData(await r.json());
    } catch { /* keep the last known state; retry on the next tick */ }
  }, [token]);
  useEffect(() => {
    void load();
    const id = window.setInterval(load, 10_000);
    return () => window.clearInterval(id);
  }, [load]);

  const savePin = async (p: LatLng) => {
    setPinState("saving");
    try {
      const r = await fetch(`${API_BASE_URL}/public/track/${encodeURIComponent(token)}/location`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lat: p.lat, lng: p.lng }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setPick(null);
      setPinState("saved");
      void load();
    } catch { setPinState("error"); }
  };
  const shareGps = () => {
    if (!navigator.geolocation) { setPinState("error"); return; }
    setPinState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => void savePin({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setPinState("error"),
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  };

  const open = !!data && OPEN.includes(data.status);
  const dest = pick ?? (data?.destination ? { lat: data.destination.lat, lng: data.destination.lng } : null);
  const { pins, circles, route } = useMemo(() => {
    const pins: Pin[] = [];
    const circles: MapCircle[] = [];
    const route: LatLng[] = [];
    if (data?.shop) { pins.push({ id: "shop", kind: "shop", ...data.shop, label: data.businessName }); route.push(data.shop); }
    if (data?.courier) { pins.push({ id: "courier", kind: "courier", lat: data.courier.lat, lng: data.courier.lng, label: data.courier.name || t("Courier", "المندوب") }); route.push(data.courier); }
    if (dest) {
      pins.push({ id: "dest", kind: "dest", ...dest, label: pick ? t("New pin", "الموقع الجديد") : t("You", "أنت") });
      circles.push({ id: "arrive", ...dest, radiusM: 150, tone: "ok" });
      route.push(dest);
    }
    return { pins, circles, route: data?.courier ? route : [] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, pick?.lat, pick?.lng, isAr]);

  const step = data ? STEPS.indexOf(data.status as (typeof STEPS)[number]) : -1;
  const title: Record<string, [string, string]> = {
    pending: ["Preparing your order", "جارٍ تجهيز طلبك"], assigned: ["A courier has your order", "تم إسناد طلبك لمندوب"],
    picked_up: ["Picked up", "تم استلام الطلب"], in_transit: ["On the way to you", "في الطريق إليك"],
    delivered: ["Delivered", "تم التسليم"], failed: ["Delivery attempt failed", "تعذّر التوصيل"], cancelled: ["Delivery cancelled", "تم إلغاء التوصيل"],
  };
  const arrived = !!data?.arrivedAt && open;
  const headline = arrived ? t("Your courier has arrived", "المندوب وصل") : (title[data?.status ?? ""] ?? [data?.status ?? "", data?.status ?? ""])[isAr ? 1 : 0];

  return (
    <main dir={isAr ? "rtl" : "ltr"} className="min-h-screen bg-[#050505] text-white flex items-start justify-center p-4 sm:p-10">
      <div className="w-full max-w-xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-white/70 font-semibold tracking-wide">{data?.businessName ?? "Raqimo"}</p>
          <p className="text-xs text-white/50">{t("Order tracking", "تتبع الطلب")}</p>
        </div>
        {missing ? (
          <div className="rqx-glass p-6"><p className="font-bold">{t("This tracking link isn't valid anymore.", "رابط التتبع هذا لم يعد صالحًا.")}</p></div>
        ) : !data ? (
          <div className="rqx-glass p-6 text-white/70">{t("Loading…", "جارٍ التحميل…")}</div>
        ) : (
          <>
            <section className="rqx-glass p-5 sm:p-6 space-y-4" aria-live="polite">
              <div className="flex items-center gap-3">
                <span className={`grid place-items-center w-12 h-12 rounded-2xl ${data.status === "delivered" || arrived ? "bg-emerald-500/15" : data.status === "failed" || data.status === "cancelled" ? "bg-rose-500/15" : "bg-sky-500/15"}`}>
                  {data.status === "delivered" || arrived ? <CheckCircle2 className="w-7 h-7 text-emerald-500" /> : data.status === "failed" || data.status === "cancelled" ? <XCircle className="w-7 h-7 text-rose-500" /> : data.status === "in_transit" ? <Bike className="w-7 h-7 text-sky-500" /> : <Truck className="w-7 h-7 text-sky-500" />}
                </span>
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl font-extrabold text-white">{headline}</h1>
                  {data.courier?.name && open && <p className="text-white/70 text-sm">{t(`${data.courier.name} is bringing your order`, `${data.courier.name} في الطريق بطلبك`)}</p>}
                </div>
                {data.etaMinutes != null && open && !arrived && ["picked_up", "in_transit"].includes(data.status) && (
                  <div className="text-end shrink-0">
                    <p className="text-3xl font-extrabold text-white leading-none">{data.etaMinutes}</p>
                    <p className="text-xs text-white/60 flex items-center gap-1 justify-end"><Clock className="w-3.5 h-3.5" />{t("min", "دقيقة")}</p>
                  </div>
                )}
              </div>
              <ol className="grid grid-cols-4 gap-2" aria-label={t("Progress", "التقدم")}>
                {STEPS.map((s, i) => (
                  <li key={s} className="space-y-1.5">
                    <div className={`h-1.5 rounded-full ${i <= step ? "bg-gradient-to-r from-[#2680eb] via-[#1fa6c9] to-[#10b981]" : "bg-white/15"}`} />
                    <p className={`text-[11px] leading-tight ${i <= step ? "text-white font-semibold" : "text-white/50"}`}>{(title[s] ?? [s, s])[isAr ? 1 : 0]}</p>
                  </li>
                ))}
              </ol>
            </section>

            {(pins.length > 0 || open) && (
              <section className="rqx-glass overflow-hidden">
                <RaqimoMap pins={pins} circles={circles} route={route} isAr={isAr} isDark={false} className="h-80"
                  onPick={open ? (p) => { setPick(p); setPinState("idle"); } : undefined} />
                {open && (
                  <div className="p-4 space-y-2">
                    {pick ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm text-white/80 flex-1 min-w-[12rem]">{t("Deliver to this pin?", "التوصيل إلى هذا الموقع؟")}</p>
                        <button type="button" className="rqx-btn" disabled={pinState === "saving"} onClick={() => void savePin(pick)}><MapPin className="w-4 h-4" />{t("Confirm location", "تأكيد الموقع")}</button>
                        <button type="button" className="rqx-chip" onClick={() => setPick(null)}>{t("Cancel", "إلغاء")}</button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm text-white/70 flex-1 min-w-[12rem]">
                          {data.destination?.sharedByCustomer
                            ? t("Thanks — the courier is heading to your pin. Tap the map to move it.", "شكرًا — المندوب متجه لموقعك. اضغط على الخريطة لتعديله.")
                            : t("Help the courier find you: share your exact location or tap the map.", "ساعد المندوب في الوصول: شارك موقعك أو اضغط على الخريطة.")}
                        </p>
                        <button type="button" className="rqx-btn" disabled={pinState === "locating" || pinState === "saving"} onClick={shareGps}>
                          <LocateFixed className="w-4 h-4" />{pinState === "locating" ? t("Finding you…", "جارٍ تحديد موقعك…") : t("Share my location", "شارك موقعي")}
                        </button>
                      </div>
                    )}
                    {pinState === "saved" && <p className="text-xs text-emerald-500">{t("Location saved.", "تم حفظ الموقع.")}</p>}
                    {pinState === "error" && <p className="text-xs text-rose-500">{t("Couldn't save your location. Allow location access or tap the map, then try again.", "تعذّر حفظ موقعك. اسمح بالوصول للموقع أو اضغط على الخريطة ثم حاول مرة أخرى.")}</p>}
                  </div>
                )}
              </section>
            )}
            {data.status === "delivered" && <p className="text-sm text-white/70 flex items-center gap-1.5"><PackageCheck className="w-4 h-4" />{t("Thank you for your order.", "شكرًا لطلبك.")}</p>}
          </>
        )}
        <p className="text-xs text-white/50 pt-4">{t("Tracking by Raqimo", "التتبع بواسطة رقيمو")}</p>
      </div>
    </main>
  );
};
