import React, { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Navigation, Search, Save, LogIn, LogOut, Users, RefreshCw } from "lucide-react";
import { raqimoApi } from "../../../lib/api";

import { workedText } from "../../hr/ui";

type Geo = { lat: number; lng: number; radiusM: number };
type TeamPin = { userId: string; name: string | null; role: string | null; lat: number; lng: number; withinGeofence: boolean | null; clockInAt: string; clockOutAt: string | null };
const CAIRO: Geo = { lat: 30.0444, lng: 31.2357, radiusM: 150 };
const TILE = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const card = "p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3";
const btn = "px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:pointer-events-none";

type GeoFail = "denied" | "timeout" | "unavailable" | "unsupported";
function onePosition(highAccuracy: boolean, timeout: number): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new Error(e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable")),
      { enableHighAccuracy: highAccuracy, timeout, maximumAge: 60_000 },
    );
  });
}
/** GPS first; laptops without GPS often time out on high accuracy, so retry with Wi-Fi/IP accuracy. */
async function myPosition(): Promise<{ lat: number; lng: number }> {
  try { return await onePosition(true, 10_000); }
  catch (e) {
    if ((e as Error).message === "denied" || (e as Error).message === "unsupported") throw e;
    return onePosition(false, 15_000);
  }
}
function geoMessage(code: string, t: (en: string, ar: string) => string): string {
  switch (code as GeoFail) {
    case "denied": return t("Location is blocked for Raqimo. Click the icon left of the address bar → Location → Allow, then try again.", "الموقع محظور لرقيمو. اضغط الأيقونة بجوار شريط العنوان ← الموقع ← سماح، ثم حاول مرة أخرى.");
    case "timeout": return t("Your device took too long to find your location. Turn on Location Services (macOS: System Settings → Privacy → Location Services → your browser) and try again.", "الجهاز تأخر في تحديد موقعك. فعّل خدمات الموقع (ماك: الإعدادات ← الخصوصية ← خدمات الموقع ← المتصفح) وحاول مرة أخرى.");
    case "unsupported": return t("This browser can't share your location.", "هذا المتصفح لا يدعم مشاركة الموقع.");
    default: return t("Your device couldn't find your location. Check that Location Services is on for your browser.", "تعذّر تحديد موقعك. تأكد من تفعيل خدمات الموقع للمتصفح.");
  }
}

/** Real geofenced attendance: company location picker, live team map (owner/admin), and check-in for everyone. */
export const LocationAttendancePanel: React.FC<{ isAr: boolean; onGeofenceSaved?: (g: Geo) => void; onAttendanceChange?: () => void }> = ({ isAr, onGeofenceSaved, onAttendanceChange }) => {
  const [role, setRole] = useState<string | null>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [draft, setDraft] = useState<Geo>(CAIRO);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [team, setTeam] = useState<TeamPin[]>([]);
  const [today, setToday] = useState<{ state: string; workedMinutes: number; record?: { within_geofence?: boolean | null } | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const mapEl = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const manager = role === "owner" || role === "admin";
  const t = (en: string, ar: string) => (isAr ? ar : en);

  const loadToday = useCallback(async () => {
    const r = await raqimoApi.attendanceToday();
    if (r.success && r.data) setToday(r.data);
  }, []);
  const loadTeam = useCallback(async () => {
    const r = await raqimoApi.teamLocations();
    if (r.success && Array.isArray(r.data)) setTeam(r.data);
  }, []);

  useEffect(() => {
    void (async () => {
      const ctx = await raqimoApi.workspaceContext();
      if (!ctx.success || !ctx.data) return;
      setRole(ctx.data.me.role);
      if (ctx.data.business.geofence) { setGeo(ctx.data.business.geofence); setDraft(ctx.data.business.geofence); }
    })();
    void loadToday();
  }, [loadToday]);

  useEffect(() => {
    if (!manager) return;
    void loadTeam();
    const id = window.setInterval(loadTeam, 60_000);
    return () => window.clearInterval(id);
  }, [manager, loadTeam]);

  // Map setup (managers only): click to move the company pin.
  useEffect(() => {
    if (!manager || !mapEl.current || map.current) return;
    const m = L.map(mapEl.current, { zoomControl: true }).setView([draft.lat, draft.lng], 16);
    L.tileLayer(TILE, { attribution: ATTR, maxZoom: 19 }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => setDraft((d) => ({ ...d, lat: e.latlng.lat, lng: e.latlng.lng })));
    map.current = m;
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager]);

  // Redraw company area + team pins.
  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    L.circle([draft.lat, draft.lng], { radius: draft.radiusM, color: "#22d3ee", weight: 2, fillOpacity: 0.12 }).addTo(g);
    L.circleMarker([draft.lat, draft.lng], { radius: 7, color: "#22d3ee", fillColor: "#22d3ee", fillOpacity: 1 })
      .bindTooltip(t("Company location", "موقع الشركة")).addTo(g);
    for (const p of team) {
      const color = p.clockOutAt ? "#a3a3a3" : p.withinGeofence ? "#34d399" : "#f59e0b";
      L.circleMarker([p.lat, p.lng], { radius: 6, color, fillColor: color, fillOpacity: 0.9 })
        .bindTooltip(`${p.name ?? t("Team member", "عضو الفريق")} · ${new Date(p.clockInAt).toLocaleTimeString(isAr ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit" })}${p.clockOutAt ? ` · ${t("checked out", "انصرف")}` : ""}`)
        .addTo(g);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, team, isAr, role]);

  const fly = (lat: number, lng: number) => { setDraft((d) => ({ ...d, lat, lng })); map.current?.setView([lat, lng], 17); };

  const search = async () => {
    const q = query.trim();
    if (q.length < 3) return;
    setBusy(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=eg&q=${encodeURIComponent(q)}`, { headers: { "Accept-Language": isAr ? "ar" : "en" } });
      const rows = res.ok ? await res.json() : [];
      setResults(Array.isArray(rows) ? rows : []);
      if (!rows.length) setMsg({ ok: false, text: t("No places found. Try another name or click on the map.", "لا توجد نتائج. جرّب اسمًا آخر أو اضغط على الخريطة.") });
    } catch {
      setMsg({ ok: false, text: t("Search is unavailable right now. Click on the map instead.", "البحث غير متاح الآن. اضغط على الخريطة بدلًا من ذلك.") });
    } finally { setBusy(false); }
  };

  const useMine = async () => {
    setBusy(true); setMsg(null);
    try { const p = await myPosition(); fly(p.lat, p.lng); }
    catch (e) { setMsg({ ok: false, text: geoMessage((e as Error).message, t) }); }
    finally { setBusy(false); }
  };

  const save = async () => {
    setBusy(true); setMsg(null);
    const r = await raqimoApi.updateWorkspaceProfile({ geofenceLat: Number(draft.lat.toFixed(6)), geofenceLng: Number(draft.lng.toFixed(6)), geofenceRadiusM: draft.radiusM });
    setBusy(false);
    if (!r.success) return setMsg({ ok: false, text: r.error || t("Could not save the location.", "تعذّر حفظ الموقع.") });
    setGeo(draft); onGeofenceSaved?.(draft);
    setMsg({ ok: true, text: t("Company location saved. Check-ins are now verified against it.", "تم حفظ موقع الشركة. يتم التحقق من الحضور بناءً عليه.") });
  };

  const check = async (dir: "in" | "out") => {
    setBusy(true); setMsg(null);
    try {
      let r;
      if (dir === "in") {
        let p: { lat: number; lng: number } | undefined;
        let fail = "";
        try { p = await myPosition(); } catch (e) { p = undefined; fail = (e as Error).message; }
        if (!p && geo) { setBusy(false); return setMsg({ ok: false, text: `${t("Your workplace checks your location at check-in.", "مكان عملك يتحقق من موقعك عند تسجيل الحضور.")} ${geoMessage(fail, t)}` }); }
        r = await raqimoApi.clockIn(p?.lat, p?.lng);
      } else r = await raqimoApi.clockOut();
      if (!r.success) setMsg({ ok: false, text: r.error || t("Could not record attendance.", "تعذّر تسجيل الحضور.") });
      else setMsg({ ok: true, text: dir === "in" ? t("Checked in.", "تم تسجيل الحضور.") : t("Checked out.", "تم تسجيل الانصراف.") });
      await loadToday(); if (manager) await loadTeam();
      onAttendanceChange?.();
    } finally { setBusy(false); }
  };

  const state = today?.state ?? "not_started";
  return (
    <div className={`grid grid-cols-1 ${manager ? "lg:grid-cols-12" : ""} gap-5`}>
      <div className={`${card} ${manager ? "lg:col-span-4" : ""}`}>
        <h3 className="text-sm font-bold text-white flex items-center gap-2"><LogIn className="w-4 h-4 text-cyan-400" />{t("My attendance today", "حضوري اليوم")}</h3>
        <p className="text-xs text-white/60">
          {state === "not_started" ? t("You have not checked in yet.", "لم تسجّل حضورك بعد.")
            : state === "on_shift" ? `${t("On shift", "في الوردية")} · ${workedText(today?.workedMinutes ?? 0, isAr)}${today?.record?.within_geofence === false ? ` · ${t("outside the company area", "خارج نطاق الشركة")}` : ""}`
            : t("Shift finished for today.", "انتهت ورديتك اليوم.")}
        </p>
        {state === "not_started" && <button disabled={busy} onClick={() => void check("in")} className={`${btn} w-full bg-cyan-500 text-black hover:bg-cyan-400`}><LogIn className="w-3.5 h-3.5" />{t("Check in", "تسجيل الحضور")}</button>}
        {state === "on_shift" && <button disabled={busy} onClick={() => void check("out")} className={`${btn} w-full bg-white/10 text-white hover:bg-white/15`}><LogOut className="w-3.5 h-3.5" />{t("Check out", "تسجيل الانصراف")}</button>}
        {msg && <p className={`text-[11px] ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
      </div>

      {manager && (
        <div className={`${card} lg:col-span-8`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2"><MapPin className="w-4 h-4 text-cyan-400" />{t("Company location & live team map", "موقع الشركة وخريطة الفريق المباشرة")}</h3>
            <button onClick={() => void loadTeam()} className={`${btn} bg-white/5 text-white/70 hover:bg-white/10`}><RefreshCw className="w-3.5 h-3.5" /></button>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex-1 min-w-[200px] flex gap-2">
              <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void search(); }}
                placeholder={t("Search your company address…", "ابحث عن عنوان شركتك…")}
                className="flex-1 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white" />
              <button disabled={busy} onClick={() => void search()} className={`${btn} bg-white/5 text-white hover:bg-white/10`}><Search className="w-3.5 h-3.5" /></button>
            </div>
            <button disabled={busy} onClick={() => void useMine()} className={`${btn} bg-white/5 text-white hover:bg-white/10`}><Navigation className="w-3.5 h-3.5" />{t("Use my current location", "استخدم موقعي الحالي")}</button>
          </div>
          {results.length > 0 && (
            <div className="rounded-xl border border-white/10 divide-y divide-white/5 max-h-40 overflow-y-auto">
              {results.map((r) => (
                <button key={`${r.lat},${r.lon}`} onClick={() => { fly(Number(r.lat), Number(r.lon)); setResults([]); }} className="w-full text-start px-3 py-2 text-[11px] text-white/80 hover:bg-white/5 cursor-pointer">{r.display_name}</button>
              ))}
            </div>
          )}
          <div ref={mapEl} className="h-72 rounded-2xl overflow-hidden border border-white/10 z-0" />
          <div className="flex flex-wrap items-center gap-3 text-xs text-white/70">
            <span>{t("Allowed radius", "النطاق المسموح")}: <strong className="font-mono text-cyan-400">{draft.radiusM}m</strong></span>
            <input type="range" min={30} max={1000} step={10} value={draft.radiusM} onChange={(e) => setDraft((d) => ({ ...d, radiusM: Number(e.target.value) }))} className="flex-1 accent-cyan-400" />
            <button disabled={busy} onClick={() => void save()} className={`${btn} bg-cyan-500 text-black hover:bg-cyan-400`}><Save className="w-3.5 h-3.5" />{t("Save as company location", "حفظ كموقع الشركة")}</button>
          </div>
          <p className="text-[11px] text-white/50 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" />
            {team.length
              ? t(`${team.length} checked in today · green = inside the area, amber = outside, grey = checked out. Positions are where each person checked in.`, `${team.length} سجّلوا اليوم · الأخضر داخل النطاق، البرتقالي خارجه، الرمادي انصرف. المواقع هي أماكن تسجيل الحضور.`)
              : t("No one has checked in with a location today. Click the map to move the company pin.", "لم يسجّل أحد حضوره بموقع اليوم. اضغط على الخريطة لتحريك موقع الشركة.")}
            {!geo && ` ${t("No company location saved yet.", "لم يتم حفظ موقع الشركة بعد.")}`}
          </p>
        </div>
      )}
    </div>
  );
};
