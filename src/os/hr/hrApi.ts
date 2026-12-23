import { apiRequest, ApiResponse } from "../../lib/api";

// Real Team & HRMS data from the Raqimo backend (RLS: managers see the team,
// employees see only their own records).

import type { BreakRow, WorkMode } from "./attendance";

export type AccessRole = "owner" | "admin" | "accountant" | "viewer" | "sales" | "courier" | "staff" | "cashier";
export type EmploymentType = "full_time" | "part_time" | "contract" | "intern";

export interface Shift { id: string; name: string; startTime: string; endTime: string; workDays: number[]; graceMinutes: number }
export interface Employee {
  id: string; userId: string | null; employeeCode: string; fullName: string; email: string; phone: string | null;
  jobTitle: string | null; department: string | null; employmentType: EmploymentType; startDate: string | null;
  status: "active" | "archived"; accessRole: Exclude<AccessRole, "owner">; shiftId: string | null; workMode: WorkMode; shift: Shift | null;
  managerUserId: string | null; annualLeaveDays: number; sickLeaveDays: number; baseSalary: number | null; hasLogin: boolean; createdAt: string;
}
export interface HrDocument { id: string; employeeId: string; title: string; category: "contract" | "id" | "certificate" | "other"; storagePath: string; expiresOn: string | null; createdAt: string }
export interface Goal { id: string; employeeId: string; title: string; description: string | null; dueDate: string | null; progress: number; status: "active" | "done" | "cancelled"; updatedAt: string }
export interface Review { id: string; employeeId: string; period: string; rating: number; strengths: string | null; improvements: string | null; createdAt: string }
export interface EmployeeRef { id: string; fullName: string; employeeCode: string; department: string | null }
export interface AttendanceRow {
  id: string; user_id: string; work_date: string; clock_in_at: string; clock_out_at: string | null;
  within_geofence: boolean | null; distance_m: number | null; late_minutes: number; work_mode?: WorkMode; workedMinutes?: number; breakMinutes?: number; missingCheckOut?: boolean; activeMinutes?: number | null; breaks?: BreakRow[]; employee: EmployeeRef | null;
}
export interface LeaveRow {
  id: string; user_id: string; kind: "annual" | "sick" | "unpaid" | "other"; start_date: string; end_date: string;
  reason: string | null; status: "pending" | "approved" | "rejected" | "cancelled"; decided_at: string | null; created_at: string; employee: EmployeeRef | null;
}
export interface Overview {
  date: string; activeEmployees: number; presentToday: number; lateToday: number; onLeaveToday: number; pendingLeave: number;
  departments: { name: string; count: number }[];
  directory: { id: string; fullName: string; employeeCode: string; jobTitle: string | null; department: string | null; today: "present" | "late" | "checked_out" | "on_leave" | "not_in" }[];
}
export type EmployeeInput = Partial<{
  fullName: string; email: string; phone: string; jobTitle: string; department: string; employmentType: EmploymentType;
  startDate: string; accessRole: string; shiftId: string | null; workMode: WorkMode; annualLeaveDays: number; sickLeaveDays: number; baseSalary: number; payCycle: "monthly";
}>;

/** Unwraps list endpoints that return { data, pagination } as well as plain arrays. */
function list<T>(res: ApiResponse<any>): T[] {
  const d = res.data;
  return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
}
async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const res = await p;
  if (!res.success) throw new Error(res.error || "Something went wrong. Please try again.");
  return res.data as T;
}
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const hrApi = {
  overview: () => ok(apiRequest<Overview>("/hr/overview")),
  employees: async (status: "active" | "archived" | "all" = "active") => list<Employee>(await apiRequest(`/hr/employees?status=${status}`)),
  me: () => ok(apiRequest<Employee | null>("/hr/employees/me")),
  /** Records the employee. `inviteToLogin` (off by default) also creates their login and e-mails it. */
  createEmployee: (body: EmployeeInput & { email: string; fullName: string; accessRole: string; inviteToLogin?: boolean }) =>
    ok(apiRequest<{ employee: Employee; account: { invited?: boolean; credentialsSent: boolean; accountCreated: boolean; message: string | null } }>("/hr/employees", json("POST", body))),
  updateEmployee: (id: string, body: EmployeeInput) => ok(apiRequest<Employee>(`/hr/employees/${id}`, json("PATCH", body))),
  archive: (id: string) => ok(apiRequest<Employee>(`/hr/employees/${id}/archive`, json("POST"))),
  restore: (id: string) => ok(apiRequest<Employee>(`/hr/employees/${id}/restore`, json("POST"))),
  loginLink: (id: string) => ok(apiRequest<{ sent: boolean; email: string }>(`/hr/employees/${id}/login-link`, json("POST"))),
  /** Creates (or links) a login for an employee that has none, and e-mails it. */
  invite: (id: string) => ok(apiRequest<{ sent: boolean; email: string; accountCreated: boolean; message: string; employee?: Employee }>(`/hr/employees/${id}/invite`, json("POST"))),

  shifts: async () => list<Shift>(await apiRequest("/hr/shifts")),
  createShift: (s: Omit<Shift, "id">) => ok(apiRequest<Shift>("/hr/shifts", json("POST", s))),
  updateShift: (id: string, s: Omit<Shift, "id">) => ok(apiRequest<Shift>(`/hr/shifts/${id}`, json("PUT", s))),
  removeShift: (id: string) => ok(apiRequest(`/hr/shifts/${id}`, json("DELETE"))),

  documents: async (employeeId: string) => list<HrDocument>(await apiRequest(`/hr/employees/${employeeId}/documents`)),
  uploadDocument: async (employeeId: string, file: File, title: string, category: HrDocument["category"]) => {
    const types = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    if (!types.includes(file.type)) throw new Error("PDF or image (JPG, PNG, WebP) only.");
    if (file.size > 10 * 1024 * 1024) throw new Error("The file is larger than 10 MB.");
    const up = await ok(apiRequest<{ signedUrl: string; storagePath: string }>("/hr/documents/upload-url", json("POST", { employeeId, contentType: file.type })));
    const put = await fetch(up.signedUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
    if (!put.ok) throw new Error("Upload failed. Please try again.");
    return ok(apiRequest<HrDocument>(`/hr/employees/${employeeId}/documents`, json("POST", { title, category, storagePath: up.storagePath })));
  },
  documentUrl: (id: string) => ok(apiRequest<{ signedUrl: string }>(`/hr/documents/${id}/url`)),
  removeDocument: (id: string) => ok(apiRequest(`/hr/documents/${id}`, json("DELETE"))),

  goals: async (employeeId?: string) => list<Goal>(await apiRequest(`/hr/goals${employeeId ? `?employeeId=${employeeId}` : ""}`)),
  createGoal: (g: { employeeId: string; title: string; description?: string; dueDate?: string }) => ok(apiRequest<Goal>("/hr/goals", json("POST", g))),
  updateGoal: (id: string, g: Partial<{ title: string; description: string; dueDate: string; status: Goal["status"] }>) => ok(apiRequest<Goal>(`/hr/goals/${id}`, json("PATCH", g))),
  removeGoal: (id: string) => ok(apiRequest(`/hr/goals/${id}`, json("DELETE"))),
  goalProgress: (id: string, progress: number) => ok(apiRequest<Goal>(`/hr/goals/${id}/progress`, json("POST", { progress }))),
  reviews: async (employeeId?: string) => list<Review>(await apiRequest(`/hr/reviews${employeeId ? `?employeeId=${employeeId}` : ""}`)),
  createReview: (r: { employeeId: string; period: string; rating: number; strengths?: string; improvements?: string }) => ok(apiRequest<Review>("/hr/reviews", json("POST", r))),

  attendance: async (q: { from?: string; to?: string; userId?: string } = {}) => {
    const p = new URLSearchParams(Object.entries({ ...q, limit: "100" }).filter(([, v]) => v) as [string, string][]);
    return list<AttendanceRow>(await apiRequest(`/hr/attendance?${p}`));
  },
  today: () => ok(apiRequest<{ state: "not_started" | "on_shift" | "done"; workedMinutes: number; record: AttendanceRow | null; geofence: { lat: number; lng: number; radiusM: number } | null }>("/hr/attendance/today")),
  clockIn: (lat?: number, lng?: number) => ok(apiRequest("/hr/attendance/clock-in", json("POST", { lat, lng }))),
  clockOut: () => ok(apiRequest("/hr/attendance/clock-out", json("POST"))),
  teamLocations: async () => list<{ userId: string; name: string | null; lat: number; lng: number; withinGeofence: boolean | null; clockInAt: string; clockOutAt: string | null }>(await apiRequest("/hr/team-locations")),

  leave: async (q: { status?: LeaveRow["status"]; who?: "me" } = {}) => {
    const p = new URLSearchParams(Object.entries({ ...q, limit: "100" }).filter(([, v]) => v) as [string, string][]);
    return list<LeaveRow>(await apiRequest(`/hr/leave?${p}`));
  },
  requestLeave: (b: { kind: LeaveRow["kind"]; startDate: string; endDate: string; reason?: string; userId?: string }) => ok(apiRequest<LeaveRow>("/hr/leave", json("POST", b))),
  decideLeave: (id: string, decision: "approved" | "rejected") => ok(apiRequest<LeaveRow>(`/hr/leave/${id}/decision`, json("POST", { decision }))),
  cancelLeave: (id: string) => ok(apiRequest<LeaveRow>(`/hr/leave/${id}/cancel`, json("POST"))),

  presets: () => ok(apiRequest<{ modules: string[]; roleModules: Record<string, string[]>; roleCanWrite: Record<string, string[]> }>("/workspace/presets")),
  changeRole: (userId: string, role: string) => ok(apiRequest(`/team/${userId}/role`, json("PATCH", { role }))),
};
