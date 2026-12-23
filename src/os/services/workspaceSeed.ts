import { CurrencyCode } from "../types/shared";
import { BoardColumnConfig, BoardTemplateId, Milestone, Project, Task, TaskComment } from "../types/tasks";
import { BusinessProfile, DemoExpense, DemoInvoice, TeamMember, WorkspaceNotification } from "../types/shared";
import type { LinkedRecords } from "../../features/work/linkedRecords";

/** Today as a business date (local). */
export const DEMO_TODAY = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const CURRENT_USER_ID = "me";

/** What this device keeps between visits: the profile and the work screens' last answer from the API. */
export interface WorkspaceStore {
  version: number;
  businessProfile: BusinessProfile;
  team: TeamMember[];
  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  comments: TaskComment[];
  notifications: WorkspaceNotification[];
}

/** What the screens read: the store plus records that always come from the API. */
export interface WorkspaceSnapshot extends WorkspaceStore, LinkedRecords {
  invoices: DemoInvoice[];
  expenses: DemoExpense[];
}

export const BOARD_TEMPLATES: Record<
  BoardTemplateId,
  {
    nameEn: string;
    nameAr: string;
    descEn: string;
    descAr: string;
    columns: BoardColumnConfig[];
  }
> = {
  client: {
    nameEn: "Client Projects",
    nameAr: "مشاريع العملاء",
    descEn: "Backlog, To Do, In Progress, Review, Done",
    descAr: "قائمة الانتظار، للتنفيذ، قيد العمل، مراجعة، مكتمل",
    columns: [
      { id: "col_backlog", titleEn: "Backlog", titleAr: "قائمة الانتظار", status: "Backlog", color: "#64748b" },
      { id: "col_todo", titleEn: "To Do", titleAr: "للتنفيذ", status: "To Do", color: "#2680EB" },
      { id: "col_prog", titleEn: "In Progress", titleAr: "قيد التنفيذ", status: "In Progress", color: "#1FA6C9" },
      { id: "col_rev", titleEn: "In Review", titleAr: "قيد المراجعة", status: "In Review", color: "#f59e0b" },
      { id: "col_done", titleEn: "Done", titleAr: "مكتمل", status: "Done", color: "#10B981" },
    ],
  },
  general: {
    nameEn: "General Business",
    nameAr: "أعمال عامة",
    descEn: "To Do, In Progress, Blocked, Done",
    descAr: "للتنفيذ، قيد التنفيذ، متوقف، مكتمل",
    columns: [
      { id: "col_todo", titleEn: "To Do", titleAr: "للتنفيذ", status: "To Do", color: "#2680EB" },
      { id: "col_prog", titleEn: "In Progress", titleAr: "قيد التنفيذ", status: "In Progress", color: "#1FA6C9" },
      { id: "col_blk", titleEn: "Blocked", titleAr: "متوقف", status: "Blocked", color: "#f43f5e" },
      { id: "col_done", titleEn: "Done", titleAr: "مكتمل", status: "Done", color: "#10B981" },
    ],
  },
  software: {
    nameEn: "Software Development",
    nameAr: "تطوير البرمجيات",
    descEn: "Backlog, In Progress, In Review, Blocked, Done",
    descAr: "قائمة الانتظار، قيد التنفيذ، مراجعة الكود، متوقف، مكتمل",
    columns: [
      { id: "col_backlog", titleEn: "Backlog", titleAr: "قائمة الانتظار", status: "Backlog", color: "#64748b" },
      { id: "col_prog", titleEn: "In Progress", titleAr: "قيد التطوير", status: "In Progress", color: "#1FA6C9" },
      { id: "col_rev", titleEn: "Code Review", titleAr: "مراجعة الكود", status: "In Review", color: "#f59e0b" },
      { id: "col_blk", titleEn: "Blocked", titleAr: "متوقف", status: "Blocked", color: "#f43f5e" },
      { id: "col_done", titleEn: "Shipped", titleAr: "تم الإطلاق", status: "Done", color: "#10B981" },
    ],
  },
  marketing: {
    nameEn: "Marketing",
    nameAr: "التسويق والحملات",
    descEn: "Ideas, Drafting, Review, Published",
    descAr: "أفكار، قيد الإعداد، مراجعة، تم النشر",
    columns: [
      { id: "col_backlog", titleEn: "Ideas", titleAr: "أفكار", status: "Backlog", color: "#64748b" },
      { id: "col_todo", titleEn: "Scheduled", titleAr: "مجدول", status: "To Do", color: "#2680EB" },
      { id: "col_prog", titleEn: "Creating", titleAr: "قيد التصميم", status: "In Progress", color: "#1FA6C9" },
      { id: "col_rev", titleEn: "Approval", titleAr: "بانتظار الاعتماد", status: "In Review", color: "#f59e0b" },
      { id: "col_done", titleEn: "Published", titleAr: "منشور", status: "Done", color: "#10B981" },
    ],
  },
  personal: {
    nameEn: "Personal Productivity",
    nameAr: "الإنتاجية الشخصية",
    descEn: "To Do, Focus Now, Done",
    descAr: "للتنفيذ، التركيز الآن، مكتمل",
    columns: [
      { id: "col_todo", titleEn: "To Do", titleAr: "المهام", status: "To Do", color: "#2680EB" },
      { id: "col_prog", titleEn: "Focus Now", titleAr: "التركيز الآن", status: "In Progress", color: "#1FA6C9" },
      { id: "col_done", titleEn: "Completed", titleAr: "مكتمل", status: "Done", color: "#10B981" },
    ],
  },
};

export interface WorkspaceSeed {
  ownerName: string;
  email: string;
  businessName: string;
  businessNameAr?: string;
  currency: CurrencyCode;
  phone?: string;
  planName?: string;
}

const DEFAULT_SEED: WorkspaceSeed = { ownerName: "Owner", email: "", businessName: "My business", currency: "EGP" };

/** A brand-new, empty workspace for the signed-in business. No sample records. */
export function createInitialWorkspaceData(seed: WorkspaceSeed = DEFAULT_SEED): WorkspaceStore {
  const businessProfile: BusinessProfile = {
    name: seed.businessName,
    nameAr: seed.businessNameAr || seed.businessName,
    legalName: seed.businessName,
    industry: "",
    country: "",
    city: "",
    defaultCurrency: seed.currency,
    taxRatePercent: 14,
    allowNegativeStock: false,
    email: seed.email,
    phone: seed.phone || "",
    website: "",
    timezone: "Africa/Cairo",
    planName: seed.planName || "Free",
    planStatus: "Trial",
    renewalDate: "",
    seatsUsed: 1,
    seatsLimit: 1,
    aiCreditsUsed: 0,
    aiCreditsLimit: 0,
  };

  const team: TeamMember[] = [
    {
      id: CURRENT_USER_ID,
      name: seed.ownerName,
      nameAr: seed.ownerName,
      role: "Business Owner",
      roleAr: "مالك النشاط",
      email: seed.email,
      initials: (seed.ownerName.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || 'ME').toUpperCase(),
      color: "#1FA6C9",
      weeklyCapacityHours: 40,
    },
  ];

  return { version: 2, businessProfile, team, projects: [], milestones: [], tasks: [], comments: [], notifications: [] };
}
