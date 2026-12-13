import React, { useState } from "react";
import {
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Navigation,
  ShieldAlert,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { LocationAttendancePanel } from "./LocationAttendancePanel";
import { PageHeader } from "../shared/PageHeader";
import { evaluateGeofence } from "../../utils/hrMetrics";

export const AttendancePage: React.FC = () => {
  const {
    data,
    language,
    submitCheckInGeofence,
    updateGeofenceConfig,
    requestAttendanceCorrection,
    approveAttendanceCorrection,
    can,
  } = useWorkspace();

  const isAr = language === "ar";
  const [selectedEmpId, setSelectedEmpId] = useState(data.employees[0]?.id || "");
  const [simLat, setSimLat] = useState(data.geofenceConfig.officeLat + 0.0004);
  const [simLng, setSimLng] = useState(data.geofenceConfig.officeLng + 0.0003);

  const previewEval = evaluateGeofence(simLat, simLng, data.geofenceConfig);

  const applyPreset = (preset: "inside" | "edge" | "outside") => {
    if (preset === "inside") {
      setSimLat(Number((data.geofenceConfig.officeLat + 0.0003).toFixed(4)));
      setSimLng(Number((data.geofenceConfig.officeLng + 0.0003).toFixed(4)));
    } else if (preset === "edge") {
      setSimLat(Number((data.geofenceConfig.officeLat + 0.0022).toFixed(4)));
      setSimLng(data.geofenceConfig.officeLng);
    } else {
      // Downtown Cairo (~9 km away)
      setSimLat(30.0444);
      setSimLng(31.2357);
    }
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<MapPin className="w-5 h-5" />}
        breadcrumb={isAr ? "الفريق / الحضور الجغرافي" : "Team & HRMS / Geofenced Attendance"}
        title={isAr ? "سجل الحضور ونظام النطاق الجغرافي" : "Geofenced Attendance & Daily Log"}
        subtitle={
          isAr
            ? "محاكاة تفاعلية للتحقق من الموقع الجغرافي عند تسجيل الحضور (إحداثيات تجريبية آمنة)."
            : "Set your location radius here. Staff check in and out from the Raqimo mobile app; Raqimo verifies they are inside the radius."
        }
      />

      <LocationAttendancePanel
        isAr={isAr}
        onGeofenceSaved={(g) => updateGeofenceConfig({ officeLat: g.lat, officeLng: g.lng, permittedRadiusMeters: g.radiusM })}
      />

      {/* Simulated Geofence Demo Banner + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Navigation className="w-4 h-4 text-cyan-400" />
              {isAr ? "محاكي الحضور الجغرافي" : "Geofence check-in"}
            </h3>
            <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 text-[10px] font-bold">
              Location check
            </span>
          </div>

          <p className="text-[11px] text-white/60 leading-relaxed">
            {data.geofenceConfig.officeName} · {isAr ? "النطاق المسموح:" : "Radius:"}{" "}
            <strong className="text-white font-mono">{data.geofenceConfig.permittedRadiusMeters}m</strong>
          </p>

          <div className="space-y-2 text-xs">
            <label className="text-white/60 text-[11px]">{isAr ? "الموظف" : "Employee"}</label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
            >
              {data.employees
                .filter((e) => e.employmentStatus !== "Archived")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {isAr ? e.nameAr : e.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-[11px]">
              <span className="text-white/60">{isAr ? "نطاق السماح (متر)" : "Permitted Radius (m)"}</span>
              <span className="font-mono font-bold text-cyan-400">{data.geofenceConfig.permittedRadiusMeters}m</span>
            </div>
            <input
              type="range"
              min={50}
              max={1000}
              step={25}
              value={data.geofenceConfig.permittedRadiusMeters}
              onChange={(e) => updateGeofenceConfig({ permittedRadiusMeters: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => applyPreset("inside")}
              className="py-1.5 px-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold cursor-pointer"
            >
              {isAr ? "داخل المكتب" : "Inside HQ"}
            </button>
            <button
              type="button"
              onClick={() => applyPreset("edge")}
              className="py-1.5 px-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold cursor-pointer"
            >
              {isAr ? "على الحافة" : "Near Edge"}
            </button>
            <button
              type="button"
              onClick={() => applyPreset("outside")}
              className="py-1.5 px-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 font-bold cursor-pointer"
            >
              {isAr ? "خارج النطاق" : "Outside (9km)"}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <input
              type="number"
              step="0.0001"
              value={simLat}
              onChange={(e) => setSimLat(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
            />
            <input
              type="number"
              step="0.0001"
              value={simLng}
              onChange={(e) => setSimLng(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
            />
          </div>

          <div
            className={`p-3 rounded-2xl border text-xs flex items-center justify-between ${
              previewEval.allowed
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}
          >
            <span className="flex items-center gap-1.5 font-bold">
              {previewEval.allowed ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
              {previewEval.allowed
                ? isAr
                  ? "ضمن النطاق المسموح"
                  : "Inside permitted radius"
                : isAr
                ? "خارج النطاق المسموح"
                : "Outside permitted radius"}
            </span>
            <span className="font-mono font-bold">{previewEval.distanceMeters}m</span>
          </div>

          <button
            onClick={() => submitCheckInGeofence(selectedEmpId, simLat, simLng)}
            className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>{isAr ? "تسجيل الحضور الآن" : "Attempt Geofenced Check-In"}</span>
          </button>
        </div>

        {/* Daily Attendance Log */}
        <div className="lg:col-span-7 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            {isAr ? "سجل الحضور اليومي" : "Daily Attendance Log"}
          </h3>

          <div className="space-y-2.5">
            {data.attendanceRecords.map((rec) => {
              const emp = data.employees.find((e) => e.id === rec.employeeId);
              return (
                <div key={rec.id} className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-white">{isAr ? emp?.nameAr : emp?.name}</p>
                    <p className="text-[11px] text-white/50 font-mono">
                      {rec.date} · In: {rec.checkInTime || "—"} · Distance: {rec.distanceMeters ?? 0}m
                    </p>
                    {rec.note && <p className="text-[11px] text-white/60 mt-0.5">{rec.note}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        rec.status === "present"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : rec.status === "late"
                          ? "bg-amber-500/15 text-amber-400"
                          : "bg-rose-500/15 text-rose-400"
                      }`}
                    >
                      {rec.status}
                    </span>

                    {rec.status === "late" && !rec.correctionRequested && (
                      <button
                        onClick={() => requestAttendanceCorrection(rec.id, "Client morning meeting delay")}
                        className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] text-cyan-400 font-bold cursor-pointer"
                      >
                        {isAr ? "طلب تعديل" : "Request Fix"}
                      </button>
                    )}
                    {rec.correctionRequested && can("hr", "approve") && (
                      <button
                        onClick={() => approveAttendanceCorrection(rec.id)}
                        className="px-2.5 py-1 rounded-xl bg-emerald-500/20 text-emerald-400 text-[11px] font-bold cursor-pointer"
                      >
                        {isAr ? "اعتماد التعديل" : "Approve Fix"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ShiftsPage: React.FC = () => {
  const { data, language, assignShift } = useWorkspace();
  const isAr = language === "ar";

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<CalendarDays className="w-5 h-5" />}
        breadcrumb={isAr ? "الفريق / الورديات والجدول" : "Team & HRMS / Shifts & Schedule"}
        title={isAr ? "إدارة الورديات وساعات العمل" : "Shifts & Weekly Schedules"}
        subtitle={
          isAr
            ? "تعيين قوالب الدوام وتحديد ساعات العمل الإضافي الأسبوعية."
            : "Assign shift templates across office, flexible engineering, and warehouse dispatch teams."
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.shiftTemplates.map((st) => (
          <div key={st.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <Clock className="w-4 h-4 text-cyan-400" />
              <span className="font-mono text-xs text-emerald-400 font-bold">{st.workingHours}h / day</span>
            </div>
            <h4 className="text-sm font-bold text-white">{isAr ? st.nameAr : st.nameEn}</h4>
            <p className="text-xs font-mono text-white/60">
              {st.startTime} – {st.endTime} · {st.days.join(", ")}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-[#0F0F0F] border border-white/5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/50 text-[11px]">
                <th className="py-3 px-4 text-start">{isAr ? "الموظف" : "Employee"}</th>
                <th className="py-3 px-3 text-start">{isAr ? "القسم" : "Department"}</th>
                <th className="py-3 px-3 text-start">{isAr ? "الوردية الحالية" : "Assigned Shift"}</th>
                <th className="py-3 px-4 text-end">{isAr ? "إضافي الأسبوع" : "Overtime"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.employees
                .filter((e) => e.employmentStatus !== "Archived")
                .map((emp) => {
                  const sa = data.shiftAssignments.find((x) => x.employeeId === emp.id);
                  return (
                    <tr key={emp.id} className="hover:bg-white/5">
                      <td className="py-3 px-4 font-bold text-white">{isAr ? emp.nameAr : emp.name}</td>
                      <td className="py-3 px-3 text-white/60">{emp.department}</td>
                      <td className="py-3 px-3">
                        <select
                          value={emp.shiftTemplateId}
                          onChange={(e) => assignShift(emp.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
                        >
                          {data.shiftTemplates.map((st) => (
                            <option key={st.id} value={st.id}>
                              {isAr ? st.nameAr : st.nameEn}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-end font-mono font-bold text-amber-400">
                        {sa?.overtimeHours ?? 0}h
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
