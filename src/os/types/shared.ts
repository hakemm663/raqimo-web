export type Language = "en" | "ar";

export type CurrencyCode = "USD" | "EGP" | "SAR" | "AED";

export type NavSectionId =
  // Command Center
  | "home"
  | "approvals"
  | "workflows"
  | "live"
  | "ops-purchasing"
  | "kitchen"
  // Sales & Customers
  | "crm-overview"
  | "crm-leads"
  | "crm-contacts"
  | "crm-companies"
  | "crm-deals"
  | "proposals"
  | "crm-activities"
  | "crm-followups"
  | "social-inbox"
  | "social-publishing"
  | "social-channels"
  | "social-usage"
  // Workspace
  | "tasks-overview"
  | "tasks-my"
  | "tasks-projects"
  | "tasks-work"
  | "tasks-boards"
  | "tasks-calendar"
  | "tasks-timeline"
  | "tasks-workload"
  // Operations
  | "products"
  | "ops-inventory"
  | "ops-movements"
  | "ops-orders"
  | "pos"
  | "ops-fulfillment"
  | "ops-deliveries"
  | "ops-tracking"
  // Team & HRMS
  | "hr-overview"
  | "hr-employees"
  | "hr-attendance"
  | "hr-shifts"
  | "hr-leave"
  | "hr-approvals"
  | "hr-roles"
  | "hr-performance"
  // Finance
  | "invoices"
  | "new-invoice"
  | "expenses"
  | "customers"
  | "reports"
  | "accounts"
  // Intelligence
  | "ai"
  | "ai-providers"
  | "ai-automations"
  | "ai-history"
  // Connections
  | "conn-integrations"
  | "conn-rest"
  | "conn-webhooks"
  | "conn-sync"
  // Settings & Docs
  | "settings-profile"
  | "settings-workspace"
  | "settings-notifications"
  | "settings-security"
  | "settings-plan"
  | "settings-ai"
  | "settings-automations"
  | "system-health"
  | "docs";

export interface TeamMember {
  id: string;
  name: string;
  nameAr: string;
  role: string;
  roleAr: string;
  email: string;
  initials: string;
  color: string;
  weeklyCapacityHours: number;
}

export interface DemoInvoice {
  id: string;
  number: string;
  customerId: string;
  companyId?: string;
  dealId?: string;
  projectId?: string;
  orderId?: string;
  title: string;
  amount: number;
  paidAmount: number;
  currency: string;
  status: "draft" | "sent" | "partial" | "paid" | "overdue" | "cancelled";
  issuedDate: string;
  dueDate: string;
  paidDate?: string;
}

export interface DemoExpense {
  id: string;
  title: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
  projectId?: string;
  vendor: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "info" | "warning" | "error";
}

export type RelatedEntityType =
  | "lead"
  | "contact"
  | "company"
  | "deal"
  | "project"
  | "order"
  | "delivery"
  | "conversation"
  | "employee"
  | "invoice";

export interface AIInsightItem {
  id: string;
  module: "crm" | "tasks" | "cross" | "ops" | "hr" | "social";
  severity: "info" | "warning" | "opportunity";
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  suggestedActionEn: string;
  suggestedActionAr: string;
  entityType?: RelatedEntityType;
  entityId?: string;
  targetSection?: NavSectionId;
}

export interface BusinessProfile {
  name: string;
  nameAr: string;
  legalName: string;
  industry: string;
  country: string;
  city: string;
  defaultCurrency: CurrencyCode;
  taxRatePercent: number;
  allowNegativeStock: boolean;
  email: string;
  phone: string;
  website: string;
  timezone: string;
  planName: string;
  planStatus: "Demo Active" | "Trial";
  renewalDate: string;
  seatsUsed: number;
  seatsLimit: number;
  aiCreditsUsed: number;
  aiCreditsLimit: number;
}

export interface AuditEvent {
  id: string;
  actorName: string;
  actorType: "human" | "ai_agent" | "system";
  module: string;
  action: string;
  targetLabel: string;
  status: "success" | "blocked" | "pending_approval";
  timestamp: string;
  details?: string;
}

export interface WorkspaceNotification {
  id: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  category: "finance" | "crm" | "social" | "hr" | "ops" | "ai";
  unread: boolean;
  createdAt: string;
  targetSection: NavSectionId;
  /** A tab inside the page, for pages that have them. */
  tab?: string;
  entityType?: RelatedEntityType;
  entityId?: string;
}
