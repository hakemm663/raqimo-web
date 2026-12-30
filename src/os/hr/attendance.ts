import { workedText } from "./ui";

export type WorkMode = "onsite" | "remote" | "hybrid";
export type SessionMode = Exclude<WorkMode, "hybrid">;
export type BreakKind = "lunch" | "prayer" | "short" | "other";
export type BreakRow = { kind: BreakKind | "away"; startedAt: string; endedAt: string | null };
export type Geofence = { lat: number; lng: number; radiusM: number };
export type AttendanceDay = {
  state: "not_started" | "on_shift" | "done";
  record: { clock_in_at: string; clock_out_at: string | null; within_geofence: boolean | null; work_mode: WorkMode; lat?: number | null; lng?: number | null; distance_m?: number | null } | null;
  /** Nobody checked out and the day is too old to still be running: its hours are unknown. */
  missingCheckOut?: boolean;
  workMode: WorkMode; breaks: BreakRow[]; currentBreak: BreakRow | null; geofence: Geofence | null;
  presence?: { activeMinutes: number; lastSeenAt: string } | null;
  shift?: { name: string; startTime: string; endTime: string; workDays: number[] } | null;
  tasks?: { open: number; doneToday: number; now: { id: string; title: string; status: string; dueDate: string | null }[] };
};
/** Sent on `window` after any attendance change, so every part of the app follows the same day. */
export const ATTENDANCE_CHANGED = "raqimo:attendance";
/** Sent when someone back from being away has said what it was. */
export const AWAY_ANSWERED = "raqimo:attendance-away";


type Label = { en: string; ar: string };
export const MODE_LABEL: Record<WorkMode, Label> = {
  onsite: { en: "On-site", ar: "من مقر العمل" }, remote: { en: "Remote", ar: "عن بُعد" }, hybrid: { en: "Hybrid", ar: "هجين" },
};
export const BREAK_LABEL: Record<BreakRow["kind"], Label> = {
  lunch: { en: "Lunch", ar: "غداء" }, prayer: { en: "Prayer", ar: "صلاة" }, short: { en: "Short break", ar: "استراحة قصيرة" },
  other: { en: "Other", ar: "أخرى" }, away: { en: "Checked out", ar: "انصراف مؤقت" },
};

const ms = (iso: string) => Date.parse(iso);
/** Same rule as the server: out (or now) - in - breaks. Seconds, so the card can tick. */
export function liveSeconds(day: Pick<AttendanceDay, "record" | "breaks" | "missingCheckOut">, now: number) {
  if (!day.record || day.missingCheckOut) return { worked: 0, away: 0, out: 0 };
  const end = day.record.clock_out_at ? ms(day.record.clock_out_at) : now;
  const sum = (rows: BreakRow[]) => rows.reduce((s, b) => s + Math.max(0, (b.endedAt ? ms(b.endedAt) : end) - ms(b.startedAt)), 0);
  // "away" is a check-out followed by a new check-in: off work, but nobody's break.
  const out = sum(day.breaks.filter((b) => b.kind === "away")), away = sum(day.breaks.filter((b) => b.kind !== "away"));
  return { worked: Math.max(0, Math.floor((end - ms(day.record.clock_in_at) - away - out) / 1000)), away: Math.floor(away / 1000), out: Math.floor(out / 1000) };
}
export function clockText(seconds: number, isAr: boolean) {
  const f = (n: number) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { minimumIntegerDigits: 2 });
  return `${f(Math.floor(seconds / 3600))}:${f(Math.floor(seconds / 60) % 60)}:${f(seconds % 60)}`;
}
export const minutesText = (seconds: number, isAr: boolean) => workedText(Math.floor(seconds / 60), isAr);

const cairoMinutes = (iso: string) => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)).split(":").map(Number);
  return p[0] * 60 + p[1];
};
const hm = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export type Segment = { from: number; to: number; kind: "work" | BreakRow["kind"]; live: boolean };

/**
 * The day as one bar, in minutes of the Cairo clock: the shift, stretched to fit what
 * really happened. Counting on from check-in keeps a night shift in one piece.
 */
export function dayTimeline(day: Pick<AttendanceDay, "record" | "breaks" | "shift" | "missingCheckOut">, now: number) {
  if (!day.record || day.missingCheckOut) return null;
  const inAt = ms(day.record.clock_in_at), start = cairoMinutes(day.record.clock_in_at);
  const at = (t: number) => start + (t - inAt) / 60_000;
  const open = !day.record.clock_out_at, end = at(open ? now : ms(day.record.clock_out_at!));
  const segments: Segment[] = [];
  let cursor = start;
  for (const b of day.breaks) {
    const from = at(ms(b.startedAt)), to = b.endedAt ? at(ms(b.endedAt)) : end;
    if (from > cursor) segments.push({ from: cursor, to: from, kind: "work", live: false });
    segments.push({ from, to, kind: b.kind, live: open && !b.endedAt });
    cursor = to;
  }
  if (end > cursor || !segments.length) segments.push({ from: cursor, to: end, kind: "work", live: open });
  let shift: { from: number; to: number } | null = null;
  if (day.shift) {
    let from = hm(day.shift.startTime);
    if (from - start > 720) from -= 1440; else if (start - from > 720) from += 1440;
    shift = { from, to: from + ((hm(day.shift.endTime) - hm(day.shift.startTime) + 1440) % 1440 || 1440) };
  }
  const window = { from: Math.min(start, shift?.from ?? start), to: Math.max(end, shift?.to ?? start + 60) };
  return { segments, shift, window, now: end, live: open };
}
/** Minutes of the clock → 14:05, also past midnight. */
export const minuteText = (m: number, isAr: boolean) => {
  const f = (n: number) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { minimumIntegerDigits: 2 });
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${f(Math.floor(x / 60))}:${f(x % 60)}`;
};
