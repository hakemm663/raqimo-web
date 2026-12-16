import { CurrencyCode } from "../types/shared";
import { CRMActivity, Company, Contact, Deal, Lead } from "../types/crm";
import { BoardColumnConfig, BoardTemplateId, Milestone, Project, Task, TaskComment } from "../types/tasks";
import {
  AIInsightItem,
  AuditEvent,
  BusinessProfile,
  DemoExpense,
  DemoInvoice,
  TeamMember,
  WorkspaceNotification,
} from "../types/shared";
import {
  AutomatedReminderRule,
  Conversation,
  MessageItem,
  SocialAccount,
  SocialCampaign,
  SocialPost,
  WhatsAppTemplate,
} from "../types/social";
import {
  AttendanceRecord,
  EmployeeProfile,
  GeofenceConfig,
  LeaveRequest,
  RoleDefinition,
  ShiftAssignment,
  ShiftTemplate,
} from "../types/hr";
import {
  CatalogItem,
  DeliveryRecord,
  InventoryRecord,
  Order,
  StockMovement,
  Warehouse,
} from "../types/operations";
import {
  AIAgent,
  AIExecutionRecord,
  AIProviderConnection,
  IntegrationItem,
  RestApiConfig,
  SyncRule,
  WebhookConfig,
} from "../types/intelligence";

/** Today as a business date (local). Kept under the old name so modules compile unchanged. */
export const DEMO_TODAY = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
/** Team-member id of the signed-in user inside the workspace store. */
export const CURRENT_USER_ID = "me";

export interface WorkspaceSnapshot {
  version: number;
  businessProfile: BusinessProfile;
  team: TeamMember[];
  companies: Company[];
  contacts: Contact[];
  leads: Lead[];
  deals: Deal[];
  activities: CRMActivity[];
  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  comments: TaskComment[];
  invoices: DemoInvoice[];
  expenses: DemoExpense[];
  savedLeadFilters: Array<{ id: string; name: string; status: string; source: string }>;

  // Social Inbox & Publishing
  socialAccounts: SocialAccount[];
  whatsappTemplates: WhatsAppTemplate[];
  conversations: Conversation[];
  messages: MessageItem[];
  reminderRules: AutomatedReminderRule[];
  socialCampaigns: SocialCampaign[];
  socialPosts: SocialPost[];

  // Team & HRMS
  roles: RoleDefinition[];
  employees: EmployeeProfile[];
  geofenceConfig: GeofenceConfig;
  attendanceRecords: AttendanceRecord[];
  shiftTemplates: ShiftTemplate[];
  shiftAssignments: ShiftAssignment[];
  leaveRequests: LeaveRequest[];

  // Operations, Products, Inventory, Orders & Deliveries
  catalog: CatalogItem[];
  warehouses: Warehouse[];
  inventory: InventoryRecord[];
  stockMovements: StockMovement[];
  orders: Order[];
  deliveries: DeliveryRecord[];

  // AI Intelligence & Connections
  aiProviders: AIProviderConnection[];
  aiAgents: AIAgent[];
  aiExecutionHistory: AIExecutionRecord[];
  integrations: IntegrationItem[];
  restConfigs: RestApiConfig[];
  webhooks: WebhookConfig[];
  syncRules: SyncRule[];

  // Cross-system notifications & audit trail
  notifications: WorkspaceNotification[];
  auditEvents: AuditEvent[];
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

/**
 * A brand-new, EMPTY workspace for the signed-in business. No sample records:
 * only configuration templates (role templates, shift templates, board
 * templates, reminder-rule presets, agent presets, integration catalog).
 */
export function createInitialWorkspaceData(seed: WorkspaceSeed = DEFAULT_SEED): WorkspaceSnapshot {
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

  const companies: Company[] = [];

  const contacts: Contact[] = [];

  const leads: Lead[] = [];

  const deals: Deal[] = [];

  const projects: Project[] = [];

  const milestones: Milestone[] = [];

  const tasks: Task[] = [];

  const comments: TaskComment[] = [];

  const activities: CRMActivity[] = [];

  const invoices: DemoInvoice[] = [];

  const expenses: DemoExpense[] = [];

  // ── Social Inbox & Publishing ───────────────────────────────────────────────
  const socialAccounts: SocialAccount[] = [];

  const whatsappTemplates: WhatsAppTemplate[] = [];

  const conversations: Conversation[] = [];

  const messages: MessageItem[] = [];

  const reminderRules: AutomatedReminderRule[] = [
    {
      id: "rem_1",
      nameEn: "Overdue Invoice WhatsApp Reminder",
      nameAr: "تذكير واتساب للفواتير المتأخرة",
      triggerType: "overdue_invoice",
      channel: "whatsapp",
      templateId: "tpl_invoice_rem",
      enabled: false,
      requireApproval: true,
      optInRequired: true,
      scheduleLabel: "Daily 10:00 AM (Requires Owner Approval)",
    },
    {
      id: "rem_2",
      nameEn: "Order Dispatch & Tracking Alert",
      nameAr: "إشعار شحن الطلب والتتبع",
      triggerType: "delivery_update",
      channel: "whatsapp",
      templateId: "tpl_delivery_eta",
      enabled: false,
      requireApproval: false,
      optInRequired: true,
      scheduleLabel: "On Dispatch Status Change",
    },
    {
      id: "rem_3",
      nameEn: "Unanswered Lead Follow-up Nudge",
      nameAr: "تنبيه متابعة العملاء المحتملين",
      triggerType: "followup_due",
      channel: "messenger",
      enabled: false,
      requireApproval: true,
      optInRequired: true,
      scheduleLabel: "48h after last contact",
    },
  ];

  const socialCampaigns: SocialCampaign[] = [];

  const socialPosts: SocialPost[] = [];

  // ── Team, HRMS, Roles & Permissions ─────────────────────────────────────────
  const roles: RoleDefinition[] = [
    {
      id: "owner",
      nameEn: "Business Owner",
      nameAr: "مالك النشاط",
      descriptionEn: "Full workspace oversight, financial access, and final AI/HR approval authority.",
      descriptionAr: "صلاحيات كاملة لإدارة المنظومة والمالية واعتماد الذكاء الاصطناعي والموارد البشرية.",
      scope: "all_workspace",
      permissions: {
        command_center: ["view", "export"],
        crm: ["view", "create", "edit", "delete", "approve", "export"],
        social: ["view", "create", "edit", "delete", "approve", "export"],
        tasks: ["view", "create", "edit", "delete", "approve", "export"],
        operations: ["view", "create", "edit", "delete", "approve", "export"],
        hr: ["view", "create", "edit", "delete", "approve", "export"],
        finance: ["view", "create", "edit", "delete", "approve", "export", "view_sensitive_finance"],
        intelligence: ["view", "create", "edit", "delete", "approve", "manage_settings"],
        integrations: ["view", "create", "edit", "delete", "manage_settings"],
        settings: ["view", "edit", "manage_settings"],
      },
    },
    {
      id: "manager",
      nameEn: "Department Manager",
      nameAr: "مدير قسم",
      descriptionEn: "Approves leave & social posts, manages projects, inventory, and team tasks.",
      descriptionAr: "يعتمد الإجازات والمنشورات ويدير المشاريع والمخزون ومهام الفريق.",
      scope: "department",
      permissions: {
        command_center: ["view"],
        crm: ["view", "create", "edit", "export"],
        social: ["view", "create", "edit", "approve"],
        tasks: ["view", "create", "edit", "approve"],
        operations: ["view", "create", "edit", "approve"],
        hr: ["view", "approve"],
        finance: ["view"],
        intelligence: ["view", "create", "approve"],
        integrations: ["view"],
        settings: ["view"],
      },
    },
    {
      id: "sales",
      nameEn: "Sales & Growth",
      nameAr: "المبيعات والنمو",
      descriptionEn: "Manages leads, deals, social inbox conversations, and sales campaigns.",
      descriptionAr: "يدير العملاء المحتملين والصفقات ومحادثات العملاء والحملات.",
      scope: "own_records",
      permissions: {
        command_center: ["view"],
        crm: ["view", "create", "edit", "export"],
        social: ["view", "create", "edit"],
        tasks: ["view", "create", "edit"],
        operations: ["view", "create"],
        hr: ["view"],
        finance: [],
        intelligence: ["view"],
        integrations: [],
        settings: [],
      },
    },
    {
      id: "accountant",
      nameEn: "Accountant",
      nameAr: "محاسب",
      descriptionEn: "Full financial reporting, invoicing, expenses, and audit read access.",
      descriptionAr: "وصول كامل للتقارير المالية والفواتير والمصروفات.",
      scope: "all_workspace",
      permissions: {
        command_center: ["view", "export"],
        crm: ["view"],
        social: [],
        tasks: ["view"],
        operations: ["view", "export"],
        hr: ["view"],
        finance: ["view", "create", "edit", "approve", "export", "view_sensitive_finance"],
        intelligence: ["view"],
        integrations: ["view"],
        settings: ["view"],
      },
    },
    {
      id: "hr_manager",
      nameEn: "HR Manager",
      nameAr: "مدير الموارد البشرية",
      descriptionEn: "Manages employee profiles, shifts, geofenced attendance, and leave approvals.",
      descriptionAr: "يدير ملفات الموظفين والورديات والحضور الجغرافي واعتماد الإجازات.",
      scope: "all_workspace",
      permissions: {
        command_center: ["view"],
        crm: [],
        social: [],
        tasks: ["view", "create", "edit"],
        operations: [],
        hr: ["view", "create", "edit", "delete", "approve", "export"],
        finance: [],
        intelligence: ["view"],
        integrations: [],
        settings: ["view"],
      },
    },
    {
      id: "operations",
      nameEn: "Operations & Logistics",
      nameAr: "العمليات واللوجستيات",
      descriptionEn: "Controls stock movements, warehouses, orders, fulfillment, and deliveries.",
      descriptionAr: "يدير حركات المخزون والمستودعات والطلبات والتجهيز والتوصيل.",
      scope: "department",
      permissions: {
        command_center: ["view"],
        crm: ["view"],
        social: ["view"],
        tasks: ["view", "create", "edit"],
        operations: ["view", "create", "edit", "approve", "export"],
        hr: ["view"],
        finance: ["view"],
        intelligence: ["view"],
        integrations: ["view"],
        settings: [],
      },
    },
    {
      id: "employee",
      nameEn: "Team Member",
      nameAr: "موظف",
      descriptionEn: "Works on assigned tasks, views own shifts/attendance, and submits leave requests.",
      descriptionAr: "ينفذ المهام المسندة ويتابع حضوره ويقدم طلبات الإجازة.",
      scope: "own_records",
      permissions: {
        command_center: ["view"],
        crm: ["view"],
        social: ["view"],
        tasks: ["view", "create", "edit"],
        operations: ["view"],
        hr: ["view", "create"],
        finance: [],
        intelligence: [],
        integrations: [],
        settings: [],
      },
    },
  ];

  const employees: EmployeeProfile[] = [];

  const geofenceConfig: GeofenceConfig = {
    officeName: "Main location",
    officeLat: 30.0444,
    officeLng: 31.2357,
    permittedRadiusMeters: 150,
    demoModeNote: "Set your real location and radius in Settings. Check-ins are verified from the Raqimo mobile app.",
  };

  const attendanceRecords: AttendanceRecord[] = [];

  const shiftTemplates: ShiftTemplate[] = [
    {
      id: "sh_morning",
      nameEn: "Standard Office (Sun–Thu)",
      nameAr: "الدوام الصباحي (الأحد–الخميس)",
      startTime: "09:00",
      endTime: "17:00",
      workingHours: 8,
      days: ["Sun", "Mon", "Tue", "Wed", "Thu"],
    },
    {
      id: "sh_flex",
      nameEn: "Engineering Core Hours",
      nameAr: "ساعات التطوير المرنة",
      startTime: "10:00",
      endTime: "18:00",
      workingHours: 8,
      days: ["Sun", "Mon", "Tue", "Wed", "Thu"],
    },
    {
      id: "sh_ops",
      nameEn: "Warehouse & Dispatch Shift",
      nameAr: "وردية المستودع والتوصيل",
      startTime: "08:00",
      endTime: "16:30",
      workingHours: 8.5,
      days: ["Sat", "Sun", "Mon", "Tue", "Wed"],
    },
  ];

  const shiftAssignments: ShiftAssignment[] = [];

  const leaveRequests: LeaveRequest[] = [];

  // ── Catalog, Warehouses, Inventory, Orders & Deliveries ──────────────────────
  const catalog: CatalogItem[] = [];

  const warehouses: Warehouse[] = [
    { id: "wh_main", name: "Main location", nameAr: "الموقع الرئيسي", city: "", address: "", managerEmployeeId: "" },
  ];

  const inventory: InventoryRecord[] = [];

  const stockMovements: StockMovement[] = [];

  const orders: Order[] = [];

  const deliveries: DeliveryRecord[] = [];

  // ── AI Providers, Agents, Integrations, Webhooks, Sync ──────────────────────
  const aiProviders: AIProviderConnection[] = [
    {
      id: "gemini",
      name: "Google Gemini",
      models: ["gemini-2.5-flash", "gemini-2.5-pro"],
      defaultModel: "gemini-2.5-flash",
      connectionState: "not_configured",
      demoRequestsToday: 0,
    },
    {
      id: "openai",
      name: "OpenAI",
      models: ["gpt-4.1", "gpt-4.1-mini", "o4-mini"],
      defaultModel: "gpt-4.1-mini",
      connectionState: "not_configured",
      demoRequestsToday: 0,
    },
    {
      id: "anthropic",
      name: "Anthropic Claude",
      models: ["claude-sonnet-4-20250514", "claude-haiku-3-5"],
      defaultModel: "claude-sonnet-4-20250514",
      connectionState: "not_configured",
      demoRequestsToday: 0,
    },
  ];

  const aiAgents: AIAgent[] = [
    {
      id: "ag_biz_mgr",
      name: "Raqimo Executive Manager",
      nameAr: "المدير التنفيذي الذكي",
      description: "Monitors overdue invoices, stale leads, low inventory, and delayed deliveries across the OS.",
      avatarInitials: "EM",
      providerId: "gemini",
      model: "gemini-2.5-flash",
      roleTemplate: "AI Business Manager",
      systemInstructions:
        "Analyze workspace KPIs daily. Never delete records or dispatch customer messages without explicit owner approval.",
      objectives: [
        "Protect cashflow by flagging unpaid invoices",
        "Keep deals progressing with scheduled follow-ups",
        "Prevent stockouts on high-velocity SKUs",
      ],
      communicationStyle: "Executive",
      preferredLanguage: "bilingual",
      enabledModules: ["crm", "tasks", "finance", "social", "hr", "inventory"],
      allowedToolIds: [
        "crm_find_stale_leads",
        "crm_create_deal_followup",
        "finance_prepare_invoice_reminders",
        "social_send_reminder_message",
        "ops_create_restock_adjustment",
        "tasks_assign_overdue_escalation",
        "hr_approve_pending_leave",
      ],
      requireHumanApprovalForLevel3: true,
      dailyActionLimit: 25,
      active: false,
    },
    {
      id: "ag_sales_mgr",
      name: "Pipeline & Social Closer",
      nameAr: "مساعد المبيعات والتواصل",
      description: "Turns Social Inbox inquiries into qualified leads and schedules follow-up tasks.",
      avatarInitials: "SC",
      providerId: "openai",
      model: "gpt-4.1-mini",
      roleTemplate: "AI Sales Manager",
      systemInstructions:
        "Review incoming WhatsApp/Instagram inquiries, summarize prospect intent, and propose CRM follow-ups.",
      objectives: ["Respond within 15 mins in demo triage", "Zero open deals without next follow-up"],
      communicationStyle: "Friendly",
      preferredLanguage: "bilingual",
      enabledModules: ["crm", "social", "tasks"],
      allowedToolIds: [
        "crm_find_stale_leads",
        "crm_create_deal_followup",
        "social_send_reminder_message",
        "tasks_assign_overdue_escalation",
      ],
      requireHumanApprovalForLevel3: true,
      dailyActionLimit: 20,
      active: false,
    },
    {
      id: "ag_ops_inv",
      name: "Supply & Dispatch Controller",
      nameAr: "مراقب المخزون والتوصيل",
      description: "Tracks reorder thresholds, delayed couriers, and warehouse replenishment drafts.",
      avatarInitials: "OP",
      providerId: "gemini",
      model: "gemini-2.5-flash",
      roleTemplate: "AI Inventory Manager",
      systemInstructions:
        "Check Cairo and Riyadh warehouse balances and alert operations whenever available units hit threshold.",
      objectives: ["Zero unexpected stockouts", "Immediate escalation on delayed deliveries"],
      communicationStyle: "Concise",
      preferredLanguage: "en",
      enabledModules: ["inventory", "tasks"],
      allowedToolIds: ["ops_create_restock_adjustment", "tasks_assign_overdue_escalation"],
      requireHumanApprovalForLevel3: true,
      dailyActionLimit: 15,
      active: false,
    },
  ];

  const aiExecutionHistory: AIExecutionRecord[] = [];

  const integrations: IntegrationItem[] = [
    {
      id: "int_meta_wa",
      name: "WhatsApp Business Cloud API",
      category: "Messaging",
      descriptionEn: "Official Meta Cloud API messaging, approved templates, and webhook status events.",
      descriptionAr: "مراسلات واتساب الرسمية عبر Meta Cloud API والقوالب المعتمدة.",
      capabilities: ["24h Customer Window", "Approved Templates", "Delivery Receipts"],
      connectionState: "not_configured",
      requiredPermissions: ["whatsapp_business_messaging", "whatsapp_business_management"],
      docsUrl: "https://developers.facebook.com/docs/whatsapp/cloud-api",
    },
    {
      id: "int_meta_ig",
      name: "Instagram Professional Messaging",
      category: "Messaging",
      descriptionEn: "DM inbox triage & content publishing for eligible Instagram Business accounts.",
      descriptionAr: "إدارة رسائل إنستغرام ونشر المحتوى لحسابات الأعمال الاحترافية.",
      capabilities: ["Professional DM Inbox", "Media Publishing", "Lead Capture"],
      connectionState: "not_configured",
      requiredPermissions: ["instagram_manage_messages", "instagram_content_publish"],
      docsUrl: "https://developers.facebook.com/docs/instagram-platform",
    },
    {
      id: "int_meta_fb",
      name: "Facebook Messenger Page",
      category: "Messaging",
      descriptionEn: "Connect Facebook Business Pages for customer support & page publishing.",
      descriptionAr: "ربط صفحات فيسبوك للأعمال للرد على العملاء وجدولة المنشورات.",
      capabilities: ["Page Inbox", "Page Feed Posts", "Webhooks"],
      connectionState: "not_configured",
      requiredPermissions: ["pages_messaging", "pages_manage_posts"],
      docsUrl: "https://developers.facebook.com/docs/messenger-platform",
    },
    {
      id: "int_gemini",
      name: "Google Gemini API",
      category: "AI",
      descriptionEn: "Function-calling reasoning engine for Raqimo Intelligence Business Agents.",
      descriptionAr: "محرك الذكاء الاصطناعي وتنفيذ الأدوات لوكلاء رقيمو.",
      capabilities: ["Tool Calling", "Bilingual Analysis", "Executive Briefs"],
      connectionState: "not_configured",
      requiredPermissions: ["Server-side GEMINI_API_KEY"],
      docsUrl: "https://ai.google.dev/gemini-api/docs",
    },
    {
      id: "int_openai",
      name: "OpenAI Function Calling",
      category: "AI",
      descriptionEn: "Connect GPT-4.1 models via server-side encrypted workspace secrets.",
      descriptionAr: "ربط نماذج OpenAI عبر مفاتيح مشفرة على الخادم.",
      capabilities: ["Structured Outputs", "Tool Use"],
      connectionState: "not_configured",
      requiredPermissions: ["Server-side OPENAI_API_KEY"],
      docsUrl: "https://developers.openai.com/api/docs/guides/function-calling",
    },
    {
      id: "int_anthropic",
      name: "Anthropic Claude Tools",
      category: "AI",
      descriptionEn: "Connect Claude Sonnet / Haiku for deep financial & operational reasoning.",
      descriptionAr: "ربط نماذج Claude للتحليل المالي والتشغيلي.",
      capabilities: ["Tool Use", "Long Context"],
      connectionState: "not_configured",
      requiredPermissions: ["Server-side ANTHROPIC_API_KEY"],
      docsUrl: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview",
    },
    {
      id: "int_odoo",
      name: "Odoo ERP Connector",
      category: "ERP & Commerce",
      descriptionEn: "Bi-directional sync adapter for Odoo Inventory, Accounting, and Sales Orders.",
      descriptionAr: "مزامنة ثنائية الاتجاه مع نظام أودو للمخزون والمحاسبة.",
      capabilities: ["SKU Sync", "Journal Entries", "Order Mirror"],
      connectionState: "not_configured",
      requiredPermissions: ["Odoo JSON-RPC / XML-RPC Server Secret"],
      docsUrl: "https://www.odoo.com/documentation",
    },
    {
      id: "int_maps",
      name: "Google Maps & Fleet Routing",
      category: "Maps & Storage",
      descriptionEn: "Live geocoding, geofencing verification, and courier route ETAs.",
      descriptionAr: "تحديد المواقع الجغرافية وحساب مسارات التوصيل.",
      capabilities: ["Geocoding", "Route Matrix", "Live Courier Pin"],
      connectionState: "not_configured",
      requiredPermissions: ["GOOGLE_MAPS_API_KEY"],
      docsUrl: "https://developers.google.com/maps",
    },
  ];

  const restConfigs: RestApiConfig[] = [];

  const webhooks: WebhookConfig[] = [];

  const syncRules: SyncRule[] = [];

  const notifications: WorkspaceNotification[] = [];

  const auditEvents: AuditEvent[] = [];

  return {
    version: 2,
    businessProfile,
    team,
    companies,
    contacts,
    leads,
    deals,
    activities,
    projects,
    milestones,
    tasks,
    comments,
    invoices,
    expenses,
    savedLeadFilters: [],
    socialAccounts,
    whatsappTemplates,
    conversations,
    messages,
    reminderRules,
    socialCampaigns,
    socialPosts,
    roles,
    employees,
    geofenceConfig,
    attendanceRecords,
    shiftTemplates,
    shiftAssignments,
    leaveRequests,
    catalog,
    warehouses,
    inventory,
    stockMovements,
    orders,
    deliveries,
    aiProviders,
    aiAgents,
    aiExecutionHistory,
    integrations,
    restConfigs,
    webhooks,
    syncRules,
    notifications,
    auditEvents,
  };
}

export function generateContextualAIInsights(data: WorkspaceSnapshot, todayISO: string): AIInsightItem[] {
  const insights: AIInsightItem[] = [];

  const overdueFollowUp = data.activities.find(
    (a) => a.type === "Follow-up" && a.status !== "completed" && (a.dueAt || a.occurredAt) < todayISO
  );
  if (overdueFollowUp) {
    insights.push({
      id: "ai_overdue_fu",
      module: "crm",
      severity: "warning",
      titleEn: `Overdue follow-up: ${overdueFollowUp.title}`,
      titleAr: `متابعة متأخرة: ${overdueFollowUp.title}`,
      descriptionEn: "This customer interaction passed its scheduled follow-up date and may cool down if left unaddressed.",
      descriptionAr: "تجاوز هذا الإجراء موعد المتابعة المحدد وقد يضعف فرص إغلاق الصفقة إذا تأخر الرد.",
      suggestedActionEn: "Review Follow-ups",
      suggestedActionAr: "مراجعة المتابعات",
      targetSection: "crm-followups",
    });
  }

  const unreadSocial = data.conversations.filter((c) => c.unreadCount > 0);
  if (unreadSocial.length > 0) {
    insights.push({
      id: "ai_social_unread",
      module: "social",
      severity: "opportunity",
      titleEn: `${unreadSocial.length} unread customer conversations need reply`,
      titleAr: `${unreadSocial.length} محادثات عملاء غير مقروءة تنتظر الرد`,
      descriptionEn: `Includes WhatsApp inquiry from ${unreadSocial[0].customerName} and Instagram bundle request.`,
      descriptionAr: `تشمل استفسار واتساب من ${unreadSocial[0].customerName} وطلب عرض عبر إنستغرام.`,
      suggestedActionEn: "Open Social Inbox",
      suggestedActionAr: "فتح صندوق الرسائل",
      targetSection: "social-inbox",
    });
  }

  const blockedTask = data.tasks.find((t) => t.status === "Blocked" || (t.dependencyIds?.length ?? 0) > 0);
  if (blockedTask) {
    insights.push({
      id: "ai_blocked_task",
      module: "tasks",
      severity: "warning",
      titleEn: `Dependency bottleneck: ${blockedTask.title}`,
      titleAr: `مهمة معتمدة على أخرى: ${blockedTask.title}`,
      descriptionEn: "Completing its blocking task unlocks the next milestone in the project timeline.",
      descriptionAr: "إنهاء المهمة المانعة سيفتح المجال لإكمال المرحلة التالية في الجدول الزمني.",
      suggestedActionEn: "Inspect My Tasks",
      suggestedActionAr: "عرض المهام",
      targetSection: "tasks-my",
    });
  }

  const delayedDelivery = data.deliveries.find((d) => d.status === "Delayed");
  if (delayedDelivery) {
    insights.push({
      id: "ai_delayed_del",
      module: "ops",
      severity: "warning",
      titleEn: `Delivery ${delayedDelivery.trackingCode} delayed (${delayedDelivery.etaLabel})`,
      titleAr: `تأخر الشحنة ${delayedDelivery.trackingCode}`,
      descriptionEn: "Send customer ETA update or reassign courier route from Delivery Tracking.",
      descriptionAr: "يمكنك تحديث العميل بالموعد المتوقع أو متابعة المسار من لوحة التوصيلات.",
      suggestedActionEn: "Track Deliveries",
      suggestedActionAr: "تتبع التوصيلات",
      targetSection: "ops-deliveries",
    });
  }

  const unpaidInv = data.invoices.find((inv) => inv.amount > inv.paidAmount);
  if (unpaidInv) {
    insights.push({
      id: "ai_unpaid_inv",
      module: "cross",
      severity: "info",
      titleEn: `Open invoice ${unpaidInv.number} ($${(unpaidInv.amount - unpaidInv.paidAmount).toLocaleString()})`,
      titleAr: `فاتورة مستحقة ${unpaidInv.number} ($${(unpaidInv.amount - unpaidInv.paidAmount).toLocaleString()})`,
      descriptionEn: "Linked to active NileCraft project and WhatsApp conversation — ready for approved reminder.",
      descriptionAr: "مرتبطة بمشروع NileCraft ومحادثة واتساب مفتوحة وجاهزة لإرسال تذكير معتمد.",
      suggestedActionEn: "View Invoices",
      suggestedActionAr: "عرض الفواتير",
      targetSection: "invoices",
    });
  }

  return insights;
}
