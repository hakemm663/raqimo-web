import React, { useCallback, useEffect, useState } from "react";
import { Building2, Coffee, Home, LogIn, LogOut, MoonStar, Play, Timer, Utensils } from "lucide-react";
import { raqimoApi } from "../../../lib/api";
import { metersBetween, type Fix } from "../../../lib/location";
import { useLocationCard } from "../../../components/location/LocationCard";
import { Badge, fmtTime } from "../../hr/ui";
import { ATTENDANCE_CHANGED, AWAY_ANSWERED, BREAK_LABEL, clockText, liveSeconds, minutesText, MODE_LABEL, type AttendanceDay, type BreakKind, type SessionMode } from "../../hr/attendance";

const btn = "min-h-11 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:pointer-events-none";
const BREAKS: { kind: BreakKind; Icon: typeof Coffee }[] = [{ kind: "lunch", Icon: Utensils }, { kind: "prayer", Icon: MoonStar }, { kind: "short", Icon: Coffee }, { kind: "other", Icon: Timer }];

/**
 * One person's working day. On-site check-ins need the workplace; remote ones never ask
 * for a location; hybrid people choose each time. The server decides all of it.
 */
export const MyAttendanceCard: React.FC<{ isAr: boolean; className?: string; onChange?: () => void;
  /** What stands beside the card: the workplace map, or the remote-day tracker. */
  side?: (day: AttendanceDay, now: number, mode: SessionMode) => React.ReactNode;
}> = ({ isAr, className = "", onChange, side }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [day, setDay] = useState<AttendanceDay | null>(null);
  const [mode, setMode] = useState<SessionMode>("onsite");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const { ask, tooFar, card: locationCard } = useLocationCard(isAr);

  const load = useCallback(async () => {
    const r = await raqimoApi.attendanceToday();
    if (!r.success || !r.data) return;
    const d = r.data;
    setDay({ ...d, workMode: d.workMode ?? "onsite", breaks: d.breaks ?? [], currentBreak: d.currentBreak ?? null });
    setNow(Date.now());
    if (d.workMode === "remote") setMode("remote");
  }, []);
  useEffect(() => { void load(); }, [load]);
  // Another device or tab may have changed the day.
  useEffect(() => {
    const again = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", again);
    window.addEventListener(AWAY_ANSWERED, again);
    return () => { window.removeEventListener(AWAY_ANSWERED, again); document.removeEventListener("visibilitychange", again); };
  }, [load]);
  const running = day?.state === "on_shift";
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const send = async (call: () => Promise<{ success: boolean; error?: string; status?: number }>, done: string) => {
    setBusy(true); setMsg(null);
    const r = await call();
    if (r.success) { setMsg({ ok: true, text: done }); await load(); window.dispatchEvent(new Event(ATTENDANCE_CHANGED)); onChange?.(); }
    setBusy(false);
    return r;
  };
  const failed = (r: { success: boolean; error?: string }) => { if (!r.success) setMsg({ ok: false, text: r.error || t("Could not record attendance.", "تعذّر تسجيل الحضور.") }); };

  const checkIn = async (as: SessionMode) => {
    setMsg(null);
    const place = as === "onsite" ? day?.geofence ?? null : null;
    let fix: Fix | null = null;
    if (place) { fix = await ask("check_in"); if (!fix) return; }
    const r = await send(() => raqimoApi.clockIn({ mode: as, lat: fix?.lat, lng: fix?.lng }), as === "remote" ? t("Checked in, remote.", "تم تسجيل الحضور عن بُعد.") : t("Checked in.", "تم تسجيل الحضور."));
    if (!r.success && r.status === 403 && place && fix) {
      tooFar(metersBetween(fix, place), place.radiusM, fix.accuracyM, day?.workMode === "hybrid" ? () => { setMode("remote"); void checkIn("remote"); } : undefined);
    } else failed(r);
  };

  const live = day ? liveSeconds(day, now) : { worked: 0, away: 0, out: 0 };
  const onBreak = day?.currentBreak ?? null;
  const breakFor = onBreak ? Math.max(0, Math.floor((now - Date.parse(onBreak.startedAt)) / 1000)) : 0;
  const label = (l: { en: string; ar: string }) => (isAr ? l.ar : l.en);

  return (
    <>
    <div className={`p-5 rounded-3xl rq-panel border border-white/5 space-y-4 ${className}`}>
      {locationCard}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white flex items-center gap-2"><LogIn className="w-4 h-4 text-cyan-400" />{t("My attendance today", "حضوري اليوم")}</h3>
        {day && <Badge tone={onBreak ? "amber" : running ? "green" : "grey"}>{onBreak ? t("On a break", "في استراحة") : running ? t("Working", "يعمل الآن") : label(MODE_LABEL[day.workMode])}</Badge>}
      </div>

      {day?.record ? (
        <div>
          <p className={`text-3xl font-black tabular-nums tracking-tight ${onBreak ? "text-amber-400" : "text-white"}`} dir="ltr" style={{ textAlign: isAr ? "right" : "left" }}>{clockText(onBreak ? breakFor : live.worked, isAr)}</p>
          <p className="mt-1 text-xs text-white/60">
            {onBreak ? `${label(BREAK_LABEL[onBreak.kind])} · ${t("worked", "عملت")} ${minutesText(live.worked, isAr)}`
              : `${t("In", "الحضور")} ${fmtTime(day.record.clock_in_at, isAr)}${day.record.clock_out_at ? ` · ${t("Out", "الانصراف")} ${fmtTime(day.record.clock_out_at, isAr)}` : ""} · ${label(MODE_LABEL[day.record.work_mode ?? "onsite"])}`}
          </p>
        </div>
      ) : <p className="text-xs text-white/60">{t("You have not checked in yet.", "لم تسجّل حضورك بعد.")}</p>}

      {day?.missingCheckOut && <p className="text-xs text-amber-400">{t("You didn't check out, so these hours are not counted. Check in again to continue.", "لم تسجّل انصرافك، لذلك لم تُحسب هذه الساعات. سجّل حضورك مجددًا للمتابعة.")}</p>}

      {day && !running && (
        <>
          {day.workMode === "hybrid" && (
            <div role="radiogroup" aria-label={t("Where are you working?", "من أين تعمل؟")} className="rqx-seg is-fill">
              {(["onsite", "remote"] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
                  className={mode === m ? "is-on" : ""}>
                  {m === "onsite" ? <Building2 className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}{label(MODE_LABEL[m])}
                </button>
              ))}
            </div>
          )}
          <button disabled={busy} onClick={() => void checkIn(mode)} className={`${btn} w-full bg-cyan-500 text-black hover:bg-cyan-400`}><LogIn className="w-3.5 h-3.5" />{day.record ? t("Check in again", "تسجيل الحضور مجددًا") : t("Check in", "تسجيل الحضور")}</button>
          {mode === "remote" && <p className="text-[11px] text-white/50">{t("Remote check-ins don't use your location.", "الحضور عن بُعد لا يستخدم موقعك.")}</p>}
        </>
      )}

      {running && (onBreak ? (
        <button disabled={busy} onClick={() => void send(() => raqimoApi.endBreak(), t("Welcome back.", "أهلًا بعودتك.")).then(failed)} className={`${btn} w-full bg-cyan-500 text-black hover:bg-cyan-400`}><Play className="w-3.5 h-3.5" />{t("Back to work", "العودة للعمل")}</button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {BREAKS.map(({ kind, Icon }) => (
            <button key={kind} disabled={busy} onClick={() => void send(() => raqimoApi.startBreak(kind), t("Break started.", "بدأت الاستراحة.")).then(failed)} className={`${btn} bg-white/5 text-white/80 hover:bg-white/10`}><Icon className="w-3.5 h-3.5 text-cyan-400" />{label(BREAK_LABEL[kind])}</button>
          ))}
        </div>
      ))}
      {running && <button disabled={busy} onClick={() => void send(() => raqimoApi.clockOut(), t("Checked out.", "تم تسجيل الانصراف.")).then(failed)} className={`${btn} w-full bg-white/10 text-white hover:bg-white/15`}><LogOut className="w-3.5 h-3.5" />{t("Check out", "تسجيل الانصراف")}</button>}

      {!!day?.breaks.length && (
        <ul className="space-y-1.5 border-t border-white/10 pt-3">
          {day.breaks.map((b) => (
            <li key={b.startedAt} className="flex items-center justify-between gap-2 text-[11px] text-white/60">
              <span>{label(BREAK_LABEL[b.kind])}</span>
              <span className="tabular-nums">{fmtTime(b.startedAt, isAr)} – {b.endedAt ? fmtTime(b.endedAt, isAr) : t("now", "الآن")}</span>
            </li>
          ))}
          <li className="flex items-center justify-between gap-2 text-[11px] font-bold text-white/80"><span>{t("Time off work", "إجمالي وقت الراحة")}</span><span className="tabular-nums">{minutesText(live.away + live.out, isAr)}</span></li>
        </ul>
      )}
      {msg && <p role="status" className={`text-[11px] ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
    </div>
    {day && side?.(day, now, day.record && running ? (day.record.work_mode === "onsite" ? "onsite" : "remote") : mode)}
    </>
  );
};
