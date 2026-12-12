import {
  ActionPermission,
  AttendanceRecord,
  EmployeeProfile,
  GeofenceConfig,
  LeaveRequest,
  ModuleKey,
  RoleDefinition,
} from "../types/hr";
import { Task } from "../types/tasks";

/**
 * Haversine distance in meters between two lat/lng points.
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function evaluateGeofence(
  employeeLat: number,
  employeeLng: number,
  config: GeofenceConfig
): { allowed: boolean; distanceMeters: number } {
  const distanceMeters = calculateDistanceMeters(
    employeeLat,
    employeeLng,
    config.officeLat,
    config.officeLng
  );
  return {
    allowed: distanceMeters <= config.permittedRadiusMeters,
    distanceMeters,
  };
}

export function hasRolePermission(
  role: RoleDefinition | undefined,
  module: ModuleKey,
  action: ActionPermission
): boolean {
  if (!role) return false;
  const list = role.permissions[module] || [];
  return list.includes(action);
}

export function calculateLeaveDaysInclusive(startISO: string, endISO: string): number {
  if (!startISO || !endISO) return 0;
  const startMs = Date.parse(`${startISO}T12:00:00Z`);
  const endMs = Date.parse(`${endISO}T12:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return 0;
  return Math.floor((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
}

export function computeHRMetrics(
  employees: EmployeeProfile[],
  attendance: AttendanceRecord[],
  leaveRequests: LeaveRequest[],
  todayISO: string
) {
  const activeEmployees = employees.filter((e) => e.employmentStatus !== "Archived");
  const todayAttendance = attendance.filter((a) => a.date === todayISO);

  const presentToday = todayAttendance.filter(
    (a) => a.status === "present" || a.status === "late"
  ).length;
  const lateArrivals = todayAttendance.filter((a) => a.status === "late").length;
  const absentToday = todayAttendance.filter((a) => a.status === "absent").length;
  const onLeaveToday = activeEmployees.filter(
    (e) =>
      e.employmentStatus === "On Leave" ||
      todayAttendance.some((a) => a.employeeId === e.id && a.status === "on_leave") ||
      isEmployeeOnApprovedLeave(e.id, todayISO, leaveRequests)
  ).length;
  const pendingLeaveApprovals = leaveRequests.filter((l) => l.status === "pending").length;

  const departments: Record<string, number> = {};
  for (const emp of activeEmployees) {
    departments[emp.department] = (departments[emp.department] || 0) + 1;
  }

  return {
    totalEmployees: activeEmployees.length,
    presentToday,
    lateArrivals,
    absentToday,
    onLeaveToday,
    pendingLeaveApprovals,
    departments,
  };
}

export function isEmployeeOnApprovedLeave(
  employeeId: string,
  dateISO: string,
  leaveRequests: LeaveRequest[]
): boolean {
  return leaveRequests.some(
    (l) =>
      l.employeeId === employeeId &&
      l.status === "approved" &&
      l.startDate <= dateISO &&
      l.endDate >= dateISO
  );
}

export interface LeaveConflictInfo {
  hasConflict: boolean;
  employeeId?: string;
  employeeName?: string;
  leaveStart?: string;
  leaveEnd?: string;
  reasonEn?: string;
  reasonAr?: string;
}

/**
 * Checks whether a TeamMember assignee has an active "On Leave" status or approved LeaveRequest
 * overlapping with the target date (task dueDate or fallback todayISO).
 */
export function getEmployeeLeaveConflict(
  teamMemberId: string | undefined,
  targetDateISO: string | undefined,
  employees: EmployeeProfile[],
  leaveRequests: LeaveRequest[],
  todayISO: string
): LeaveConflictInfo {
  if (!teamMemberId) return { hasConflict: false };
  const emp = employees.find((e) => e.teamMemberId === teamMemberId || e.id === teamMemberId);
  if (!emp) return { hasConflict: false };

  const checkDate = (targetDateISO || todayISO).slice(0, 10);
  const matchingLeave = leaveRequests.find(
    (l) =>
      l.employeeId === emp.id &&
      l.status === "approved" &&
      l.startDate <= checkDate &&
      l.endDate >= checkDate
  );

  if (matchingLeave) {
    return {
      hasConflict: true,
      employeeId: emp.id,
      employeeName: emp.name,
      leaveStart: matchingLeave.startDate,
      leaveEnd: matchingLeave.endDate,
      reasonEn: `${emp.name} is on approved ${matchingLeave.type} leave (${matchingLeave.startDate} → ${matchingLeave.endDate}).`,
      reasonAr: `${emp.nameAr} في إجازة ${matchingLeave.type} معتمدة (${matchingLeave.startDate} → ${matchingLeave.endDate}).`,
    };
  }

  if (emp.employmentStatus === "On Leave" && checkDate === todayISO) {
    return {
      hasConflict: true,
      employeeId: emp.id,
      employeeName: emp.name,
      reasonEn: `${emp.name} is currently marked On Leave today.`,
      reasonAr: `${emp.nameAr} حالته الحالية في إجازة اليوم.`,
    };
  }

  return { hasConflict: false };
}

export interface TaskLeaveConflictItem {
  taskId: string;
  taskTitle: string;
  dueDate: string;
  teamMemberId: string;
  employeeName: string;
  reasonEn: string;
  reasonAr: string;
}

export function findTaskAssignmentLeaveConflicts(
  tasks: Task[],
  employees: EmployeeProfile[],
  leaveRequests: LeaveRequest[],
  todayISO: string
): TaskLeaveConflictItem[] {
  const results: TaskLeaveConflictItem[] = [];
  for (const task of tasks) {
    if (task.parentTaskId || task.status === "Done" || task.status === "Cancelled") continue;
    const conflict = getEmployeeLeaveConflict(task.assigneeId, task.dueDate || todayISO, employees, leaveRequests, todayISO);
    if (conflict.hasConflict && task.assigneeId) {
      results.push({
        taskId: task.id,
        taskTitle: task.title,
        dueDate: task.dueDate,
        teamMemberId: task.assigneeId,
        employeeName: conflict.employeeName || "",
        reasonEn: conflict.reasonEn || "",
        reasonAr: conflict.reasonAr || "",
      });
    }
  }
  return results;
}
