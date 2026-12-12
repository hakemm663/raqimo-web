import React, { useMemo, useState } from "react";
import { RaqimoMap, type MapPin as GeoPin } from "../../../components/maps/RaqimoMap";
import {
  Truck,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Search,
  Navigation,
  Clock,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { DeliveryStatus } from "../../types/operations";

export const DeliveriesPage: React.FC = () => {
  const {
    data,
    language,
    selectedDeliveryId,
    setSelectedDeliveryId,
    updateDeliveryStatus,
    reassignDeliveryCourier,
    setActiveSection,
  } = useWorkspace();

  const isAr = language === "ar";
  const geoPins = useMemo<GeoPin[]>(() => [
    { id: "hub", lat: 30.0444, lng: 31.2357, label: isAr ? "المستودع" : "Hub", tone: "hub" },
    ...data.deliveries.filter((d) => d.position).map((d) => ({
      id: d.id, lat: d.position!.lat, lng: d.position!.lng, label: d.trackingCode,
      tone: (d.status === "Delayed" ? "late" : "ok") as GeoPin["tone"],
    })),
  ], [data.deliveries, isAr]);
  const activeDelivery =
    data.deliveries.find((d) => d.id === selectedDeliveryId) || data.deliveries[0];

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<Truck className="w-5 h-5" />}
        breadcrumb={isAr ? "العمليات / التوصيل والخريطة" : "Operations / Deliveries & Map"}
        title={isAr ? "تتبع التوصيلات وخريطة المسار التفاعلية" : "Delivery Dispatch & Live Map"}
        subtitle={
          isAr
            ? "متابعة المناديب والشحنات المتأخرة مع خريطة محاكاة تفاعلية ومعاينة صفحة العميل."
            : "Assign couriers, follow every delivery and share a tracking link with your customer. Live GPS positions arrive from the Raqimo courier app."
        }
        actions={
          <button
            onClick={() => setActiveSection("ops-tracking")}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{isAr ? "معاينة تتبع العميل" : "Open Customer Tracking View"}</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Deliveries List */}
        <div className="lg:col-span-5 space-y-3">
          {data.deliveries.map((d) => {
            const customer = data.contacts.find((c) => c.id === d.customerId);
            const emp = data.employees.find((e) => e.id === d.assignedEmployeeId);
            const selected = activeDelivery?.id === d.id;
            return (
              <button
                type="button"
                key={d.id}
                onClick={() => setSelectedDeliveryId(d.id)}
                className={`w-full text-start p-4 rounded-3xl border cursor-pointer transition-all space-y-2.5 ${
                  selected
                    ? "bg-white/10 border-cyan-500/40"
                    : "bg-[#0F0F0F] border-white/5 hover:border-white/15"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-cyan-400 text-xs">{d.trackingCode}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      d.status === "Delivered"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : d.status === "Delayed" || d.status === "Failed"
                        ? "bg-rose-500/15 text-rose-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                <p className="text-xs font-bold text-white">{customer?.name} · {d.city}</p>
                <p className="text-[11px] text-white/60">{d.address}</p>
                <div className="flex items-center justify-between text-[10px] text-white/50 pt-1 border-t border-white/5">
                  <span>Courier: {emp?.name || "Assigned Driver"}</span>
                  <span className="font-mono">{d.etaLabel}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Simulated Map + Timeline & Controls */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Navigation className="w-4 h-4 text-cyan-400" />
                <span>{isAr ? "خريطة الأسطول" : "Fleet map"}</span>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                Positions from courier app
              </span>
            </div>

            {/* Google Maps when a key is configured; simulated canvas otherwise */}
            <RaqimoMap pins={geoPins} isAr={isAr} className="h-64" fallback={<>
            <div className="relative h-64 rounded-2xl bg-[#0A0A0A] border border-white/10 overflow-hidden">
              <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="none">
                <defs>
                  <pattern id="gridMap" width="10" height="10" patternUnits="userSpaceOnUse">
                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.3" />
                  </pattern>
                </defs>
                <rect width="100" height="100" fill="url(#gridMap)" />
                {/* Route Paths from Cairo Hub (18, 28) */}
                {data.deliveries.map((d) => (
                  <line
                    key={`line_${d.id}`}
                    x1="18"
                    y1="28"
                    x2={d.simulatedPosition.x}
                    y2={d.simulatedPosition.y}
                    stroke={d.status === "Delayed" ? "#F43F5E" : "#1FA6C9"}
                    strokeWidth="0.8"
                    strokeDasharray="2 1.5"
                  />
                ))}
              </svg>

              {/* Warehouse Origin Pin */}
              <div
                style={{ left: "18%", top: "28%" }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              >
                <div className="w-7 h-7 rounded-full bg-blue-500/20 border border-blue-400 text-blue-400 flex items-center justify-center shadow">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                <span className="mt-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-mono text-white whitespace-nowrap">
                  Cairo Hub
                </span>
              </div>

              {/* Delivery Pins */}
              {data.deliveries.map((d) => {
                const isSelected = activeDelivery?.id === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDeliveryId(d.id)}
                    style={{ left: `${d.simulatedPosition.x}%`, top: `${d.simulatedPosition.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-transform ${
                      isSelected ? "scale-110 z-10" : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shadow-lg ${
                        d.status === "Delivered"
                          ? "bg-emerald-500/25 border-emerald-400 text-emerald-400"
                          : d.status === "Delayed"
                          ? "bg-rose-500/25 border-rose-400 text-rose-400"
                          : "bg-cyan-500/25 border-cyan-400 text-cyan-400"
                      }`}
                    >
                      <Truck className="w-4 h-4" />
                    </div>
                    <span className="mt-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono text-white whitespace-nowrap">
                      {d.trackingCode}
                    </span>
                  </button>
                );
              })}
            </div>
            </>} />

            {activeDelivery && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {activeDelivery.trackingCode} · {activeDelivery.status}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={isAr ? "تعيين مندوب الشحن" : "Assign courier"}
                      value={activeDelivery.assignedEmployeeId}
                      onChange={(e) => reassignDeliveryCourier(activeDelivery.id, e.target.value)}
                      className="px-2.5 py-1 rounded-xl bg-[#0A0A0A] border border-white/10 text-[11px] text-white"
                    >
                      {data.employees
                        .filter((e) => e.employmentStatus !== "Archived")
                        .map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {isAr ? emp.nameAr : emp.name} ({emp.department})
                          </option>
                        ))}
                    </select>
                    <div className="flex flex-wrap gap-1.5">
                      {(["In Transit", "Delayed", "Delivered", "Failed"] as DeliveryStatus[]).map((st) => (
                        <button
                          key={st}
                          onClick={() => updateDeliveryStatus(activeDelivery.id, st)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer border ${
                            activeDelivery.status === st
                              ? "bg-brand-gradient text-white border-transparent"
                              : "bg-white/5 border-white/10 text-white/70 hover:text-white"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {activeDelivery.timeline.map((ev, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-[11px] text-white/70">
                      <Clock className="w-3 h-3 text-cyan-400 shrink-0" />
                      <span className="font-mono text-white/50">{ev.timestamp}</span>
                      <span>{isAr ? ev.labelAr : ev.labelEn}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const CustomerTrackingPage: React.FC = () => {
  const { data, language } = useWorkspace();
  const isAr = language === "ar";
  const [trackingQuery, setTrackingQuery] = useState(data.deliveries[0]?.trackingCode || "TRK-9042");

  const match = data.deliveries.find(
    (d) => d.trackingCode.toLowerCase() === trackingQuery.trim().toLowerCase()
  );

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      <PageHeader
        icon={<MapPin className="w-5 h-5" />}
        breadcrumb={isAr ? "العمليات / بوابة تتبع العميل" : "Operations / Public Tracking Portal"}
        title={isAr ? "صفحة تتبع الشحنة للعميل" : "Customer Delivery Tracking Portal"}
        subtitle={
          isAr
            ? "واجهة آمنة للعملاء برمز التتبع (TRK-*) وتُخفي البيانات الداخلية الحساسة للموظفين والتكاليف."
            : "Public-safe tracking view filtered by TRK-* code — internal courier pay, warehouse cost & private notes are hidden."
        }
      />

      <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-[#0A0A0A] border border-white/10 rounded-xl px-3 py-2.5">
            <Search className="w-4 h-4 text-cyan-400" />
            <input
              type="text"
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              placeholder="Enter tracking code (e.g. TRK-9042 or TRK-9043)"
              className="flex-1 bg-transparent text-xs text-white font-mono focus:outline-none"
            />
          </div>
          {data.deliveries.map((d) => (
            <button
              key={d.id}
              onClick={() => setTrackingQuery(d.trackingCode)}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-mono text-cyan-400 cursor-pointer"
            >
              {d.trackingCode}
            </button>
          ))}
        </div>

        {match ? (
          <div className="p-5 rounded-2xl bg-[#0A0A0A] border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono text-white/50">RAQIMO EXPRESS TRACKING</span>
                <h3 className="text-lg font-black font-mono text-white">{match.trackingCode}</h3>
              </div>
              <span className="px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-400 text-xs font-bold flex items-center gap-1.5">
                {match.status === "Delivered" ? <CheckCircle2 className="w-4 h-4" /> : <Truck className="w-4 h-4" />}
                {match.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/5">
                <p className="text-white/50 text-[10px]">{isAr ? "الوجهة" : "Destination"}</p>
                <p className="font-bold text-white mt-0.5">{match.city} · {match.address}</p>
              </div>
              <div className="p-3 rounded-xl bg-white/5">
                <p className="text-white/50 text-[10px]">{isAr ? "الوقت المتوقع" : "Estimated Arrival"}</p>
                <p className="font-bold text-emerald-400 mt-0.5">{match.etaLabel}</p>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              {match.timeline.map((step, i) => (
                <div key={i} className="flex items-center gap-3 text-xs">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                  <span className="font-mono text-white/50 text-[11px]">{step.timestamp}</span>
                  <span className="text-white">{isAr ? step.labelAr : step.labelEn}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/5 flex items-center gap-1.5 text-[11px] text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? "خصوصية محمية: لا تُعرض بيانات الموظف أو تكلفة الشحن الداخلية في هذه البوابة."
                  : "Privacy verified: internal employee details & cost margins are redacted on this public view."}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-white/50 flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>{isAr ? "لم يتم العثور على شحنة بهذا الرمز." : "No shipment found matching that tracking code."}</span>
          </div>
        )}
      </div>
    </div>
  );
};
