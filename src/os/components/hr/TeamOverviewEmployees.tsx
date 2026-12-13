import React, { useEffect, useMemo, useState } from "react";
import {
  UsersRound,
  UserCheck,
  Plus,
  Search,
  Mail,
  Phone,
  FileText,
  CalendarRange,
  CheckSquare,
  Shield,
  MapPin,
  X,
  Archive,
  Clock,
  Award,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { uploadHrDocument, openHrDocument } from "../../services/hrDocuments";
import { raqimoApi } from "../../../lib/api";
import { PageHeader } from "../shared/PageHeader";
import { computeHRMetrics } from "../../utils/hrMetrics";
import { EmployeeProfile, RoleId } from "../../types/hr";

export const TeamOverviewPage: React.FC = () => {
  const { data, todayISO, language, setActiveSection, setSelectedEmployeeId } = useWorkspace();
  const isAr = language === "ar";
  const hr = useMemo(
    () => computeHRMetrics(data.employees, data.attendanceRecords, data.leaveRequests, todayISO),
    [data.attendanceRecords, data.employees, data.leaveRequests, todayISO]
  );

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<UsersRound className="w-5 h-5" />}
        breadcrumb={isAr ? "الفريق / نظرة عامة" : "Team & HRMS / Overview"}
        title={isAr ? "نظرة عامة على الفريق والموارد البشرية" : "Team & HRMS Overview"}
        subtitle={
          isAr
            ? "ملخص الحضور اليومي، طلبات الإجازة، توزيع الأقسام، وتكامل المهام."
            : "Daily team presence, pending HR approvals, department headcount, and task availability."
        }
        actions={
          <button
            onClick={() => setActiveSection("hr-attendance")}
            className="px-3.5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{isAr ? "تسجيل الحضور الجغرافي" : "Geofenced Check-in"}</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: isAr ? "إجمالي الموظفين" : "Active Team", value: hr.totalEmployees, icon: UsersRound, color: "text-cyan-400" },
          { label: isAr ? "الحضور اليوم" : "Present Today", value: hr.presentToday, icon: UserCheck, color: "text-emerald-400" },
          { label: isAr ? "تأخير" : "Late Arrivals", value: hr.lateArrivals, icon: Clock, color: "text-amber-400" },
          { label: isAr ? "طلبات إجازة معلقة" : "Pending Leave", value: hr.pendingLeaveApprovals, icon: CalendarRange, color: "text-rose-400" },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-2">
              <div className="flex items-center justify-between text-xs text-white/60">
                <span>{card.label}</span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <p className="text-2xl font-black font-mono text-white">{card.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-cyan-400" />
            {isAr ? "توزيع الأقسام" : "Department Breakdown"}
          </h3>
          <div className="space-y-2.5">
            {Object.entries(hr.departments).map(([dept, count]) => (
              <div key={dept} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{dept}</span>
                <span className="font-mono font-bold text-cyan-400">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400" />
            {isAr ? "الوصول السريع لملفات الفريق" : "Team Quick Directory"}
          </h3>
          <div className="space-y-2">
            {data.employees
              .filter((e) => e.employmentStatus !== "Archived")
              .map((e) => (
                <button
                  key={e.id}
                  onClick={() => {
                    setSelectedEmployeeId(e.id);
                    setActiveSection("hr-employees");
                  }}
                  className="w-full p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 hover:border-white/20 flex items-center justify-between text-xs cursor-pointer"
                >
                  <div className="text-start">
                    <p className="font-bold text-white">{isAr ? e.nameAr : e.name}</p>
                    <p className="text-[11px] text-white/50">{isAr ? e.jobTitleAr : e.jobTitle}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                      e.employmentStatus === "Active"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {e.employmentStatus}
                  </span>
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const EmployeesPage: React.FC = () => {
  const {
    data,
    language,
    selectedEmployeeId,
    setSelectedEmployeeId,
    createEmployee,
    updateEmployee,
    assignShift,
    archiveEmployee,
    can,
    serverRole,
    serverUserId,
  } = useWorkspace();
  // Owner + HR/admin manage employees; everyone else only views their own record.
  const isManager = serverRole === null ? can("hr", "edit") : serverRole === "owner" || serverRole === "admin";
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", nameAr: "", jobTitle: "", jobTitleAr: "", phone: "", department: "" });
  const [docBusy, setDocBusy] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const isAr = language === "ar";
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("All");
  const [createOpen, setCreateOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newDept, setNewDept] = useState<EmployeeProfile["department"]>("Engineering");
  const [newRoleId, setNewRoleId] = useState<RoleId>(data.roles[4]?.id || "employee");
  const [newShiftId, setNewShiftId] = useState(data.shiftTemplates[0]?.id || "sh_morning");

  useEffect(() => {
    if (!createOpen && !selectedEmployeeId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (createOpen) setCreateOpen(false);
        else if (selectedEmployeeId) setSelectedEmployeeId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createOpen, selectedEmployeeId, setSelectedEmployeeId]);

  const filtered = useMemo(() => {
    return data.employees.filter((e) => {
      if (!isManager && e.accountUserId !== serverUserId) return false;
      if (deptFilter !== "All" && e.department !== deptFilter) return false;
      if (search.trim() && !e.name.toLowerCase().includes(search.toLowerCase()) && !e.jobTitle.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [data.employees, deptFilter, search, isManager, serverUserId]);

  const selectedEmp = data.employees.find((e) => e.id === selectedEmployeeId) || null;
  const empTasks = selectedEmp
    ? data.tasks.filter((t) => t.assigneeId === selectedEmp.teamMemberId && !t.parentTaskId)
    : [];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newTitle.trim()) return;
    createEmployee({
      employeeCode: `EMP-00${data.employees.length + 1}`,
      name: newName.trim(),
      nameAr: newName.trim(),
      jobTitle: newTitle.trim(),
      jobTitleAr: newTitle.trim(),
      department: newDept,
      roleId: newRoleId,
      email: newEmail.trim() || "",
      phone: "+20 100 000 0000",
      employmentStatus: "Active",
      employmentType: "Full-time",
      workLocation: "Cairo HQ",
      startDate: "2026-11-23",
      shiftTemplateId: newShiftId,
      annualLeaveBalance: 15,
      sickLeaveBalance: 10,
    });
    setNewName("");
    setNewTitle("");
    setNewEmail("");
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<UserCheck className="w-5 h-5" />}
        breadcrumb={isAr ? "الفريق / الموظفون" : "Team & HRMS / Employees"}
        title={isAr ? "دليل الموظفين والملفات" : "Employees Directory & Profiles"}
        subtitle={
          isAr
            ? "إدارة ملفات الفريق، المستندات، أرصدة الإجازات، والمهام المسندة."
            : "Manage employee profiles, HR documents, leave balances, shift assignments, and active tasks."
        }
        actions={
          (isManager && can("hr", "create")) && (
            <button
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? "إضافة موظف" : "Add Employee"}</span>
            </button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-[#0F0F0F] border border-white/10 rounded-xl px-3 py-2 flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-white/50" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "ابحث بالاسم أو المسمى الوظيفي..." : "Search by name or title..."}
            className="flex-1 bg-transparent text-xs text-white focus:outline-none"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#0F0F0F] border border-white/10 text-xs text-white"
        >
          <option value="All">{isAr ? "كل الأقسام" : "All Departments"}</option>
          <option value="Executive">Executive</option>
          <option value="Design">Design</option>
          <option value="Engineering">Engineering</option>
          <option value="Sales & Growth">Sales & Growth</option>
          <option value="Operations">Operations</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((emp) => (
          <button
            type="button"
            key={emp.id}
            onClick={() => setSelectedEmployeeId(emp.id)}
            className="w-full text-start p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 hover:border-cyan-500/30 cursor-pointer space-y-3 transition-all"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono text-cyan-400">{emp.employeeCode} · {emp.department}</span>
                <h3 className="text-sm font-bold text-white mt-0.5">{isAr ? emp.nameAr : emp.name}</h3>
                <p className="text-xs text-white/60">{isAr ? emp.jobTitleAr : emp.jobTitle}</p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                  emp.employmentStatus === "Active"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : emp.employmentStatus === "Archived"
                    ? "bg-white/10 text-white/50"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                {emp.employmentStatus}
              </span>
            </div>

            <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-white/60">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-cyan-400" /> {emp.workLocation}
              </span>
              <span className="font-mono">
                {isAr ? "رصيد:" : "Leave:"} {emp.annualLeaveBalance}d
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Employee Detail Drawer */}
      {selectedEmp && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? selectedEmp.nameAr : selectedEmp.name}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEmployeeId(null);
          }}
        >
          <div className="w-full max-w-lg h-full bg-[#0F0F0F] border-s border-white/10 p-6 overflow-y-auto space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
              <div>
                <span className="text-xs font-mono text-cyan-400">{selectedEmp.employeeCode}</span>
                <h2 className="text-lg font-black text-white">{isAr ? selectedEmp.nameAr : selectedEmp.name}</h2>
                <p className="text-xs text-white/60">
                  {isAr ? selectedEmp.jobTitleAr : selectedEmp.jobTitle} · {selectedEmp.department}
                </p>
              </div>
              <div className="flex items-center gap-2">
              {isManager && !editing && (
                <button
                  type="button"
                  onClick={() => {
                    setForm({ name: selectedEmp.name, nameAr: selectedEmp.nameAr, jobTitle: selectedEmp.jobTitle, jobTitleAr: selectedEmp.jobTitleAr, phone: selectedEmp.phone, department: selectedEmp.department });
                    setEditing(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold cursor-pointer hover:bg-cyan-500/20"
                >
                  {isAr ? "تعديل" : "Edit"}
                </button>
              )}
              <button
                type="button"
                aria-label="Close employee drawer"
                onClick={() => { setEditing(false); setSelectedEmployeeId(null); }}
                className="p-1.5 rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              </div>
            </div>

            {editing && isManager && (
              <form
                className="p-4 rounded-2xl bg-[#0A0A0A] border border-cyan-500/20 space-y-2.5 text-xs"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!form.name.trim()) return;
                  updateEmployee(selectedEmp.id, {
                    name: form.name.trim(), nameAr: form.nameAr.trim() || form.name.trim(),
                    jobTitle: form.jobTitle.trim(), jobTitleAr: form.jobTitleAr.trim() || form.jobTitle.trim(),
                    phone: form.phone.trim(), department: form.department as typeof selectedEmp.department,
                  });
                  if (selectedEmp.accountUserId) {
                    void raqimoApi.updateTeamMemberProfile(selectedEmp.accountUserId, { displayName: form.name.trim(), jobTitle: form.jobTitle.trim() || undefined });
                  }
                  setEditing(false);
                }}
              >
                {([
                  ["name", isAr ? "الاسم (إنجليزي)" : "Full name"],
                  ["nameAr", isAr ? "الاسم (عربي)" : "Name (Arabic)"],
                  ["jobTitle", isAr ? "المسمى الوظيفي" : "Job title"],
                  ["jobTitleAr", isAr ? "المسمى الوظيفي (عربي)" : "Job title (Arabic)"],
                  ["phone", isAr ? "الهاتف" : "Phone"],
                ] as const).map(([key, label]) => (
                  <label key={key} className="block space-y-1">
                    <span className="text-white/50">{label}</span>
                    <input
                      value={form[key]}
                      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-[#0F0F0F] border border-white/10 text-white"
                    />
                  </label>
                ))}
                <label className="block space-y-1">
                  <span className="text-white/50">{isAr ? "القسم" : "Department"}</span>
                  <select
                    value={form.department}
                    onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[#0F0F0F] border border-white/10 text-white"
                  >
                    {["Engineering", "Design", "Sales & Growth", "Operations", "HR & Finance", "Executive"].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </label>
                <p className="text-[11px] text-white/40">{isAr ? "البريد هو بريد تسجيل الدخول ولا يمكن تغييره هنا." : "The e-mail is the login and can't be changed here."}</p>
                <div className="flex gap-2 pt-1">
                  <button type="submit" className="flex-1 py-2 rounded-xl bg-cyan-500 text-black font-bold cursor-pointer hover:bg-cyan-400">{isAr ? "حفظ" : "Save"}</button>
                  <button type="button" onClick={() => setEditing(false)} className="flex-1 py-2 rounded-xl bg-white/5 text-white/70 font-bold cursor-pointer hover:bg-white/10">{isAr ? "إلغاء" : "Cancel"}</button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-1">
                <span className="text-white/50 flex items-center gap-1"><Mail className="w-3 h-3" /> Email</span>
                <p className="font-mono text-white truncate">{selectedEmp.email}</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-1">
                <span className="text-white/50 flex items-center gap-1"><Phone className="w-3 h-3" /> Phone</span>
                <p className="font-mono text-white truncate">{selectedEmp.phone}</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-1">
                <span className="text-white/50 flex items-center gap-1"><CalendarRange className="w-3 h-3" /> Annual Leave</span>
                <p className="font-mono font-bold text-emerald-400">{selectedEmp.annualLeaveBalance} days</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-1">
                <span className="text-white/50 flex items-center gap-1"><Shield className="w-3 h-3" /> {isAr ? "الدور الوظيفي" : "Role"}</span>
                <select
                  aria-label={isAr ? "تغيير الدور الوظيفي" : "Employee Role"}
                  value={selectedEmp.roleId}
                  onChange={(e) => updateEmployee(selectedEmp.id, { roleId: e.target.value as RoleId })}
                  disabled={!(isManager && can("hr", "edit"))}
                  className="w-full px-2 py-1 rounded-lg bg-[#0F0F0F] border border-white/10 text-xs font-bold text-cyan-400"
                >
                  {data.roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {isAr ? r.nameAr : r.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-1">
                <span className="text-white/50 flex items-center gap-1"><Clock className="w-3 h-3" /> {isAr ? "الوردية المعينة" : "Assigned Shift"}</span>
                <select
                  aria-label={isAr ? "تعيين الوردية" : "Assigned Shift"}
                  value={selectedEmp.shiftTemplateId}
                  onChange={(e) => assignShift(selectedEmp.id, e.target.value)}
                  disabled={!(isManager && can("hr", "edit"))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F0F0F] border border-white/10 text-xs text-white"
                >
                  {data.shiftTemplates.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {isAr ? sh.nameAr : sh.nameEn} ({sh.startTime}–{sh.endTime})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                {isAr ? "مستندات الموارد البشرية" : "HR Documents & Certifications"}
              </h4>
              {(isManager && can("hr", "edit")) && (
                <label className={`w-full py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${docBusy ? "opacity-60 pointer-events-none" : ""}`}>
                  <FileText className="w-3.5 h-3.5" />
                  <span>{docBusy ? (isAr ? "جارٍ الرفع…" : "Uploading…") : (isAr ? "رفع عقد / مستند (PDF أو صورة)" : "Upload contract / document (PDF or image)")}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      setDocBusy(true);
                      setDocError(null);
                      try {
                        const path = await uploadHrDocument(selectedEmp.accountUserId ?? selectedEmp.id, file);
                        updateEmployee(selectedEmp.id, {
                          documents: [
                            {
                              id: `doc_${Date.now()}`,
                              title: file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Contract",
                              category: /contract|عقد/i.test(file.name) || file.type === "application/pdf" ? "Contract" : "ID Reference",
                              restricted: true,
                              uploadedAt: new Date().toISOString(),
                              fileRef: path,
                            },
                            ...selectedEmp.documents,
                          ],
                        });
                      } catch (err) {
                        const m = err instanceof Error ? err.message : "";
                        setDocError(
                          m === "size" ? (isAr ? "الحد الأقصى 10 ميجابايت." : "Max file size is 10 MB.")
                          : m === "type" ? (isAr ? "PDF أو صورة فقط." : "PDF or image only.")
                          : (isAr ? "تعذّر رفع الملف. حاول مرة أخرى." : "Upload failed. Please try again."),
                        );
                      } finally {
                        setDocBusy(false);
                      }
                    }}
                  />
                </label>
              )}
              {docError && <p className="text-[11px] text-rose-400">{docError}</p>}
              {selectedEmp.documents.length === 0 ? (
                <p className="text-xs text-white/50">{isAr ? "لا توجد مستندات مرفقة." : "No documents uploaded yet."}</p>
              ) : (
                selectedEmp.documents.map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => { if (doc.fileRef.includes("/")) void openHrDocument(doc.fileRef).then((ok) => { if (!ok) setDocError(isAr ? "تعذّر فتح المستند." : "Could not open the document."); }); }}
                    className={`p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-center justify-between text-xs ${doc.fileRef.includes("/") ? "cursor-pointer hover:border-cyan-500/30" : ""}`}
                  >
                    <div>
                      <p className="font-bold text-white">{doc.title}</p>
                      <p className="text-[10px] text-white/50">{doc.category} · {doc.fileRef}</p>
                    </div>
                    {doc.restricted && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                        Restricted
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                {isAr ? "المهام المسندة" : "Assigned Workspace Tasks"} ({empTasks.length})
              </h4>
              {empTasks.map((t) => (
                <div key={t.id} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-center justify-between text-xs">
                  <span className="text-white truncate">{t.title}</span>
                  <span className="text-cyan-400 font-mono text-[10px]">{t.status}</span>
                </div>
              ))}
            </div>

            {(isManager && can("hr", "delete")) && selectedEmp.employmentStatus !== "Archived" && (
              <button
                onClick={() => {
                  archiveEmployee(selectedEmp.id);
                  setSelectedEmployeeId(null);
                }}
                className="w-full py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{isAr ? "أرشفة الموظف" : "Archive Employee"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? "إضافة موظف جديد" : "Add New Employee"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <form onSubmit={handleAdd} className="w-full max-w-md p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{isAr ? "إضافة موظف جديد" : "Add New Employee"}</h3>
              <button
                type="button"
                aria-label="Close add employee modal"
                onClick={() => setCreateOpen(false)}
                className="text-white/50 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              aria-label={isAr ? "الاسم الكامل" : "Full Name"}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isAr ? "الاسم الكامل" : "Full Name"}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            />
            <input
              type="text"
              required
              aria-label={isAr ? "المسمى الوظيفي" : "Job Title"}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={isAr ? "المسمى الوظيفي" : "Job Title"}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            />
            <input
              type="email"
              aria-label="Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email"
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            />
            <select
              aria-label={isAr ? "القسم" : "Department"}
              value={newDept}
              onChange={(e) => setNewDept(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              <option value="Engineering">Engineering</option>
              <option value="Design">Design</option>
              <option value="Sales & Growth">Sales & Growth</option>
              <option value="Operations">Operations</option>
              <option value="HR & Finance">HR & Finance</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label={isAr ? "الدور" : "Role"}
                value={newRoleId}
                onChange={(e) => setNewRoleId(e.target.value as RoleId)}
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
              >
                {data.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isAr ? r.nameAr : r.nameEn}
                  </option>
                ))}
              </select>
              <select
                aria-label={isAr ? "الوردية" : "Shift"}
                value={newShiftId}
                onChange={(e) => setNewShiftId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
              >
                {data.shiftTemplates.map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {isAr ? sh.nameAr : sh.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold cursor-pointer">
              {isAr ? "حفظ الموظف" : "Create Employee"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
