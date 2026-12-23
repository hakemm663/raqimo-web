import { workedText } from "./ui";

export type WorkMode = "onsite" | "remote" | "hybrid";
export type SessionMode = Exclude<WorkMode, "hybrid">;
export type BreakKind = "lunch" | "prayer" | "short" | "other";
export type BreakRow = { kind: BreakKind | "away"; startedAt: string; endedAt: string | null };
export type Geofence = { lat: number; lng: number; radiusM: number };
export type AttendanceDay = {
  state: "not_started" | "on_shift" | "done";
  record: { clock_in_at: string; clock_out_at: string | null; within_geofence: boolean | null; work_mode: WorkMode } | null;
  workMode: WorkMode; breaks: BreakRow[]; currentBreak: BreakRow | null; geofence: Geofence | null;
};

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
export function liveSeconds(day: Pick<AttendanceDay, "record" | "breaks">, now: number) {
  if (!day.record) return { worked: 0, away: 0 };
  const end = day.record.clock_out_at ? ms(day.record.clock_out_at) : now;
  const away = day.breaks.reduce((sum, b) => sum + Math.max(0, (b.endedAt ? ms(b.endedAt) : end) - ms(b.startedAt)), 0);
  return { worked: Math.max(0, Math.floor((end - ms(day.record.clock_in_at) - away) / 1000)), away: Math.floor(away / 1000) };
}
export function clockText(seconds: number, isAr: boolean) {
  const f = (n: number) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { minimumIntegerDigits: 2 });
  return `${f(Math.floor(seconds / 3600))}:${f(Math.floor(seconds / 60) % 60)}:${f(seconds % 60)}`;
}
export const minutesText = (seconds: number, isAr: boolean) => workedText(Math.floor(seconds / 60), isAr);
