import { DateField } from "@/src/components/ui/date-field";
import { Avatar } from "../../../components/v2/Avatar";
import { SelectField } from "@/src/components/ui/select-field";
import React, { useMemo, useState } from "react";
import { confirmDialog } from "@/src/components/ConfirmHost";
import { Award, CalendarRange, Check, CheckSquare, Lock, Plus, ShieldCheck, Star, Target, Trash2, X } from "lucide-react";
import { PageHeader } from "../shared/PageHeader";
import { Employee, Goal, LeaveRow, hrApi } from "../../hr/hrApi";
import {
  ASSIGNABLE, Badge, Empty, ErrorBox, Field, LEAVE_LABEL, Loading, ROLE_LABEL, btnDanger, btnGhost, btnPrimary, cairoToday, card,
  daysInclusive, fmtDate, input, tile, useHrContext, useLoad,
} from "../../hr/ui";

const STATUS_TONE = { pending: "amber", approved: "green", rejected: "rose", cancelled: "grey" } as const;
const STATUS_LABEL = { pending: { en: "Pending", ar: "قيد الانتظار" }, approved: { en: "Approved", ar: "موافق عليها" }, rejected: { en: "Rejected", ar: "مرفوضة" }, cancelled: { en: "Cancelled", ar: "ملغاة" } };

// ── Leave & approvals ────────────────────────────────────────────────────────
export const LeaveApprovalsPage: React.FC<{ approvalsOnly?: boolean }> = ({ approvalsOnly }) => {
  const { t, isAr, isManager, roleKnown, pushToast } = useHrContext();
  const [filter, setFilter] = useState<LeaveRow["status"] | "all">(approvalsOnly ? "pending" : "all");
  const me = useLoad(() => hrApi.me(), [], roleKnown);
  const rows = useLoad(() => hrApi.leave({ status: filter === "all" ? undefined : filter, who: isManager ? undefined : "me" }), [filter, isManager], roleKnown);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const act = async (r: LeaveRow, action: "approved" | "rejected" | "cancel") => {
    if (action === "cancel" && r.status === "approved" && !(await confirmDialog({ tone: "warning", title: t("Cancel this approved leave?", "إلغاء هذه الإجازة المعتمدة؟"), description: t("The days go back to the balance.", "ستعود الأيام إلى الرصيد."), confirmLabel: t("Cancel leave", "إلغاء الإجازة"), cancelLabel: t("Keep it", "إبقاؤها") }))) return;
    setBusy(r.id); setErr(null);
    try {
      action === "cancel" ? await hrApi.cancelLeave(r.id) : await hrApi.decideLeave(r.id, action);
      pushToast(action === "approved" ? t("Leave approved", "تمت الموافقة") : action === "rejected" ? t("Leave rejected", "تم الرفض") : t("Leave cancelled", "تم الإلغاء"), r.employee?.fullName ?? "", "success");
      void rows.reload(); void me.reload();
    } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(null); }
  };

  const team = useLoad(() => hrApi.employees("active"), [], roleKnown && isManager && !approvalsOnly);
  const showForm = !approvalsOnly && (isManager ? (team.data ?? []).length > 0 : !!me.data && me.data.status === "active");
  return (
    <div className="space-y-6 pb-12">
      <PageHeader icon={approvalsOnly ? <CheckSquare className="w-5 h-5" /> : <CalendarRange className="w-5 h-5" />}
        breadcrumb={approvalsOnly ? t("Team / HR approvals", "الفريق / الموافقات") : t("Team / Leave", "الفريق / الإجازات")}
        title={approvalsOnly ? t("HR Approvals", "موافقات الموارد البشرية") : t("Leave Requests", "طلبات الإجازة")}
        subtitle={approvalsOnly
          ? (isManager ? t("Leave requests waiting for your decision. Approving deducts the days from the employee's balance.", "طلبات تنتظر قرارك. الموافقة تخصم الأيام من رصيد الموظف.") : t("Your requests waiting for a manager's decision.", "طلباتك التي تنتظر قرار المدير."))
          : t("Request time off and track decisions. Balances update automatically when leave is approved or cancelled.", "اطلب إجازة وتابع القرارات. يتحدث الرصيد تلقائيًا عند الموافقة أو الإلغاء.")} />

      <div className={`grid grid-cols-1 ${showForm ? "lg:grid-cols-12" : ""} gap-5`}>
        {showForm && (
          <div className="lg:col-span-4">
            {isManager
              ? <LeaveForm team={team.data ?? []} onDone={() => { void rows.reload(); void team.reload(); }} />
              : me.data && <LeaveForm me={me.data} onDone={() => { void rows.reload(); void me.reload(); }} />}
          </div>
        )}
        <div className={`${showForm ? "lg:col-span-8" : ""} ${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">{isManager ? t("Team requests", "طلبات الفريق") : t("My requests", "طلباتي")}</h3>
            {!approvalsOnly && (
              <div className="rqx-seg">
                {(["all", "pending", "approved", "rejected", "cancelled"] as const).map((s) => (
                  <button key={s} onClick={() => setFilter(s)} className={filter === s ? "is-on" : ""}>
                    {s === "all" ? t("All", "الكل") : isAr ? STATUS_LABEL[s].ar : STATUS_LABEL[s].en}
                  </button>
                ))}
              </div>
            )}
          </div>
          {(rows.error || err) && <ErrorBox message={(rows.error || err)!} onRetry={rows.error ? rows.reload : undefined} />}
          {rows.loading && !rows.data ? <Loading /> : (rows.data ?? []).length === 0 ? (
            <Empty icon={<CalendarRange className="w-5 h-5" />} title={approvalsOnly ? t("Nothing waiting for approval", "لا شيء ينتظر الموافقة") : t("No leave requests", "لا توجد طلبات إجازة")} />
          ) : (rows.data ?? []).map((r) => {
            const days = daysInclusive(r.start_date, r.end_date);
            return (
              <div key={r.id} className={`${tile} flex flex-wrap items-start justify-between gap-3 text-xs`}>
                <div className="min-w-0 space-y-1">
                  {isManager && <p className="font-bold text-white flex items-center gap-2"><Avatar kind="person" name={r.employee?.fullName ?? "?"} size={26} />{r.employee?.fullName ?? t("Team member", "عضو فريق")} <span className="font-mono text-[10px] text-white/40">{r.employee?.employeeCode}</span></p>}
                  <p className="text-cyan-400 font-mono">{isAr ? LEAVE_LABEL[r.kind].ar : LEAVE_LABEL[r.kind].en} · {fmtDate(r.start_date, isAr)} → {fmtDate(r.end_date, isAr)} ({days}{t("d", "ي")})</p>
                  {r.reason && <p className="text-white/60">{r.reason}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={STATUS_TONE[r.status]}>{isAr ? STATUS_LABEL[r.status].ar : STATUS_LABEL[r.status].en}</Badge>
                  {isManager && r.status === "pending" && <>
                    <button disabled={busy === r.id} onClick={() => void act(r, "approved")} className={btnPrimary}><Check className="w-3.5 h-3.5" />{t("Approve", "موافقة")}</button>
                    <button disabled={busy === r.id} onClick={() => void act(r, "rejected")} className={btnDanger}><X className="w-3.5 h-3.5" />{t("Reject", "رفض")}</button>
                  </>}
                  {((isManager && r.status === "approved") || (!isManager && r.status === "pending")) &&
                    <button disabled={busy === r.id} onClick={() => void act(r, "cancel")} className={btnGhost}>{t("Cancel", "إلغاء")}</button>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** Employees request their own leave; owners/HR record leave for anyone (approved at once). */
const LeaveForm: React.FC<{ me?: Employee; team?: Employee[]; onDone: () => void }> = ({ me: self, team, onDone }) => {
  const { t, isAr, pushToast } = useHrContext();
  const today = cairoToday();
  const recording = !!team;
  const [who, setWho] = useState<string>(() => team?.find((e) => e.userId)?.id ?? "");
  const me = recording ? team!.find((e) => e.id === who) : self;
  const [f, setF] = useState({ kind: "annual" as LeaveRow["kind"], startDate: today, endDate: today, reason: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const days = f.endDate >= f.startDate ? daysInclusive(f.startDate, f.endDate) : 0;
  const balance = !me ? null : f.kind === "annual" ? me.annualLeaveDays : f.kind === "sick" ? me.sickLeaveDays : null;
  const over = balance != null && days > balance;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!days) { setErr(t("The leave ends before it starts.", "الإجازة تنتهي قبل أن تبدأ.")); return; }
    setBusy(true); setErr(null);
    try {
      if (recording && !me?.userId) throw new Error(t("Choose an employee with a login.", "اختر موظفًا لديه حساب."));
      await hrApi.requestLeave({ ...f, reason: f.reason.trim() || undefined, userId: recording ? me!.userId! : undefined });
      pushToast(recording ? t("Leave recorded", "تم تسجيل الإجازة") : t("Leave requested", "تم إرسال الطلب"),
        recording ? t(`${me!.fullName} · days deducted from the balance`, `${me!.fullName} · تم خصم الأيام من الرصيد`) : t("Your manager has been notified.", "تم إشعار مديرك."), "success");
      setF({ ...f, reason: "" }); onDone();
    } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className={`${card} space-y-3`}>
      <h3 className="text-sm font-bold text-white flex items-center gap-2"><Plus className="w-4 h-4 text-cyan-400" />{recording ? t("Record leave for an employee", "تسجيل إجازة لموظف") : t("Request leave", "طلب إجازة")}</h3>
      {recording && (
        <Field label={t("Employee", "الموظف")} hint={t("Recorded leave is approved immediately and deducted from the balance.", "الإجازة المسجلة تُعتمد فورًا وتُخصم من الرصيد.")}>
          <SelectField className={input} value={who} onChange={(e) => setWho(e.target.value)}>
            {team!.filter((e) => e.userId).map((e) => <option key={e.id} value={e.id}>{e.fullName} ({e.employeeCode})</option>)}
          </SelectField>
        </Field>
      )}
      {me && (
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className={tile}><p className="text-[10px] text-white/50">{t("Annual left", "سنوية متبقية")}</p><p className="text-lg font-black font-mono text-white">{me.annualLeaveDays}</p></div>
          <div className={tile}><p className="text-[10px] text-white/50">{t("Sick left", "مرضية متبقية")}</p><p className="text-lg font-black font-mono text-white">{me.sickLeaveDays}</p></div>
        </div>
      )}
      <Field label={t("Type", "النوع")}>
        <SelectField className={input} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as LeaveRow["kind"] })}>
          {Object.entries(LEAVE_LABEL).map(([k, v]) => <option key={k} value={k}>{isAr ? v.ar : v.en}</option>)}
        </SelectField>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t("From", "من")}><DateField className={input} value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: e.target.value > f.endDate ? e.target.value : f.endDate })} /></Field>
        <Field label={t("To", "إلى")}><DateField min={f.startDate} className={input} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
      </div>
      <p className={`text-xs font-bold ${over ? "text-rose-400" : "text-cyan-400"}`}>
        {t(`${days} day(s)`, `${days} يوم`)}{balance != null ? ` · ${over ? t("more than your balance", "أكثر من رصيدك") : t(`${balance - days} left after`, `يتبقى ${balance - days}`)}` : ""}
      </p>
      <Field label={t("Reason / handover (optional)", "السبب / التسليم (اختياري)")}><textarea rows={3} maxLength={500} className={input} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
      {err && <ErrorBox message={err} />}
      <button type="submit" disabled={busy || over || !days} className={`${btnPrimary} w-full`}>{busy ? t("Saving…", "جارٍ الحفظ…") : recording ? t("Record approved leave", "تسجيل إجازة معتمدة") : t("Submit request", "إرسال الطلب")}</button>
    </form>
  );
};

// ── Roles & permissions ──────────────────────────────────────────────────────
const MODULE_LABEL: Record<string, { en: string; ar: string }> = {
  dashboard: { en: "Business overview", ar: "نظرة عامة" }, invoices: { en: "Invoices", ar: "الفواتير" }, expenses: { en: "Expenses", ar: "المصروفات" },
  customers: { en: "Customers", ar: "العملاء" }, products: { en: "Products", ar: "المنتجات" }, crm: { en: "CRM", ar: "إدارة العملاء" },
  orders: { en: "Orders", ar: "الطلبات" }, pos: { en: "Point of sale", ar: "نقطة البيع" }, inventory: { en: "Inventory", ar: "المخزون" },
  deliveries: { en: "Deliveries", ar: "التوصيل" }, proposals: { en: "Proposals", ar: "عروض الأسعار" }, team: { en: "Team", ar: "الفريق" }, projects: { en: "Projects", ar: "المشاريع" }, tasks: { en: "Tasks", ar: "المهام" },
  attendance: { en: "Attendance & leave", ar: "الحضور والإجازات" }, hr: { en: "Team & HR", ar: "الفريق" },
  reports: { en: "Reports", ar: "التقارير" }, ai: { en: "Raqimo AI", ar: "ذكاء رقيمو" }, social: { en: "Social", ar: "التواصل" }, settings: { en: "Settings", ar: "الإعدادات" },
};
const ROLE_ORDER = ["owner", "admin", "accountant", "viewer", "sales", "staff", "cashier", "courier"];

export const RolesPermissionsPage: React.FC = () => {
  const { t, isAr, isManager, roleKnown, role, pushToast } = useHrContext();
  const presets = useLoad(() => hrApi.presets(), [], roleKnown);
  const emps = useLoad(() => hrApi.employees("active"), [], roleKnown && isManager);
  const [saving, setSaving] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const p = presets.data;
  const label = (k: string) => (isAr ? ROLE_LABEL[k]?.ar : ROLE_LABEL[k]?.en) ?? k;

  const changeRole = async (e: Employee, accessRole: string) => {
    setSaving(e.id); setErr(null);
    try {
      const u = await hrApi.updateEmployee(e.id, { accessRole });
      emps.setData((prev) => (prev ?? []).map((x) => (x.id === u.id ? u : x)));
      pushToast(t("Access updated", "تم تحديث الصلاحية"), `${u.fullName} · ${label(accessRole)}`, "success");
    } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setSaving(null); }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader icon={<ShieldCheck className="w-5 h-5" />} breadcrumb={t("Team / Roles & permissions", "الفريق / الأدوار والصلاحيات")}
        title={t("Roles & Permissions", "الأدوار والصلاحيات")}
        subtitle={t("What each role can open and change. The Raqimo server enforces this on every request — on web, mobile and Raqimo AI.", "ما يمكن لكل دور فتحه وتعديله. خادم رقيمو يطبّق ذلك على كل طلب — في الويب والجوال وذكاء رقيمو.")} />
      {(presets.error || err) && <ErrorBox message={(presets.error || err)!} onRetry={presets.error ? presets.reload : undefined} />}
      {role && <p className="text-xs text-white/60">{t("Your role:", "دورك:")} <Badge tone="cyan">{label(role)}</Badge></p>}
      {!p ? <Loading /> : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-xs min-w-[760px]">
            <thead><tr className="border-b border-white/10 text-white/60">
              <th className="py-2 px-2 text-start">{t("Module", "الوحدة")}</th>
              {ROLE_ORDER.map((r) => <th key={r} className={`py-2 px-2 text-center ${r === role ? "text-cyan-400" : ""}`}>{label(r)}</th>)}
            </tr></thead>
            <tbody>
              {p.modules.map((m) => (
                <tr key={m} className="border-b border-white/5">
                  <td className="py-2.5 px-2 font-semibold text-white">{(isAr ? MODULE_LABEL[m]?.ar : MODULE_LABEL[m]?.en) ?? m}</td>
                  {ROLE_ORDER.map((r) => {
                    const canOpen = p.roleModules[r]?.includes(m);
                    const canWrite = p.roleCanWrite?.[r]?.includes(m);
                    return (
                      <td key={r} className="py-2.5 px-2 text-center">
                        {canWrite ? <Badge tone="green">{t("Edit", "تعديل")}</Badge> : canOpen ? <Badge tone="cyan">{t("View", "عرض")}</Badge> : <span className="text-white/20">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-white/40 pt-3 flex items-center gap-1.5"><Lock className="w-3 h-3" />{t("Employees only ever see their own attendance, leave, documents and goals. Money pages are hidden from operations and team-member roles.", "يرى الموظفون حضورهم وإجازاتهم ومستنداتهم وأهدافهم فقط. صفحات المال مخفية عن أدوار العمليات وأعضاء الفريق.")}</p>
        </div>
      )}
      {isManager && (
        <div className={`${card} space-y-3`}>
          <h3 className="text-sm font-bold text-white">{t("Who has which role", "من لديه أي دور")}</h3>
          {emps.loading && !emps.data ? <Loading /> : (emps.data ?? []).length === 0 ? <p className="text-xs text-white/50">{t("No employees yet.", "لا يوجد موظفون بعد.")}</p> :
            (emps.data ?? []).map((e) => (
              <div key={e.id} className={`${tile} flex flex-wrap items-center justify-between gap-2 text-xs`}>
                <div className="flex items-center gap-3 min-w-0"><Avatar kind="person" name={e.fullName} size={32} /><div className="min-w-0"><p className="font-bold text-white">{e.fullName}</p><p className="text-[11px] text-white/50 truncate">{e.email}</p></div></div>
                <SelectField disabled={saving === e.id || !e.hasLogin} value={e.accessRole} onChange={(ev) => void changeRole(e, ev.target.value)} className={`${input} w-auto min-w-[200px]`}>
                  {ASSIGNABLE.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                </SelectField>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

// ── Performance & goals ──────────────────────────────────────────────────────
export const PerformancePage: React.FC = () => {
  const { t, isManager, roleKnown } = useHrContext();
  const emps = useLoad(() => hrApi.employees("active"), [], roleKnown && isManager);
  const me = useLoad(() => hrApi.me(), [], roleKnown && !isManager);
  const goals = useLoad(() => hrApi.goals(), [], roleKnown);
  const reviews = useLoad(() => hrApi.reviews(), [], roleKnown);
  const [selected, setSelected] = useState<string | null>(null);
  const people = isManager ? emps.data ?? [] : me.data ? [me.data] : [];
  const current = people.find((p) => p.id === (selected ?? people[0]?.id)) ?? null;
  const stats = useMemo(() => new Map(people.map((p) => {
    const g = (goals.data ?? []).filter((x) => x.employeeId === p.id && x.status !== "cancelled");
    const r = (reviews.data ?? []).filter((x) => x.employeeId === p.id);
    return [p.id, { goals: g.length, avg: g.length ? Math.round(g.reduce((s, x) => s + x.progress, 0) / g.length) : null, rating: r[0]?.rating ?? null }];
  })), [people, goals.data, reviews.data]);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader icon={<Award className="w-5 h-5" />} breadcrumb={t("Team / Performance & goals", "الفريق / الأداء والأهداف")}
        title={t("Performance & Goals", "الأداء والأهداف")}
        subtitle={isManager ? t("Set goals, follow progress and record reviews for each person.", "حدّد الأهداف وتابع التقدم وسجّل التقييمات لكل موظف.") : t("Your goals and reviews. Update your progress as you go.", "أهدافك وتقييماتك. حدّث تقدمك أولًا بأول.")} />
      {(goals.error || reviews.error) && <ErrorBox message={(goals.error || reviews.error)!} onRetry={() => { void goals.reload(); void reviews.reload(); }} />}
      {(isManager ? emps.loading && !emps.data : me.loading) ? <Loading /> : people.length === 0 ? (
        <div className={card}><Empty icon={<Target className="w-5 h-5" />} title={isManager ? t("No employees yet", "لا يوجد موظفون بعد") : t("Your employee profile isn't set up yet", "لم يتم إعداد ملفك الوظيفي بعد")} /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {isManager && (
            <div className="lg:col-span-4 space-y-2">
              {people.map((p) => {
                const s = stats.get(p.id);
                return (
                  <button key={p.id} onClick={() => setSelected(p.id)} className={`w-full ${card} text-start space-y-2 cursor-pointer ${current?.id === p.id ? "border-cyan-500/40" : "hover:border-white/20"}`}>
                    <div className="flex items-center justify-between"><p className="text-sm font-bold text-white flex items-center gap-2.5"><Avatar kind="person" name={p.fullName} size={30} />{p.fullName}</p>{s?.rating && <span className="text-xs text-amber-400 font-bold flex items-center gap-0.5"><Star className="w-3 h-3 fill-current" />{s.rating}</span>}</div>
                    <p className="text-[11px] text-white/50">{p.jobTitle || p.employeeCode}</p>
                    <div className="flex items-center justify-between text-[11px]"><span className="text-white/60">{t(`${s?.goals ?? 0} goals`, `${s?.goals ?? 0} أهداف`)}</span><span className="font-mono font-bold text-emerald-400">{s?.avg != null ? `${s.avg}%` : "—"}</span></div>
                    <div className="h-1.5 rounded-full bg-white/5"><div className="h-1.5 rounded-full bg-brand-gradient" style={{ width: `${s?.avg ?? 0}%` }} /></div>
                  </button>
                );
              })}
            </div>
          )}
          {current && (
            <div className={`${isManager ? "lg:col-span-8" : "lg:col-span-12"} space-y-5`}>
              <GoalsPanel emp={current} goals={(goals.data ?? []).filter((g) => g.employeeId === current.id)} canManage={isManager}
                onChange={(g, removed) => goals.setData((prev) => { const r = prev ?? []; if (removed) return r.filter((x) => x.id !== g.id); return r.some((x) => x.id === g.id) ? r.map((x) => (x.id === g.id ? g : x)) : [g, ...r]; })} />
              <ReviewsPanel emp={current} reviews={(reviews.data ?? []).filter((r) => r.employeeId === current.id)} canManage={isManager}
                onAdd={(r) => reviews.setData((prev) => [r, ...(prev ?? [])])} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const GoalsPanel: React.FC<{ emp: Employee; goals: Goal[]; canManage: boolean; onChange: (g: Goal, removed?: boolean) => void }> = ({ emp, goals, canManage, onChange }) => {
  const { t, isAr } = useHrContext();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ title: "", description: "", dueDate: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); setErr(null); try { await fn(); } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(null); } };
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2"><Target className="w-4 h-4 text-cyan-400" />{t(`Goals — ${emp.fullName}`, `الأهداف — ${emp.fullName}`)}</h3>
        {canManage && !adding && <button onClick={() => setAdding(true)} className={btnGhost}><Plus className="w-3.5 h-3.5" />{t("Add goal", "إضافة هدف")}</button>}
      </div>
      {adding && (
        <form className={`${tile} space-y-2`} onSubmit={(e) => { e.preventDefault(); if (!f.title.trim()) return; void run("add", async () => {
          onChange(await hrApi.createGoal({ employeeId: emp.id, title: f.title.trim(), description: f.description.trim() || undefined, dueDate: f.dueDate || undefined }));
          setF({ title: "", description: "", dueDate: "" }); setAdding(false);
        }); }}>
          <input autoFocus className={input} placeholder={t("Goal, e.g. Close 10 deals this quarter", "الهدف، مثل: إغلاق 10 صفقات هذا الربع")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <textarea rows={2} className={input} placeholder={t("Details (optional)", "تفاصيل (اختياري)")} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <div className="flex gap-2"><DateField className={`${input} w-auto`} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
            <button type="submit" disabled={busy === "add"} className={`${btnPrimary} flex-1`}>{t("Save goal", "حفظ الهدف")}</button><button type="button" onClick={() => setAdding(false)} className={btnGhost}>{t("Cancel", "إلغاء")}</button></div>
        </form>
      )}
      {err && <ErrorBox message={err} />}
      {goals.length === 0 ? <p className="text-xs text-white/50">{canManage ? t("No goals yet. Add one to start tracking.", "لا توجد أهداف. أضف هدفًا لبدء المتابعة.") : t("No goals yet.", "لا توجد أهداف بعد.")}</p> : goals.map((g) => (
        <div key={g.id} className={`${tile} space-y-2 text-xs ${g.status === "cancelled" ? "opacity-50" : ""}`}>
          <div className="flex items-start justify-between gap-2">
            <div><p className="font-bold text-white">{g.title}</p>{g.description && <p className="text-white/50">{g.description}</p>}<p className="text-[10px] text-white/40">{g.dueDate ? `${t("Due", "الموعد")} ${fmtDate(g.dueDate, isAr)}` : ""}</p></div>
            <div className="flex items-center gap-1">
              <Badge tone={g.status === "done" ? "green" : g.status === "cancelled" ? "grey" : "cyan"}>{g.status === "done" ? t("Done", "منجز") : g.status === "cancelled" ? t("Cancelled", "ملغى") : t("Active", "نشط")}</Badge>
              {canManage && <button aria-label={t("Delete", "حذف")} onClick={async () => { if (await confirmDialog({ tone: "danger", title: t("Delete this goal?", "حذف هذا الهدف؟"), confirmLabel: t("Delete", "حذف") })) void run(g.id, async () => { await hrApi.removeGoal(g.id); onChange(g, true); }); }} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
            </div>
          </div>
          {g.status !== "cancelled" && (
            <div className="flex items-center gap-3">
              <input type="range" style={{ "--fill": `${g.progress}%` } as React.CSSProperties} min={0} max={100} step={5} defaultValue={g.progress} disabled={busy === g.id} className="flex-1 accent-cyan-400"
                onMouseUp={(e) => { const v = Number((e.target as HTMLInputElement).value); if (v !== g.progress) void run(g.id, async () => onChange(await hrApi.goalProgress(g.id, v))); }}
                onKeyUp={(e) => { const v = Number((e.target as HTMLInputElement).value); if (v !== g.progress) void run(g.id, async () => onChange(await hrApi.goalProgress(g.id, v))); }}
                onTouchEnd={(e) => { const v = Number((e.target as HTMLInputElement).value); if (v !== g.progress) void run(g.id, async () => onChange(await hrApi.goalProgress(g.id, v))); }} />
              <span className="font-mono font-bold text-emerald-400 w-10 text-end">{g.progress}%</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const ReviewsPanel: React.FC<{ emp: Employee; reviews: { id: string; period: string; rating: number; strengths: string | null; improvements: string | null; createdAt: string }[]; canManage: boolean; onAdd: (r: any) => void }> = ({ emp, reviews, canManage, onAdd }) => {
  const { t, isAr } = useHrContext();
  const [open, setOpen] = useState(false);
  const year = cairoToday().slice(0, 4);
  const q = Math.floor((Number(cairoToday().slice(5, 7)) - 1) / 3) + 1;
  const [f, setF] = useState({ period: `Q${q} ${year}`, rating: 4, strengths: "", improvements: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2"><Star className="w-4 h-4 text-amber-400" />{t("Reviews", "التقييمات")}</h3>
        {canManage && !open && <button onClick={() => setOpen(true)} className={btnGhost}><Plus className="w-3.5 h-3.5" />{t("Add review", "إضافة تقييم")}</button>}
      </div>
      {open && (
        <form className={`${tile} space-y-2`} onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setErr(null);
          try { onAdd(await hrApi.createReview({ employeeId: emp.id, period: f.period.trim(), rating: f.rating, strengths: f.strengths.trim() || undefined, improvements: f.improvements.trim() || undefined })); setOpen(false); }
          catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(false); }
        }}>
          <div className="flex flex-wrap items-center gap-3">
            <input className={`${input} w-32`} value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })} />
            <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n}`} onClick={() => setF({ ...f, rating: n })} className="cursor-pointer"><Star className={`w-5 h-5 ${n <= f.rating ? "text-amber-400 fill-current" : "text-white/20"}`} /></button>)}</div>
          </div>
          <textarea rows={2} className={input} placeholder={t("What went well", "ما الذي تم بشكل جيد")} value={f.strengths} onChange={(e) => setF({ ...f, strengths: e.target.value })} />
          <textarea rows={2} className={input} placeholder={t("What to improve", "ما يحتاج تحسين")} value={f.improvements} onChange={(e) => setF({ ...f, improvements: e.target.value })} />
          {err && <ErrorBox message={err} />}
          <div className="flex gap-2"><button type="submit" disabled={busy || !f.period.trim()} className={`${btnPrimary} flex-1`}>{t("Save review", "حفظ التقييم")}</button><button type="button" onClick={() => setOpen(false)} className={btnGhost}>{t("Cancel", "إلغاء")}</button></div>
        </form>
      )}
      {reviews.length === 0 ? <p className="text-xs text-white/50">{t("No reviews yet.", "لا توجد تقييمات بعد.")}</p> : reviews.map((r) => (
        <div key={r.id} className={`${tile} space-y-1 text-xs`}>
          <div className="flex items-center justify-between"><span className="font-bold text-white">{r.period}</span>
            <span className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-3.5 h-3.5 ${n <= r.rating ? "text-amber-400 fill-current" : "text-white/15"}`} />)}</span></div>
          {r.strengths && <p className="text-white/70"><span className="text-emerald-400 font-bold">+ </span>{r.strengths}</p>}
          {r.improvements && <p className="text-white/70"><span className="text-amber-400 font-bold">→ </span>{r.improvements}</p>}
          <p className="text-[10px] text-white/40">{fmtDate(r.createdAt, isAr)}</p>
        </div>
      ))}
    </div>
  );
};
