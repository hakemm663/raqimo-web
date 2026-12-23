import { MODE_LABEL } from "../../hr/attendance";
import { CompanyCard } from "../../../components/CompanyMark";
import { DateField } from "@/src/components/ui/date-field";
import { SelectField } from "@/src/components/ui/select-field";
import React, { useMemo, useState } from "react";
import { confirmDialog } from "@/src/components/ConfirmHost";
import {
  Archive, ArchiveRestore, Award, CalendarRange, Clock, FileText, Mail, MapPin, Pencil, Phone, Plus, Search, Send,
  Trash2, Upload, UserCheck, UserPlus, UsersRound, X,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { Employee, EmployeeInput, HrDocument, Shift, hrApi } from "../../hr/hrApi";
import {
  ASSIGNABLE, Badge, EMPLOYMENT_LABEL, Empty, ErrorBox, Field, Loading, Modal, ROLE_LABEL, btnDanger, btnGhost, btnPrimary,
  card, fmtDate, input, tile, useHrContext, useLoad,
} from "../../hr/ui";

const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const TODAY_TONE = { present: "green", late: "amber", checked_out: "grey", on_leave: "cyan", not_in: "rose" } as const;
const TODAY_LABEL = {
  present: { en: "Present", ar: "حاضر" }, late: { en: "Late", ar: "متأخر" }, checked_out: { en: "Checked out", ar: "انصرف" },
  on_leave: { en: "On leave", ar: "في إجازة" }, not_in: { en: "Not in yet", ar: "لم يحضر بعد" },
};

// ── Team overview ────────────────────────────────────────────────────────────
export const TeamOverviewPage: React.FC = () => {
  const { setActiveSection } = useWorkspace();
  const { t, isAr, isManager, roleKnown } = useHrContext();
  const ov = useLoad(() => hrApi.overview(), [], roleKnown && isManager);

  if (roleKnown && !isManager) return <MyHrHome />;
  const o = ov.data;
  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<UsersRound className="w-5 h-5" />}
        breadcrumb={t("Team / Overview", "الفريق / نظرة عامة")}
        title={t("Team overview", "نظرة عامة على الفريق")}
        subtitle={t("Who is in today, who is late or on leave, and what needs your approval.", "من حضر اليوم، من تأخر أو في إجازة، وما يحتاج موافقتك.")}
        actions={
          <div className="flex gap-2">
            <button onClick={() => setActiveSection("hr-employees")} className={btnGhost}><UserPlus className="w-3.5 h-3.5" />{t("Employees", "الموظفون")}</button>
            <button onClick={() => setActiveSection("hr-attendance")} className={btnPrimary}><MapPin className="w-3.5 h-3.5" />{t("Attendance", "الحضور")}</button>
          </div>
        }
      />
      {ov.error && <ErrorBox message={ov.error} onRetry={ov.reload} retryLabel={t("Retry", "إعادة")} />}
      {!o && ov.loading ? <Loading /> : o && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: t("Active team", "الفريق النشط"), value: o.activeEmployees, icon: UsersRound, color: "text-cyan-400", go: "hr-employees" },
              { label: t("Present today", "حاضرون اليوم"), value: o.presentToday, icon: UserCheck, color: "text-emerald-400", go: "hr-attendance" },
              { label: t("Late today", "متأخرون اليوم"), value: o.lateToday, icon: Clock, color: "text-amber-400", go: "hr-attendance" },
              { label: t("On leave today", "في إجازة اليوم"), value: o.onLeaveToday, icon: CalendarRange, color: "text-cyan-400", go: "hr-leave" },
              { label: t("Leave to approve", "إجازات للموافقة"), value: o.pendingLeave, icon: CalendarRange, color: "text-rose-400", go: "hr-approvals" },
            ].map((c) => (
              <button key={c.label} onClick={() => setActiveSection(c.go as any)} className={`${card} space-y-2 text-start hover:border-white/20 cursor-pointer`}>
                <div className="flex items-center justify-between text-xs text-white/60"><span>{c.label}</span><c.icon className={`w-4 h-4 ${c.color}`} /></div>
                <p className="text-2xl font-black font-mono text-white">{c.value}</p>
              </button>
            ))}
          </div>
          {o.activeEmployees === 0 ? (
            <div className={card}>
              <Empty icon={<UsersRound className="w-5 h-5" />} title={t("No employees yet", "لا يوجد موظفون بعد")}
                hint={t("Add your first employee. Raqimo creates their login and e-mails them their sign-in details.", "أضف أول موظف. رقيمو ينشئ حسابه ويرسل له بيانات الدخول بالبريد.")}
                action={<button onClick={() => setActiveSection("hr-employees")} className={btnPrimary}><Plus className="w-3.5 h-3.5" />{t("Add employee", "إضافة موظف")}</button>} />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className={`${card} space-y-3`}>
                <h3 className="text-sm font-bold text-white flex items-center gap-2"><Award className="w-4 h-4 text-cyan-400" />{t("Departments", "الأقسام")}</h3>
                <div className="space-y-2.5">
                  {o.departments.map((d) => (
                    <div key={d.name} className={`${tile} space-y-1.5 text-xs`}>
                      <div className="flex items-center justify-between"><span className="font-semibold text-white">{d.name === "Unassigned" ? t("No department", "بدون قسم") : d.name}</span><span className="font-mono font-bold text-cyan-400">{d.count}</span></div>
                      <div className="h-1.5 rounded-full bg-white/5"><div className="h-1.5 rounded-full bg-brand-gradient" style={{ width: `${Math.round((d.count / o.activeEmployees) * 100)}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className={`${card} space-y-3`}>
                <h3 className="text-sm font-bold text-white flex items-center gap-2"><UserCheck className="w-4 h-4 text-emerald-400" />{t("Today", "اليوم")} · {fmtDate(o.date, isAr)}</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {o.directory.map((e) => (
                    <button key={e.id} onClick={() => setActiveSection("hr-employees")} className={`w-full ${tile} hover:border-white/20 flex items-center justify-between text-xs cursor-pointer`}>
                      <div className="text-start"><p className="font-bold text-white">{e.fullName}</p><p className="text-[11px] text-white/50">{[e.jobTitle, e.department].filter(Boolean).join(" · ") || e.employeeCode}</p></div>
                      <Badge tone={TODAY_TONE[e.today]}>{isAr ? TODAY_LABEL[e.today].ar : TODAY_LABEL[e.today].en}</Badge>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

/** What a non-manager sees on the Team overview: their own HR summary. */
const MyHrHome: React.FC = () => {
  const { setActiveSection } = useWorkspace();
  const { t } = useHrContext();
  const me = useLoad(() => hrApi.me(), []);
  const today = useLoad(() => hrApi.today(), []);
  const e = me.data;
  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      <PageHeader icon={<UsersRound className="w-5 h-5" />} breadcrumb={t("Team / My HR", "الفريق / شؤوني")}
        title={e ? t(`Hi, ${e.fullName.split(" ")[0]}`, `أهلًا ${e.fullName.split(" ")[0]}`) : t("My HR", "شؤوني الوظيفية")}
        subtitle={t("Your attendance, leave balance and profile.", "حضورك ورصيد إجازاتك وملفك.")} />
      {me.loading ? <Loading /> : me.error ? <ErrorBox message={me.error} onRetry={me.reload} /> : !e ? (
        <div className={card}><Empty title={t("Your employee profile isn't set up yet", "لم يتم إعداد ملفك الوظيفي بعد")} hint={t("Ask your manager to add you to the team.", "اطلب من مديرك إضافتك في الفريق.")} /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button onClick={() => setActiveSection("hr-attendance")} className={`${card} text-start space-y-2 hover:border-white/20 cursor-pointer`}>
            <p className="text-xs text-white/60 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-cyan-400" />{t("Today", "اليوم")}</p>
            <p className="text-lg font-black text-white">{today.data?.state === "on_shift" ? t("On shift", "في الوردية") : today.data?.state === "done" ? t("Shift finished", "انتهت الوردية") : t("Not checked in", "لم تسجّل حضورك")}</p>
            <p className="text-xs text-cyan-400 font-bold">{today.data?.state === "not_started" ? t("Check in →", "سجّل الحضور ←") : t("View attendance →", "عرض الحضور ←")}</p>
          </button>
          <button onClick={() => setActiveSection("hr-leave")} className={`${card} text-start space-y-2 hover:border-white/20 cursor-pointer`}>
            <p className="text-xs text-white/60 flex items-center gap-1.5"><CalendarRange className="w-3.5 h-3.5 text-emerald-400" />{t("Leave balance", "رصيد الإجازات")}</p>
            <p className="text-lg font-black text-white font-mono">{e.annualLeaveDays} <span className="text-xs text-white/50 font-sans">{t("annual", "سنوية")}</span> · {e.sickLeaveDays} <span className="text-xs text-white/50 font-sans">{t("sick", "مرضية")}</span></p>
            <p className="text-xs text-cyan-400 font-bold">{t("Request leave →", "اطلب إجازة ←")}</p>
          </button>
          <button onClick={() => setActiveSection("hr-employees")} className={`${card} text-start space-y-2 hover:border-white/20 cursor-pointer`}>
            <p className="text-xs text-white/60 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-amber-400" />{t("My profile", "ملفي")}</p>
            <p className="text-lg font-black text-white">{e.jobTitle || t("Team member", "عضو فريق")}</p>
            <p className="text-xs text-white/50">{e.employeeCode} · {e.shift ? `${e.shift.name} ${e.shift.startTime}–${e.shift.endTime}` : t("No shift assigned", "لا توجد وردية")}</p>
          </button>
        </div>
      )}
    </div>
  );
};

// ── Employees ────────────────────────────────────────────────────────────────
export const EmployeesPage: React.FC = () => {
  const { t, isAr, isManager, roleKnown, pushToast } = useHrContext();
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("all");
  const [selected, setSelected] = useState<Employee | null>(null);
  const [form, setForm] = useState<{ mode: "create" } | { mode: "edit"; emp: Employee } | null>(null);
  const list = useLoad(() => hrApi.employees(status), [status], roleKnown && isManager);
  const shifts = useLoad(() => hrApi.shifts(), [], roleKnown && isManager);
  const me = useLoad(() => hrApi.me(), [], roleKnown && !isManager);

  const departments = useMemo(() => [...new Set((list.data ?? []).map((e) => e.department).filter(Boolean) as string[])].sort(), [list.data]);
  const filtered = useMemo(() => (list.data ?? []).filter((e) => {
    if (dept !== "all" && (e.department ?? "") !== dept) return false;
    const q = search.trim().toLowerCase();
    return !q || [e.fullName, e.email, e.jobTitle, e.employeeCode, e.phone].some((v) => v?.toLowerCase().includes(q));
  }), [list.data, dept, search]);

  const upsert = (e: Employee) => {
    list.setData((prev) => {
      const rows = prev ?? [];
      const exists = rows.some((x) => x.id === e.id);
      const next = exists ? rows.map((x) => (x.id === e.id ? e : x)) : [...rows, e];
      return next.filter((x) => x.status === status);
    });
    setSelected((s) => (s && s.id === e.id ? (e.status === status ? e : null) : s));
  };

  if (roleKnown && !isManager) {
    return (
      <div className="space-y-6 pb-12 max-w-4xl mx-auto">
        <PageHeader icon={<UsersRound className="w-5 h-5" />} breadcrumb={t("Team / My profile", "الفريق / ملفي")}
          title={t("My employee profile", "ملفي الوظيفي")} subtitle={t("Your details and documents. Ask your manager to change anything.", "بياناتك ومستنداتك. اطلب من مديرك تعديل أي شيء.")} />
        {me.loading ? <Loading /> : me.error ? <ErrorBox message={me.error} onRetry={me.reload} /> : !me.data
          ? <div className={card}><Empty title={t("Your employee profile isn't set up yet", "لم يتم إعداد ملفك الوظيفي بعد")} hint={t("Ask your manager to add you to the team.", "اطلب من مديرك إضافتك.")} /></div>
          : <><CompanyCard managerUserId={me.data.managerUserId} /><div className={card}><EmployeeDetail emp={me.data} canManage={false} onChanged={() => me.reload()} /></div></>}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<UsersRound className="w-5 h-5" />}
        breadcrumb={t("Team / Employees", "الفريق / الموظفون")}
        title={t("Employees", "الموظفون")}
        subtitle={t("Add people, give them a login and a role, keep their documents and leave balances.", "أضف الموظفين، امنحهم حسابًا ودورًا، واحفظ مستنداتهم وأرصدة إجازاتهم.")}
        actions={<button onClick={() => setForm({ mode: "create" })} className={btnPrimary}><UserPlus className="w-3.5 h-3.5" />{t("Add employee", "إضافة موظف")}</button>}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 text-white/40" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search name, e-mail, code…", "ابحث بالاسم أو البريد أو الكود…")} className={`${input} ps-8`} />
        </div>
        <SelectField value={dept} onChange={(e) => setDept(e.target.value)} className={`${input} w-auto`}>
          <option value="all">{t("All departments", "كل الأقسام")}</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </SelectField>
        <div className="flex rounded-xl bg-white/5 p-1 text-xs font-bold">
          {(["active", "archived"] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-lg cursor-pointer ${status === s ? "bg-white/10 text-white" : "text-white/50"}`}>
              {s === "active" ? t("Active", "نشط") : t("Archived", "مؤرشف")}
            </button>
          ))}
        </div>
      </div>

      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data ? <Loading /> : filtered.length === 0 ? (
        <div className={card}>
          <Empty icon={<UsersRound className="w-5 h-5" />}
            title={status === "archived" ? t("No archived employees", "لا يوجد موظفون مؤرشفون") : search || dept !== "all" ? t("No matches", "لا نتائج") : t("No employees yet", "لا يوجد موظفون بعد")}
            hint={status === "active" && !search ? t("Add an employee to track attendance, leave and payroll. A login is optional.", "أضف موظفًا لمتابعة الحضور والإجازات والرواتب. حساب الدخول اختياري.") : undefined}
            action={status === "active" && !search ? <button onClick={() => setForm({ mode: "create" })} className={btnPrimary}><UserPlus className="w-3.5 h-3.5" />{t("Add employee", "إضافة موظف")}</button> : undefined} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((e) => (
            <button key={e.id} onClick={() => setSelected(e)} className={`${card} text-start space-y-3 hover:border-white/20 cursor-pointer`}>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-brand-gradient text-white text-xs font-black flex items-center justify-center shrink-0">{initials(e.fullName)}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">{e.fullName}</p>
                  <p className="text-[11px] text-white/50 truncate">{[e.jobTitle, e.department].filter(Boolean).join(" · ") || e.email}</p>
                </div>
                <span className="text-[10px] font-mono text-cyan-400">{e.employeeCode}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="cyan">{isAr ? ROLE_LABEL[e.accessRole]?.ar : ROLE_LABEL[e.accessRole]?.en}</Badge>
                {e.shift ? <Badge>{e.shift.name}</Badge> : <Badge tone="amber">{t("No shift", "بدون وردية")}</Badge>}
                {!e.hasLogin && <Badge tone="rose">{t("No login", "بدون حساب")}</Badge>}
              </div>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="rq-scrim fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex justify-end" onClick={() => setSelected(null)}>
          <div className="w-full max-w-lg h-full rq-sheet border-s border-white/10 p-6 overflow-y-auto" onClick={(ev) => ev.stopPropagation()}>
            <EmployeeDetail emp={selected} canManage onClose={() => setSelected(null)} onEdit={() => setForm({ mode: "edit", emp: selected })}
              onChanged={(e) => { upsert(e); pushToast(e.status === "archived" ? t("Employee archived", "تمت الأرشفة") : t("Saved", "تم الحفظ"), e.fullName, "success"); }} />
          </div>
        </div>
      )}
      {form && (
        <EmployeeForm mode={form.mode} emp={form.mode === "edit" ? form.emp : undefined} shifts={shifts.data ?? []} departments={departments}
          onClose={() => setForm(null)}
          onSaved={(e, msg) => { upsert(e); setForm(null); setSelected(e); pushToast(form.mode === "create" ? t("Employee added", "تمت إضافة الموظف") : t("Saved", "تم الحفظ"), msg ?? e.fullName, "success"); }} />
      )}
    </div>
  );
};

// ── Employee detail (manager drawer + employee self view) ────────────────────
const EmployeeDetail: React.FC<{ emp: Employee; canManage: boolean; onClose?: () => void; onEdit?: () => void; onChanged: (e: Employee) => void }> = ({ emp, canManage, onClose, onEdit, onChanged }) => {
  const { t, isAr, pushToast } = useHrContext();
  const docs = useLoad(() => hrApi.documents(emp.id), [emp.id]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ file: File; title: string; category: HrDocument["category"] } | null>(null);

  const act = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setErr(null);
    try { await fn(); } catch (e) { setErr(e instanceof Error ? e.message : t("Something went wrong.", "حدث خطأ.")); } finally { setBusy(null); }
  };
  const openDoc = (d: HrDocument) => act(`open-${d.id}`, async () => {
    const w = window.open("", "_blank"); if (w) w.opener = null;
    try { const { signedUrl } = await hrApi.documentUrl(d.id); if (w) w.location.href = signedUrl; else window.location.assign(signedUrl); }
    catch (e) { w?.close(); throw e; }
  });
  const role = isAr ? ROLE_LABEL[emp.accessRole]?.ar : ROLE_LABEL[emp.accessRole]?.en;
  const info: [React.ReactNode, string, string][] = [
    [<Mail className="w-3.5 h-3.5" />, t("E-mail (login)", "البريد (الدخول)"), emp.email],
    [<Phone className="w-3.5 h-3.5" />, t("Phone", "الهاتف"), emp.phone || "—"],
    [<UserCheck className="w-3.5 h-3.5" />, t("Access role", "صلاحية الدخول"), role ?? emp.accessRole],
    [<Award className="w-3.5 h-3.5" />, t("Employment", "نوع التوظيف"), `${isAr ? EMPLOYMENT_LABEL[emp.employmentType]?.ar : EMPLOYMENT_LABEL[emp.employmentType]?.en}${emp.startDate ? ` · ${t("since", "منذ")} ${fmtDate(emp.startDate, isAr)}` : ""}`],
    [<Clock className="w-3.5 h-3.5" />, t("Shift", "الوردية"), emp.shift ? `${emp.shift.name} · ${emp.shift.startTime}–${emp.shift.endTime}` : t("Not assigned", "غير محددة")],
    [<CalendarRange className="w-3.5 h-3.5" />, t("Leave balance", "رصيد الإجازات"), `${emp.annualLeaveDays} ${t("annual", "سنوية")} · ${emp.sickLeaveDays} ${t("sick", "مرضية")}`],
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
        <div className="min-w-0">
          <span className="text-xs font-mono text-cyan-400">{emp.employeeCode}</span>
          <h2 className="text-lg font-black text-white truncate">{emp.fullName}</h2>
          <p className="text-xs text-white/60">{[emp.jobTitle, emp.department].filter(Boolean).join(" · ") || "—"}</p>
          {emp.status === "archived" && <div className="mt-1"><Badge tone="rose">{t("Archived — no access", "مؤرشف — بدون وصول")}</Badge></div>}
        </div>
        <div className="flex items-center gap-2">
          {canManage && emp.status === "active" && onEdit && <button onClick={onEdit} className={btnGhost}><Pencil className="w-3.5 h-3.5" />{t("Edit", "تعديل")}</button>}
          {onClose && <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {info.map(([icon, label, value]) => (
          <div key={label} className={`${tile} space-y-1 text-xs`}>
            <p className="text-white/50 flex items-center gap-1.5">{icon}{label}</p>
            <p className="font-semibold text-white break-words">{value}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-bold text-white flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-cyan-400" />{t("Contract & documents", "العقد والمستندات")}</h4>
        {canManage && emp.status === "active" && (
          <label className={`${btnGhost} w-full border-dashed ${busy === "upload" ? "opacity-50 pointer-events-none" : ""}`}>
            <Upload className="w-3.5 h-3.5" />{t("Upload contract / document (PDF or image, max 10 MB)", "رفع عقد / مستند (PDF أو صورة، حتى 10 ميجا)")}
            <input type="file" className="hidden" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (f) setUpload({ file: f, title: f.name.replace(/\.[^.]+$/, "").slice(0, 120), category: f.type === "application/pdf" ? "contract" : "id" });
            }} />
          </label>
        )}
        {upload && (
          <div className={`${tile} space-y-2`}>
            <p className="text-[11px] text-white/50 truncate">{upload.file.name}</p>
            <div className="grid grid-cols-2 gap-2">
              <input value={upload.title} onChange={(e) => setUpload({ ...upload, title: e.target.value })} className={input} placeholder={t("Title", "العنوان")} />
              <SelectField value={upload.category} onChange={(e) => setUpload({ ...upload, category: e.target.value as HrDocument["category"] })} className={input}>
                <option value="contract">{t("Employment contract", "عقد عمل")}</option><option value="id">{t("ID / passport", "هوية / جواز")}</option>
                <option value="certificate">{t("Certificate", "شهادة")}</option><option value="other">{t("Other", "أخرى")}</option>
              </SelectField>
            </div>
            <div className="flex gap-2">
              <button disabled={busy === "upload" || !upload.title.trim()} className={`${btnPrimary} flex-1`} onClick={() => act("upload", async () => {
                const d = await hrApi.uploadDocument(emp.id, upload.file, upload.title.trim(), upload.category);
                docs.setData((p) => [d, ...(p ?? [])]); setUpload(null); pushToast(t("Document uploaded", "تم رفع المستند"), d.title, "success");
              })}>{busy === "upload" ? t("Uploading…", "جارٍ الرفع…") : t("Upload", "رفع")}</button>
              <button onClick={() => setUpload(null)} className={btnGhost}>{t("Cancel", "إلغاء")}</button>
            </div>
          </div>
        )}
        {docs.loading ? <Loading /> : docs.error ? <ErrorBox message={docs.error} onRetry={docs.reload} /> : (docs.data ?? []).length === 0 ? (
          <p className="text-xs text-white/50">{canManage ? t("No documents yet. Upload the signed contract here.", "لا توجد مستندات. ارفع العقد الموقّع هنا.") : t("No documents shared with you yet.", "لا توجد مستندات بعد.")}</p>
        ) : (docs.data ?? []).map((d) => (
          <div key={d.id} className={`${tile} flex items-center justify-between gap-2 text-xs`}>
            <button onClick={() => openDoc(d)} className="text-start min-w-0 flex-1 cursor-pointer">
              <p className="font-bold text-white truncate hover:text-cyan-400">{d.title}</p>
              <p className="text-[10px] text-white/50">{({ contract: t("Contract", "عقد"), id: t("ID", "هوية"), certificate: t("Certificate", "شهادة"), other: t("Other", "أخرى") } as Record<string, string>)[d.category]} · {fmtDate(d.createdAt, isAr)}</p>
            </button>
            <button onClick={() => openDoc(d)} disabled={busy === `open-${d.id}`} className={btnGhost}>{t("Open", "فتح")}</button>
            {canManage && <button aria-label={t("Delete", "حذف")} onClick={async () => { if (await confirmDialog({ tone: "danger", title: t(`Delete "${d.title}"?`, `حذف "${d.title}"؟`), description: t("This can't be undone.", "لا يمكن التراجع."), confirmLabel: t("Delete", "حذف") })) void act(`del-${d.id}`, async () => { await hrApi.removeDocument(d.id); docs.setData((p) => (p ?? []).filter((x) => x.id !== d.id)); }); }} className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
          </div>
        ))}
      </div>

      {err && <ErrorBox message={err} />}
      {canManage && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
          {emp.status === "active" && emp.hasLogin && (
            <button disabled={busy === "link"} className={btnGhost} onClick={() => act("link", async () => {
              const r = await hrApi.loginLink(emp.id); pushToast(t("Sign-in link sent", "تم إرسال رابط الدخول"), r.email, "success");
            })}><Send className="w-3.5 h-3.5" />{t("E-mail a sign-in link", "إرسال رابط دخول")}</button>
          )}
          {emp.status === "active" && !emp.hasLogin && (
            <button disabled={busy === "invite"} className={btnPrimary} onClick={() => act("invite", async () => {
              const r = await hrApi.invite(emp.id);
              if (r.employee) onChanged(r.employee);
              pushToast(r.sent ? t("Invite sent", "تم إرسال الدعوة") : t("Login created — e-mail not sent", "تم إنشاء الدخول — لم يُرسل البريد"),
                r.sent ? r.email : t("Ask them to use “Forgot password” on the sign-in page.", "اطلب منه استخدام «نسيت كلمة المرور» في صفحة الدخول."), r.sent ? "success" : "warning");
            })}><Send className="w-3.5 h-3.5" />{busy === "invite" ? t("Sending…", "جارٍ الإرسال…") : t("Create login & e-mail invite", "إنشاء دخول وإرسال دعوة")}</button>
          )}
          {emp.status === "active" ? (
            <button disabled={busy === "archive"} className={btnDanger} onClick={async () => {
              if (await confirmDialog({ tone: "warning", title: t(`Archive ${emp.fullName}?`, `أرشفة ${emp.fullName}؟`), description: t("They lose access to this business; their records are kept and you can restore them.", "سيفقد الوصول للنشاط مع الاحتفاظ بسجلاته ويمكنك استعادته."), confirmLabel: t("Archive", "أرشفة") }))
                void act("archive", async () => onChanged(await hrApi.archive(emp.id)));
            }}><Archive className="w-3.5 h-3.5" />{t("Archive employee", "أرشفة الموظف")}</button>
          ) : (
            <button disabled={busy === "restore"} className={btnPrimary} onClick={() => act("restore", async () => onChanged(await hrApi.restore(emp.id)))}>
              <ArchiveRestore className="w-3.5 h-3.5" />{t("Restore access", "استعادة الوصول")}</button>
          )}
        </div>
      )}
    </div>
  );
};

// ── Add / edit employee ──────────────────────────────────────────────────────
const EmployeeForm: React.FC<{
  mode: "create" | "edit"; emp?: Employee; shifts: Shift[]; departments: string[];
  onClose: () => void; onSaved: (e: Employee, message?: string) => void;
}> = ({ mode, emp, shifts, departments, onClose, onSaved }) => {
  const { t, isAr } = useHrContext();
  const [f, setF] = useState<EmployeeInput & { email: string; fullName: string; accessRole: string }>(() => ({
    fullName: emp?.fullName ?? "", email: emp?.email ?? "", phone: emp?.phone ?? "", jobTitle: emp?.jobTitle ?? "", department: emp?.department ?? "",
    employmentType: emp?.employmentType ?? "full_time", startDate: emp?.startDate ?? "", accessRole: emp?.accessRole ?? "staff",
    workMode: emp?.workMode ?? "onsite", shiftId: emp?.shiftId ?? (shifts[0]?.id ?? null), annualLeaveDays: emp?.annualLeaveDays ?? 21, sickLeaveDays: emp?.sickLeaveDays ?? 7,
  }));
  const [salary, setSalary] = useState(emp?.baseSalary != null ? String(emp.baseSalary) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // F-11: recording staff never creates a login unless the owner asks for one.
  const [invite, setInvite] = useState(false);
  const set = (k: keyof typeof f, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.fullName.trim() || (mode === "create" && !emailOk)) { setErr(t("Enter a name and a valid e-mail.", "أدخل الاسم وبريدًا صحيحًا.")); return; }
    setBusy(true); setErr(null);
    const body: EmployeeInput = {
      fullName: f.fullName.trim(), phone: f.phone?.trim() || "", jobTitle: f.jobTitle?.trim() || "", department: f.department?.trim() || "",
      employmentType: f.employmentType, startDate: f.startDate || undefined, accessRole: f.accessRole, shiftId: f.shiftId || null, workMode: f.workMode,
      annualLeaveDays: Number(f.annualLeaveDays), sickLeaveDays: Number(f.sickLeaveDays),
      ...(salary !== "" ? { baseSalary: Math.max(0, Number(salary)), payCycle: "monthly" as const } : {}),
    };
    try {
      if (mode === "create") {
        const r = await hrApi.createEmployee({ ...body, email: f.email.trim(), fullName: f.fullName.trim(), accessRole: f.accessRole, inviteToLogin: invite });
        onSaved(r.employee, !invite
          ? t(`${f.fullName.trim()} added — no login was created. You can invite them later from their profile.`, `أُضيف ${f.fullName.trim()} بدون حساب دخول. تقدر تدعوه لاحقًا من ملفه.`)
          : r.account.credentialsSent ? t(`Login details e-mailed to ${f.email.trim()}`, `أُرسلت بيانات الدخول إلى ${f.email.trim()}`) : r.account.message ?? undefined);
      } else if (emp) {
        onSaved(await hrApi.updateEmployee(emp.id, body));
      }
    } catch (x) { setErr(x instanceof Error ? x.message : t("Could not save.", "تعذّر الحفظ.")); } finally { setBusy(false); }
  };

  return (
    <Modal title={mode === "create" ? t("Add employee", "إضافة موظف") : t(`Edit ${emp?.fullName}`, `تعديل ${emp?.fullName}`)} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t("Full name *", "الاسم الكامل *")}><input autoFocus className={input} value={f.fullName} onChange={(e) => set("fullName", e.target.value)} /></Field>
          <Field label={t("E-mail *", "البريد الإلكتروني *")} hint={mode === "edit" ? t("The login e-mail can't be changed.", "لا يمكن تغيير بريد الدخول.") : invite ? t("We e-mail their sign-in details here.", "سنرسل بيانات الدخول إلى هذا البريد.") : t("Kept on their record. Nothing is sent.", "يُحفظ في ملفه. لن يُرسل أي شيء.")}>
            <input type="email" disabled={mode === "edit"} className={`${input} disabled:opacity-60`} value={f.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label={t("Phone", "الهاتف")}><input className={input} value={f.phone ?? ""} onChange={(e) => set("phone", e.target.value)} placeholder="+20 1xx xxx xxxx" /></Field>
          <Field label={t("Job title", "المسمى الوظيفي")}><input className={input} value={f.jobTitle ?? ""} onChange={(e) => set("jobTitle", e.target.value)} /></Field>
          <Field label={t("Department", "القسم")}>
            <input className={input} list="hr-departments" value={f.department ?? ""} onChange={(e) => set("department", e.target.value)} placeholder={t("e.g. Sales, Operations", "مثل: المبيعات، العمليات")} />
            <datalist id="hr-departments">{departments.map((d) => <option key={d} value={d} />)}</datalist>
          </Field>
          <Field label={t("Employment type", "نوع التوظيف")}>
            <SelectField className={input} value={f.employmentType} onChange={(e) => set("employmentType", e.target.value)}>
              {Object.entries(EMPLOYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{isAr ? v.ar : v.en}</option>)}
            </SelectField>
          </Field>
          <Field label={t("Start date", "تاريخ البدء")}><DateField className={input} value={f.startDate ?? ""} onChange={(e) => set("startDate", e.target.value)} /></Field>
          <Field label={t("Access role in Raqimo", "صلاحية الدخول في رقيمو")} hint={t("Controls what they can open — see Roles & Permissions.", "تحدد ما يمكنه فتحه — راجع الأدوار والصلاحيات.")}>
            <SelectField className={input} value={f.accessRole} onChange={(e) => set("accessRole", e.target.value)}>
              {ASSIGNABLE.map((r) => <option key={r} value={r}>{isAr ? ROLE_LABEL[r].ar : ROLE_LABEL[r].en}</option>)}
            </SelectField>
          </Field>
          <Field label={t("Monthly salary", "الراتب الشهري")} hint={t("Only owners and managers see it. Used when you record salaries in Expenses.", "يراه صاحب النشاط والمديرون فقط. يُستخدم عند تسجيل الرواتب في المصروفات.")}>
            <input type="number" min={0} step="0.01" inputMode="decimal" className={input} value={salary} onChange={(e) => setSalary(e.target.value)} />
          </Field>
          <Field label={t("Work mode", "نظام العمل")} hint={f.workMode === "remote" ? t("Checks in from anywhere. No location is asked for.", "يسجّل حضوره من أي مكان بدون موقع.") : f.workMode === "hybrid" ? t("Chooses on-site or remote at each check-in.", "يختار من المقر أو عن بُعد عند كل حضور.") : t("Must be inside the workplace area to check in.", "يجب أن يكون داخل نطاق العمل لتسجيل الحضور.")}>
            <SelectField className={input} value={f.workMode} onChange={(e) => set("workMode", e.target.value)}>
              {(["onsite", "remote", "hybrid"] as const).map((m) => <option key={m} value={m}>{isAr ? MODE_LABEL[m].ar : MODE_LABEL[m].en}</option>)}
            </SelectField>
          </Field>
          <Field label={t("Shift", "الوردية")} hint={shifts.length ? undefined : t("Create shifts in Shifts & Schedule.", "أنشئ الورديات من صفحة الورديات.")}>
            <SelectField className={input} value={f.shiftId ?? ""} onChange={(e) => set("shiftId", e.target.value || null)}>
              <option value="">{t("No shift", "بدون وردية")}</option>
              {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
            </SelectField>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Annual leave (days)", "إجازة سنوية (أيام)")}><input type="number" min={0} max={365} step={0.5} className={input} value={f.annualLeaveDays} onChange={(e) => set("annualLeaveDays", e.target.value)} /></Field>
            <Field label={t("Sick leave (days)", "إجازة مرضية (أيام)")}><input type="number" min={0} max={365} step={0.5} className={input} value={f.sickLeaveDays} onChange={(e) => set("sickLeaveDays", e.target.value)} /></Field>
          </div>
        </div>
        {mode === "create" && (
          <label className="flex items-start gap-3 p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/20 cursor-pointer" data-testid="hr-invite-toggle">
            <input type="checkbox" checked={invite} onChange={(e) => setInvite(e.target.checked)} className="mt-0.5 size-4 accent-cyan-500" />
            <span className="text-[12px] leading-relaxed">
              <span className="font-semibold">{t("Invite to log in", "دعوة لتسجيل الدخول")}</span>
              <span className="block text-[11px] opacity-70">
                {invite
                  ? t("Raqimo creates their account and e-mails a welcome with a temporary password. Counts toward your plan's team logins.",
                      "رقيمو ينشئ الحساب ويرسل بريد ترحيب بكلمة مرور مؤقتة. يُحسب ضمن عدد دخول الفريق في باقتك.")
                  : t("Off: they're recorded for attendance, leave and payroll without an account. You can invite them later.",
                      "مطفأ: يُسجَّل للحضور والإجازات والرواتب بدون حساب. تقدر تدعوه لاحقًا.")}
              </span>
            </span>
          </label>
        )}
        {err && <ErrorBox message={err} />}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={`${btnPrimary} flex-1`}>{busy ? t("Saving…", "جارٍ الحفظ…") : mode === "create" ? (invite ? t("Add & send login", "إضافة وإرسال الدخول") : t("Add employee", "إضافة موظف")) : t("Save changes", "حفظ التغييرات")}</button>
          <button type="button" onClick={onClose} className={btnGhost}>{t("Cancel", "إلغاء")}</button>
        </div>
      </form>
    </Modal>
  );
};
