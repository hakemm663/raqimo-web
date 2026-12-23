import { DateField } from "@/src/components/ui/date-field";
import { Avatar } from "../../../components/v2/Avatar";
import { SelectField } from "@/src/components/ui/select-field";
import React, { useMemo, useState } from "react";
import { confirmDialog } from "@/src/components/ConfirmHost";
import { CalendarDays, Clock, MapPin, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { PageHeader } from "../shared/PageHeader";
import { MODE_LABEL } from "../../hr/attendance";
import { LocationAttendancePanel } from "./LocationAttendancePanel";
import { Shift, hrApi } from "../../hr/hrApi";
import {
  Badge, DAYS, Empty, ErrorBox, Field, Loading, Modal, btnGhost, btnPrimary, cairoToday, card, fmtDate, fmtTime, input, tile, useHrContext, useLoad, workedText,
} from "../../hr/ui";

// ── Attendance ───────────────────────────────────────────────────────────────
export const AttendancePage: React.FC = () => {
  const { t, isAr, isManager, roleKnown } = useHrContext();
  const [date, setDate] = useState(cairoToday());
  const log = useLoad(() => (isManager ? hrApi.attendance({ from: date, to: date }) : hrApi.attendance({})), [date, isManager], roleKnown);
  const ov = useLoad(() => hrApi.overview(), [], roleKnown && isManager);
  const absent = useMemo(() => (date === cairoToday() ? (ov.data?.directory ?? []).filter((d) => d.today === "not_in" || d.today === "on_leave") : []), [ov.data, date]);
  const refresh = () => { void log.reload(); if (isManager) void ov.reload(); };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader icon={<MapPin className="w-5 h-5" />}
        breadcrumb={t("Team / Attendance", "الفريق / الحضور")}
        title={t("Attendance", "الحضور والانصراف")}
        subtitle={isManager
          ? t("Set your workplace on the map and each person's work mode in Employees. On-site check-ins must be inside the area, remote ones need no location, and hybrid staff choose each day.", "حدّد مكان العمل على الخريطة ونظام عمل كل موظف من صفحة الموظفين. الحضور من المقر يكون داخل النطاق، وعن بُعد بدون موقع، والهجين يختار كل يوم.")
          : t("Check in when you start, record your breaks, and check out when you finish.", "سجّل حضورك عند البدء، واستراحاتك، وانصرافك عند الانتهاء.")} />

      <LocationAttendancePanel isAr={isAr} onAttendanceChange={refresh} />

      <div className={`${card} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><Clock className="w-4 h-4 text-cyan-400" />{isManager ? t("Daily attendance log", "سجل الحضور اليومي") : t("My attendance history", "سجل حضوري")}</h3>
          {isManager && <DateField value={date} max={cairoToday()} onChange={(e) => setDate(e.target.value || cairoToday())} className={`${input} w-auto`} />}
        </div>
        {log.error && <ErrorBox message={log.error} onRetry={log.reload} />}
        {log.loading && !log.data ? <Loading /> : (log.data ?? []).length === 0 ? (
          <Empty icon={<Clock className="w-5 h-5" />} title={isManager ? t("No check-ins on this day", "لا يوجد تسجيل حضور في هذا اليوم") : t("No attendance yet", "لا يوجد حضور بعد")}
            hint={isManager ? t("Check-ins appear here as your team arrives.", "سيظهر التسجيل هنا عند وصول الفريق.") : t("Use “Check in” above when you arrive.", "استخدم «تسجيل الحضور» أعلاه عند الوصول.")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-white/50 text-start border-b border-white/10">
                {[isManager ? t("Employee", "الموظف") : t("Date", "التاريخ"), t("In", "دخول"), t("Out", "خروج"), t("Breaks", "الاستراحات"), t("Worked", "مدة العمل"), t("Status", "الحالة")].map((h) => <th key={h} className="py-2 px-2 text-start font-semibold">{h}</th>)}
              </tr></thead>
              <tbody>
                {(log.data ?? []).map((r) => (
                  <tr key={r.id} className="border-b border-white/5">
                    <td className="py-2.5 px-2 text-white font-semibold">{isManager ? <><span className="inline-block align-middle me-2"><Avatar kind="person" name={r.employee?.fullName ?? t("Team member", "عضو فريق")} size={26} /></span>{r.employee?.fullName ?? t("Team member", "عضو فريق")} <span className="text-[10px] font-mono text-white/40">{r.employee?.employeeCode}</span></> : fmtDate(r.work_date, isAr)}</td>
                    <td className="py-2.5 px-2 font-mono text-white/80">{fmtTime(r.clock_in_at, isAr)}</td>
                    <td className="py-2.5 px-2 font-mono text-white/80">{r.clock_out_at ? fmtTime(r.clock_out_at, isAr) : r.missingCheckOut ? <Badge tone="rose">{t("No check-out", "لم يسجّل الانصراف")}</Badge> : r.breaks?.some((b) => !b.endedAt) ? <Badge tone="amber">{t("On a break", "في استراحة")}</Badge> : <Badge tone="green">{t("On shift", "في الوردية")}</Badge>}</td>
                    <td className="py-2.5 px-2 font-mono text-white/80">{r.breakMinutes ? workedText(r.breakMinutes, isAr) : "—"}</td>
                    <td className="py-2.5 px-2 font-mono text-white/80">{r.missingCheckOut ? "—" : workedText(r.workedMinutes ?? 0, isAr)}{r.activeMinutes != null && <span className="block text-[10px] text-white/50">{t("Active in Raqimo", "نشط في رقيمو")} {workedText(r.activeMinutes, isAr)}</span>}</td>
                    <td className="py-2.5 px-2 space-x-1 rtl:space-x-reverse">
                      {r.late_minutes > 0 ? <Badge tone="amber">{t(`Late ${r.late_minutes}m`, `متأخر ${r.late_minutes} د`)}</Badge> : <Badge tone="green">{t("On time", "في الموعد")}</Badge>}
                      {r.work_mode && r.work_mode !== "onsite" && <Badge tone="cyan">{isAr ? MODE_LABEL[r.work_mode].ar : MODE_LABEL[r.work_mode].en}</Badge>}
                      {r.within_geofence === true ? <Badge tone="cyan">{t(`Inside area${r.distance_m != null ? ` · ${r.distance_m}m` : ""}`, `داخل النطاق${r.distance_m != null ? ` · ${r.distance_m}م` : ""}`)}</Badge>
                        : r.within_geofence === null && r.work_mode !== "remote" ? <Badge>{t("No workplace set", "مكان العمل غير محدد")}</Badge> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {isManager && absent.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2">
            <p className="text-xs font-bold text-white/70">{t("Not checked in yet", "لم يسجّلوا الحضور بعد")} ({absent.length})</p>
            <div className="flex flex-wrap gap-2">{absent.map((a) => <Badge key={a.id} tone={a.today === "on_leave" ? "cyan" : "rose"}>{a.fullName}{a.today === "on_leave" ? ` · ${t("on leave", "في إجازة")}` : ""}</Badge>)}</div>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Shifts ───────────────────────────────────────────────────────────────────
const dayList = (days: number[], isAr: boolean) => days.map((d) => (isAr ? DAYS[d].ar : DAYS[d].en)).join(isAr ? "، " : ", ");
const hours = (s: Shift) => {
  const [a, b] = [s.startTime, s.endTime].map((x) => { const [h, m] = x.split(":").map(Number); return h * 60 + m; });
  const m = (b - a + 1440) % 1440;
  return `${Math.floor(m / 60)}${m % 60 ? `.${Math.round((m % 60) / 6)}` : ""}h`;
};

export const ShiftsPage: React.FC = () => {
  const { t, isAr, isManager, roleKnown, pushToast } = useHrContext();
  const shifts = useLoad(() => hrApi.shifts(), [], roleKnown);
  const emps = useLoad(() => hrApi.employees("active"), [], roleKnown && isManager);
  const me = useLoad(() => hrApi.me(), [], roleKnown && !isManager);
  const [edit, setEdit] = useState<Shift | "new" | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const assign = async (empId: string, shiftId: string) => {
    setSavingId(empId); setErr(null);
    try {
      const e = await hrApi.updateEmployee(empId, { shiftId: shiftId || null });
      emps.setData((p) => (p ?? []).map((x) => (x.id === e.id ? e : x)));
      pushToast(t("Shift assigned", "تم تعيين الوردية"), e.fullName, "success");
    } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setSavingId(null); }
  };
  const remove = async (s: Shift) => {
    if (!(await confirmDialog({ tone: "danger", title: t(`Delete the "${s.name}" shift?`, `حذف وردية "${s.name}"؟`), description: t("Employees on it will have no shift.", "سيصبح الموظفون عليها بدون وردية."), confirmLabel: t("Delete shift", "حذف الوردية") }))) return;
    try { await hrApi.removeShift(s.id); shifts.setData((p) => (p ?? []).filter((x) => x.id !== s.id)); void emps.reload(); }
    catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader icon={<CalendarDays className="w-5 h-5" />} breadcrumb={t("Team / Shifts & schedule", "الفريق / الورديات")}
        title={t("Shifts & Schedule", "الورديات والجدول")}
        subtitle={t("Define working hours once, assign them to people. Late arrivals are measured against the shift start plus the grace period.", "حدّد ساعات العمل مرة واحدة وعيّنها للموظفين. يُحسب التأخير من بداية الوردية بعد فترة السماح.")}
        actions={isManager ? <button onClick={() => setEdit("new")} className={btnPrimary}><Plus className="w-3.5 h-3.5" />{t("New shift", "وردية جديدة")}</button> : undefined} />
      {(shifts.error || err) && <ErrorBox message={(shifts.error || err)!} onRetry={shifts.error ? shifts.reload : undefined} />}

      {!isManager && roleKnown ? (
        me.loading ? <Loading /> : (
          <div className={`${card} space-y-2`}>
            <p className="text-xs text-white/60">{t("My shift", "ورديتي")}</p>
            {me.data?.shift ? (<>
              <p className="text-xl font-black text-white">{me.data.shift.name}</p>
              <p className="text-sm font-mono text-cyan-400">{me.data.shift.startTime} – {me.data.shift.endTime}</p>
              <p className="text-xs text-white/60">{dayList(me.data.shift.workDays, isAr)} · {t(`${me.data.shift.graceMinutes} min grace`, `سماح ${me.data.shift.graceMinutes} دقيقة`)}</p>
            </>) : <p className="text-sm text-white/60">{t("No shift assigned yet — ask your manager.", "لا توجد وردية بعد — اسأل مديرك.")}</p>}
          </div>
        )
      ) : shifts.loading && !shifts.data ? <Loading /> : (
        <>
          {(shifts.data ?? []).length === 0 ? (
            <div className={card}><Empty icon={<Clock className="w-5 h-5" />} title={t("No shifts yet", "لا توجد ورديات بعد")}
              hint={t("Create your working hours, for example 09:00–17:00 Sunday to Thursday.", "أنشئ ساعات العمل، مثل 09:00–17:00 من الأحد إلى الخميس.")}
              action={<button onClick={() => setEdit("new")} className={btnPrimary}><Plus className="w-3.5 h-3.5" />{t("New shift", "وردية جديدة")}</button>} /></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(shifts.data ?? []).map((s) => {
                const count = (emps.data ?? []).filter((e) => e.shiftId === s.id).length;
                return (
                  <div key={s.id} className={`${card} space-y-2`}>
                    <div className="flex items-center justify-between text-xs"><Clock className="w-4 h-4 text-cyan-400" /><span className="font-mono font-bold text-emerald-400">{hours(s)} / {t("day", "يوم")}</span></div>
                    <h4 className="text-sm font-black text-white">{s.name}</h4>
                    <p className="text-xs font-mono text-white/70">{s.startTime} – {s.endTime}</p>
                    <p className="text-[11px] text-white/50">{dayList(s.workDays, isAr)} · {t(`${s.graceMinutes} min grace`, `سماح ${s.graceMinutes} د`)}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-white/50 flex items-center gap-1"><UsersRound className="w-3 h-3" />{count}</span>
                      <div className="flex gap-1">
                        <button aria-label={t("Edit", "تعديل")} onClick={() => setEdit(s)} className="p-2 rounded-xl text-white/60 hover:bg-white/5 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                        <button aria-label={t("Delete", "حذف")} onClick={() => void remove(s)} className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className={`${card} space-y-3`}>
            <h3 className="text-sm font-bold text-white">{t("Who works which shift", "من يعمل في أي وردية")}</h3>
            {emps.loading && !emps.data ? <Loading /> : (emps.data ?? []).length === 0 ? <p className="text-xs text-white/50">{t("Add employees first.", "أضف موظفين أولًا.")}</p> : (
              <div className="space-y-2">
                {(emps.data ?? []).map((e) => (
                  <div key={e.id} className={`${tile} flex flex-wrap items-center justify-between gap-2 text-xs`}>
                    <div className="flex items-center gap-3 min-w-0"><Avatar kind="person" name={e.fullName} size={32} /><div className="min-w-0"><p className="font-bold text-white">{e.fullName}</p><p className="text-[11px] text-white/50">{e.department || "—"}</p></div></div>
                    <SelectField disabled={savingId === e.id} value={e.shiftId ?? ""} onChange={(ev) => void assign(e.id, ev.target.value)} className={`${input} w-auto min-w-[220px]`}>
                      <option value="">{t("No shift", "بدون وردية")}</option>
                      {(shifts.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
                    </SelectField>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
      {edit && <ShiftForm shift={edit === "new" ? null : edit} onClose={() => setEdit(null)}
        onSaved={(s) => { shifts.setData((p) => { const r = p ?? []; return r.some((x) => x.id === s.id) ? r.map((x) => (x.id === s.id ? s : x)) : [...r, s]; }); setEdit(null); void emps.reload(); }} />}
    </div>
  );
};

const ShiftForm: React.FC<{ shift: Shift | null; onClose: () => void; onSaved: (s: Shift) => void }> = ({ shift, onClose, onSaved }) => {
  const { t, isAr } = useHrContext();
  const [f, setF] = useState<Omit<Shift, "id">>(shift ?? { name: "", startTime: "09:00", endTime: "17:00", workDays: [0, 1, 2, 3, 4], graceMinutes: 10 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.workDays.length) { setErr(t("Give the shift a name and at least one day.", "أدخل اسمًا ويومًا واحدًا على الأقل.")); return; }
    setBusy(true); setErr(null);
    try { onSaved(shift ? await hrApi.updateShift(shift.id, { ...f, name: f.name.trim() }) : await hrApi.createShift({ ...f, name: f.name.trim() })); }
    catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(false); }
  };
  return (
    <Modal title={shift ? t("Edit shift", "تعديل الوردية") : t("New shift", "وردية جديدة")} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t("Name", "الاسم")}><input autoFocus className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t("Standard office", "دوام المكتب")} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label={t("Starts", "تبدأ")}><input type="time" className={input} value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></Field>
          <Field label={t("Ends", "تنتهي")}><input type="time" className={input} value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></Field>
          <Field label={t("Grace (min)", "سماح (د)")}><input type="number" min={0} max={240} className={input} value={f.graceMinutes} onChange={(e) => setF({ ...f, graceMinutes: Number(e.target.value) })} /></Field>
        </div>
        <Field label={t("Working days", "أيام العمل")}>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d, i) => {
              const on = f.workDays.includes(i);
              return <button type="button" key={i} onClick={() => setF({ ...f, workDays: on ? f.workDays.filter((x) => x !== i) : [...f.workDays, i].sort() })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${on ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/50"}`}>{isAr ? d.ar : d.en}</button>;
            })}
          </div>
        </Field>
        {err && <ErrorBox message={err} />}
        <div className="flex gap-2"><button type="submit" disabled={busy} className={`${btnPrimary} flex-1`}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save shift", "حفظ الوردية")}</button><button type="button" onClick={onClose} className={btnGhost}>{t("Cancel", "إلغاء")}</button></div>
      </form>
    </Modal>
  );
};
