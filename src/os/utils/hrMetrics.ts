import type { EmployeeProfile, LeaveRequest } from "../types/hr";
import { Task } from "../types/tasks";

/** The few fields the leave checks read, so callers can pass the live API records. */
type LeaveCheckEmployee = Pick<EmployeeProfile, "id" | "teamMemberId" | "name" | "nameAr"> & { employmentStatus?: EmployeeProfile["employmentStatus"] };
type LeaveCheckRequest = Pick<LeaveRequest, "employeeId" | "status" | "startDate" | "endDate">;

export function isEmployeeOnApprovedLeave(
  employeeId: string,
  dateISO: string,
  leaveRequests: LeaveCheckRequest[]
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
  employees: LeaveCheckEmployee[],
  leaveRequests: LeaveCheckRequest[],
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
      reasonEn: `${emp.name} is on approved leave (${matchingLeave.startDate} → ${matchingLeave.endDate}).`,
      reasonAr: `${emp.nameAr} في إجازة معتمدة (${matchingLeave.startDate} → ${matchingLeave.endDate}).`,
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
  employees: LeaveCheckEmployee[],
  leaveRequests: LeaveCheckRequest[],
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
