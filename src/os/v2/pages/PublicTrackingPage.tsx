import React, { useEffect, useState } from "react";
import { Truck, CheckCircle2, Clock, XCircle, PackageCheck } from "lucide-react";
import { RaqimoMap } from "../../../components/maps/RaqimoMap";
import { API_BASE_URL } from "../../../lib/api";

type Track = { status: string; etaMinutes: number | null; courier: { lat: number; lng: number; seenAt: string } | null; deliveredAt: string | null; businessName: string };

const STEPS = ["assigned", "picked_up", "in_transit", "delivered"] as const;

/**
 * Customer-facing delivery tracking at /t/:token. No sign-in; shows only status,
 * ETA and the courier's position while the order is on the way. Refreshes every 15 s.
 */
export const PublicTrackingPage: React.FC<{ token: string }> = ({ token }) => {
  const isAr = typeof navigator !== "undefined" && navigator.language?.startsWith("ar");
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [data, setData] = useState<Track | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const r = await fetch(`${API_BASE_URL}/public/track/${encodeURIComponent(token)}`);
        if (!live) return;
        if (r.status === 404) { setMissing(true); return; }
        if (r.ok) setData(await r.json());
      } catch { /* keep the last known state; retry on the next tick */ }
    };
    void load();
    const id = window.setInterval(load, 15_000);
    return () => { live = false; window.clearInterval(id); };
  }, [token]);

  const step = data ? STEPS.indexOf(data.status as (typeof STEPS)[number]) : -1;
  const title: Record<string, [string, string]> = {
    pending: ["Preparing your order", "جارٍ تجهيز طلبك"], assigned: ["A courier has your order", "تم إسناد طلبك لمندوب"],
    picked_up: ["Picked up", "تم استلام الطلب"], in_transit: ["On the way to you", "في الطريق إليك"],
    delivered: ["Delivered", "تم التسليم"], failed: ["Delivery attempt failed", "تعذّر التوصيل"], cancelled: ["Delivery cancelled", "تم إلغاء التوصيل"],
  };
  return (
    <main dir={isAr ? "rtl" : "ltr"} className="min-h-screen bg-[#04070C] text-white flex items-start justify-center p-4 sm:p-10">
      <div className="w-full max-w-lg space-y-4">
        <p className="text-sm text-white/60 font-semibold tracking-wide">{data?.businessName ?? "Raqimo"}</p>
        {missing ? (
          <div className="rqx-glass p-6"><p className="font-bold">{t("This tracking link isn't valid anymore.", "رابط التتبع هذا لم يعد صالحًا.")}</p></div>
        ) : !data ? (
          <div className="rqx-glass p-6 text-white/60">{t("Loading…", "جارٍ التحميل…")}</div>
        ) : (
          <>
            <div className="rqx-glass p-6 space-y-4">
              <div className="flex items-center gap-3">
                {data.status === "delivered" ? <CheckCircle2 className="w-8 h-8 text-emerald-400" /> : data.status === "failed" || data.status === "cancelled" ? <XCircle className="w-8 h-8 text-rose-400" /> : <Truck className="w-8 h-8 text-cyan-300" />}
                <div>
                  <h1 className="text-xl font-extrabold">{(title[data.status] ?? [data.status, data.status])[isAr ? 1 : 0]}</h1>
                  {data.etaMinutes != null && data.status === "in_transit" && <p className="text-white/70 text-sm flex items-center gap-1"><Clock className="w-4 h-4" />{t(`About ${data.etaMinutes} min`, `حوالي ${data.etaMinutes} دقيقة`)}</p>}
                </div>
              </div>
              <ol className="grid grid-cols-4 gap-2" aria-label={t("Progress", "التقدم")}>
                {STEPS.map((s, i) => (
                  <li key={s} className="space-y-1.5">
                    <div className={`h-1.5 rounded-full ${i <= step ? "bg-gradient-to-r from-[#2680eb] via-[#1fa6c9] to-[#10b981]" : "bg-white/10"}`} />
                    <p className={`text-[11px] ${i <= step ? "text-white" : "text-white/40"}`}>{(title[s] ?? [s, s])[isAr ? 1 : 0]}</p>
                  </li>
                ))}
              </ol>
            </div>
            {data.courier && (
              <div className="rqx-glass overflow-hidden">
                <RaqimoMap pins={[{ id: "c", lat: data.courier.lat, lng: data.courier.lng, label: t("Courier", "المندوب"), tone: "ok" }]} isAr={!!isAr} className="h-72" />
              </div>
            )}
            {data.status === "delivered" && <p className="text-sm text-white/60 flex items-center gap-1.5"><PackageCheck className="w-4 h-4" />{t("Thank you for your order.", "شكرًا لطلبك.")}</p>}
          </>
        )}
        <p className="text-xs text-white/40 pt-4">{t("Tracking by Raqimo", "التتبع بواسطة رقيمو")}</p>
      </div>
    </main>
  );
};
