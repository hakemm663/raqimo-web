import React, { useEffect, useState } from "react";
import { UsersRound, UserPlus, Clock, MapPin, CalendarRange, LogIn, LogOut, Check, X } from "lucide-react";
import { PageHeader, GlassCard, Chips, StatusBadge, EmptyState, StatCard } from "../../../components/v2/ui";
import { osApi, Role } from "../../../lib/osApi";
import { Body, Field, Modal, ActionError, GhostButton, inputCls, label, STATUS_TONE, currentPosition, invalidateTeam, useAccess, useAction, useLang, useLoad, useTeam } from "../shared";

const ROLES: Role[] = ["admin", "accountant", "viewer", "sales", "staff", "cashier", "courier"];
const ROLE_HINT: Record<Role, [string, string]> = {
  owner: ["Everything", "كل شيء"],
  admin: ["Everything except removing the owner", "كل شيء عدا حذف المالك"],
  accountant: ["Invoices, expenses, payments, reports", "الفواتير والمصروفات والمدفوعات والتقارير"],
  viewer: ["Read-only view of the business", "عرض فقط"],
  sales: ["Leads, deals, follow-ups, orders — no expenses", "العملاء والصفقات والمتابعات والطلبات — بدون المصروفات"],
  staff: ["Counter sales, orders, stock, tasks — no finance", "الكاشير والطلبات والمخزون والمهام — بدون الحسابات"],
  courier: ["Only their own deliveries, tasks and attendance", "توصيلاته ومهامه وحضوره فقط"],
  cashier: ["Only the sales register on the store computer: sell, print receipts, open and close the cash drawer", "شاشة البيع فقط على جهاز المحل: البيع وطباعة الإيصالات وفتح وإغلاق الدرج"],
};

/** Team (owner creates employee accounts), attendance and leave. */
export const TeamPage: React.FC<{ initial?: "team" | "attendance" | "leave" }> = ({ initial = "team" }) => {
  const { t } = useLang();
  const { isManager } = useAccess();
  const [tab, setTab] = useState(initial === "team" && !isManager ? "attendance" : initial);
  useEffect(() => { if (!isManager && tab === "team") setTab("attendance"); }, [isManager, tab]);
  return (
    <div className="space-y-6">
      <PageHeader breadcrumb={t("TEAM", "الفريق")} title={isManager ? t("Your team", "فريقك") : t("My work day", "يوم عملي")}
        subtitle={isManager ? t("Create employee accounts, give each the right access, and see who's in today.", "أنشئ حسابات الموظفين وامنح كلًا الصلاحية المناسبة، وتابع الحضور اليوم.") : t("Clock in and out, and request time off.", "سجّل حضورك وانصرافك واطلب إجازة.")}
        icon={<UsersRound className="w-5 h-5" />} />
      <Chips value={tab} onChange={(v) => setTab(v as typeof tab)} items={[
        ...(isManager ? [{ id: "team", label: t("Members", "الأعضاء") }] : []),
        { id: "attendance", label: t("Attendance", "الحضور") }, { id: "leave", label: t("Leave", "الإجازات") },
      ]} />
      {tab === "team" && <Members />}
      {tab === "attendance" && <Attendance />}
      {tab === "leave" && <Leave />}
    </div>
  );
};

const Members: React.FC = () => {
  const { t, isAr, date } = useLang();
  const { role: myRole } = useAccess();
  const list = useLoad(() => osApi.team.list());
  const [adding, setAdding] = useState(false);
  const act = useAction();
  const change = async (userId: string, role: Role) => { const r = await act.run(() => osApi.team.changeRole(userId, role)); if (r.success) { invalidateTeam(); void list.reload(); } };
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><button className="rqx-btn" onClick={() => setAdding(true)}><UserPlus className="w-4 h-4" />{t("Add employee", "إضافة موظف")}</button></div>
      <ActionError error={act.error} />
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && (list.data?.length ?? 0) <= 1}
        emptyNode={<EmptyState icon={<UsersRound className="w-6 h-6" />} title={t("Just you so far", "أنت فقط حتى الآن")} body={t("Add your cashier, courier or sales rep — each gets their own login and only what their job needs.", "أضف الكاشير أو المندوب أو مسؤول المبيعات — لكل منهم حسابه وما يحتاجه فقط.")} action={<button className="rqx-btn" onClick={() => setAdding(true)}>{t("Add your first employee", "أضف أول موظف")}</button>} />}>
        <ul className="space-y-2.5">
          {(list.data ?? []).map((m) => (
            <li key={m.userId}>
              <GlassCard className="!p-4 flex items-center gap-4 flex-wrap">
                <div className="rqx-icon-tile w-10 h-10 shrink-0 font-bold" aria-hidden="true">{(m.fullName || m.email || "?").slice(0, 1).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold rqx-strong truncate">{m.fullName || m.email}{m.jobTitle ? <span className="rqx-sub font-normal"> · {m.jobTitle}</span> : null}</p>
                  <p className="rqx-sub text-xs">{m.email} · {t("joined", "انضم")} {date(m.joinedAt)}</p>
                </div>
                {m.role === "owner" || (myRole !== "owner" && m.role === "admin") ? (
                  <StatusBadge tone="info">{label(isAr, m.role)}</StatusBadge>
                ) : (
                  <select aria-label={t("Role", "الدور")} className="rqx-chip" value={m.role} disabled={act.busy} onChange={(e) => change(m.userId, e.target.value as Role)}>
                    {ROLES.map((r) => <option key={r} value={r}>{label(isAr, r)}</option>)}
                  </select>
                )}
              </GlassCard>
            </li>
          ))}
        </ul>
      </Body>
      <AddEmployeeModal open={adding} onClose={() => setAdding(false)} onDone={() => { invalidateTeam(); void list.reload(); }} />
    </div>
  );
};

const AddEmployeeModal: React.FC<{ open: boolean; onClose: () => void; onDone: () => void }> = ({ open, onClose, onDone }) => {
  const { t, isAr } = useLang();
  const [f, setF] = useState<{ displayName: string; email: string; role: Role; jobTitle: string }>({ displayName: "", email: "", role: "staff", jobTitle: "" });
  const [done, setDone] = useState<string | null>(null);
  const act = useAction();
  const save = async () => {
    const r = await act.run(() => osApi.team.createEmployee({ displayName: f.displayName.trim(), email: f.email.trim(), role: f.role, jobTitle: f.jobTitle || undefined }));
    if (r.success) { setDone(r.data?.message ?? ""); onDone(); }
  };
  const close = () => { setDone(null); setF({ displayName: "", email: "", role: "staff", jobTitle: "" }); onClose(); };
  return (
    <Modal open={open} onClose={close} title={t("Add employee", "إضافة موظف")} footer={done ? <button className="rqx-btn" onClick={close}>{t("Done", "تم")}</button> : <>
      <GhostButton onClick={close}>{t("Cancel", "إلغاء")}</GhostButton>
      <button className="rqx-btn" disabled={!f.displayName.trim() || !/\S+@\S+\.\S+/.test(f.email) || act.busy} onClick={save}>{t("Create account", "إنشاء الحساب")}</button>
    </>}>
      {done ? <p className="rqx-strong">{done}</p> : <>
        <Field label={t("Full name", "الاسم الكامل")}><input className={inputCls} value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} autoFocus /></Field>
        <Field label={t("Work e-mail", "البريد الإلكتروني")} hint={t("They'll get an e-mail to set their own password. You never see it.", "سيصلهم بريد لتعيين كلمة المرور الخاصة بهم. لن تراها أنت.")}>
          <input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("Role", "الدور")} hint={ROLE_HINT[f.role][isAr ? 1 : 0]}>
            <select className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
              {ROLES.map((r) => <option key={r} value={r}>{label(isAr, r)}</option>)}
            </select>
          </Field>
          <Field label={t("Job title", "المسمى الوظيفي")}><input className={inputCls} value={f.jobTitle} onChange={(e) => setF({ ...f, jobTitle: e.target.value })} placeholder={t("Cashier", "كاشير")} /></Field>
        </div>
      </>}
      <ActionError error={act.error} />
    </Modal>
  );
};

const Attendance: React.FC = () => {
  const { t, time, date } = useLang();
  const { isManager } = useAccess();
  const { nameOf } = useTeam();
  const today = useLoad(() => osApi.hr.today());
  const history = useLoad(() => osApi.hr.attendance({}));
  const act = useAction();
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const clock = async (inOut: "in" | "out") => {
    setGeoNote(null);
    if (inOut === "in") {
      const pos = await currentPosition();
      if (!pos && today.data?.geofence) setGeoNote(t("Location is off — your clock-in will be marked as unverified.", "الموقع غير مفعّل — سيُسجل الحضور كغير مؤكد."));
      const r = await act.run(() => osApi.hr.clockIn(pos?.lat, pos?.lng));
      if (!r.success) return;
    } else {
      const r = await act.run(() => osApi.hr.clockOut());
      if (!r.success) return;
    }
    void today.reload(); void history.reload();
  };
  const st = today.data?.state;
  const rec = today.data?.record;
  const hrs = Math.floor((today.data?.workedMinutes ?? 0) / 60), mins = (today.data?.workedMinutes ?? 0) % 60;
  return (
    <div className="space-y-4">
      <GlassCard className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="rqx-icon-tile w-14 h-14 shrink-0" aria-hidden="true"><Clock className="w-6 h-6" /></div>
        <div className="flex-1">
          <p className="text-lg font-bold rqx-strong">
            {st === "on_shift" ? t("You're on shift", "أنت في الدوام") : st === "done" ? t("Shift finished", "انتهى الدوام") : t("Not clocked in yet", "لم تسجل الحضور بعد")}
          </p>
          <p className="rqx-sub text-sm">
            {rec ? `${t("In", "حضور")} ${time(rec.clock_in_at)}${rec.clock_out_at ? ` · ${t("Out", "انصراف")} ${time(rec.clock_out_at)}` : ""} · ${hrs}h ${mins}m` : t("Your time and location are recorded by Raqimo when you tap.", "يسجل رقيمو الوقت والموقع عند الضغط.")}
            {rec?.within_geofence === true && ` · ${t("at the workplace", "في مكان العمل")}`}
            {rec?.within_geofence === false && ` · ${t("outside the workplace", "خارج مكان العمل")}`}
          </p>
          {geoNote && <p className="text-xs text-amber-400 mt-1">{geoNote}</p>}
        </div>
        {st === "not_started" && <button className="rqx-btn" disabled={act.busy} onClick={() => clock("in")}><LogIn className="w-4 h-4" />{t("Clock in", "تسجيل حضور")}</button>}
        {st === "on_shift" && <button className="rqx-btn" disabled={act.busy} onClick={() => clock("out")}><LogOut className="w-4 h-4" />{t("Clock out", "تسجيل انصراف")}</button>}
      </GlassCard>
      <ActionError error={act.error} />
      <Body loading={history.loading} error={history.error} onRetry={history.reload} empty={!history.loading && !history.data?.length}
        emptyNode={<EmptyState icon={<MapPin className="w-6 h-6" />} title={t("No attendance yet", "لا يوجد سجل حضور")} />}>
        <GlassCard className="!p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="rqx-sub text-xs"><th className="p-3 text-start">{t("Day", "اليوم")}</th>{isManager && <th className="p-3 text-start">{t("Who", "الموظف")}</th>}<th className="p-3 text-start">{t("In", "حضور")}</th><th className="p-3 text-start">{t("Out", "انصراف")}</th><th className="p-3 text-start">{t("Place", "المكان")}</th></tr></thead>
            <tbody>
              {(history.data ?? []).map((a) => (
                <tr key={a.id} className="border-t border-white/5">
                  <td className="p-3 rqx-strong">{date(a.work_date)}</td>
                  {isManager && <td className="p-3 rqx-strong">{nameOf(a.user_id) ?? "—"}</td>}
                  <td className="p-3 rqx-sub">{time(a.clock_in_at)}</td>
                  <td className="p-3 rqx-sub">{a.clock_out_at ? time(a.clock_out_at) : "—"}</td>
                  <td className="p-3">{a.within_geofence == null ? <span className="rqx-sub">—</span> : <StatusBadge tone={a.within_geofence ? "positive" : "warning"}>{a.within_geofence ? t("On site", "في الموقع") : t("Off site", "خارج الموقع")}</StatusBadge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      </Body>
    </div>
  );
};

const Leave: React.FC = () => {
  const { t, isAr, date } = useLang();
  const { isManager } = useAccess();
  const { nameOf } = useTeam();
  const list = useLoad(() => osApi.hr.leave({}));
  const [f, setF] = useState({ kind: "annual", startDate: "", endDate: "", reason: "" });
  const act = useAction();
  const request = async () => {
    const r = await act.run(() => osApi.hr.requestLeave({ kind: f.kind, startDate: f.startDate, endDate: f.endDate || f.startDate, reason: f.reason || undefined }));
    if (r.success) { setF({ kind: "annual", startDate: "", endDate: "", reason: "" }); void list.reload(); }
  };
  const decide = async (id: string, d: "approved" | "rejected") => { const r = await act.run(() => osApi.hr.decideLeave(id, d)); if (r.success) void list.reload(); };
  const pending = (list.data ?? []).filter((l) => l.status === "pending").length;
  return (
    <div className="space-y-4">
      {isManager && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3"><StatCard label={t("Waiting for you", "بانتظار قرارك")} tone={pending ? "warning" : "default"} value={pending} /></div>}
      <GlassCard className="grid sm:grid-cols-[150px_160px_160px_1fr_auto] gap-2 items-end">
        <Field label={t("Type", "النوع")}>
          <select className={inputCls} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {["annual", "sick", "unpaid", "other"].map((k) => <option key={k} value={k}>{label(isAr, k)}</option>)}
          </select>
        </Field>
        <Field label={t("From", "من")}><input type="date" className={inputCls} value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
        <Field label={t("To", "إلى")}><input type="date" className={inputCls} value={f.endDate} min={f.startDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
        <Field label={t("Note", "ملاحظة")}><input className={inputCls} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
        <button className="rqx-btn" disabled={!f.startDate || act.busy} onClick={request}><CalendarRange className="w-4 h-4" />{t("Request", "طلب")}</button>
      </GlassCard>
      <ActionError error={act.error} />
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !list.data?.length}
        emptyNode={<EmptyState icon={<CalendarRange className="w-6 h-6" />} title={t("No leave requests", "لا توجد طلبات إجازة")} />}>
        <ul className="space-y-2">
          {(list.data ?? []).map((l) => (
            <li key={l.id}>
              <GlassCard className="!p-3.5 flex items-center gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <p className="rqx-strong font-medium">{isManager ? `${nameOf(l.user_id) ?? "—"} · ` : ""}{label(isAr, l.kind)}</p>
                  <p className="rqx-sub text-xs">{date(l.start_date)} → {date(l.end_date)}{l.reason ? ` · ${l.reason}` : ""}</p>
                </div>
                <StatusBadge tone={STATUS_TONE[l.status] ?? "muted"}>{label(isAr, l.status)}</StatusBadge>
                {isManager && l.status === "pending" && <>
                  <button className="rqx-btn !py-1.5 !text-xs" disabled={act.busy} onClick={() => decide(l.id, "approved")}><Check className="w-3.5 h-3.5" />{t("Approve", "موافقة")}</button>
                  <GhostButton disabled={act.busy} onClick={() => decide(l.id, "rejected")}><X className="w-3.5 h-3.5" />{t("Reject", "رفض")}</GhostButton>
                </>}
                {!isManager && l.status === "pending" && <GhostButton disabled={act.busy} onClick={async () => { const r = await act.run(() => osApi.hr.cancelLeave(l.id)); if (r.success) void list.reload(); }}>{t("Cancel", "إلغاء")}</GhostButton>}
              </GlassCard>
            </li>
          ))}
        </ul>
      </Body>
    </div>
  );
};
