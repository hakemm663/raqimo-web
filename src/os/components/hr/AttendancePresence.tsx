import React, { useCallback, useEffect, useRef, useState } from "react";
import { Coffee, MoonStar, Timer, Utensils, X } from "lucide-react";
import { raqimoApi } from "../../../lib/api";
import { ATTENDANCE_CHANGED, AWAY_ANSWERED, BREAK_LABEL, minutesText, type AttendanceDay, type BreakKind } from "../../hr/attendance";

/** Away this long and we ask; quiet this long and we stop counting. */
const ASK_AFTER_MS = 20 * 60_000;
const IDLE_AFTER_MS = 5 * 60_000;
const KINDS: { kind: BreakKind; Icon: typeof Coffee }[] = [{ kind: "lunch", Icon: Utensils }, { kind: "prayer", Icon: MoonStar }, { kind: "short", Icon: Coffee }, { kind: "other", Icon: Timer }];

/**
 * Follows a remote day anywhere in Raqimo. While the person is active it counts the
 * minute; after a gap it asks what the gap was, because being out of Raqimo is not the
 * same as not working. The question is a card beside the page, never over it, and can be
 * closed: then nothing is recorded as a break and the day goes on. Renders nothing on-site, on a break, or before check-in.
 */
export const AttendancePresence: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [counting, setCounting] = useState(false);
  const [gap, setGap] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const seen = useRef(Date.now());
  const input = useRef(Date.now());
  const asking = useRef(false);

  const load = useCallback(async () => {
    const r = await raqimoApi.attendanceToday();
    const d = r.success ? (r.data as AttendanceDay | undefined) : undefined;
    const on = !!d && d.state === "on_shift" && !d.currentBreak && !!d.record && d.record.work_mode !== "onsite" && "presence" in d;
    const last = d?.breaks?.reduce((m, b) => Math.max(m, b.endedAt ? Date.parse(b.endedAt) : 0), Date.parse(d.record?.clock_in_at ?? "") || 0) ?? 0;
    seen.current = Math.max(last, d?.presence ? Date.parse(d.presence.lastSeenAt) : 0) || Date.now();
    setCounting(on);
  }, []);
  useEffect(() => {
    void load();
    const again = () => void load();
    window.addEventListener(ATTENDANCE_CHANGED, again);
    return () => window.removeEventListener(ATTENDANCE_CHANGED, again);
  }, [load]);

  const beat = useCallback(async () => {
    if (asking.current || document.visibilityState !== "visible" || Date.now() - input.current > IDLE_AFTER_MS) return;
    const away = Date.now() - seen.current;
    if (away >= ASK_AFTER_MS) { asking.current = true; setGap(away); return; }
    const r = await raqimoApi.attendancePing();
    if (r.success) { if (r.data?.counted === false) setCounting(false); else seen.current = Date.now(); }
  }, []);
  useEffect(() => {
    if (!counting) return;
    void beat();
    const id = window.setInterval(() => void beat(), 60_000);
    const active = () => {
      const quiet = Date.now() - input.current;
      input.current = Date.now();
      if (quiet > IDLE_AFTER_MS) void beat();
    };
    const shown = () => { if (document.visibilityState === "visible") active(); };
    const events = ["pointerdown", "pointermove", "keydown", "scroll"] as const;
    for (const e of events) window.addEventListener(e, active, { passive: true });
    document.addEventListener("visibilitychange", shown);
    return () => { window.clearInterval(id); for (const e of events) window.removeEventListener(e, active); document.removeEventListener("visibilitychange", shown); };
  }, [counting, beat]);

  const answer = async (kind: BreakKind | null) => {
    setBusy(true);
    if (kind) await raqimoApi.logAway(kind); else await raqimoApi.attendancePing();
    seen.current = Date.now();
    asking.current = false;
    setBusy(false); setGap(null);
    window.dispatchEvent(new Event(AWAY_ANSWERED));
  };
  const t = (en: string, ar: string) => (isAr ? ar : en);
  if (gap === null) return null;
  return (
    <section role="status" aria-label={t("Welcome back", "أهلًا بعودتك")} dir={isAr ? "rtl" : "ltr"}
      className="rq-loc-card fixed inset-x-3 bottom-24 z-40! space-y-3 rounded-3xl p-4 sm:inset-x-auto sm:start-6 sm:w-96 lg:bottom-6 lg:start-72">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-white">{t("Welcome back", "أهلًا بعودتك")}</h2>
          <p className="text-xs leading-5 text-white/70">{t(`You were away from Raqimo for ${minutesText(gap / 1000, isAr)}. Was it a break?`, `كنت بعيدًا عن رقيمو لمدة ${minutesText(gap / 1000, isAr)}. هل كانت استراحة؟`)}</p>
        </div>
        <button type="button" disabled={busy} onClick={() => void answer(null)} aria-label={t("Close. No break is recorded.", "إغلاق. لن تُسجّل استراحة.")} className="-me-2 -mt-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-white/60 hover:text-white"><X className="size-4" /></button>
      </div>
      <button type="button" disabled={busy} onClick={() => void answer(null)} className="rq-loc-btn w-full">{t("I was working", "كنت أعمل")}</button>
      <div className="grid grid-cols-2 gap-2">
        {KINDS.map(({ kind, Icon }) => <button key={kind} type="button" disabled={busy} onClick={() => void answer(kind)} className="rq-loc-btn is-quiet"><Icon className="size-4" />{isAr ? BREAK_LABEL[kind].ar : BREAK_LABEL[kind].en}</button>)}
      </div>
    </section>
  );
};
