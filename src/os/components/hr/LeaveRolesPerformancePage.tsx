import React, { useState } from "react";
import {
  CalendarRange,
  CheckCircle2,
  XCircle,
  Plus,
  ShieldCheck,
  Award,
  AlertCircle,
  Lock,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { ActionPermission, ModuleKey } from "../../types/hr";
import { calculateLeaveDaysInclusive } from "../../utils/hrMetrics";

export const LeaveApprovalsPage: React.FC<{ approvalsOnly?: boolean }> = ({ approvalsOnly }) => {
  const { data, language, can, submitLeaveRequest, reviewLeaveRequest } = useWorkspace();
  const isAr = language === "ar";

  const [empId, setEmpId] = useState(data.employees[0]?.id || "");
  const [leaveType, setLeaveType] = useState<"Annual" | "Sick" | "Emergency" | "Unpaid">("Annual");
  const [startDate, setStartDate] = useState("2026-12-03");
  const [endDate, setEndDate] = useState("2026-12-04");
  const [reason, setReason] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);

  const computedDays = calculateLeaveDaysInclusive(startDate, endDate);
  const invalidDates = Boolean(startDate && endDate && endDate < startDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (invalidDates || computedDays <= 0) {
      setDateError(isAr ? "تاريخ النهاية يجب أن يكون مساوياً أو بعد تاريخ البداية." : "End date must be on or after start date.");
      return;
    }
    if (!reason.trim()) return;
    setDateError(null);
    submitLeaveRequest({
      employeeId: empId,
      type: leaveType,
      startDate,
      endDate,
      daysCount: computedDays,
      reason: reason.trim(),
    });
    setReason("");
  };

  const requests = approvalsOnly
    ? data.leaveRequests.filter((l) => l.status === "pending")
    : data.leaveRequests;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<CalendarRange className="w-5 h-5" />}
        breadcrumb={isAr ? "الفريق / الإجازات والاعتمادات" : "Team & HRMS / Leave & Approvals"}
        title={
          approvalsOnly
            ? isAr
              ? "طابور اعتمادات الموارد البشرية"
              : "HR Approvals Queue"
            : isAr
            ? "إدارة الإجازات وتوافر الفريق"
            : "Leave Management & Approvals"
        }
        subtitle={
          isAr
            ? "تقديم طلبات الإجازة واعتمادها وفق الصلاحيات مع تحديث رصيد الإجازات وتوافر الموظف تلقائياً."
            : "Submit leave requests and approve/reject with RBAC enforcement, balance updates, and task workload availability."
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {!approvalsOnly && (
          <form onSubmit={handleSubmit} className="lg:col-span-4 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              {isAr ? "تقديم طلب إجازة" : "Submit Leave Request"}
            </h3>

            <select
              value={empId}
              onChange={(e) => setEmpId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              {data.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {isAr ? e.nameAr : e.name} ({e.annualLeaveBalance}d left)
                </option>
              ))}
            </select>

            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              <option value="Annual">Annual Leave</option>
              <option value="Sick">Sick Leave</option>
              <option value="Emergency">Emergency Leave</option>
              <option value="Unpaid">Unpaid Leave</option>
            </select>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="date"
                aria-label={isAr ? "تاريخ البداية" : "Leave start date"}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDateError(null);
                }}
                className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
              />
              <input
                type="date"
                aria-label={isAr ? "تاريخ النهاية" : "Leave end date"}
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDateError(null);
                }}
                className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] px-1">
              <span className="text-white/50">{isAr ? "المدة المحتسبة:" : "Calculated Duration:"}</span>
              <span className={`font-mono font-bold ${invalidDates ? "text-rose-400" : "text-cyan-400"}`}>
                {invalidDates ? (isAr ? "نطاق غير صالح" : "Invalid range") : `${computedDays} ${isAr ? "يوم" : "day(s)"}`}
              </span>
            </div>

            {dateError && (
              <p role="alert" className="text-[11px] text-rose-400 font-semibold">
                {dateError}
              </p>
            )}

            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={isAr ? "سبب الإجازة وخطة التسليم..." : "Reason & task coverage handoff..."}
              className="w-full p-3 rounded-2xl bg-[#0A0A0A] border border-white/10 text-xs text-white focus:outline-none"
            />

            <button
              type="submit"
              disabled={invalidDates}
              className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              {isAr ? "إرسال الطلب" : "Submit Request"}
            </button>
          </form>
        )}

        <div className={`${approvalsOnly ? "lg:col-span-12" : "lg:col-span-8"} space-y-3`}>
          {requests.length === 0 ? (
            <div className="p-8 rounded-3xl bg-[#0F0F0F] border border-white/5 text-center text-xs text-white/50">
              {isAr ? "لا توجد طلبات معلقة حالياً." : "No pending approval requests right now."}
            </div>
          ) : (
            requests.map((lv) => {
              const emp = data.employees.find((e) => e.id === lv.employeeId);
              return (
                <div key={lv.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white">{isAr ? emp?.nameAr : emp?.name}</h4>
                      <p className="text-[11px] font-mono text-cyan-400">
                        {lv.type} · {lv.startDate} → {lv.endDate} ({lv.daysCount}d)
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        lv.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : lv.status === "rejected"
                          ? "bg-rose-500/15 text-rose-400"
                          : "bg-amber-500/15 text-amber-400"
                      }`}
                    >
                      {lv.status}
                    </span>
                  </div>

                  <p className="text-xs text-white/75">{lv.reason}</p>

                  {lv.status === "pending" && (
                    <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                      {can("hr", "approve") ? (
                        <>
                          <button
                            onClick={() => reviewLeaveRequest(lv.id, "approved", "Approved by manager")}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isAr ? "اعتماد" : "Approve"}</span>
                          </button>
                          <button
                            onClick={() => reviewLeaveRequest(lv.id, "rejected", "Reschedule requested")}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{isAr ? "رفض" : "Reject"}</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-amber-400 flex items-center gap-1">
                          <Lock className="w-3.5 h-3.5" />
                          {isAr
                            ? "الدور النشط الحالي لا يملك صلاحية اعتماد الإجازات (بدّل الدور لاختبار الصلاحية)."
                            : "Your role cannot approve HR requests."}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export const RolesPermissionsPage: React.FC = () => {
  const { data, language, activeRoleId, setActiveRoleId, toggleRolePermission } = useWorkspace();
  const isAr = language === "ar";
  const modules: ModuleKey[] = [
    "command_center",
    "crm",
    "social",
    "tasks",
    "operations",
    "hr",
    "finance",
    "intelligence",
    "integrations",
    "settings",
  ];
  const actions: ActionPermission[] = ["view", "create", "edit", "delete", "approve", "export"];

  const selectedRole = data.roles.find((r) => r.id === activeRoleId) || data.roles[0];

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<ShieldCheck className="w-5 h-5" />}
        breadcrumb={isAr ? "الفريق / الأدوار والصلاحيات" : "Team & HRMS / Roles & Permissions"}
        title={isAr ? "مصفوفة الأدوار والصلاحيات (RBAC)" : "Roles & Permissions Matrix (RBAC)"}
        subtitle={
          isAr
            ? "محاكاة تفاعلية في واجهة العرض — التطبيق الإنتاجي يتطلب فرض هذه الصلاحيات على الخادم وقاعدة البيانات."
            : "Choose what each role can see and do. The Raqimo server enforces these permissions."
        }
      />

      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>
          {isAr
            ? "اختر دوراً أدناه لمحاكاة صلاحياته الفورية في التطبيق (مثل الإجازات، النشر، وأدوات الذكاء الاصطناعي)."
            : "Select a role to review and edit its permissions."}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {data.roles.map((r) => (
          <button
            key={r.id}
            onClick={() => setActiveRoleId(r.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border transition-all ${
              activeRoleId === r.id
                ? "bg-brand-gradient text-white border-transparent"
                : "bg-[#0F0F0F] border-white/10 text-white/70 hover:text-white"
            }`}
          >
            {isAr ? r.nameAr : r.nameEn}
          </button>
        ))}
      </div>

      {selectedRole && (
        <div className="rounded-3xl bg-[#0F0F0F] border border-white/5 overflow-hidden">
          <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">{isAr ? selectedRole.nameAr : selectedRole.nameEn}</h3>
              <p className="text-xs text-white/60">{isAr ? selectedRole.descriptionAr : selectedRole.descriptionEn}</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-400 font-mono text-[11px]">
              Scope: {selectedRole.scope}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-[11px]">
                  <th className="py-3 px-4 text-start">{isAr ? "الوحدة" : "Module"}</th>
                  {actions.map((a) => (
                    <th key={a} className="py-3 px-3 text-center capitalize">{a}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {modules.map((mod) => {
                  const list = selectedRole.permissions[mod] || [];
                  return (
                    <tr key={mod} className="hover:bg-white/5">
                      <td className="py-3 px-4 font-bold text-white capitalize">{mod.replace("_", " ")}</td>
                      {actions.map((act) => {
                        const checked = list.includes(act);
                        return (
                          <td key={act} className="py-3 px-3 text-center">
                            <button
                              onClick={() => toggleRolePermission(selectedRole.id, mod, act)}
                              className={`w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
                                checked
                                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                  : "bg-white/5 text-white/30 border border-white/5"
                              }`}
                            >
                              {checked ? "✓" : "—"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const PerformancePage: React.FC = () => {
  const { data, language } = useWorkspace();
  const isAr = language === "ar";

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<Award className="w-5 h-5" />}
        breadcrumb={isAr ? "الفريق / الأداء والأهداف" : "Team & HRMS / Performance & Goals"}
        title={isAr ? "تقييم الأداء وأهداف الفريق" : "Team Performance & Quarterly Goals"}
        subtitle={
          isAr
            ? "متابعة إنجاز الأهداف والتقييمات الدورية المرتبطة بإنتاجية المشاريع."
            : "Goal completion progress and manager review feedback connected to project execution."
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.employees
          .filter((e) => e.employmentStatus !== "Archived")
          .map((emp) => (
            <div key={emp.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white">{isAr ? emp.nameAr : emp.name}</h4>
                  <p className="text-[11px] text-white/50">{isAr ? emp.jobTitleAr : emp.jobTitle}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 text-[10px] font-bold">
                  {emp.performanceSummary.ratingLabel}
                </span>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-white/60">{isAr ? "نسبة تحقيق الأهداف" : "Goal Completion"}</span>
                  <span className="font-mono font-bold text-emerald-400">
                    {emp.performanceSummary.goalCompletionPercent}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-brand-gradient rounded-full"
                    style={{ width: `${emp.performanceSummary.goalCompletionPercent}%` }}
                  />
                </div>
              </div>
              <p className="text-xs text-white/70">{emp.performanceSummary.managerFeedback}</p>
            </div>
          ))}
      </div>
    </div>
  );
};
