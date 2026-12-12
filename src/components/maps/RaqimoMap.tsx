import React, { useEffect, useRef, useState } from "react";

/**
 * Google Maps for Raqimo (web). Uses the official Maps JavaScript API with a
 * *browser* key (VITE_GOOGLE_MAPS_API_KEY). That key is public by design —
 * lock it in Google Cloud to HTTP referrers (raqmio.com, localhost) and to the
 * Maps JavaScript API only. Optional VITE_GOOGLE_MAPS_MAP_ID enables a
 * cloud-styled vector map with Advanced Markers.
 *
 * With no key configured, `fallback` is rendered instead, so nothing breaks.
 */
export type MapPin = { id: string; lat: number; lng: number; label?: string; tone?: "hub" | "ok" | "late" };

const KEY = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
const MAP_ID = (import.meta as any).env?.VITE_GOOGLE_MAPS_MAP_ID as string | undefined;
const CAIRO = { lat: 30.0444, lng: 31.2357 };

let loader: Promise<any> | null = null;
function loadMaps(lang: string): Promise<any> {
  const w = window as any;
  if (w.google?.maps?.Map) return Promise.resolve(w.google.maps);
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    const cb = "__raqimoMapsReady";
    w[cb] = () => resolve(w.google.maps);
    const s = document.createElement("script");
    const params = new URLSearchParams({ key: KEY || "", v: "weekly", loading: "async", libraries: "marker", language: lang, region: "EG", callback: cb });
    s.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    s.async = true;
    s.onerror = () => { loader = null; reject(new Error("maps-load-failed")); };
    document.head.appendChild(s);
  });
  return loader;
}

const DARK_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#0b1320" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8aa4c0" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#04070c" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#16233a" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#1d3557" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#06213a" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

const TONE: Record<NonNullable<MapPin["tone"]>, string> = { hub: "#2680eb", ok: "#10b981", late: "#f43f5e" };

export const RaqimoMap: React.FC<{
  pins: MapPin[];
  isAr: boolean;
  isDark?: boolean;
  className?: string;
  fallback?: React.ReactNode;
}> = ({ pins, isAr, isDark = true, className = "h-72", fallback }) => {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!KEY || !ref.current) return;
    let cancelled = false;
    loadMaps(isAr ? "ar" : "en")
      .then((maps) => {
        if (cancelled || !ref.current) return;
        if (!mapRef.current) {
          mapRef.current = new maps.Map(ref.current, {
            center: pins[0] ? { lat: pins[0].lat, lng: pins[0].lng } : CAIRO,
            zoom: 11,
            disableDefaultUI: true,
            zoomControl: true,
            gestureHandling: "cooperative",
            ...(MAP_ID ? { mapId: MAP_ID } : { styles: isDark ? DARK_STYLE : undefined }),
          });
        }
        markersRef.current.forEach((m) => (m.map !== undefined ? (m.map = null) : m.setMap?.(null)));
        markersRef.current = [];
        const bounds = new maps.LatLngBounds();
        pins.forEach((p) => {
          const color = TONE[p.tone ?? "ok"];
          const position = { lat: p.lat, lng: p.lng };
          bounds.extend(position);
          if (MAP_ID && maps.marker?.AdvancedMarkerElement) {
            const dot = document.createElement("div");
            dot.style.cssText = `width:16px;height:16px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 0 0 6px ${color}40,0 0 18px ${color}`;
            markersRef.current.push(new maps.marker.AdvancedMarkerElement({ map: mapRef.current, position, content: dot, title: p.label }));
          } else {
            markersRef.current.push(new maps.Marker({
              map: mapRef.current, position, title: p.label,
              icon: { path: maps.SymbolPath.CIRCLE, scale: 8, fillColor: color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
            }));
          }
        });
        if (pins.length > 1) mapRef.current.fitBounds(bounds, 48);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, [pins, isAr, isDark]);

  if (!KEY || failed) {
    return <>{fallback ?? null}</>;
  }
  return <div ref={ref} className={`w-full rounded-2xl overflow-hidden border border-white/10 ${className}`} role="region" aria-label={isAr ? "خريطة" : "Map"} />;
};
