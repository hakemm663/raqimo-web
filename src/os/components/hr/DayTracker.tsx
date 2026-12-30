import React from "react";
import { Activity, CheckCircle2, Coffee, Hourglass, LogOut, MapPin, Radio } from "lucide-react";
import { RaqimoMap, type MapPin as Pin } from "../../../components/maps/RaqimoMap";
import { distanceText } from "../../../lib/location";
import { Badge } from "../../hr/ui";
import { BREAK_LABEL, dayTimeline, liveSeconds, minutesText, minuteText, type AttendanceDay } from "../../hr/attendance";

const card = "p-5 rounded-3xl rq-panel border border-white/5 space-y-5";
const STATUS: Record<string, [string, string]> = {
  backlog: ["Backlog", "قائمة الانتظار"], todo: ["To do", "للتنفيذ"], in_progress: ["In progress", "قيد التنفيذ"], review: ["In review", "قيد المراجعة"], blocked: ["Blocked", "متوقفة"],
};

/** A remote working day at a glance: the shift filling up, breaks, and the work in hand. */
export const DayTracker: React.FC<{ isAr: boolean; day: AttendanceDay; now: number }> = ({ isAr, day, now }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const line = dayTimeline(day, now);
  const { worked, away, out } = liveSeconds(day, now);
  const n = (x: number) => x.toLocaleString(isAr ? "ar-EG" : "en-US");
  const span = line ? line.window.to - line.window.from : 1;
  const pct = (m: number) => line ? ((m - line.window.from) / span) * 100 : 0;
  const goal = line?.shift ? line.shift.to - line.shift.from : null;
  const done = goal ? Math.min(100, Math.round((worked / 60 / goal) * 100)) : null;
  const paused = !!day.currentBreak;
  const status = !day.record ? t("Not started", "لم يبدأ") : day.missingCheckOut ? t("No check-out", "لا يوجد انصراف") : paused ? t("Paused", "متوقف مؤقتًا") : line?.live ? t("Live", "مباشر") : t("Finished", "انتهى");
  const stats = [
    { Icon: Hourglass, label: t("Worked", "وقت العمل"), value: minutesText(worked, isAr) },
    { Icon: Coffee, label: t("Breaks", "الاستراحات"), value: minutesText(away, isAr) },
    ...(out ? [{ Icon: LogOut, label: t("Checked out", "انصراف"), value: minutesText(out, isAr) }] : []),
    ...(day.record?.work_mode !== "onsite" ? [{ Icon: Activity, label: t("Active in Raqimo", "نشط في رقيمو"), value: minutesText((day.presence?.activeMinutes ?? 0) * 60, isAr) }] : []),
    { Icon: CheckCircle2, label: t("Tasks finished today", "مهام أُنجزت اليوم"), value: n(day.tasks?.doneToday ?? 0) },
  ];
  const C = 2 * Math.PI * 42;

  return (
    <section className={card} aria-label={t("My working day", "يوم عملي")}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-white"><Radio className="size-4 text-cyan-400" />{t("My working day", "يوم عملي")}</h3>
          <p className="mt-0.5 text-[11px] text-white/60">{day.shift ? `${day.shift.name} · ${minuteText(toMin(day.shift.startTime), isAr)} – ${minuteText(toMin(day.shift.endTime), isAr)}` : t("No shift set", "لا توجد وردية")}</p>
        </div>
        <Badge tone={paused || day.missingCheckOut ? "amber" : line?.live ? "green" : "grey"}>{line?.live && !paused && <i className="rq-live-dot" aria-hidden="true" />}{status}</Badge>
      </header>

      <div className="flex flex-col items-center gap-5 sm:flex-row">
        {done !== null && (
          <div className="relative size-28 shrink-0" role="img" aria-label={t(`${done}% of the shift worked`, `تم ${n(done)}٪ من الوردية`)}>
            <svg viewBox="0 0 100 100" className="size-full -rotate-90">
              <defs><linearGradient id="rq-day-ring" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2680eb" /><stop offset="1" stopColor="#10b981" /></linearGradient></defs>
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="9" className="rq-day-ring-bg" />
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="9" strokeLinecap="round" stroke={paused ? "#f59e0b" : "url(#rq-day-ring)"} strokeDasharray={C} strokeDashoffset={C * (1 - done / 100)} style={{ transition: "stroke-dashoffset 1s linear, stroke .3s" }} />
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center"><b className="text-xl font-black tabular-nums text-white">{n(done)}%</b><span className="text-[10px] text-white/60">{t("of shift", "من الوردية")}</span></div>
          </div>
        )}
        <dl className="grid w-full grid-cols-2 gap-2">
          {stats.map(({ Icon, label, value }) => (
            <div key={label} className="rounded-2xl bg-white/5 px-3 py-2.5">
              <dt className="flex items-center gap-1.5 text-[11px] text-white/60"><Icon className="size-3.5 text-cyan-400" />{label}</dt>
              <dd className="mt-1 text-sm font-black tabular-nums text-white">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {line ? (
        <div>
          <div className="rq-day-bar" role="img" aria-label={line.segments.map((s) => `${s.kind === "work" ? t("Work", "عمل") : isAr ? BREAK_LABEL[s.kind].ar : BREAK_LABEL[s.kind].en} ${minuteText(s.from, isAr)}–${minuteText(s.to, isAr)}`).join(", ")}>
            {line.segments.map((s) => (
              <span key={`${s.kind}${s.from}`} title={`${s.kind === "work" ? t("Work", "عمل") : isAr ? BREAK_LABEL[s.kind].ar : BREAK_LABEL[s.kind].en} · ${minuteText(s.from, isAr)} – ${minuteText(s.to, isAr)}`}
                className={`rq-day-seg ${s.kind === "work" ? "is-work" : s.kind === "away" ? "is-away" : "is-break"} ${s.live ? "is-live" : ""}`} style={{ insetInlineStart: `${pct(s.from)}%`, width: `${Math.max(0.6, pct(s.to) - pct(s.from))}%` }} />
            ))}
            {line.live && <i className={`rq-day-now ${paused ? "is-paused" : ""}`} style={{ insetInlineStart: `${pct(line.now)}%` }} />}
          </div>
          <div className="mt-2 flex justify-between text-[10px] tabular-nums text-white/60"><span>{minuteText(line.window.from, isAr)}</span><span>{minuteText((line.window.from + line.window.to) / 2, isAr)}</span><span>{minuteText(line.window.to, isAr)}</span></div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/60">
            {([["is-work", t("Work", "عمل")], ["is-break", t("Break", "استراحة")], ["is-away", t("Checked out", "انصراف")]] as const).map(([c, l]) => <span key={c} className="flex items-center gap-1.5"><i className={`rq-day-key ${c}`} />{l}</span>)}
          </p>
        </div>
      ) : <p className="rounded-2xl bg-white/5 p-4 text-center text-xs text-white/60">{t("Check in and your day starts filling here.", "سجّل حضورك وسيبدأ يومك بالظهور هنا.")}</p>}

      {!!day.tasks?.now.length && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-white">{t("What I'm working on", "ما أعمل عليه")} <span className="font-normal text-white/60">· {t(`${day.tasks.open} open`, `${n(day.tasks.open)} مفتوحة`)}</span></p>
          <ul className="space-y-1.5">
            {day.tasks.now.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2 text-xs text-white/80">
                <span className="truncate" dir="auto">{x.title}</span>
                <Badge tone={x.status === "in_progress" ? "cyan" : x.status === "blocked" ? "rose" : "grey"}>{STATUS[x.status]?.[isAr ? 1 : 0] ?? x.status}</Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-[11px] leading-5 text-white/50">{t("Your manager sees these same times. Remote attendance never records your screen, keys or location.", "يرى مديرك هذه الأوقات نفسها. حضور العمل عن بُعد لا يسجّل شاشتك أو كتابتك أو موقعك.")}</p>
    </section>
  );
};
const toMin = (x: string) => { const [h, m] = x.split(":").map(Number); return h * 60 + m; };

/** An on-site day: the workplace, its area, and where this person checked in. */
export const WorkplaceMap: React.FC<{ isAr: boolean; isDark: boolean; day: AttendanceDay }> = ({ isAr, isDark, day }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const g = day.geofence, r = day.record;
  if (!g) return null;
  const here = r?.lat != null && r.lng != null;
  const pins: Pin[] = [{ id: "work", lat: g.lat, lng: g.lng, kind: "shop", tone: "hub", label: t("Workplace", "مقر العمل") }, ...(here ? [{ id: "me", lat: r!.lat!, lng: r!.lng!, tone: "ok" as const, label: t("My check-in", "تسجيل حضوري") }] : [])];
  return (
    <section className={card}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white"><MapPin className="size-4 text-cyan-400" />{t("Workplace", "مقر العمل")}</h3>
        {here ? <Badge tone="green">{t("Checked in here", "سجّلت حضورك هنا")}{r?.distance_m != null ? ` · ${distanceText(r.distance_m, isAr)}` : ""}</Badge> : <Badge>{t(`Check in within ${distanceText(g.radiusM, isAr)}`, `سجّل الحضور في نطاق ${distanceText(g.radiusM, isAr)}`)}</Badge>}
      </header>
      <RaqimoMap pins={pins} circles={[{ id: "work", ...g, tone: "hub" }]} isAr={isAr} isDark={isDark} className="h-80" />
    </section>
  );
};
