import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateDistanceMeters,
  calculateLeaveDaysInclusive,
  computeHRMetrics,
  evaluateGeofence,
  findTaskAssignmentLeaveConflicts,
  getEmployeeLeaveConflict,
  hasRolePermission,
  isEmployeeOnApprovedLeave,
} from "./hrMetrics";
import { AttendanceRecord, EmployeeProfile, GeofenceConfig, LeaveRequest, RoleDefinition } from "../types/hr";
import { Task } from "../types/tasks";

const office: GeofenceConfig = {
  officeName: "Cairo HQ",
  officeLat: 29.9602,
  officeLng: 31.2569,
  permittedRadiusMeters: 250,
  demoModeNote: "Simulated",
};

test("evaluateGeofence allows coordinates inside permitted radius and rejects far coordinates", () => {
  const inside = evaluateGeofence(29.9605, 31.257, office);
  assert.equal(inside.allowed, true);
  assert.ok(inside.distanceMeters <= 250);

  const outside = evaluateGeofence(30.0444, 31.2357, office); // Downtown Cairo ~9km away
  assert.equal(outside.allowed, false);
  assert.ok(outside.distanceMeters > 5000);
  assert.equal(calculateDistanceMeters(29.9602, 31.2569, 29.9602, 31.2569), 0);
});

test("hasRolePermission enforces RBAC permissions accurately", () => {
  const salesRole: RoleDefinition = {
    id: "sales",
    nameEn: "Sales",
    nameAr: "المبيعات",
    descriptionEn: "",
    descriptionAr: "",
    scope: "own_records",
    permissions: {
      command_center: ["view"],
      crm: ["view", "create", "edit"],
      social: ["view", "create"],
      tasks: ["view"],
      operations: ["view"],
      hr: ["view"],
      finance: [],
      intelligence: ["view"],
      integrations: [],
      settings: [],
    },
  };

  assert.equal(hasRolePermission(salesRole, "crm", "create"), true);
  assert.equal(hasRolePermission(salesRole, "crm", "delete"), false);
  assert.equal(hasRolePermission(salesRole, "finance", "view_sensitive_finance"), false);
  assert.equal(hasRolePermission(undefined, "crm", "view"), false);
});

test("computeHRMetrics & isEmployeeOnApprovedLeave compute live attendance and availability", () => {
  const employees: EmployeeProfile[] = [
    {
      id: "e1",
      teamMemberId: "tm1",
      employeeCode: "E-1",
      name: "A",
      nameAr: "أ",
      jobTitle: "Dev",
      jobTitleAr: "مطور",
      department: "Engineering",
      roleId: "employee",
      email: "a@a.com",
      phone: "123",
      employmentStatus: "Active",
      employmentType: "Full-time",
      workLocation: "Cairo HQ",
      startDate: "2025-01-01",
      shiftTemplateId: "s1",
      annualLeaveBalance: 15,
      sickLeaveBalance: 10,
      documents: [],
      performanceSummary: { ratingLabel: "On Track", goalCompletionPercent: 85, managerFeedback: "", lastReviewDate: "2026-10-01" },
    },
    {
      id: "e2",
      teamMemberId: "tm2",
      employeeCode: "E-2",
      name: "B",
      nameAr: "ب",
      jobTitle: "Ops",
      jobTitleAr: "عمليات",
      department: "Operations",
      roleId: "operations",
      email: "b@a.com",
      phone: "456",
      employmentStatus: "Archived",
      employmentType: "Full-time",
      workLocation: "Cairo HQ",
      startDate: "2025-01-01",
      shiftTemplateId: "s1",
      annualLeaveBalance: 10,
      sickLeaveBalance: 10,
      documents: [],
      performanceSummary: { ratingLabel: "On Track", goalCompletionPercent: 80, managerFeedback: "", lastReviewDate: "2026-10-01" },
    },
  ];

  const attendance: AttendanceRecord[] = [
    { id: "a1", employeeId: "e1", date: "2026-11-23", checkInTime: "09:20", breakMinutes: 15, status: "late" },
  ];
  const leaves: LeaveRequest[] = [
    {
      id: "l1",
      employeeId: "e1",
      type: "Annual",
      startDate: "2026-11-25",
      endDate: "2026-11-27",
      daysCount: 3,
      reason: "Trip",
      status: "approved",
      createdAt: "2026-11-20",
    },
    {
      id: "l2",
      employeeId: "e1",
      type: "Sick",
      startDate: "2026-11-29",
      endDate: "2026-11-29",
      daysCount: 1,
      reason: "Checkup",
      status: "pending",
      createdAt: "2026-11-22",
    },
  ];

  const metrics = computeHRMetrics(employees, attendance, leaves, "2026-11-23");
  assert.equal(metrics.totalEmployees, 1); // Archived excluded
  assert.equal(metrics.presentToday, 1);
  assert.equal(metrics.lateArrivals, 1);
  assert.equal(metrics.pendingLeaveApprovals, 1);

  assert.equal(isEmployeeOnApprovedLeave("e1", "2026-11-26", leaves), true);
  assert.equal(isEmployeeOnApprovedLeave("e1", "2026-11-29", leaves), false); // pending is not approved
});

test("calculateLeaveDaysInclusive & task leave conflict detection flag overlapping task due dates", () => {
  assert.equal(calculateLeaveDaysInclusive("2026-12-03", "2026-12-03"), 1);
  assert.equal(calculateLeaveDaysInclusive("2026-12-03", "2026-12-05"), 3);
  assert.equal(calculateLeaveDaysInclusive("2026-12-05", "2026-12-03"), 0);

  const employees: EmployeeProfile[] = [
    {
      id: "e1",
      teamMemberId: "tm1",
      employeeCode: "E-1",
      name: "Nadia",
      nameAr: "نادية",
      jobTitle: "Designer",
      jobTitleAr: "مصممة",
      department: "Design",
      roleId: "employee",
      email: "nadia@raqimo.demo",
      phone: "123",
      employmentStatus: "Active",
      employmentType: "Full-time",
      workLocation: "Cairo HQ",
      startDate: "2025-01-01",
      shiftTemplateId: "sh_morning",
      annualLeaveBalance: 12,
      sickLeaveBalance: 10,
      documents: [],
      performanceSummary: { ratingLabel: "On Track", goalCompletionPercent: 90, managerFeedback: "", lastReviewDate: "2026-10-01" },
    },
  ];

  const leaves: LeaveRequest[] = [
    {
      id: "l1",
      employeeId: "e1",
      type: "Annual",
      startDate: "2026-12-03",
      endDate: "2026-12-05",
      daysCount: 3,
      reason: "Family travel",
      status: "approved",
      createdAt: "2026-11-23",
    },
  ];

  const conflict = getEmployeeLeaveConflict("tm1", "2026-12-04", employees, leaves, "2026-11-23");
  assert.equal(conflict.hasConflict, true);
  assert.equal(conflict.leaveStart, "2026-12-03");

  const noConflict = getEmployeeLeaveConflict("tm1", "2026-12-08", employees, leaves, "2026-11-23");
  assert.equal(noConflict.hasConflict, false);

  const tasks: Task[] = [
    {
      id: "t1",
      title: "Review Landing UI",
      description: "",
      status: "In Progress",
      priority: "High",
      projectId: "p1",
      assigneeId: "tm1",
      reporterId: "tm1",
      startDate: "2026-11-23",
      dueDate: "2026-12-04",
      estimatedMinutes: 120,
      actualMinutes: 0,
      labels: [],
      dependencyIds: [],
      createdAt: "2026-11-23",
      updatedAt: "2026-11-23",
    },
    {
      id: "t2",
      title: "Closed Task During Leave",
      description: "",
      status: "Done",
      priority: "Low",
      projectId: "p1",
      assigneeId: "tm1",
      reporterId: "tm1",
      startDate: "2026-11-23",
      dueDate: "2026-12-04",
      estimatedMinutes: 60,
      actualMinutes: 60,
      labels: [],
      dependencyIds: [],
      createdAt: "2026-11-23",
      updatedAt: "2026-11-23",
    },
  ];

  const found = findTaskAssignmentLeaveConflicts(tasks, employees, leaves, "2026-11-23");
  assert.equal(found.length, 1);
  assert.equal(found[0].taskId, "t1");
});
