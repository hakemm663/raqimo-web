export type RoleId =
  | "owner"
  | "admin"
  | "manager"
  | "sales"
  | "accountant"
  | "hr_manager"
  | "operations"
  | "employee";

export type ModuleKey =
  | "command_center"
  | "crm"
  | "social"
  | "tasks"
  | "operations"
  | "hr"
  | "finance"
  | "intelligence"
  | "integrations"
  | "settings";

export type ActionPermission =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "export"
  | "manage_settings"
  | "view_sensitive_finance";

export interface RoleDefinition {
  id: RoleId;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  scope: "all_workspace" | "department" | "own_records";
  permissions: Record<ModuleKey, ActionPermission[]>;
}

export type EmploymentStatus = "Active" | "On Leave" | "Invited" | "Archived";
export type EmploymentType = "Full-time" | "Part-time" | "Contract";

export interface EmployeeDocument {
  id: string;
  title: string;
  category: "Contract" | "ID Reference" | "Certification" | "Policy";
  expiresAt?: string;
  restricted: boolean;
  uploadedAt: string;
  fileRef: string;
}

export interface EmployeeProfile {
  id: string;
  teamMemberId: string; // matches TeamMember.id
  employeeCode: string;
  name: string;
  nameAr: string;
  jobTitle: string;
  jobTitleAr: string;
  department: "Engineering" | "Design" | "Sales & Growth" | "Operations" | "HR & Finance" | "Executive";
  roleId: RoleId;
  managerId?: string;
  email: string;
  phone: string;
  employmentStatus: EmploymentStatus;
  employmentType: EmploymentType;
  workLocation: "Cairo HQ" | "Riyadh Hub" | "Remote";
  startDate: string;
  shiftTemplateId: string;
  annualLeaveBalance: number;
  sickLeaveBalance: number;
  documents: EmployeeDocument[];
  /** Raqimo login account (set once the backend created it and e-mailed credentials). */
  accountUserId?: string;
  accountStatus?: "active" | "failed";
  performanceSummary: {
    ratingLabel: string;
    goalCompletionPercent: number;
    managerFeedback: string;
    lastReviewDate: string;
  };
}

export interface GeofenceConfig {
  officeName: string;
  officeLat: number;
  officeLng: number;
  permittedRadiusMeters: number;
  demoModeNote: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  breakMinutes: number;
  status: "present" | "late" | "absent" | "on_leave" | "missing_punch";
  distanceMeters?: number;
  geofenceAllowed?: boolean;
  simulatedCoords?: { lat: number; lng: number };
  correctionRequested?: boolean;
  correctionApproved?: boolean;
  note?: string;
}

export interface ShiftTemplate {
  id: string;
  nameEn: string;
  nameAr: string;
  startTime: string;
  endTime: string;
  workingHours: number;
  days: string[];
}

export interface ShiftAssignment {
  id: string;
  employeeId: string;
  shiftTemplateId: string;
  weekLabel: string;
  swapRequestedWithId?: string;
  overtimeHours: number;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: "Annual" | "Sick" | "Emergency" | "Unpaid";
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
  supportingDocRef?: string;
  managerComment?: string;
  reviewedById?: string;
  createdAt: string;
}
