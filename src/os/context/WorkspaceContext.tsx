import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useRef } from "react";
import { askRaqimo } from "../ai/agentApi";
import {
  BOARD_TEMPLATES,
  CURRENT_USER_ID,
  DEMO_TODAY,
  WorkspaceSeed,
  WorkspaceSnapshot,
  generateContextualAIInsights,
} from "../services/workspaceSeed";
import { workspaceRepository, workspaceSync } from "../services/workspaceRepository";
import { workApi } from "../../features/work/workApi";
import { apiRequest } from "../../lib/api";
import { commentIn, isServerId, milestoneIn, projectIn, projectOut, taskIn, taskOut } from "../../features/work/workMapping";
import { raqimoApi } from "../../lib/api";
import type { WorkspaceNotification } from "../types/shared";
import { chime, desktopAlert, toWorkspaceNotification } from "../notifications/alerts";
import { supabase } from "../../lib/supabase";
import { CRMActivity, Company, Contact, Deal, DealStage, Lead, LeadStatus } from "../types/crm";
import { BoardTemplateId, Milestone, Project, Task, TaskComment, TaskPriority, TaskStatus } from "../types/tasks";
import {
  AIInsightItem,
  AuditEvent,
  BusinessProfile,
  CurrencyCode,
  DemoInvoice,
  DemoExpense,
  Language,
  NavSectionId,
  RelatedEntityType,
  ToastMessage,
} from "../types/shared";
import {
  Conversation,
  ConversationStatus,
  MessageItem,
  SocialCampaign,
  SocialChannel,
  SocialPost,
} from "../types/social";
import {
  ActionPermission,
  AttendanceRecord,
  EmployeeProfile,
  GeofenceConfig,
  LeaveRequest,
  ModuleKey,
  RoleDefinition,
  RoleId,
} from "../types/hr";
import {
  CatalogItem,
  DeliveryRecord,
  DeliveryStatus,
  Order,
  OrderItem,
  OrderStatus,
  StockMovementType,
} from "../types/operations";
import {
  AIAgent,
  AIAssistantMessage,
  AIProviderId,
} from "../types/intelligence";
import { wouldCreateCycle } from "../utils/taskMetrics";
import { findDuplicateContact } from "../utils/crmMetrics";
import { formatCurrency } from "../utils/currency";
import { evaluateGeofence, getEmployeeLeaveConflict, hasRolePermission } from "../utils/hrMetrics";
import {
  canTransitionOrder,
  computeOrderTotalUSD,
  detectDuplicateInvoice,
  validateStockTransition,
} from "../utils/operationsMetrics";
import { canAgentExecuteTool } from "../utils/intelligenceMetrics";
import { isWhatsAppFreeformWindowOpen } from "../services/metaIntegrationContract";
import { validateToolCallAgainstSchema } from "../services/aiProviderContracts";

/** Roles that see only the tasks assigned to them. */
const FIELD_ROLES = new Set(["sales", "staff", "courier", "cashier"]);

export type QuickCreateMode = "task" | "project" | "lead" | "contact" | "deal" | "followup";

export interface QuickCreateDefaults {
  mode: QuickCreateMode;
  projectId?: string;
  dueDate?: string;
  relatedEntityType?: RelatedEntityType;
  relatedEntityId?: string;
  contactId?: string;
  companyId?: string;
  dealId?: string;
  leadId?: string;
}

interface WorkspaceContextValue {
  data: WorkspaceSnapshot;
  todayISO: string;
  currentUserId: string;
  activeSection: NavSectionId;
  setActiveSection: (section: NavSectionId) => void;
  language: Language;
  isDark: boolean;

  // Role simulation, currency, auth lock
  activeRoleId: RoleId;
  setActiveRoleId: (roleId: RoleId) => void;
  activeRole: RoleDefinition | undefined;
  can: (module: ModuleKey, action: ActionPermission) => boolean;
  formatMoney: (amountUSD: number, compact?: boolean) => string;
  /** Real role/user from the backend (owner, admin, accountant, viewer, sales, courier, staff). */
  serverRole: string | null;
  serverUserId: string | null;
  /** Modules the caller's role may open (from the backend); null until loaded. */
  serverModules: string[] | null;
  /** Modules the business's plan includes; null when unknown (nothing is shown as locked). */
  planModules: string[] | null;
  /** Backend business type (freelancer, retail, …); null when not chosen yet or not loaded. */
  businessType: string | null;
  /** False once the type is chosen: an account runs one kind of business (Raqimo's own accounts excepted). */
  canSwitchType: boolean;
  /** loading → ready, or error when /workspace/context failed (UI falls back to the generic workspace). */
  workspaceStatus: "loading" | "ready" | "error";
  /** Re-read /workspace/context, e.g. after the business type or modules change. */
  refreshWorkspaceContext: () => Promise<void>;
  /** Show the loading state again and re-ask `/workspace/context` (sidebar "Try again"). */
  retryWorkspaceContext: () => void;
  setCurrency: (currency: CurrencyCode) => void;
  signedOut: boolean;
  signOutDemo: () => void;
  signInDemo: () => void;

  // Navigation entity drawers / focus
  selectedLeadId: string | null;
  setSelectedLeadId: (id: string | null) => void;
  selectedContactId: string | null;
  setSelectedContactId: (id: string | null) => void;
  selectedCompanyId: string | null;
  setSelectedCompanyId: (id: string | null) => void;
  selectedDealId: string | null;
  setSelectedDealId: (id: string | null) => void;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;
  selectedConversationId: string | null;
  setSelectedConversationId: (id: string | null) => void;
  selectedEmployeeId: string | null;
  setSelectedEmployeeId: (id: string | null) => void;
  selectedOrderId: string | null;
  setSelectedOrderId: (id: string | null) => void;
  selectedDeliveryId: string | null;
  setSelectedDeliveryId: (id: string | null) => void;

  // Cross-module entity opener
  openEntity: (type: RelatedEntityType, id: string) => void;

  // Command palette, Quick Create & Floating Assistant
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  quickCreateDefaults: QuickCreateDefaults | null;
  openQuickCreate: (defaults: QuickCreateDefaults) => void;
  closeQuickCreate: () => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  assistantMinimized: boolean;
  setAssistantMinimized: (min: boolean) => void;
  assistantActiveAgentId: string;
  setAssistantActiveAgentId: (id: string) => void;
  assistantMessages: AIAssistantMessage[];
  sendAssistantPrompt: (prompt: string, agentId?: string) => void;
  clearAssistantMessages: () => void;
  approveAndExecuteAgentAction: (messageId: string, proposalId: string) => { ok: boolean; error?: string };
  rejectAgentAction: (messageId: string, proposalId: string) => void;

  // Notifications & Audit
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, variant?: ToastMessage["variant"]) => void;
  dismissToast: (id: string) => void;

  // Insights
  insights: AIInsightItem[];

  // CRM Actions
  createLead: (lead: Omit<Lead, "id" | "createdAt" | "updatedAt">) => Lead;
  updateLead: (id: string, patch: Partial<Lead>) => void;
  deleteLead: (id: string) => void;
  bulkUpdateLeads: (ids: string[], patch: Partial<Lead>) => void;
  convertLead: (params: {
    leadId: string;
    contactAction: "create" | "link";
    existingContactId?: string;
    companyAction: "create" | "link" | "none";
    existingCompanyId?: string;
    newCompanyName?: string;
    createDeal: boolean;
    dealTitle?: string;
    dealValue?: number;
    createProject: boolean;
    projectName?: string;
    createFollowUp: boolean;
    followUpTitle?: string;
    followUpDate?: string;
  }) => { contactId: string; dealId?: string; projectId?: string };

  createContact: (contact: Omit<Contact, "id" | "createdAt">) => Contact;
  updateContact: (id: string, patch: Partial<Contact>) => void;
  deleteContact: (id: string) => void;

  createCompany: (company: Omit<Company, "id">) => Company;
  updateCompany: (id: string, patch: Partial<Company>) => void;
  deleteCompany: (id: string) => void;

  createDeal: (deal: Omit<Deal, "id" | "createdAt" | "lastActivityAt">) => Deal;
  updateDeal: (id: string, patch: Partial<Deal>) => void;
  moveDealStage: (dealId: string, stage: DealStage) => void;
  deleteDeal: (id: string) => void;
  createInvoiceFromDeal: (dealId: string, amount?: number, title?: string) => DemoInvoice | null;
  recordInvoicePayment: (invoiceId: string, amountUSD: number, note?: string) => { ok: boolean; error?: string };
  voidInvoice: (invoiceId: string, reason?: string) => { ok: boolean; error?: string };

  logActivity: (activity: Omit<CRMActivity, "id">) => CRMActivity;
  toggleActivityComplete: (activityId: string) => void;
  deleteActivity: (activityId: string) => void;

  saveLeadFilter: (name: string, status: string, source: string) => void;

  // Tasks & Projects Actions
  createTask: (task: Omit<Task, "id" | "createdAt" | "updatedAt">) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  moveTaskStatus: (id: string, status: TaskStatus) => void;
  deleteTask: (id: string) => void;
  addTaskDependency: (taskId: string, blockerTaskId: string) => { ok: boolean; error?: string };
  removeTaskDependency: (taskId: string, blockerTaskId: string) => void;
  addTaskComment: (taskId: string, content: string, parentCommentId?: string) => void;
  toggleCommentReaction: (commentId: string, emoji: string) => void;

  createProject: (project: Omit<Project, "id">) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  createMilestone: (milestone: Omit<Milestone, "id">) => Milestone;
  toggleMilestoneStatus: (id: string) => void;

  // Social Inbox & Publishing Actions
  sendConversationMessage: (
    conversationId: string,
    text: string,
    options?: { isTemplate?: boolean; templateName?: string; internalNote?: boolean }
  ) => { ok: boolean; error?: string };
  updateConversationStatus: (id: string, status: ConversationStatus) => void;
  toggleOptInStatus: (conversationId: string) => void;
  assignConversationEmployee: (conversationId: string, employeeId: string) => void;
  linkConversationToContact: (conversationId: string, contactId: string) => void;
  createLeadFromConversation: (conversationId: string) => Lead | null;
  createTaskFromConversation: (conversationId: string, customTitle?: string) => Task | null;
  toggleReminderRule: (ruleId: string) => void;
  createSocialPost: (post: Omit<SocialPost, "id" | "reachEstimate" | "engagementCount">) => SocialPost;
  approveSocialPost: (postId: string) => void;
  createCampaign: (campaign: Omit<SocialCampaign, "id" | "leadsGenerated" | "revenueAttributedUSD">) => SocialCampaign;

  // HRMS Actions
  createEmployee: (emp: Omit<EmployeeProfile, "id" | "teamMemberId" | "documents" | "performanceSummary">) => EmployeeProfile;
  updateEmployee: (id: string, patch: Partial<EmployeeProfile>) => void;
  archiveEmployee: (id: string) => void;
  submitCheckInGeofence: (employeeId: string, lat: number, lng: number, note?: string) => { allowed: boolean; distanceMeters: number };
  updateGeofenceConfig: (patch: Partial<GeofenceConfig>) => void;
  requestAttendanceCorrection: (attendanceId: string, note: string) => void;
  approveAttendanceCorrection: (attendanceId: string) => void;
  submitLeaveRequest: (input: Omit<LeaveRequest, "id" | "status" | "createdAt">) => LeaveRequest;
  reviewLeaveRequest: (leaveId: string, decision: "approved" | "rejected", comment?: string) => void;
  toggleRolePermission: (roleId: RoleId, module: ModuleKey, action: ActionPermission) => void;
  assignShift: (employeeId: string, shiftTemplateId: string) => void;

  // Operations, Products, Inventory, Orders & Deliveries Actions
  createCatalogItem: (item: Omit<CatalogItem, "id">) => CatalogItem;
  updateCatalogItem: (id: string, patch: Partial<CatalogItem>) => void;
  recordStockMovement: (params: {
    productId: string;
    warehouseId: string;
    targetWarehouseId?: string;
    type: StockMovementType;
    quantityDelta: number;
    referenceCode: string;
    reason: string;
  }) => { ok: boolean; error?: string };
  createOrder: (params: {
    customerId: string;
    companyId?: string;
    dealId?: string;
    warehouseId: string;
    items: OrderItem[];
    deliveryFeeUSD: number;
    notes: string;
    confirmImmediately?: boolean;
  }) => { ok: boolean; order?: Order; error?: string };
  advanceOrderStatus: (orderId: string, nextStatus: OrderStatus) => { ok: boolean; error?: string };
  createProjectFromServiceOrder: (orderId: string) => Project | null;
  updateDeliveryStatus: (deliveryId: string, status: DeliveryStatus, note?: string) => void;
  reassignDeliveryCourier: (deliveryId: string, employeeId: string) => void;

  // AI Intelligence, Connections & Settings Actions
  createAgent: (agent: Omit<AIAgent, "id">) => AIAgent;
  updateAgent: (id: string, patch: Partial<AIAgent>) => void;
  testProviderConnection: (providerId: AIProviderId) => void;
  reconnectIntegration: (integrationId: string) => void;
  testRestEndpoint: (restId: string) => void;
  triggerWebhookRetry: (webhookId: string, deliveryId?: string) => void;
  toggleSyncRule: (ruleId: string) => void;
  updateBusinessProfile: (patch: Partial<BusinessProfile>) => void;

  resetDemoData: () => void;
}

export interface FinanceBridge {
  createInvoiceFromDeal: (input: { customerName: string; customerId?: string; title: string; amount: number }) => void;
  recordPayment: (invoiceId: string, amount: number, note?: string) => Promise<{ ok: boolean; error?: string }>;
  voidInvoice: (invoiceId: string) => Promise<{ ok: boolean; error?: string }>;
  /** Contacts are Raqimo customers: new contacts are created through the customers API. */
  createCustomer: (input: { name: string; email?: string; phone?: string; company?: string }) => Promise<{ ok: boolean; id?: string; error?: string }>;
}

/** How long the shell waits for `/workspace/context` before offering a retry. */
const WORKSPACE_CONTEXT_TIMEOUT_MS = 10_000;

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{
  children: React.ReactNode;
  activeSection: NavSectionId;
  setActiveSection: (s: NavSectionId) => void;
  language: Language;
  isDark: boolean;
  businessId: string;
  seed: WorkspaceSeed;
  /** Real finance data from the Raqimo API, shown inside the v2 modules (read-only here). */
  finance?: { invoices: DemoInvoice[]; expenses: DemoExpense[]; contacts?: Contact[] };
  /** Finance writes go to the real API through these bridges. */
  bridge?: FinanceBridge;
  onSignOut?: () => void;
}> = ({ children, activeSection, setActiveSection, language, isDark, businessId, seed, finance, bridge, onSignOut }) => {
  const [store, setData] = useState<WorkspaceSnapshot>(() => workspaceRepository.load(businessId, seed));
  // The shell keeps this provider mounted when the business id first resolves
  // (OsApp), so switch the local store here, during render: the save effect
  // below must never write the provisional store under the real business key.
  const [storeFor, setStoreFor] = useState(businessId);
  if (storeFor !== businessId) {
    setStoreFor(businessId);
    setData(workspaceRepository.load(businessId, seed));
  }
  const data = useMemo<WorkspaceSnapshot>(
    () => {
      // The business's name, currency and contacts always follow the real
      // account (they can change after this store was created or synced).
      const bp = store.businessProfile;
      const businessProfile = {
        ...bp,
        name: seed.businessName,
        nameAr: seed.businessNameAr || seed.businessName,
        defaultCurrency: seed.currency,
        email: seed.email || bp.email,
        phone: seed.phone || bp.phone,
      };
      if (!finance) return { ...store, businessProfile };
      const real = finance.contacts ?? [];
      const realIds = new Set(real.map((c) => c.id));
      return {
        ...store,
        businessProfile,
        invoices: finance.invoices,
        expenses: finance.expenses,
        contacts: [...real, ...store.contacts.filter((c) => !realIds.has(c.id))],
      };
    },
    [store, finance, seed.businessName, seed.businessNameAr, seed.currency, seed.email, seed.phone]
  );
  const meName = data.team.find((t) => t.id === CURRENT_USER_ID)?.name || seed.ownerName;

  // Role simulation & lock screen state
  const [activeRoleId, setActiveRoleId] = useState<RoleId>("owner");
  const [signedOut, setSignedOut] = useState(false);

  // Entity drawer states
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(data.conversations[0]?.id || null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(data.deliveries[0]?.id || null);

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [quickCreateDefaults, setQuickCreateDefaults] = useState<QuickCreateDefaults | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Floating AI Assistant state
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantMinimized, setAssistantMinimized] = useState(false);
  const [assistantActiveAgentId, setAssistantActiveAgentId] = useState<string>(data.aiAgents[0]?.id || "ag_biz_mgr");
  const [assistantMessages, setAssistantMessages] = useState<AIAssistantMessage[]>([
    {
      id: "aim_welcome",
      sender: "assistant",
      agentId: "ag_biz_mgr",
      text:
        language === "ar"
          ? "أهلاً بك في مساعد رقيمو التنفيذي. يمكنني تحليل المهام، الفواتير المتأخرة، المخزون، والمحادثات، واقتراح إجراءات تنتظر موافقتك."
          : "Welcome to Raqimo Executive AI. Ask me about overdue invoices, urgent follow-ups, low stock, or deliveries—every state-changing action waits for your approval.",
      timestamp: new Date().toISOString(),
    },
  ]);

  const isAr = language === "ar";

  // Bell: real notifications from the API (orders, deliveries, tasks, leave,
  // invoices…), refreshed every 60 s, merged ahead of local workspace alerts.
  useEffect(() => {
    let live = true;
    const load = async () => {
      const res = await raqimoApi.listNotifications();
      if (!live || !res.success || !res.data) return;
      const rows = (res.data as any).data ?? res.data;
      const mapped: WorkspaceNotification[] = (Array.isArray(rows) ? rows : []).map(toWorkspaceNotification);
      // Only real notifications from the backend — no sample items.
      setData((prev) => ({ ...prev, notifications: mapped }));
    };
    void load();
    const t = window.setInterval(load, 60_000);
    return () => { live = false; window.clearInterval(t); };
  }, [businessId]);

  // Real role + global currency (Settings → business currency) from the backend.
  const [serverRole, setServerRole] = useState<string | null>(null);
  const [serverUserId, setServerUserId] = useState<string | null>(null);
  const [serverModules, setServerModules] = useState<string[] | null>(null);
  const [planModules, setPlanModules] = useState<string[] | null>(null);
  const [businessType, setBusinessType] = useState<string | null>(null);
  const [canSwitchType, setCanSwitchType] = useState(false);
  const [workspaceStatus, setWorkspaceStatus] = useState<"loading" | "ready" | "error">("loading");
  const contextRequest = useRef(0);
  const refreshWorkspaceContext = useCallback(async () => {
    const req = ++contextRequest.current;
    // The transport may wait 30 s x 2 attempts; the navigation must not. After
    // 10 s show a retryable error (F-12). A late answer still lands below.
    const slow = window.setTimeout(() => {
      if (req === contextRequest.current) setWorkspaceStatus((s) => (s === "ready" ? s : "error"));
    }, WORKSPACE_CONTEXT_TIMEOUT_MS);
    const res = await raqimoApi.workspaceContext().finally(() => window.clearTimeout(slow));
    if (req !== contextRequest.current) return; // a newer request (or business switch) won
    if (!res.success || !res.data) {
      setWorkspaceStatus((s) => (s === "ready" ? s : "error"));
      return;
    }
    setServerRole(res.data.me.role);
    setServerUserId(res.data.me.userId);
    setServerModules(Array.isArray(res.data.modules) ? res.data.modules.map((m) => m.key) : null);
    setPlanModules(Array.isArray(res.data.planModules) ? res.data.planModules : null);
    setBusinessType(res.data.business.type ?? null);
    setCanSwitchType(res.data.business.canSwitchType ?? !res.data.business.type);
    setWorkspaceStatus("ready");
    const cur = res.data.business.currency as CurrencyCode;
    if (cur) setData((prev) => (prev.businessProfile.defaultCurrency === cur ? prev : { ...prev, businessProfile: { ...prev.businessProfile, defaultCurrency: cur } }));
  }, []);
  useEffect(() => {
    setWorkspaceStatus("loading");
    void refreshWorkspaceContext();
    return () => { contextRequest.current++; };
  }, [businessId, refreshWorkspaceContext]);
  const retryWorkspaceContext = useCallback(() => {
    setWorkspaceStatus((s) => (s === "ready" ? s : "loading"));
    void refreshWorkspaceContext();
  }, [refreshWorkspaceContext]);
  // Coming back online or to the tab retries a failed load by itself.
  useEffect(() => {
    if (workspaceStatus !== "error") return;
    window.addEventListener("online", retryWorkspaceContext);
    window.addEventListener("focus", retryWorkspaceContext);
    return () => {
      window.removeEventListener("online", retryWorkspaceContext);
      window.removeEventListener("focus", retryWorkspaceContext);
    };
  }, [workspaceStatus, retryWorkspaceContext]);

  // Server sync: load the team's shared modules, then save changes (debounced).
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    let live = true;
    setSynced(false);
    const load = () =>
      workspaceSync.pull(businessId).then((patch) => {
        if (!live) return;
        if (patch && Object.keys(patch).length) setData((prev) => ({ ...prev, ...patch }));
        setSynced(true);
      });
    void load();
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => { live = false; window.removeEventListener("focus", onFocus); };
  }, [businessId]);

  useEffect(() => {
    workspaceRepository.save(businessId, store);
    if (!synced) return;
    const t = window.setTimeout(() => {
      // G2: only the collections this role may save (none until the role is known).
      void workspaceSync.push(businessId, store, serverRole).then((patch) => {
        if (patch && Object.keys(patch).length) setData((prev) => ({ ...prev, ...patch }));
      });
    }, 800);
    return () => window.clearTimeout(t);
  }, [businessId, store, synced, serverRole]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage["variant"] = "success") => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const activeRole = useMemo(
    () => data.roles.find((r) => r.id === activeRoleId) || data.roles[0],
    [data.roles, activeRoleId]
  );

  const can = useCallback(
    (module: ModuleKey, action: ActionPermission) => hasRolePermission(activeRole, module, action),
    [activeRole]
  );

  const makeAuditEvent = useCallback(
    (
      module: string,
      action: string,
      targetLabel: string,
      status: AuditEvent["status"],
      details?: string,
      actorType: AuditEvent["actorType"] = "human",
      actorName?: string
    ): AuditEvent => ({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorName: actorName || (isAr ? activeRole?.nameAr : activeRole?.nameEn) || meName,
      actorType,
      module,
      action,
      targetLabel,
      status,
      timestamp: new Date().toISOString(),
      details,
    }),
    [activeRole, isAr]
  );

  const formatMoney = useCallback(
    (amountUSD: number, compact = false) =>
      formatCurrency(amountUSD, data.businessProfile.defaultCurrency, isAr, compact),
    [data.businessProfile.defaultCurrency, isAr]
  );

  const currencyRef = useRef<CurrencyCode>(data.businessProfile.defaultCurrency);
  currencyRef.current = data.businessProfile.defaultCurrency;

  const setCurrency = useCallback(
    (_currency: CurrencyCode) => {
      pushToast(
        isAr ? "العملة من ملف النشاط" : "Currency follows your business profile",
        isAr ? "غيّرها من الإعدادات ← ملف النشاط." : "Change it in Settings → Business profile.",
        "info"
      );
    },
    [isAr, pushToast]
  );

  const signOutDemo = useCallback(() => {
    if (onSignOut) {
      onSignOut();
      return;
    }
    setSignedOut(true);
  }, [onSignOut]);

  const signInDemo = useCallback(() => {
    setSignedOut(false);
    pushToast(isAr ? "تم تسجيل الدخول" : "Welcome back to Raqimo");
  }, [isAr, pushToast]);

  // Global keyboard shortcut: Cmd/Ctrl + K for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openQuickCreate = useCallback((defaults: QuickCreateDefaults) => {
    setQuickCreateDefaults(defaults);
  }, []);

  const closeQuickCreate = useCallback(() => {
    setQuickCreateDefaults(null);
  }, []);

  const openEntity = useCallback(
    (type: RelatedEntityType, id: string) => {
      if (type === "lead") {
        setActiveSection("crm-leads");
        setSelectedLeadId(id);
      } else if (type === "contact") {
        setActiveSection("crm-contacts");
        setSelectedContactId(id);
      } else if (type === "company") {
        setActiveSection("crm-companies");
        setSelectedCompanyId(id);
      } else if (type === "deal") {
        setActiveSection("crm-deals");
        setSelectedDealId(id);
      } else if (type === "project") {
        setActiveSection("tasks-projects");
        setSelectedProjectId(id);
      } else if (type === "conversation") {
        setActiveSection("social-inbox");
        setSelectedConversationId(id);
      } else if (type === "employee") {
        setActiveSection("hr-employees");
        setSelectedEmployeeId(id);
      } else if (type === "order") {
        setActiveSection("ops-orders");
        setSelectedOrderId(id);
      } else if (type === "delivery") {
        setActiveSection("ops-deliveries");
        setSelectedDeliveryId(id);
      } else if (type === "invoice") {
        setActiveSection("invoices");
      }
    },
    [setActiveSection]
  );

  const insights = useMemo(() => generateContextualAIInsights(data, DEMO_TODAY), [data]);

  // ── CRM Actions ─────────────────────────────────────────────────────────────
  const createLead = useCallback(
    (leadInput: Omit<Lead, "id" | "createdAt" | "updatedAt">) => {
      const newLead: Lead = {
        ...leadInput,
        id: `ld_${Date.now()}`,
        createdAt: DEMO_TODAY,
        updatedAt: DEMO_TODAY,
      };
      setData((prev) => ({ ...prev, leads: [newLead, ...prev.leads] }));
      pushToast(isAr ? "تم إضافة العميل المحتمل" : "Lead created", newLead.name);
      return newLead;
    },
    [isAr, pushToast]
  );

  const updateLead = useCallback((id: string, patch: Partial<Lead>) => {
    setData((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: DEMO_TODAY } : l)),
    }));
  }, []);

  const deleteLead = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, leads: prev.leads.filter((l) => l.id !== id) }));
      if (selectedLeadId === id) setSelectedLeadId(null);
      pushToast(isAr ? "تم حذف العميل المحتمل" : "Lead deleted", undefined, "info");
    },
    [isAr, pushToast, selectedLeadId]
  );

  const bulkUpdateLeads = useCallback(
    (ids: string[], patch: Partial<Lead>) => {
      const idSet = new Set(ids);
      setData((prev) => ({
        ...prev,
        leads: prev.leads.map((l) => (idSet.has(l.id) ? { ...l, ...patch, updatedAt: DEMO_TODAY } : l)),
      }));
      pushToast(isAr ? `تم تحديث ${ids.length} سجل` : `Updated ${ids.length} lead(s)`);
    },
    [isAr, pushToast]
  );

  const convertLead: WorkspaceContextValue["convertLead"] = useCallback(
    (params) => {
      let resultContactId = params.existingContactId || "";
      let resultCompanyId = params.existingCompanyId;
      let resultDealId: string | undefined;
      let resultProjectId: string | undefined;

      setData((prev) => {
        const lead = prev.leads.find((l) => l.id === params.leadId);
        if (!lead) return prev;

        let companies = [...prev.companies];
        let contacts = [...prev.contacts];
        let deals = [...prev.deals];
        let projects = [...prev.projects];
        let tasks = [...prev.tasks];
        let activities = [...prev.activities];

        if (params.companyAction === "create") {
          const companyName = (params.newCompanyName || lead.companyName || lead.name).trim();
          const existingCo = companies.find((c) => c.name.toLowerCase() === companyName.toLowerCase());
          if (existingCo) {
            resultCompanyId = existingCo.id;
          } else {
            const newCo: Company = {
              id: `co_${Date.now()}`,
              name: companyName,
              industry: "Services",
              website: "",
              email: lead.email,
              phone: lead.phone,
              address: "",
              companySize: "1-10",
              ownerId: lead.ownerId,
              notes: `Created from lead ${lead.name}`,
              lastActivityAt: DEMO_TODAY,
            };
            companies = [newCo, ...companies];
            resultCompanyId = newCo.id;
          }
        }

        if (params.contactAction === "link" && params.existingContactId) {
          resultContactId = params.existingContactId;
        } else {
          const duplicate = findDuplicateContact(lead, contacts);
          if (duplicate) {
            resultContactId = duplicate.id;
          } else {
            const newContact: Contact = {
              id: `ct_${Date.now()}`,
              name: lead.name,
              email: lead.email,
              phone: lead.phone,
              companyId: resultCompanyId,
              position: "Decision Maker",
              customerType: "Client",
              relationshipStatus: "Active",
              ownerId: lead.ownerId,
              tags: [...lead.tags],
              notes: lead.notes,
              lastInteractionAt: DEMO_TODAY,
              nextFollowUpAt: params.followUpDate,
              createdAt: DEMO_TODAY,
            };
            contacts = [newContact, ...contacts];
            resultContactId = newContact.id;
          }
        }

        if (params.createDeal) {
          const newDeal: Deal = {
            id: `dl_${Date.now()}`,
            title: params.dealTitle || `${lead.companyName || lead.name} Opportunity`,
            contactId: resultContactId,
            companyId: resultCompanyId,
            value: Number(params.dealValue ?? lead.estimatedValue ?? 0),
            currency: currencyRef.current,
            stage: "Qualification",
            probability: 40,
            expectedCloseDate: "2026-12-15",
            ownerId: lead.ownerId,
            source: lead.source,
            priority: "Medium",
            notes: lead.notes,
            lastActivityAt: DEMO_TODAY,
            createdAt: DEMO_TODAY,
          };
          deals = [newDeal, ...deals];
          resultDealId = newDeal.id;
        }

        if (params.createProject) {
          const newProj: Project = {
            id: `pj_${Date.now()}`,
            name: params.projectName || `${lead.companyName || lead.name} Delivery`,
            description: `Project initiated from converted lead ${lead.name}.`,
            status: "Planning",
            priority: "Medium",
            ownerId: lead.ownerId,
            memberIds: [lead.ownerId],
            startDate: DEMO_TODAY,
            dueDate: "2026-12-30",
            customerId: resultContactId,
            companyId: resultCompanyId,
            dealId: resultDealId,
            budget: Math.round(Number(params.dealValue ?? lead.estimatedValue ?? 2000) * 0.4),
            currency: currencyRef.current,
            labels: ["Client"],
            templateId: "client",
          };
          projects = [newProj, ...projects];
          resultProjectId = newProj.id;
        }

        if (params.createFollowUp) {
          const taskId = `tk_${Date.now()}`;
          const actId = `act_${Date.now()}`;
          const fuDate = params.followUpDate || "2026-11-25";
          const fuTitle = params.followUpTitle || `Follow up with ${lead.name}`;
          const newTask: Task = {
            id: taskId,
            title: fuTitle,
            description: `Scheduled during conversion of ${lead.name}.`,
            status: "To Do",
            priority: "High",
            projectId: resultProjectId || prev.projects[0]?.id || "pj_q4_growth",
            assigneeId: lead.ownerId,
            reporterId: CURRENT_USER_ID,
            startDate: DEMO_TODAY,
            dueDate: fuDate,
            estimatedMinutes: 45,
            actualMinutes: 0,
            labels: ["Follow-up"],
            dependencyIds: [],
            relatedEntityType: resultDealId ? "deal" : "contact",
            relatedEntityId: resultDealId || resultContactId,
            linkedActivityId: actId,
            createdAt: DEMO_TODAY,
            updatedAt: DEMO_TODAY,
          };
          const newAct: CRMActivity = {
            id: actId,
            type: "Follow-up",
            title: fuTitle,
            description: "Created from lead conversion workflow.",
            leadId: lead.id,
            contactId: resultContactId,
            companyId: resultCompanyId,
            dealId: resultDealId,
            taskId,
            ownerId: lead.ownerId,
            occurredAt: DEMO_TODAY,
            dueAt: fuDate,
            status: "pending",
          };
          tasks = [newTask, ...tasks];
          activities = [newAct, ...activities];
        }

        const leads = prev.leads.map((l) =>
          l.id === lead.id
            ? {
                ...l,
                status: "Converted" as LeadStatus,
                contactId: resultContactId,
                companyId: resultCompanyId,
                updatedAt: DEMO_TODAY,
              }
            : l
        );

        return { ...prev, companies, contacts, deals, projects, tasks, activities, leads };
      });

      pushToast(
        isAr ? "تم تحويل العميل المحتمل بنجاح" : "Lead converted successfully",
        isAr ? "تم ربط جهة الاتصال والصفقة والمهام المرتبطة." : "Contact, deal, and follow-up records synced."
      );
      return { contactId: resultContactId, dealId: resultDealId, projectId: resultProjectId };
    },
    [isAr, pushToast]
  );

  const createContact = useCallback(
    (input: Omit<Contact, "id" | "createdAt">) => {
      const c: Contact = { ...input, id: `ct_${Date.now()}`, createdAt: DEMO_TODAY };
      if (bridge) {
        const company = input.companyId ? data.companies.find((x) => x.id === input.companyId)?.name : undefined;
        void bridge.createCustomer({ name: input.name, email: input.email, phone: input.phone, company }).then((r) =>
          pushToast(r.ok ? (isAr ? "تمت إضافة العميل" : "Customer added") : (isAr ? "تعذرت الإضافة" : "Could not add customer"), r.ok ? input.name : r.error, r.ok ? "success" : "error")
        );
        return c;
      }
      setData((prev) => ({ ...prev, contacts: [c, ...prev.contacts] }));
      pushToast(isAr ? "تمت إضافة جهة الاتصال" : "Contact added", c.name);
      return c;
    },
    [isAr, pushToast]
  );

  const updateContact = useCallback((id: string, patch: Partial<Contact>) => {
    setData((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const deleteContact = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, contacts: prev.contacts.filter((c) => c.id !== id) }));
      if (selectedContactId === id) setSelectedContactId(null);
      pushToast(isAr ? "تم حذف جهة الاتصال" : "Contact deleted", undefined, "info");
    },
    [isAr, pushToast, selectedContactId]
  );

  const createCompany = useCallback(
    (input: Omit<Company, "id">) => {
      const co: Company = { ...input, id: `co_${Date.now()}` };
      setData((prev) => ({ ...prev, companies: [co, ...prev.companies] }));
      pushToast(isAr ? "تمت إضافة الشركة" : "Company created", co.name);
      return co;
    },
    [isAr, pushToast]
  );

  const updateCompany = useCallback((id: string, patch: Partial<Company>) => {
    setData((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const deleteCompany = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, companies: prev.companies.filter((c) => c.id !== id) }));
      if (selectedCompanyId === id) setSelectedCompanyId(null);
      pushToast(isAr ? "تم حذف الشركة" : "Company deleted", undefined, "info");
    },
    [isAr, pushToast, selectedCompanyId]
  );

  const createDeal = useCallback(
    (input: Omit<Deal, "id" | "createdAt" | "lastActivityAt">) => {
      const d: Deal = {
        ...input,
        id: `dl_${Date.now()}`,
        createdAt: DEMO_TODAY,
        lastActivityAt: DEMO_TODAY,
      };
      setData((prev) => ({ ...prev, deals: [d, ...prev.deals] }));
      pushToast(isAr ? "تم إنشاء الصفقة" : "Deal created", d.title);
      return d;
    },
    [isAr, pushToast]
  );

  const updateDeal = useCallback((id: string, patch: Partial<Deal>) => {
    setData((prev) => ({
      ...prev,
      deals: prev.deals.map((d) =>
        d.id === id ? { ...d, ...patch, lastActivityAt: DEMO_TODAY } : d
      ),
    }));
  }, []);

  const moveDealStage = useCallback(
    (dealId: string, stage: DealStage) => {
      const probMap: Record<DealStage, number> = {
        "New Opportunity": 20,
        Qualification: 40,
        Proposal: 60,
        Negotiation: 80,
        Won: 100,
        Lost: 0,
      };
      setData((prev) => ({
        ...prev,
        deals: prev.deals.map((d) =>
          d.id === dealId
            ? { ...d, stage, probability: probMap[stage], lastActivityAt: DEMO_TODAY }
            : d
        ),
      }));
      pushToast(isAr ? "تم تحديث مرحلة الصفقة" : "Deal stage updated", stage);
    },
    [isAr, pushToast]
  );

  const deleteDeal = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, deals: prev.deals.filter((d) => d.id !== id) }));
      if (selectedDealId === id) setSelectedDealId(null);
      pushToast(isAr ? "تم حذف الصفقة" : "Deal deleted", undefined, "info");
    },
    [isAr, pushToast, selectedDealId]
  );

  const createInvoiceFromDeal = useCallback(
    (dealId: string, customAmount?: number, customTitle?: string): DemoInvoice | null => {
      if (bridge) {
        const d = data.deals.find((x) => x.id === dealId);
        if (!d) return null;
        const contact = data.contacts.find((c) => c.id === d.contactId);
        bridge.createInvoiceFromDeal({
          customerName: contact?.name || d.title,
          customerId: contact?.id,
          title: customTitle || d.title,
          amount: customAmount ?? d.value,
        });
        return null;
      }
      if (!can("finance", "create")) {
        const audit = makeAuditEvent("invoice", "Create invoice blocked", dealId, "blocked", "Missing finance:create permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "الدور الحالي لا يملك صلاحية إنشاء الفواتير." : "Current role cannot create invoices.", "warning");
        return null;
      }
      const deal = data.deals.find((d) => d.id === dealId);
      if (!deal) return null;

      const existingInv = detectDuplicateInvoice(data.invoices, { dealId });
      if (existingInv) {
        pushToast(
          isAr ? "توجد فاتورة مرتبطة بالفعل" : "Active invoice already exists",
          `${existingInv.number} · ${existingInv.status}`,
          "info"
        );
        return existingInv;
      }

      const nextNum = 1003 + data.invoices.length;
      const newInv: DemoInvoice = {
        id: `inv_${Date.now()}`,
        number: `INV-2026-0${nextNum}`,
        customerId: deal.contactId,
        companyId: deal.companyId,
        dealId: deal.id,
        title: customTitle || deal.title,
        amount: customAmount ?? deal.value,
        paidAmount: 0,
        currency: deal.currency || currencyRef.current,
        status: "draft",
        issuedDate: DEMO_TODAY,
        dueDate: "2026-12-23",
      };
      const audit = makeAuditEvent("invoice", `Created draft ${newInv.number}`, deal.title, "success", `Amount: $${newInv.amount}`);
      setData((prev) => ({ ...prev, invoices: [newInv, ...prev.invoices], auditEvents: [audit, ...prev.auditEvents] }));
      pushToast(
        isAr ? "تم إنشاء مسودة الفاتورة" : "Invoice draft created",
        `${newInv.number} · $${newInv.amount.toLocaleString()}`
      );
      return newInv;
    },
    [can, data.deals, data.invoices, isAr, makeAuditEvent, pushToast]
  );

  const recordInvoicePayment: WorkspaceContextValue["recordInvoicePayment"] = useCallback(
    (invoiceId, amountUSD, note) => {
      if (bridge) {
        void bridge.recordPayment(invoiceId, amountUSD, note).then((r) =>
          pushToast(r.ok ? (isAr ? "تم تسجيل الدفعة" : "Payment recorded") : (isAr ? "تعذر تسجيل الدفعة" : "Payment failed"), r.error, r.ok ? "success" : "error")
        );
        return { ok: true };
      }
      if (!can("finance", "edit")) {
        const audit = makeAuditEvent("invoice", "Payment recording blocked", invoiceId, "blocked", "Missing finance:edit permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تسجيل المدفوعات." : "Current role cannot record payments.", "warning");
        return { ok: false, error: "Permission denied" };
      }
      const inv = data.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: "Invoice not found" };
      if (inv.status === "cancelled") return { ok: false, error: "Cannot record payment on a voided invoice" };
      const cleanAmt = Number(amountUSD);
      if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
        return { ok: false, error: "Payment amount must be positive" };
      }

      const remaining = Math.max(0, Number(inv.amount) - Number(inv.paidAmount || 0));
      const applied = Math.min(cleanAmt, remaining > 0 ? remaining : cleanAmt);
      const nextPaid = Math.min(Number(inv.amount), Number(inv.paidAmount || 0) + applied);
      const fullyPaid = nextPaid >= Number(inv.amount) - 0.001;
      const nextStatus: DemoInvoice["status"] = fullyPaid ? "paid" : inv.status === "draft" ? "sent" : inv.status;

      const audit = makeAuditEvent(
        "invoice",
        fullyPaid ? `Marked paid: ${inv.number}` : `Recorded partial payment: ${inv.number}`,
        inv.title,
        "success",
        note || `Applied $${applied.toFixed(2)}`
      );

      setData((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                paidAmount: Math.round(nextPaid * 100) / 100,
                status: nextStatus,
                paidDate: fullyPaid ? DEMO_TODAY : i.paidDate,
              }
            : i
        ),
        orders: inv.orderId
          ? prev.orders.map((o) =>
              o.id === inv.orderId
                ? { ...o, paymentStatus: fullyPaid ? "paid" : "partial", updatedAt: DEMO_TODAY }
                : o
            )
          : prev.orders,
        auditEvents: [audit, ...prev.auditEvents],
      }));

      pushToast(
        isAr ? "تم تسجيل الدفعة" : "Payment recorded",
        `${inv.number} · ${formatMoney(applied)}`
      );
      return { ok: true };
    },
    [can, data.invoices, formatMoney, isAr, makeAuditEvent, pushToast]
  );

  const voidInvoice: WorkspaceContextValue["voidInvoice"] = useCallback(
    (invoiceId, reason) => {
      if (bridge) {
        void bridge.voidInvoice(invoiceId).then((r) =>
          pushToast(r.ok ? (isAr ? "تم إلغاء الفاتورة" : "Invoice voided") : (isAr ? "تعذر الإلغاء" : "Could not void invoice"), r.error, r.ok ? "success" : "error")
        );
        return { ok: true };
      }
      if (!can("finance", "edit")) {
        const audit = makeAuditEvent("invoice", "Void invoice blocked", invoiceId, "blocked", "Missing finance:edit permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية إلغاء الفواتير." : "Current role cannot void invoices.", "warning");
        return { ok: false, error: "Permission denied" };
      }
      const inv = data.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: "Invoice not found" };
      if (inv.status === "paid" || inv.paidAmount > 0) {
        return { ok: false, error: "Paid invoices cannot be voided directly" };
      }

      const audit = makeAuditEvent("invoice", `Voided ${inv.number}`, inv.title, "success", reason || "Invoice cancelled");
      setData((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) => (i.id === invoiceId ? { ...i, status: "cancelled" } : i)),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم إلغاء الفاتورة" : "Invoice voided", inv.number, "info");
      return { ok: true };
    },
    [can, data.invoices, isAr, makeAuditEvent, pushToast]
  );

  const logActivity = useCallback(
    (input: Omit<CRMActivity, "id">) => {
      const actId = `act_${Date.now()}`;
      let taskId = input.taskId;

      setData((prev) => {
        let tasks = [...prev.tasks];
        // Follow-ups automatically stay synchronized with a linked task record
        if (input.type === "Follow-up" && !taskId) {
          taskId = `tk_${Date.now()}`;
          const relType: RelatedEntityType | undefined = input.dealId
            ? "deal"
            : input.contactId
            ? "contact"
            : input.companyId
            ? "company"
            : input.leadId
            ? "lead"
            : undefined;
          const relId = input.dealId || input.contactId || input.companyId || input.leadId;
          const linkedTask: Task = {
            id: taskId,
            title: input.title,
            description: input.description,
            status: input.status === "completed" ? "Done" : "To Do",
            priority: "High",
            projectId: prev.projects[0]?.id || "pj_q4_growth",
            assigneeId: input.ownerId || CURRENT_USER_ID,
            reporterId: CURRENT_USER_ID,
            startDate: DEMO_TODAY,
            dueDate: (input.dueAt || input.occurredAt || DEMO_TODAY).slice(0, 10),
            estimatedMinutes: 30,
            actualMinutes: 0,
            labels: ["Follow-up"],
            dependencyIds: [],
            relatedEntityType: relType,
            relatedEntityId: relId,
            linkedActivityId: actId,
            createdAt: DEMO_TODAY,
            updatedAt: DEMO_TODAY,
          };
          tasks = [linkedTask, ...tasks];
        }

        const newAct: CRMActivity = { ...input, id: actId, taskId };
        return {
          ...prev,
          activities: [newAct, ...prev.activities],
          tasks,
        };
      });

      pushToast(isAr ? "تم تسجيل النشاط" : "Activity logged", input.title);
      return { ...input, id: actId, taskId };
    },
    [isAr, pushToast]
  );

  const toggleActivityComplete = useCallback(
    (activityId: string) => {
      setData((prev) => {
        const target = prev.activities.find((a) => a.id === activityId);
        if (!target) return prev;
        const nextStatus: CRMActivity["status"] =
          target.status === "completed" ? "pending" : "completed";
        const activities = prev.activities.map((a) =>
          a.id === activityId ? { ...a, status: nextStatus } : a
        );
        // Sync linked Task status
        const tasks = target.taskId
          ? prev.tasks.map((t) =>
              t.id === target.taskId
                ? { ...t, status: nextStatus === "completed" ? ("Done" as TaskStatus) : ("To Do" as TaskStatus), updatedAt: DEMO_TODAY }
                : t
            )
          : prev.tasks;
        return { ...prev, activities, tasks };
      });
      pushToast(isAr ? "تم تحديث حالة المتابعة" : "Follow-up status updated");
    },
    [isAr, pushToast]
  );

  const deleteActivity = useCallback((activityId: string) => {
    setData((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== activityId),
    }));
  }, []);

  const saveLeadFilter = useCallback(
    (name: string, status: string, source: string) => {
      const f = { id: `sf_${Date.now()}`, name, status, source };
      setData((prev) => ({ ...prev, savedLeadFilters: [...prev.savedLeadFilters, f] }));
      pushToast(isAr ? "تم حفظ الفلتر" : "Filter saved", name);
    },
    [isAr, pushToast]
  );

  // ── Work (projects, tasks, milestones, comments) — backend `/work/*` ─────────
  // The task screens keep their shapes (features/work/workMapping); reads come
  // from the API and every change is written through to it. New records get a
  // temporary id until the server answers, then switch to the real one.
  // Bell, live: new notifications arrive through Supabase Realtime (RLS: only
  // this user's rows) — no refresh, with a chime, a toast and, when the tab is
  // in the background, a system notification.
  useEffect(() => {
    if (!serverUserId) return;
    const channel = supabase
      .channel(`os-notif-${serverUserId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${serverUserId}` }, (payload) => {
        const n = toWorkspaceNotification(payload.new);
        setData((prev) => ({ ...prev, notifications: [n, ...prev.notifications.filter((x) => x.id !== n.id)] }));
        const title = isAr ? n.titleAr : n.titleEn;
        const body = isAr ? n.descriptionAr : n.descriptionEn;
        chime();
        pushToast(title, body, "info");
        desktopAlert(title, body, () => setActiveSection(n.targetSection));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [serverUserId, isAr, pushToast, setActiveSection]);

  const meRef = useRef<string | null>(null);
  meRef.current = serverUserId;
  const pendingTask = useRef(new Map<string, Partial<Task>>());
  const [workStatus, setWorkStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const workFail = useCallback((res: { error?: string } | null | undefined) => {
    pushToast(isAr ? "لم يُحفظ التغيير" : "Change not saved", res?.error || (isAr ? "تعذّر الوصول إلى رقيمو." : "Could not reach Raqimo."), "error");
  }, [isAr, pushToast]);

  const loadWork = useCallback(async (allowImport: boolean) => {
    const me = meRef.current;
    setWorkStatus((s) => (s === "ready" ? s : "loading"));
    // Field employees (sales, staff, courier, cashier) work from their own list:
    // they get only tasks assigned to them. Owners, admins and the read-only
    // oversight roles (accountant, viewer) see the whole board. The database
    // already limits staff/courier/cashier to their own rows (RLS).
    const ownOnly = FIELD_ROLES.has(serverRoleRef.current ?? "");
    const [p, t, team] = await Promise.all([workApi.projects(), workApi.tasks(ownOnly), apiRequest<any[]>("/team")]);
    if (!p.success || !t.success) { setWorkStatus("error"); return; }
    let projects = p.data ?? [];
    let tasks = t.data ?? [];
    // First visit after the switch: bring over what the team kept in the old shared copy.
    const local = storeRef.current;
    const isManager = serverRoleRef.current === "owner" || serverRoleRef.current === "admin";
    if (allowImport && isManager && projects.length === 0 && tasks.length === 0 && (local.tasks.length > 0 || local.projects.length > 0)) {
      const imp = await workApi.importOld();
      if (imp.success) return loadWork(false);
    }
    const ms = await Promise.all(projects.slice(0, 60).map(async (row: any) => {
      const r = await workApi.milestones(row.id);
      return r.success && Array.isArray(r.data) ? r.data.map((m) => milestoneIn(m, row.id)) : [];
    }));
    const COLORS = ["#1FA6C9", "#8B5CF6", "#F59E0B", "#10B981", "#F43F5E", "#6366F1", "#14B8A6"];
    const realTeam = team.success && Array.isArray(team.data) ? team.data.filter((m: any) => m.userId && m.userId !== me) : null;
    const myRow = team.success && Array.isArray(team.data) ? team.data.find((m: any) => m.userId === me) : null;
    const myName = typeof myRow?.fullName === "string" ? myRow.fullName.trim() : "";
    const withMyName = (m: (typeof data.team)[number]) => (myName && m.name !== myName
      ? { ...m, name: myName, nameAr: myName, initials: myName.split(/\s+/).map((w: string) => w[0]).join("").slice(0, 2).toUpperCase() }
      : m);
    setData((prev) => ({
      ...prev,
      // Assignees are real members (ids match the backend); "me" stays first,
      // named as on the team list (not the email prefix).
      team: realTeam ? [withMyName(prev.team.find((x) => x.id === CURRENT_USER_ID) ?? prev.team[0]), ...realTeam.map((m: any, i: number) => {
        const name = m.fullName || m.email || "Member";
        return {
          id: m.userId, name, nameAr: name, role: m.jobTitle || m.role, roleAr: m.jobTitle || m.role, email: m.email ?? "",
          initials: name.trim().split(/\s+/).map((w: string) => w[0]).join("").slice(0, 2).toUpperCase(),
          color: COLORS[(i + 1) % COLORS.length], weeklyCapacityHours: 40,
        };
      })].filter(Boolean) : prev.team,
      projects: projects.map((r: any) => projectIn(r, me)),
      tasks: tasks.map((r: any) => {
        const mapped = taskIn(r, me);
        const old = prev.tasks.find((x) => x.id === mapped.id);
        return old ? { ...mapped, dependencyIds: old.dependencyIds } : mapped;
      }),
      milestones: ms.flat(),
      comments: prev.comments.filter((c) => isServerId(c.id)),
    }));
    setWorkStatus("ready");
  }, []);
  const storeRef = useRef(store);
  storeRef.current = store;
  const serverRoleRef = useRef<string | null>(null);
  serverRoleRef.current = serverRole;
  useEffect(() => {
    if (workspaceStatus !== "ready" || !serverUserId) return;
    void loadWork(true);
    const onFocus = () => { void loadWork(false); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [businessId, workspaceStatus, serverUserId, serverRole, loadWork]);

  // Opening a task loads what the list leaves out: its dependencies and comments.
  useEffect(() => {
    if (!selectedTaskId || !isServerId(selectedTaskId)) return;
    let live = true;
    const me = meRef.current;
    void Promise.all([workApi.task(selectedTaskId), workApi.comments(selectedTaskId)]).then(([d, c]) => {
      if (!live) return;
      setData((prev) => ({
        ...prev,
        tasks: d.success && d.data ? prev.tasks.map((x) => (x.id === selectedTaskId ? { ...x, dependencyIds: (d.data.blocked_by ?? []).map((b: any) => b.id) } : x)) : prev.tasks,
        comments: c.success && Array.isArray(c.data)
          ? [...prev.comments.filter((x) => x.taskId !== selectedTaskId), ...c.data.map((r) => commentIn(r, me))]
          : prev.comments,
      }));
    });
    return () => { live = false; };
  }, [selectedTaskId]);

  /** Swap a temporary id for the server's everywhere it is referenced. */
  const adoptTaskId = useCallback((tempId: string, real: Task) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((x) => {
        if (x.id === tempId) return { ...real, dependencyIds: x.dependencyIds };
        return {
          ...x,
          parentTaskId: x.parentTaskId === tempId ? real.id : x.parentTaskId,
          dependencyIds: x.dependencyIds.map((d) => (d === tempId ? real.id : d)),
        };
      }),
      comments: prev.comments.map((c) => (c.taskId === tempId ? { ...c, taskId: real.id } : c)),
    }));
    setSelectedTaskId((cur) => (cur === tempId ? real.id : cur));
  }, []);

  // ── Tasks & Projects Actions ────────────────────────────────────────────────
  const createTask = useCallback(
    (input: Omit<Task, "id" | "createdAt" | "updatedAt">) => {
      const taskId = `tk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const now = new Date().toISOString();
      const newTask: Task = {
        ...input,
        id: taskId,
        createdAt: now,
        updatedAt: now,
      };
      void workApi.createTask(taskOut(input, meRef.current)).then((res) => {
        if (!res.success || !res.data) {
          setData((prev) => ({ ...prev, tasks: prev.tasks.filter((x) => x.id !== taskId) }));
          pendingTask.current.delete(taskId);
          workFail(res);
          return;
        }
        const real = taskIn(res.data, meRef.current);
        adoptTaskId(taskId, real);
        const later = pendingTask.current.get(taskId);
        pendingTask.current.delete(taskId);
        if (later && Object.keys(later).length) void workApi.updateTask(real.id, taskOut(later, meRef.current)).then((u) => { if (!u.success) workFail(u); });
      });
      const conflict = getEmployeeLeaveConflict(
        input.assigneeId,
        input.dueDate,
        data.employees,
        data.leaveRequests,
        DEMO_TODAY
      );
      setData((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      if (conflict.hasConflict) {
        pushToast(
          isAr ? "تنبيه تعارض مع إجازة" : "Leave schedule conflict",
          isAr ? conflict.reasonAr : conflict.reasonEn,
          "warning"
        );
      } else {
        pushToast(isAr ? "تم إنشاء المهمة" : "Task created", newTask.title);
      }
      return newTask;
    },
    [data.employees, data.leaveRequests, isAr, pushToast, adoptTaskId, workFail]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const existing = data.tasks.find((t) => t.id === id);
      const nextAssignee = patch.assigneeId ?? existing?.assigneeId;
      const nextDueDate = patch.dueDate ?? existing?.dueDate;
      if ((patch.assigneeId || patch.dueDate) && nextAssignee && nextDueDate) {
        const conflict = getEmployeeLeaveConflict(
          nextAssignee,
          nextDueDate,
          data.employees,
          data.leaveRequests,
          DEMO_TODAY
        );
        if (conflict.hasConflict) {
          pushToast(
            isAr ? "تنبيه تعارض مع إجازة" : "Assignee on approved leave",
            isAr ? conflict.reasonAr : conflict.reasonEn,
            "warning"
          );
        }
      }
      if (isServerId(id)) {
        const body = taskOut(patch, meRef.current);
        if (Object.keys(body).length) void workApi.updateTask(id, body).then((res) => { if (!res.success) { workFail(res); void loadWork(false); } });
      } else {
        pendingTask.current.set(id, { ...(pendingTask.current.get(id) ?? {}), ...patch });
      }
      setData((prev) => {
        const tasks = prev.tasks.map((t) =>
          t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
        );
        const updated = tasks.find((t) => t.id === id);
        // Sync linked Follow-up activity if status changed
        const activities =
          updated?.linkedActivityId && patch.status
            ? prev.activities.map((a) =>
                a.id === updated.linkedActivityId
                  ? {
                      ...a,
                      status: (patch.status === "Done" ? "completed" : "pending") as CRMActivity["status"],
                    }
                  : a
              )
            : prev.activities;
        return { ...prev, tasks, activities };
      });
    },
    [data.employees, data.leaveRequests, data.tasks, isAr, pushToast, workFail, loadWork]
  );

  const moveTaskStatus = useCallback(
    (id: string, status: TaskStatus) => {
      updateTask(id, { status });
      pushToast(isAr ? "تم تحديث حالة المهمة" : "Task status updated", status);
    },
    [isAr, pushToast, updateTask]
  );

  const deleteTask = useCallback(
    (id: string) => {
      if (isServerId(id)) void workApi.deleteTask(id).then((res) => { if (!res.success) { workFail(res); void loadWork(false); } });
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks
          .filter((t) => t.id !== id && t.parentTaskId !== id)
          .map((t) => ({
            ...t,
            dependencyIds: t.dependencyIds.filter((dep) => dep !== id),
          })),
      }));
      if (selectedTaskId === id) setSelectedTaskId(null);
      pushToast(isAr ? "تم حذف المهمة" : "Task deleted", undefined, "info");
    },
    [isAr, pushToast, selectedTaskId, workFail, loadWork]
  );

  const addTaskDependency = useCallback(
    (taskId: string, blockerTaskId: string): { ok: boolean; error?: string } => {
      if (wouldCreateCycle(taskId, blockerTaskId, data.tasks)) {
        const msg = isAr
          ? "لا يمكن إضافة هذا الاعتماد لأنه يسبب حلقة دائرية بين المهام."
          : "Cannot add dependency: this would create a circular dependency loop.";
        pushToast(isAr ? "اعتماد دائري مرفوض" : "Circular dependency blocked", msg, "warning");
        return { ok: false, error: msg };
      }

      if (isServerId(taskId) && isServerId(blockerTaskId)) {
        void workApi.addDependency(taskId, blockerTaskId).then((res) => { if (!res.success) workFail(res); });
      }
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId && !t.dependencyIds.includes(blockerTaskId)
            ? { ...t, dependencyIds: [...t.dependencyIds, blockerTaskId], updatedAt: DEMO_TODAY }
            : t
        ),
      }));
      pushToast(isAr ? "تم ربط الاعتماد" : "Dependency added");
      return { ok: true };
    },
    [data.tasks, isAr, pushToast, workFail]
  );

  const removeTaskDependency = useCallback((taskId: string, blockerTaskId: string) => {
    if (isServerId(taskId) && isServerId(blockerTaskId)) {
      void workApi.removeDependency(taskId, blockerTaskId).then((res) => { if (!res.success) workFail(res); });
    }
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, dependencyIds: t.dependencyIds.filter((d) => d !== blockerTaskId) }
          : t
      ),
    }));
  }, [workFail]);

  const addTaskComment = useCallback(
    (taskId: string, content: string, parentCommentId?: string) => {
      const comment: TaskComment = {
        id: `cm_${Date.now()}`,
        taskId,
        authorId: CURRENT_USER_ID,
        content,
        parentCommentId,
        reactions: {},
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({ ...prev, comments: [...prev.comments, comment] }));
      if (isServerId(taskId)) {
        void workApi.addComment(taskId, content, isServerId(parentCommentId) ? parentCommentId : undefined).then((res) => {
          if (!res.success || !res.data) { workFail(res); setData((prev) => ({ ...prev, comments: prev.comments.filter((c) => c.id !== comment.id) })); return; }
          const real = commentIn(res.data, meRef.current);
          setData((prev) => ({ ...prev, comments: prev.comments.map((c) => (c.id === comment.id ? real : c)) }));
        });
      }
      pushToast(isAr ? "تمت إضافة التعليق" : "Comment posted");
    },
    [isAr, pushToast, workFail]
  );

  const toggleCommentReaction = useCallback((commentId: string, emoji: string) => {
    setData((prev) => ({
      ...prev,
      comments: prev.comments.map((c) => {
        if (c.id !== commentId) return c;
        const reactions = { ...(c.reactions || {}) };
        const users = reactions[emoji] || [];
        reactions[emoji] = users.includes(CURRENT_USER_ID)
          ? users.filter((u) => u !== CURRENT_USER_ID)
          : [...users, CURRENT_USER_ID];
        return { ...c, reactions };
      }),
    }));
  }, []);

  const createProject = useCallback(
    (input: Omit<Project, "id">) => {
      const templateCols = BOARD_TEMPLATES[input.templateId as BoardTemplateId]?.columns;
      const tempId = `pj_${Date.now()}`;
      const newProj: Project = {
        ...input,
        id: tempId,
        customColumns: input.customColumns || templateCols,
      };
      setData((prev) => ({ ...prev, projects: [newProj, ...prev.projects] }));
      void workApi.createProject(projectOut(input, meRef.current)).then((res) => {
        if (!res.success || !res.data) {
          setData((prev) => ({ ...prev, projects: prev.projects.filter((x) => x.id !== tempId) }));
          workFail(res);
          return;
        }
        const real = projectIn(res.data, meRef.current);
        setData((prev) => ({
          ...prev,
          projects: prev.projects.map((x) => (x.id === tempId ? { ...real, customColumns: x.customColumns, resources: x.resources } : x)),
          tasks: prev.tasks.map((x) => (x.projectId === tempId ? { ...x, projectId: real.id } : x)),
          milestones: prev.milestones.map((m) => (m.projectId === tempId ? { ...m, projectId: real.id } : m)),
        }));
        setSelectedProjectId((cur) => (cur === tempId ? real.id : cur));
      });
      pushToast(isAr ? "تم إنشاء المشروع" : "Project created", newProj.name);
      return newProj;
    },
    [isAr, pushToast, workFail]
  );

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    if (isServerId(id)) {
      const body = projectOut(patch, meRef.current);
      if (Object.keys(body).length) void workApi.updateProject(id, body).then((res) => { if (!res.success) { workFail(res); void loadWork(false); } });
    }
    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, [workFail, loadWork]);

  const deleteProject = useCallback(
    (id: string) => {
      if (isServerId(id)) void workApi.deleteProject(id).then((res) => { if (!res.success) { workFail(res); void loadWork(false); } });
      setData((prev) => ({ ...prev, projects: prev.projects.filter((p) => p.id !== id) }));
      if (selectedProjectId === id) setSelectedProjectId(null);
      pushToast(isAr ? "تم حذف المشروع" : "Project deleted", undefined, "info");
    },
    [isAr, pushToast, selectedProjectId, workFail, loadWork]
  );

  const createMilestone = useCallback(
    (input: Omit<Milestone, "id">) => {
      const m: Milestone = { ...input, id: `ms_${Date.now()}` };
      setData((prev) => ({ ...prev, milestones: [...prev.milestones, m] }));
      if (isServerId(input.projectId)) {
        void workApi.createMilestone(input.projectId, { title: input.title, dueDate: input.dueDate || null, status: input.status }).then((res) => {
          if (!res.success || !res.data) { workFail(res); setData((prev) => ({ ...prev, milestones: prev.milestones.filter((x) => x.id !== m.id) })); return; }
          const real = milestoneIn(res.data, input.projectId);
          setData((prev) => ({ ...prev, milestones: prev.milestones.map((x) => (x.id === m.id ? real : x)) }));
        });
      }
      pushToast(isAr ? "تمت إضافة المرحلة الرئيسية" : "Milestone added", m.title);
      return m;
    },
    [isAr, pushToast, workFail]
  );

  const toggleMilestoneStatus = useCallback((id: string) => {
    const cur = storeRef.current.milestones.find((m) => m.id === id);
    const next = cur?.status === "completed" ? "upcoming" : "completed";
    if (isServerId(id)) void workApi.updateMilestone(id, { status: next }).then((res) => { if (!res.success) workFail(res); });
    setData((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) => (m.id === id ? { ...m, status: next } : m)),
    }));
  }, [workFail]);

  // ── Notifications ───────────────────────────────────────────────────────────
  const markNotificationRead = useCallback((id: string) => {
    if (id.startsWith("srv_")) void raqimoApi.markNotificationRead(id.slice(4));
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    void raqimoApi.markAllNotificationsRead();
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
  }, []);

  // ── Social Inbox & Publishing Actions ───────────────────────────────────────
  const sendConversationMessage = useCallback(
    (
      conversationId: string,
      text: string,
      options?: { isTemplate?: boolean; templateName?: string; internalNote?: boolean }
    ): { ok: boolean; error?: string } => {
      const conv = data.conversations.find((c) => c.id === conversationId);
      if (!conv || !text.trim()) return { ok: false, error: "Missing conversation or message text" };

      if (conv.channel === "whatsapp" && conv.optInStatus === "opted_out" && !options?.internalNote) {
        const audit = makeAuditEvent("social", "WhatsApp message blocked (opt-out)", conv.customerName, "blocked");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(
          isAr ? "العميل ألغى الاشتراك" : "Customer opted out",
          isAr ? "لا يمكن إرسال رسائل واتساب إلا بعد تجديد الموافقة." : "WhatsApp messaging blocked for opted-out customers.",
          "warning"
        );
        return { ok: false, error: "Customer opted out of WhatsApp messages" };
      }

      if (conv.channel === "whatsapp" && !options?.internalNote) {
        const windowOpen = isWhatsAppFreeformWindowOpen(conv.whatsappWindowOpenUntil, DEMO_TODAY);
        if (!windowOpen) {
          const validTemplate =
            options?.isTemplate &&
            (!options.templateName ||
              data.whatsappTemplates.some(
                (t) => t.name === options.templateName && t.status === "APPROVED"
              ));
          if (!validTemplate) {
            const audit = makeAuditEvent(
              "social",
              "WhatsApp 24h window guard blocked freeform send",
              conv.customerName,
              "blocked",
              "Requires Meta APPROVED template outside 24h customer care window"
            );
            setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
            pushToast(
              isAr ? "انتهت نافذة الـ 24 ساعة" : "24h WhatsApp window expired",
              isAr
                ? "يجب اختيار قالب معتمد من Meta لإعادة فتح المحادثة."
                : "Select a Meta-APPROVED template to re-engage outside the 24h window.",
              "warning"
            );
            return { ok: false, error: "24h WhatsApp window expired; an APPROVED template is required" };
          }
        }
      }

      const msg: MessageItem = {
        id: `msg_${Date.now()}`,
        conversationId,
        sender: options?.internalNote ? "system" : "agent",
        senderName: options?.internalNote ? "Internal Note" : meName,
        text: text.trim(),
        timestamp: new Date().toISOString(),
        isTemplate: options?.isTemplate,
        templateName: options?.templateName,
        deliveryStatus: options?.internalNote ? undefined : "delivered",
        internalNote: options?.internalNote,
      };

      const audit = makeAuditEvent(
        "social",
        options?.internalNote
          ? "Added internal conversation note"
          : options?.isTemplate
          ? `Sent approved template (${options.templateName || "template"})`
          : `Sent ${conv.channel} reply`,
        conv.customerName,
        "success"
      );

      setData((prev) => ({
        ...prev,
        messages: [...prev.messages, msg],
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                unreadCount: 0,
                lastMessageAt: msg.timestamp,
                lastMessagePreview: options?.internalNote ? c.lastMessagePreview : msg.text,
              }
            : c
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(options?.internalNote ? (isAr ? "تمت إضافة ملاحظة داخلية" : "Internal note added") : isAr ? "تم إرسال الرسالة" : "Message sent");
      return { ok: true };
    },
    [data.conversations, data.whatsappTemplates, isAr, makeAuditEvent, pushToast]
  );

  const updateConversationStatus = useCallback((id: string, status: ConversationStatus) => {
    setData((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) => (c.id === id ? { ...c, status, unreadCount: 0 } : c)),
    }));
  }, []);

  const toggleOptInStatus = useCallback(
    (conversationId: string) => {
      setData((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? { ...c, optInStatus: c.optInStatus === "opted_in" ? "opted_out" : "opted_in" }
            : c
        ),
      }));
      pushToast(isAr ? "تم تحديث حالة موافقة العميل" : "Customer opt-in preference updated");
    },
    [isAr, pushToast]
  );

  const assignConversationEmployee = useCallback(
    (conversationId: string, employeeId: string) => {
      const emp = data.employees.find((e) => e.id === employeeId);
      const audit = makeAuditEvent("social", "Assigned conversation owner", emp?.name || employeeId, "success");
      setData((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId ? { ...c, assignedEmployeeId: employeeId || undefined } : c
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم إسناد المحادثة" : "Conversation assigned", emp ? (isAr ? emp.nameAr : emp.name) : "Unassigned");
    },
    [data.employees, isAr, makeAuditEvent, pushToast]
  );

  const linkConversationToContact = useCallback(
    (conversationId: string, contactId: string) => {
      const contact = data.contacts.find((c) => c.id === contactId);
      if (!contact) return;
      const audit = makeAuditEvent("social", "Linked conversation to existing contact", contact.name, "success");
      setData((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? { ...c, contactId: contact.id, companyId: contact.companyId || c.companyId }
            : c
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم ربط المحادثة بجهة الاتصال" : "Linked to existing contact", contact.name);
    },
    [data.contacts, isAr, makeAuditEvent, pushToast]
  );

  const createLeadFromConversation = useCallback(
    (conversationId: string): Lead | null => {
      const conv = data.conversations.find((c) => c.id === conversationId);
      if (!conv) return null;
      if (conv.leadId) {
        const existingLead = data.leads.find((l) => l.id === conv.leadId);
        if (existingLead) {
          pushToast(isAr ? "تم ربط عميل محتمل مسبقاً" : "Lead already linked", existingLead.name, "info");
          return existingLead;
        }
      }
      const linkedContact = conv.contactId ? data.contacts.find((c) => c.id === conv.contactId) : undefined;
      const assignedEmp = conv.assignedEmployeeId
        ? data.employees.find((e) => e.id === conv.assignedEmployeeId)
        : undefined;
      const newLead: Lead = {
        id: `ld_${Date.now()}`,
        name: linkedContact?.name || conv.customerName,
        companyName: conv.customerHandle,
        email: linkedContact?.email || `${conv.customerName.toLowerCase().replace(/[^a-z0-9]/g, "")}@prospect.demo`,
        phone: linkedContact?.phone || (conv.channel === "whatsapp" ? conv.customerHandle : "+20 100 000 0000"),
        source: "Social Media",
        status: "New",
        score: 82,
        estimatedValue: 3500,
        ownerId: assignedEmp?.teamMemberId || linkedContact?.ownerId || CURRENT_USER_ID,
        contactId: linkedContact?.id,
        companyId: linkedContact?.companyId || conv.companyId,
        tags: [conv.channel, "Social Inbox"],
        notes: conv.lastMessagePreview,
        createdAt: DEMO_TODAY,
        updatedAt: DEMO_TODAY,
      };
      const audit = makeAuditEvent("social", "Converted conversation to lead", newLead.name, "success");
      setData((prev) => ({
        ...prev,
        leads: [newLead, ...prev.leads],
        conversations: prev.conversations.map((c) =>
          c.id === conversationId ? { ...c, leadId: newLead.id } : c
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم تحويل المحادثة لعميل محتمل" : "Lead created from conversation", newLead.name);
      return newLead;
    },
    [data.contacts, data.conversations, data.employees, data.leads, isAr, makeAuditEvent, pushToast]
  );

  const createTaskFromConversation = useCallback(
    (conversationId: string, customTitle?: string): Task | null => {
      const conv = data.conversations.find((c) => c.id === conversationId);
      if (!conv) return null;
      const task: Task = {
        id: `tk_${Date.now()}`,
        title: customTitle || `Follow up ${conv.channel.toUpperCase()} inquiry: ${conv.customerName}`,
        description: conv.lastMessagePreview,
        status: "To Do",
        priority: conv.priority === "urgent" ? "Urgent" : "High",
        projectId: data.projects[0]?.id || "pj_nile",
        assigneeId: conv.assignedEmployeeId || CURRENT_USER_ID,
        reporterId: CURRENT_USER_ID,
        startDate: DEMO_TODAY,
        dueDate: "2026-11-25",
        estimatedMinutes: 30,
        actualMinutes: 0,
        labels: ["Social", conv.channel],
        dependencyIds: [],
        relatedEntityType: "conversation",
        relatedEntityId: conv.id,
        createdAt: DEMO_TODAY,
        updatedAt: DEMO_TODAY,
      };
      setData((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
      pushToast(isAr ? "تم إنشاء مهمة من المحادثة" : "Task created from inquiry", task.title);
      return task;
    },
    [data.conversations, data.projects, isAr, pushToast]
  );

  const toggleReminderRule = useCallback(
    (ruleId: string) => {
      setData((prev) => ({
        ...prev,
        reminderRules: prev.reminderRules.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
      }));
      pushToast(isAr ? "تم تحديث قاعدة التذكير" : "Reminder rule updated");
    },
    [isAr, pushToast]
  );

  const createSocialPost = useCallback(
    (input: Omit<SocialPost, "id" | "reachEstimate" | "engagementCount">) => {
      const post: SocialPost = {
        ...input,
        id: `pst_${Date.now()}`,
        reachEstimate: 2400,
        engagementCount: 0,
      };
      setData((prev) => ({ ...prev, socialPosts: [post, ...prev.socialPosts] }));
      pushToast(isAr ? "تم حفظ المنشور الاجتماعي" : "Social post saved", post.status);
      return post;
    },
    [isAr, pushToast]
  );

  const approveSocialPost = useCallback(
    (postId: string) => {
      if (!can("social", "approve")) {
        const audit = makeAuditEvent("social", "Post approval blocked", postId, "blocked", "Missing social:approve permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "الدور الحالي لا يملك صلاحية اعتماد النشر." : "Current role cannot approve posts.", "warning");
        return;
      }
      const audit = makeAuditEvent("approval", "Approved scheduled social post", postId, "success");
      setData((prev) => ({
        ...prev,
        socialPosts: prev.socialPosts.map((p) =>
          p.id === postId ? { ...p, status: "scheduled", approvedBy: meName } : p
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم اعتماد وجدولة المنشور" : "Post approved & scheduled");
    },
    [can, isAr, makeAuditEvent, pushToast]
  );

  const createCampaign = useCallback(
    (input: Omit<SocialCampaign, "id" | "leadsGenerated" | "revenueAttributedUSD">) => {
      const cmp: SocialCampaign = {
        ...input,
        id: `cmp_${Date.now()}`,
        leadsGenerated: 0,
        revenueAttributedUSD: 0,
      };
      setData((prev) => ({ ...prev, socialCampaigns: [cmp, ...prev.socialCampaigns] }));
      pushToast(isAr ? "تم إنشاء الحملة" : "Campaign launched", cmp.name);
      return cmp;
    },
    [isAr, pushToast]
  );

  // ── HRMS Actions ────────────────────────────────────────────────────────────
  const createEmployee = useCallback(
    (input: Omit<EmployeeProfile, "id" | "teamMemberId" | "documents" | "performanceSummary">) => {
      if (!can("hr", "create")) {
        const audit = makeAuditEvent("employee", "Create employee blocked", input.name, "blocked", "Missing hr:create permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية إضافة الموظفين." : "Current role cannot create employees.", "warning");
        return {
          ...input,
          id: "blocked",
          teamMemberId: "blocked",
          documents: [],
          performanceSummary: {
            ratingLabel: "Blocked",
            goalCompletionPercent: 0,
            managerFeedback: "",
            lastReviewDate: DEMO_TODAY,
          },
        };
      }
      const empId = `emp_${Date.now()}`;
      const tmId = `tm_${Date.now()}`;
      const emp: EmployeeProfile = {
        ...input,
        id: empId,
        teamMemberId: tmId,
        documents: [],
        performanceSummary: {
          ratingLabel: "Onboarding",
          goalCompletionPercent: 50,
          managerFeedback: "Added to Raqimo Workspace directory.",
          lastReviewDate: DEMO_TODAY,
        },
      };
      const audit = makeAuditEvent("employee", "Created employee profile", emp.name, "success", `Role: ${emp.roleId}, Shift: ${emp.shiftTemplateId}`);
      setData((prev) => ({
        ...prev,
        employees: [emp, ...prev.employees],
        team: [
          ...prev.team,
          {
            id: tmId,
            name: emp.name,
            nameAr: emp.nameAr,
            role: emp.jobTitle,
            roleAr: emp.jobTitleAr,
            email: emp.email,
            initials: emp.name
              .split(" ")
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase(),
            color: "#1FA6C9",
            weeklyCapacityHours: 40,
          },
        ],
        shiftAssignments: [
          ...prev.shiftAssignments,
          {
            id: `sa_${Date.now()}`,
            employeeId: empId,
            shiftTemplateId: emp.shiftTemplateId,
            weekLabel: "Current Week",
            overtimeHours: 0,
          },
        ],
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تمت إضافة الموظف" : "Employee added", emp.name);
      return emp;
    },
    [can, isAr, makeAuditEvent, pushToast]
  );

  const updateEmployee = useCallback(
    (id: string, patch: Partial<EmployeeProfile>) => {
      if (!can("hr", "edit")) {
        const audit = makeAuditEvent("employee", "Update employee blocked", id, "blocked", "Missing hr:edit permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تعديل الموظفين." : "Current role cannot edit employees.", "warning");
        return;
      }
      const existing = data.employees.find((e) => e.id === id);
      const audit = makeAuditEvent("employee", "Updated employee profile", existing?.name || id, "success", Object.keys(patch).join(", "));
      setData((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        team: existing
          ? prev.team.map((tm) =>
              tm.id === existing.teamMemberId
                ? {
                    ...tm,
                    name: patch.name ?? tm.name,
                    nameAr: patch.nameAr ?? tm.nameAr,
                    role: patch.jobTitle ?? tm.role,
                    roleAr: patch.jobTitleAr ?? tm.roleAr,
                    email: patch.email ?? tm.email,
                  }
                : tm
            )
          : prev.team,
        auditEvents: [audit, ...prev.auditEvents],
      }));
    },
    [can, data.employees, isAr, makeAuditEvent, pushToast]
  );

  const archiveEmployee = useCallback(
    (id: string) => {
      if (!can("hr", "edit") && !can("hr", "delete")) {
        const audit = makeAuditEvent("employee", "Archive employee blocked", id, "blocked", "Missing hr:edit/delete permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية أرشفة الموظفين." : "Current role cannot archive employees.", "warning");
        return;
      }
      const existing = data.employees.find((e) => e.id === id);
      const audit = makeAuditEvent("employee", "Archived employee", existing?.name || id, "success");
      setData((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, employmentStatus: "Archived" } : e)),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تمت أرشفة الموظف" : "Employee archived", undefined, "info");
    },
    [can, data.employees, isAr, makeAuditEvent, pushToast]
  );

  const submitCheckInGeofence = useCallback(
    (employeeId: string, lat: number, lng: number, note?: string) => {
      const check = evaluateGeofence(lat, lng, data.geofenceConfig);
      if (check.allowed) {
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const rec: AttendanceRecord = {
          id: `att_${Date.now()}`,
          employeeId,
          date: DEMO_TODAY,
          checkInTime: hhmm,
          breakMinutes: 0,
          status: "present",
          distanceMeters: check.distanceMeters,
          geofenceAllowed: true,
          simulatedCoords: { lat, lng },
          note: note || "Simulated geofence check-in verified",
        };
        const audit = makeAuditEvent("employee", "Recorded geofenced check-in", employeeId, "success", `${check.distanceMeters}m`);
        setData((prev) => ({
          ...prev,
          attendanceRecords: [rec, ...prev.attendanceRecords.filter((a) => !(a.employeeId === employeeId && a.date === DEMO_TODAY))],
          auditEvents: [audit, ...prev.auditEvents],
        }));
        pushToast(
          isAr ? "تم تسجيل الحضور ضمن النطاق الجغرافي" : "Geofenced check-in accepted",
          `${check.distanceMeters}m from ${data.geofenceConfig.officeName}`
        );
      } else {
        pushToast(
          isAr ? "خارج نطاق الحضور المسموح" : "Check-in blocked: Outside geofence",
          `${check.distanceMeters}m > ${data.geofenceConfig.permittedRadiusMeters}m radius`,
          "warning"
        );
      }
      return check;
    },
    [data.geofenceConfig, isAr, makeAuditEvent, pushToast]
  );

  const updateGeofenceConfig = useCallback((patch: Partial<GeofenceConfig>) => {
    setData((prev) => ({ ...prev, geofenceConfig: { ...prev.geofenceConfig, ...patch } }));
  }, []);

  const requestAttendanceCorrection = useCallback(
    (attendanceId: string, note: string) => {
      setData((prev) => ({
        ...prev,
        attendanceRecords: prev.attendanceRecords.map((a) =>
          a.id === attendanceId ? { ...a, correctionRequested: true, note } : a
        ),
      }));
      pushToast(isAr ? "تم إرسال طلب تعديل الحضور" : "Attendance correction requested");
    },
    [isAr, pushToast]
  );

  const approveAttendanceCorrection = useCallback(
    (attendanceId: string) => {
      if (!can("hr", "approve")) {
        const audit = makeAuditEvent("approval", "Attendance correction approval blocked", attendanceId, "blocked", "Missing hr:approve permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية اعتماد الحضور." : "Current role lacks HR approval permission.", "warning");
        return;
      }
      const audit = makeAuditEvent("approval", "Approved attendance correction", attendanceId, "success");
      setData((prev) => ({
        ...prev,
        attendanceRecords: prev.attendanceRecords.map((a) =>
          a.id === attendanceId
            ? { ...a, status: "present", correctionRequested: false, correctionApproved: true }
            : a
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم اعتماد تصحيح الحضور" : "Attendance correction approved");
    },
    [can, isAr, makeAuditEvent, pushToast]
  );

  const submitLeaveRequest = useCallback(
    (input: Omit<LeaveRequest, "id" | "status" | "createdAt">) => {
      const req: LeaveRequest = {
        ...input,
        id: `lv_${Date.now()}`,
        status: "pending",
        createdAt: DEMO_TODAY,
      };
      const audit = makeAuditEvent("employee", "Submitted leave request", input.employeeId, "success", `${input.startDate} to ${input.endDate} (${input.daysCount}d)`);
      setData((prev) => ({
        ...prev,
        leaveRequests: [req, ...prev.leaveRequests],
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم تقديم طلب الإجازة" : "Leave request submitted", `${req.daysCount} day(s)`);
      return req;
    },
    [isAr, makeAuditEvent, pushToast]
  );

  const reviewLeaveRequest = useCallback(
    (leaveId: string, decision: "approved" | "rejected", comment?: string) => {
      if (!can("hr", "approve")) {
        const audit = makeAuditEvent("approval", "Leave approval blocked", leaveId, "blocked", "Missing hr:approve permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(
          isAr ? "صلاحية غير كافية" : "Permission denied",
          isAr ? "الدور الحالي لا يملك صلاحية اعتماد الإجازات." : "Current role lacks HR approval permission.",
          "warning"
        );
        return;
      }
      const target = data.leaveRequests.find((l) => l.id === leaveId);
      const audit = makeAuditEvent("approval", `Leave ${decision}`, target?.employeeId || leaveId, "success", comment);
      setData((prev) => {
        const lvTarget = prev.leaveRequests.find((l) => l.id === leaveId);
        if (!lvTarget) return prev;
        const leaveRequests = prev.leaveRequests.map((l) =>
          l.id === leaveId
            ? { ...l, status: decision, managerComment: comment || l.managerComment, reviewedById: CURRENT_USER_ID }
            : l
        );
        const employees =
          decision === "approved"
            ? prev.employees.map((e) =>
                e.id === lvTarget.employeeId
                  ? {
                      ...e,
                      employmentStatus: lvTarget.startDate <= DEMO_TODAY && lvTarget.endDate >= DEMO_TODAY ? ("On Leave" as const) : e.employmentStatus,
                      annualLeaveBalance:
                        lvTarget.type === "Annual"
                          ? Math.max(0, e.annualLeaveBalance - lvTarget.daysCount)
                          : e.annualLeaveBalance,
                      sickLeaveBalance:
                        lvTarget.type === "Sick"
                          ? Math.max(0, e.sickLeaveBalance - lvTarget.daysCount)
                          : e.sickLeaveBalance,
                    }
                  : e
              )
            : prev.employees;
        return { ...prev, leaveRequests, employees, auditEvents: [audit, ...prev.auditEvents] };
      });
      pushToast(
        decision === "approved" ? (isAr ? "تم اعتماد طلب الإجازة" : "Leave approved") : isAr ? "تم رفض طلب الإجازة" : "Leave rejected"
      );
    },
    [can, data.leaveRequests, isAr, makeAuditEvent, pushToast]
  );

  const toggleRolePermission = useCallback(
    (roleId: RoleId, module: ModuleKey, action: ActionPermission) => {
      if (!can("hr", "manage_settings") && !can("settings", "manage_settings")) {
        const audit = makeAuditEvent("role", "Permission matrix edit blocked", `${roleId}:${module}:${action}`, "blocked", "Missing manage_settings permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تعديل الأدوار." : "Current role cannot modify RBAC permissions.", "warning");
        return;
      }
      const audit = makeAuditEvent("role", `Toggled ${module}:${action}`, roleId, "success");
      setData((prev) => ({
        ...prev,
        roles: prev.roles.map((r) => {
          if (r.id !== roleId) return r;
          const current = r.permissions[module] || [];
          const next = current.includes(action) ? current.filter((a) => a !== action) : [...current, action];
          return { ...r, permissions: { ...r.permissions, [module]: next } };
        }),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم تحديث مصفوفة الصلاحيات" : "Role permission updated");
    },
    [can, isAr, makeAuditEvent, pushToast]
  );

  const assignShift = useCallback(
    (employeeId: string, shiftTemplateId: string) => {
      if (!can("hr", "edit")) {
        const audit = makeAuditEvent("employee", "Shift assignment blocked", employeeId, "blocked", "Missing hr:edit permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تعديل الورديات." : "Current role cannot assign shifts.", "warning");
        return;
      }
      const audit = makeAuditEvent("employee", "Assigned shift template", `${employeeId} -> ${shiftTemplateId}`, "success");
      setData((prev) => {
        const hasAssignment = prev.shiftAssignments.some((sa) => sa.employeeId === employeeId);
        return {
          ...prev,
          employees: prev.employees.map((e) => (e.id === employeeId ? { ...e, shiftTemplateId } : e)),
          shiftAssignments: hasAssignment
            ? prev.shiftAssignments.map((sa) =>
                sa.employeeId === employeeId ? { ...sa, shiftTemplateId } : sa
              )
            : [
                ...prev.shiftAssignments,
                {
                  id: `sa_${Date.now()}`,
                  employeeId,
                  shiftTemplateId,
                  weekLabel: "Current Week",
                  overtimeHours: 0,
                },
              ],
          auditEvents: [audit, ...prev.auditEvents],
        };
      });
      pushToast(isAr ? "تم تحديث الوردية" : "Shift assignment updated");
    },
    [can, isAr, makeAuditEvent, pushToast]
  );

  // ── Operations, Catalog, Inventory, Orders & Deliveries Actions ─────────────
  const createCatalogItem = useCallback(
    (input: Omit<CatalogItem, "id">) => {
      const id = `${input.kind === "physical" ? "prd" : "svc"}_${Date.now()}`;
      const item: CatalogItem = { ...input, id };
      setData((prev) => ({
        ...prev,
        catalog: [item, ...prev.catalog],
        inventory:
          item.kind === "physical" && item.trackStock && prev.warehouses[0]
            ? [
                {
                  id: `inv_st_${Date.now()}`,
                  productId: id,
                  warehouseId: prev.warehouses[0].id,
                  onHand: 10,
                  reserved: 0,
                  damaged: 0,
                  updatedAt: DEMO_TODAY,
                },
                ...prev.inventory,
              ]
            : prev.inventory,
      }));
      pushToast(isAr ? "تمت إضافة الصنف للكتالوج" : "Catalog item created", item.name);
      return item;
    },
    [isAr, pushToast]
  );

  const updateCatalogItem = useCallback((id: string, patch: Partial<CatalogItem>) => {
    setData((prev) => ({
      ...prev,
      catalog: prev.catalog.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const recordStockMovement: WorkspaceContextValue["recordStockMovement"] = useCallback(
    ({ productId, warehouseId, targetWarehouseId, type, quantityDelta, referenceCode, reason }) => {
      if (!can("operations", "edit")) {
        const audit = makeAuditEvent("inventory", "Stock movement blocked", referenceCode, "blocked", "Missing operations:edit permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تعديل المخزون." : "Current role cannot record stock movements.", "warning");
        return { ok: false, error: "Permission denied" };
      }

      const existing = data.inventory.find(
        (r) => r.productId === productId && r.warehouseId === warehouseId
      );
      const currentOnHand = existing?.onHand ?? 0;
      const currentReserved = existing?.reserved ?? 0;

      const deltaOnHand = type === "reservation" || type === "release_reservation" ? 0 : quantityDelta;
      const deltaReserved = type === "reservation" ? Math.abs(quantityDelta) : type === "release_reservation" ? -Math.abs(quantityDelta) : 0;

      const check = validateStockTransition(
        currentOnHand,
        currentReserved,
        deltaOnHand,
        deltaReserved,
        data.businessProfile.allowNegativeStock
      );
      if (!check.ok) {
        const audit = makeAuditEvent("inventory", "Stock movement blocked", referenceCode, "blocked", check.error);
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "حركة مخزون مرفوضة" : "Stock movement blocked", check.error, "warning");
        return { ok: false, error: check.error };
      }

      const audit = makeAuditEvent("inventory", `Recorded ${type}`, referenceCode, "success", `Delta: ${quantityDelta}`);

      setData((prev) => {
        let inventory = [...prev.inventory];
        if (existing) {
          inventory = inventory.map((r) =>
            r.id === existing.id
              ? {
                  ...r,
                  onHand: r.onHand + deltaOnHand,
                  reserved: r.reserved + deltaReserved,
                  updatedAt: DEMO_TODAY,
                }
              : r
          );
        } else {
          inventory.push({
            id: `inv_st_${Date.now()}`,
            productId,
            warehouseId,
            onHand: Math.max(0, deltaOnHand),
            reserved: Math.max(0, deltaReserved),
            damaged: 0,
            updatedAt: DEMO_TODAY,
          });
        }

        if (type === "transfer" && targetWarehouseId && quantityDelta < 0) {
          const transferQty = Math.abs(quantityDelta);
          const targetRec = inventory.find((r) => r.productId === productId && r.warehouseId === targetWarehouseId);
          if (targetRec) {
            inventory = inventory.map((r) =>
              r.id === targetRec.id ? { ...r, onHand: r.onHand + transferQty, updatedAt: DEMO_TODAY } : r
            );
          } else {
            inventory.push({
              id: `inv_st_${Date.now()}_t`,
              productId,
              warehouseId: targetWarehouseId,
              onHand: transferQty,
              reserved: 0,
              damaged: 0,
              updatedAt: DEMO_TODAY,
            });
          }
        }

        const movement = {
          id: `sm_${Date.now()}`,
          productId,
          warehouseId,
          targetWarehouseId,
          type,
          quantityDelta,
          referenceCode,
          reason,
          performedById: CURRENT_USER_ID,
          createdAt: DEMO_TODAY,
        };

        return {
          ...prev,
          inventory,
          stockMovements: [movement, ...prev.stockMovements],
          auditEvents: [audit, ...prev.auditEvents],
        };
      });

      pushToast(isAr ? "تم تسجيل حركة المخزون" : "Stock movement recorded", referenceCode);
      return { ok: true };
    },
    [can, data.businessProfile.allowNegativeStock, data.inventory, isAr, makeAuditEvent, pushToast]
  );

  const createOrder: WorkspaceContextValue["createOrder"] = useCallback(
    ({ customerId, companyId, dealId, warehouseId, items, deliveryFeeUSD, notes, confirmImmediately }) => {
      if (!can("operations", "create")) {
        const audit = makeAuditEvent("order", "Create order blocked", customerId, "blocked", "Missing operations:create permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية إنشاء الطلبات." : "Current role cannot create orders.", "warning");
        return { ok: false, error: "Permission denied" };
      }
      if (items.length === 0) {
        return { ok: false, error: "Add at least one catalog item." };
      }
      if (confirmImmediately && !data.businessProfile.allowNegativeStock) {
        for (const item of items) {
          if (item.kind === "physical") {
            const rec = data.inventory.find((r) => r.productId === item.productId && r.warehouseId === warehouseId);
            const avail = (rec?.onHand ?? 0) - (rec?.reserved ?? 0) - (rec?.damaged ?? 0);
            if (avail < item.quantity) {
              const msg = `Insufficient available stock for ${item.title} (${avail} available, ${item.quantity} needed).`;
              pushToast(isAr ? "المخزون غير كافٍ" : "Insufficient stock", msg, "warning");
              return { ok: false, error: msg };
            }
          }
        }
      }

      const orderNum = `ORD-2026-${1003 + data.orders.length}`;
      const orderId = `ord_${Date.now()}`;
      const totalUSD = computeOrderTotalUSD(items, deliveryFeeUSD);
      const status: OrderStatus = confirmImmediately ? "Confirmed" : "Draft";
      const invId = confirmImmediately ? `inv_${Date.now()}` : undefined;
      const delId = confirmImmediately && items.some((i) => i.kind === "physical") ? `del_${Date.now()}` : undefined;

      const newOrder: Order = {
        id: orderId,
        orderNumber: orderNum,
        customerId,
        companyId,
        dealId,
        warehouseId,
        status,
        items,
        deliveryFeeUSD,
        totalUSD,
        paymentStatus: "unpaid",
        invoiceId: invId,
        notes,
        createdAt: DEMO_TODAY,
        updatedAt: DEMO_TODAY,
      };

      const audit = makeAuditEvent("order", `Created order ${orderNum}`, status, "success", `Total: $${totalUSD}`);

      setData((prev) => {
        let inventory = [...prev.inventory];
        let stockMovements = [...prev.stockMovements];
        let invoices = [...prev.invoices];
        let deliveries = [...prev.deliveries];

        if (confirmImmediately) {
          for (const item of items) {
            if (item.kind === "physical") {
              inventory = inventory.map((r) =>
                r.productId === item.productId && r.warehouseId === warehouseId
                  ? { ...r, reserved: r.reserved + item.quantity, updatedAt: DEMO_TODAY }
                  : r
              );
              stockMovements = [
                {
                  id: `sm_${Date.now()}_${item.id}`,
                  productId: item.productId,
                  warehouseId,
                  type: "reservation",
                  quantityDelta: -item.quantity,
                  referenceCode: orderNum,
                  reason: "Reserved on order confirmation",
                  performedById: CURRENT_USER_ID,
                  createdAt: DEMO_TODAY,
                },
                ...stockMovements,
              ];
            }
          }
          if (invId) {
            invoices = [
              {
                id: invId,
                number: `INV-2026-0${1003 + prev.invoices.length}`,
                customerId,
                companyId,
                dealId,
                orderId,
                title: `Order ${orderNum}`,
                amount: totalUSD,
                paidAmount: 0,
                currency: currencyRef.current,
                status: "sent",
                issuedDate: DEMO_TODAY,
                dueDate: "2026-12-23",
              },
              ...invoices,
            ];
          }
          if (delId) {
            const cust = prev.contacts.find((c) => c.id === customerId);
            deliveries = [
              {
                id: delId,
                trackingCode: `TRK-${9044 + prev.deliveries.length}`,
                orderId,
                customerId,
                assignedEmployeeId: CURRENT_USER_ID,
                address: `${cust?.name || "Customer"} Delivery Address`,
                city: "Cairo",
                status: "Pending Assignment",
                etaLabel: "Scheduled Tomorrow",
                deliveryFeeUSD,
                simulatedPosition: { x: 25, y: 30 },
                timeline: [
                  {
                    timestamp: `${DEMO_TODAY} 10:00`,
                    labelEn: "Order confirmed & awaiting warehouse pack",
                    labelAr: "تم تأكيد الطلب وبانتظار التغليف",
                  },
                ],
              },
              ...deliveries,
            ];
          }
        }

        return {
          ...prev,
          orders: [newOrder, ...prev.orders],
          inventory,
          stockMovements,
          invoices,
          deliveries,
          auditEvents: [audit, ...prev.auditEvents],
        };
      });

      pushToast(isAr ? "تم إنشاء الطلب" : "Order created", `${orderNum} · ${formatMoney(totalUSD)}`);
      return { ok: true, order: newOrder };
    },
    [can, data.businessProfile.allowNegativeStock, data.inventory, data.orders.length, formatMoney, isAr, makeAuditEvent, pushToast]
  );

  const advanceOrderStatus: WorkspaceContextValue["advanceOrderStatus"] = useCallback(
    (orderId, nextStatus) => {
      if (!can("operations", "edit")) {
        const audit = makeAuditEvent("order", "Order status transition blocked", orderId, "blocked", "Missing operations:edit permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تعديل الطلبات." : "Current role cannot update orders.", "warning");
        return { ok: false, error: "Permission denied" };
      }
      const order = data.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found" };

      if (!canTransitionOrder(order.status, nextStatus)) {
        const msg = `Invalid order transition: ${order.status} -> ${nextStatus}`;
        pushToast(isAr ? "انتقال غير مسموح" : "Invalid order transition", msg, "warning");
        return { ok: false, error: msg };
      }

      if (nextStatus === "Confirmed" && order.status === "Draft" && !data.businessProfile.allowNegativeStock) {
        for (const item of order.items) {
          if (item.kind === "physical") {
            const rec = data.inventory.find((r) => r.productId === item.productId && r.warehouseId === order.warehouseId);
            const avail = (rec?.onHand ?? 0) - (rec?.reserved ?? 0) - (rec?.damaged ?? 0);
            if (avail < item.quantity) {
              const msg = `Insufficient available stock for ${item.title} (${avail} available, ${item.quantity} needed).`;
              pushToast(isAr ? "المخزون غير كافٍ" : "Insufficient stock", msg, "warning");
              return { ok: false, error: msg };
            }
          }
        }
      }

      const audit = makeAuditEvent("order", `Transitioned ${order.orderNumber}`, `${order.status} -> ${nextStatus}`, "success");

      setData((prev) => {
        let inventory = [...prev.inventory];
        let stockMovements = [...prev.stockMovements];
        let deliveries = [...prev.deliveries];
        let invoices = [...prev.invoices];
        let invoiceId = order.invoiceId;

        const wasReserved = ["Confirmed", "Processing", "Ready for Fulfillment"].includes(order.status);
        const wasDeducted = ["Dispatched", "Delivered"].includes(order.status);

        if (nextStatus === "Confirmed" && order.status === "Draft") {
          for (const item of order.items) {
            if (item.kind === "physical") {
              inventory = inventory.map((r) =>
                r.productId === item.productId && r.warehouseId === order.warehouseId
                  ? { ...r, reserved: r.reserved + item.quantity, updatedAt: DEMO_TODAY }
                  : r
              );
              stockMovements = [
                {
                  id: `sm_${Date.now()}_${item.id}`,
                  productId: item.productId,
                  warehouseId: order.warehouseId,
                  type: "reservation",
                  quantityDelta: -item.quantity,
                  referenceCode: order.orderNumber,
                  reason: "Reserved on confirmation",
                  performedById: CURRENT_USER_ID,
                  createdAt: DEMO_TODAY,
                },
                ...stockMovements,
              ];
            }
          }
          if (!invoiceId) {
            const existingOrderInv = detectDuplicateInvoice(invoices, { orderId: order.id });
            if (existingOrderInv) {
              invoiceId = existingOrderInv.id;
            } else {
              invoiceId = `inv_${Date.now()}`;
              invoices = [
                {
                  id: invoiceId,
                  number: `INV-2026-0${1003 + prev.invoices.length}`,
                  customerId: order.customerId,
                  companyId: order.companyId,
                  dealId: order.dealId,
                  orderId: order.id,
                  title: `Order ${order.orderNumber}`,
                  amount: order.totalUSD,
                  paidAmount: 0,
                  currency: currencyRef.current,
                  status: "sent",
                  issuedDate: DEMO_TODAY,
                  dueDate: "2026-12-23",
                },
                ...invoices,
              ];
            }
          }
          if (order.items.some((i) => i.kind === "physical") && !deliveries.some((d) => d.orderId === order.id)) {
            const cust = prev.contacts.find((c) => c.id === order.customerId);
            deliveries = [
              {
                id: `del_${Date.now()}`,
                trackingCode: `TRK-${9044 + prev.deliveries.length}`,
                orderId: order.id,
                customerId: order.customerId,
                assignedEmployeeId: CURRENT_USER_ID,
                address: `${cust?.name || "Customer"} Delivery Address`,
                city: "Cairo",
                status: "Pending Assignment",
                etaLabel: "Scheduled Tomorrow",
                deliveryFeeUSD: order.deliveryFeeUSD,
                simulatedPosition: { x: 25, y: 30 },
                timeline: [
                  {
                    timestamp: `${DEMO_TODAY} 10:00`,
                    labelEn: "Order confirmed & awaiting warehouse pack",
                    labelAr: "تم تأكيد الطلب وبانتظار التغليف",
                  },
                ],
              },
              ...deliveries,
            ];
          }
        } else if (nextStatus === "Dispatched" && !wasDeducted) {
          for (const item of order.items) {
            if (item.kind === "physical") {
              inventory = inventory.map((r) =>
                r.productId === item.productId && r.warehouseId === order.warehouseId
                  ? {
                      ...r,
                      onHand: Math.max(0, r.onHand - item.quantity),
                      reserved: wasReserved ? Math.max(0, r.reserved - item.quantity) : r.reserved,
                      updatedAt: DEMO_TODAY,
                    }
                  : r
              );
              stockMovements = [
                {
                  id: `sm_${Date.now()}_${item.id}`,
                  productId: item.productId,
                  warehouseId: order.warehouseId,
                  type: "deduction",
                  quantityDelta: -item.quantity,
                  referenceCode: order.orderNumber,
                  reason: "Deducted on dispatch",
                  performedById: CURRENT_USER_ID,
                  createdAt: DEMO_TODAY,
                },
                ...stockMovements,
              ];
            }
          }
          deliveries = deliveries.map((d) =>
            d.orderId === order.id
              ? {
                  ...d,
                  status: "In Transit",
                  simulatedPosition: { x: 56, y: 48 },
                  timeline: [
                    ...d.timeline,
                    { timestamp: `${DEMO_TODAY} 11:15`, labelEn: "Dispatched with courier", labelAr: "انطلقت الشحنة مع المندوب" },
                  ],
                }
              : d
          );
        } else if (nextStatus === "Delivered") {
          deliveries = deliveries.map((d) =>
            d.orderId === order.id && d.status !== "Delivered"
              ? {
                  ...d,
                  status: "Delivered",
                  simulatedPosition: { x: 86, y: 35 },
                  proofOfDeliveryNote: d.proofOfDeliveryNote || "Order marked delivered",
                  timeline: [
                    ...d.timeline,
                    { timestamp: `${DEMO_TODAY} 14:30`, labelEn: "Delivered to customer", labelAr: "تم التسليم للعميل" },
                  ],
                }
              : d
          );
        } else if (nextStatus === "Cancelled" || nextStatus === "Returned") {
          if (wasReserved || wasDeducted) {
            for (const item of order.items) {
              if (item.kind === "physical") {
                inventory = inventory.map((r) =>
                  r.productId === item.productId && r.warehouseId === order.warehouseId
                    ? {
                        ...r,
                        onHand: wasDeducted ? r.onHand + item.quantity : r.onHand,
                        reserved: wasReserved ? Math.max(0, r.reserved - item.quantity) : r.reserved,
                        updatedAt: DEMO_TODAY,
                      }
                    : r
                );
                stockMovements = [
                  {
                    id: `sm_${Date.now()}_${item.id}`,
                    productId: item.productId,
                    warehouseId: order.warehouseId,
                    type: wasDeducted ? "return_restore" : "release_reservation",
                    quantityDelta: item.quantity,
                    referenceCode: order.orderNumber,
                    reason: `Stock restored (${nextStatus})`,
                    performedById: CURRENT_USER_ID,
                    createdAt: DEMO_TODAY,
                  },
                  ...stockMovements,
                ];
              }
            }
          }
          // Void linked unpaid invoice so cancelled/returned orders don't inflate Sales KPIs
          invoices = invoices.map((inv) =>
            (inv.id === order.invoiceId || inv.orderId === order.id) && inv.paidAmount === 0
              ? { ...inv, status: "cancelled" }
              : inv
          );
          deliveries = deliveries.map((d) =>
            d.orderId === order.id && d.status !== "Delivered"
              ? {
                  ...d,
                  status: "Failed",
                  failureReason: `Order ${nextStatus}`,
                  timeline: [
                    ...d.timeline,
                    { timestamp: `${DEMO_TODAY} 15:00`, labelEn: `Order ${nextStatus}`, labelAr: `تم تحديث الطلب: ${nextStatus}` },
                  ],
                }
              : d
          );
        }

        const orders = prev.orders.map((o) =>
          o.id === orderId ? { ...o, status: nextStatus, invoiceId, updatedAt: DEMO_TODAY } : o
        );

        return {
          ...prev,
          orders,
          inventory,
          stockMovements,
          deliveries,
          invoices,
          auditEvents: [audit, ...prev.auditEvents],
        };
      });

      pushToast(isAr ? "تم تحديث حالة الطلب" : "Order status updated", `${order.orderNumber} → ${nextStatus}`);
      return { ok: true };
    },
    [can, data.businessProfile.allowNegativeStock, data.inventory, data.orders, isAr, makeAuditEvent, pushToast]
  );

  const createProjectFromServiceOrder = useCallback(
    (orderId: string): Project | null => {
      const order = data.orders.find((o) => o.id === orderId);
      if (!order) return null;
      const projId = `pj_${Date.now()}`;
      const newProj: Project = {
        id: projId,
        name: `Service Delivery: ${order.orderNumber}`,
        description: `Initiated from service items on ${order.orderNumber}.`,
        status: "Active",
        priority: "High",
        ownerId: CURRENT_USER_ID,
        memberIds: [CURRENT_USER_ID],
        startDate: DEMO_TODAY,
        dueDate: "2026-12-20",
        customerId: order.customerId,
        companyId: order.companyId,
        dealId: order.dealId,
        budget: Math.round(order.totalUSD * 0.6),
        currency: currencyRef.current,
        labels: ["Service Order"],
        templateId: "client",
      };
      setData((prev) => ({
        ...prev,
        projects: [newProj, ...prev.projects],
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, projectId: projId } : o)),
      }));
      pushToast(isAr ? "تم إنشاء مشروع من طلب الخدمة" : "Project created from order", newProj.name);
      return newProj;
    },
    [data.orders, isAr, pushToast]
  );

  const updateDeliveryStatus = useCallback(
    (deliveryId: string, status: DeliveryStatus, note?: string) => {
      const posByStatus: Record<DeliveryStatus, { x: number; y: number }> = {
        "Pending Assignment": { x: 25, y: 30 },
        "Picked & Packed": { x: 34, y: 42 },
        "In Transit": { x: 58, y: 50 },
        Delayed: { x: 70, y: 60 },
        Delivered: { x: 86, y: 35 },
        Failed: { x: 72, y: 74 },
      };

      const targetDel = data.deliveries.find((d) => d.id === deliveryId);
      const audit = makeAuditEvent("order", `Delivery updated -> ${status}`, targetDel?.trackingCode || deliveryId, "success", note);

      setData((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === deliveryId
            ? {
                ...d,
                status,
                simulatedPosition: posByStatus[status],
                proofOfDeliveryNote: status === "Delivered" ? note || "Signed by recipient" : d.proofOfDeliveryNote,
                failureReason: status === "Failed" ? note || "Customer unavailable" : d.failureReason,
                timeline: [
                  ...d.timeline,
                  {
                    timestamp: `${DEMO_TODAY} 13:00`,
                    labelEn: note ? `${status}: ${note}` : `Status updated to ${status}`,
                    labelAr: note ? `${status}: ${note}` : `تم تحديث الحالة إلى ${status}`,
                  },
                ],
              }
            : d
        ),
        orders:
          status === "Delivered" && targetDel
            ? prev.orders.map((o) =>
                o.id === targetDel.orderId && o.status !== "Cancelled" && o.status !== "Returned"
                  ? { ...o, status: "Delivered", updatedAt: DEMO_TODAY }
                  : o
              )
            : prev.orders,
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم تحديث حالة التوصيل" : "Delivery status updated", status);
    },
    [data.deliveries, isAr, makeAuditEvent, pushToast]
  );

  const reassignDeliveryCourier = useCallback(
    (deliveryId: string, employeeId: string) => {
      const emp = data.employees.find((e) => e.id === employeeId);
      const audit = makeAuditEvent("order", "Assigned delivery courier", emp?.name || employeeId, "success");
      setData((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === deliveryId
            ? {
                ...d,
                assignedEmployeeId: employeeId,
                timeline: [
                  ...d.timeline,
                  {
                    timestamp: `${DEMO_TODAY} 10:30`,
                    labelEn: `Courier assigned: ${emp?.name || employeeId}`,
                    labelAr: `تم تعيين المندوب: ${emp?.nameAr || employeeId}`,
                  },
                ],
              }
            : d
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }));
      pushToast(isAr ? "تم تعيين مندوب التوصيل" : "Courier assigned", emp ? (isAr ? emp.nameAr : emp.name) : employeeId);
    },
    [data.employees, isAr, makeAuditEvent, pushToast]
  );

  // ── AI Intelligence, Assistant & Connections Actions ────────────────────────
  const createAgent = useCallback(
    (input: Omit<AIAgent, "id">) => {
      const ag: AIAgent = { ...input, id: `ag_${Date.now()}` };
      setData((prev) => ({ ...prev, aiAgents: [ag, ...prev.aiAgents] }));
      pushToast(isAr ? "تم إنشاء الوكيل الذكي" : "AI Agent created", ag.name);
      return ag;
    },
    [isAr, pushToast]
  );

  const updateAgent = useCallback((id: string, patch: Partial<AIAgent>) => {
    setData((prev) => ({
      ...prev,
      aiAgents: prev.aiAgents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  }, []);

  const testProviderConnection = useCallback(
    (providerId: AIProviderId) => {
      setData((prev) => ({
        ...prev,
        aiProviders: prev.aiProviders.map((p) => {
          if (p.id !== providerId) return p;
          if (p.connectionState === "real_connection_required") {
            return {
              ...p,
              errorMessage: "Server-side secret required for live execution. Demo sandbox fallback active.",
            };
          }
          return {
            ...p,
            lastSuccessfulRequest: new Date().toISOString(),
            demoRequestsToday: p.demoRequestsToday + 1,
            errorMessage: undefined,
          };
        }),
      }));
      const target = data.aiProviders.find((p) => p.id === providerId);
      if (target?.connectionState === "real_connection_required") {
        pushToast(
          isAr ? "يتطلب ربط الخادم" : "Real API secret required",
          isAr ? "لا يتم تخزين مفاتيح الإنتاج في المتصفح." : "Configure server-side secret for live production calls.",
          "info"
        );
      } else {
        pushToast(isAr ? "تم فحص مزود الذكاء الاصطناعي" : "Demo sandbox connection verified", target?.name);
      }
    },
    [data.aiProviders, isAr, pushToast]
  );

  // Every "ask the assistant" entry point goes to the real Raqimo AI agent.
  const sendAssistantPrompt = useCallback((prompt: string) => {
    if (prompt.trim()) askRaqimo(prompt.trim());
  }, []);

  const clearAssistantMessages = useCallback(() => {
    setAssistantMessages([
      {
        id: `aim_reset_${Date.now()}`,
        sender: "assistant",
        agentId: assistantActiveAgentId,
        text: isAr
          ? "تم بدء محادثة جديدة. اسألني عن الفواتير، المهام، المخزون، أو التوصيلات."
          : "Started a fresh session. Ask me about invoices, CRM deals, inventory, HR, or deliveries.",
        timestamp: new Date().toISOString(),
      },
    ]);
  }, [assistantActiveAgentId, isAr]);

  const approveAndExecuteAgentAction: WorkspaceContextValue["approveAndExecuteAgentAction"] = useCallback(
    (messageId, proposalId) => {
      const msg = assistantMessages.find((m) => m.id === messageId);
      const proposal = msg?.proposals?.find((p) => p.id === proposalId);
      if (!proposal) return { ok: false, error: "Proposal not found" };

      const agent = data.aiAgents.find((a) => a.id === msg?.agentId) || data.aiAgents[0];
      const permCheck = canAgentExecuteTool(agent, proposal.toolId, activeRole);
      const schemaCheck = validateToolCallAgainstSchema(proposal.toolId, proposal.payload || {});

      if (!permCheck.allowed || !schemaCheck.valid) {
        const reason = !permCheck.allowed ? permCheck.reason : schemaCheck.error;
        setAssistantMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  proposals: m.proposals?.map((p) =>
                    p.id === proposalId ? { ...p, status: "blocked", executionError: reason } : p
                  ),
                }
              : m
          )
        );
        const blockedAudit = makeAuditEvent(
          "ai",
          proposal.titleEn,
          proposal.toolId,
          "blocked",
          reason,
          "ai_agent",
          agent?.name || "AI Agent"
        );
        setData((prev) => ({
          ...prev,
          aiExecutionHistory: [
            {
              id: `aiex_${Date.now()}`,
              agentId: agent.id,
              providerId: agent.providerId,
              model: agent.model,
              prompt: proposal.titleEn,
              toolId: proposal.toolId,
              status: "blocked_restricted",
              resultSummary: reason || "Blocked by RBAC or schema validation",
              timestamp: new Date().toISOString(),
            },
            ...prev.aiExecutionHistory,
          ],
          auditEvents: [blockedAudit, ...prev.auditEvents],
        }));
        pushToast(isAr ? "تم حظر التنفيذ بواسطة الصلاحيات" : "Action blocked by policy", reason, "warning");
        return { ok: false, error: reason };
      }

      // Execute real workspace mutation according to toolId and verify real result
      let execResult: { ok: boolean; error?: string } = { ok: true };

      if (proposal.toolId === "social_send_reminder_message") {
        const convId = String(proposal.payload.conversationId || "");
        const conv =
          data.conversations.find((c) => c.id === convId) ||
          data.conversations.find((c) => c.channel === "whatsapp") ||
          data.conversations[0];
        if (!conv) {
          execResult = { ok: false, error: "No WhatsApp conversation available" };
        } else {
          execResult = sendConversationMessage(
            conv.id,
            `Hello ${conv.customerName}, friendly reminder regarding open invoice ($${Number(proposal.payload.amountOwed || 0).toLocaleString()}). Let us know if you need any assistance.`,
            { isTemplate: true, templateName: "invoice_payment_reminder_v2" }
          );
        }
      } else if (proposal.toolId === "crm_create_deal_followup") {
        const dealId = String(proposal.payload.dealId || data.deals[0]?.id || "");
        const deal = data.deals.find((d) => d.id === dealId);
        logActivity({
          type: "Follow-up",
          title: String(proposal.payload.title || `Follow-up: ${deal?.title || "Open Deal"}`),
          description: "Created via AI Executive Assistant after human approval.",
          dealId: deal?.id,
          contactId: deal?.contactId,
          companyId: deal?.companyId,
          ownerId: deal?.ownerId || CURRENT_USER_ID,
          occurredAt: DEMO_TODAY,
          dueAt: "2026-11-25",
          status: "pending",
        });
      } else if (proposal.toolId === "ops_create_restock_adjustment") {
        const prodId = String(proposal.payload.productId || "prd_nfc");
        const qty = Number(proposal.payload.quantity || 15);
        execResult = recordStockMovement({
          productId: prodId,
          warehouseId: data.warehouses[0]?.id || "wh_main",
          type: "purchase_receipt",
          quantityDelta: qty,
          referenceCode: `AI-PO-${Date.now().toString().slice(-4)}`,
          reason: "AI-proposed replenishment approved by owner",
        });
      } else if (proposal.toolId === "tasks_assign_overdue_escalation") {
        createTask({
          title: String(proposal.payload.title || "Escalated Operations Follow-up"),
          description: "Created by AI Assistant after owner approval.",
          status: "To Do",
          priority: "Urgent",
          projectId: data.projects[0]?.id || "pj_nile",
          assigneeId: CURRENT_USER_ID,
          reporterId: CURRENT_USER_ID,
          startDate: DEMO_TODAY,
          dueDate: "2026-11-24",
          estimatedMinutes: 30,
          actualMinutes: 0,
          labels: ["AI-Approved"],
          dependencyIds: [],
        });
      } else if (proposal.toolId === "hr_approve_pending_leave") {
        const lvId = String(proposal.payload.leaveId || "");
        if (!lvId) {
          execResult = { ok: false, error: "Leave request ID missing" };
        } else {
          reviewLeaveRequest(lvId, "approved", "Approved via Executive Assistant");
        }
      }

      if (!execResult.ok) {
        const errMsg = execResult.error || "Underlying workspace action failed";
        setAssistantMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  proposals: m.proposals?.map((p) =>
                    p.id === proposalId ? { ...p, status: "blocked", executionError: errMsg } : p
                  ),
                }
              : m
          )
        );
        const failAudit = makeAuditEvent("ai", `Blocked: ${proposal.titleEn}`, proposal.toolId, "blocked", errMsg, "ai_agent", agent.name);
        setData((prev) => ({ ...prev, auditEvents: [failAudit, ...prev.auditEvents] }));
        return { ok: false, error: errMsg };
      }

      setAssistantMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                proposals: m.proposals?.map((p) =>
                  p.id === proposalId ? { ...p, status: "executed", executionError: undefined } : p
                ),
              }
            : m
        )
      );

      const okAudit = makeAuditEvent("ai", `Executed: ${proposal.titleEn}`, proposal.toolId, "success", proposal.summaryEn, "ai_agent", agent.name);
      setData((prev) => ({
        ...prev,
        aiExecutionHistory: [
          {
            id: `aiex_${Date.now()}`,
            agentId: agent.id,
            providerId: agent.providerId,
            model: agent.model,
            prompt: proposal.titleEn,
            toolId: proposal.toolId,
            status: "approved_executed",
            resultSummary: proposal.summaryEn,
            timestamp: new Date().toISOString(),
          },
          ...prev.aiExecutionHistory,
        ],
        auditEvents: [okAudit, ...prev.auditEvents],
      }));

      pushToast(isAr ? "تم اعتماد وتنفيذ الإجراء" : "AI action approved & executed", isAr ? proposal.titleAr : proposal.titleEn);
      return { ok: true };
    },
    [
      activeRole,
      assistantMessages,
      createTask,
      data.aiAgents,
      data.conversations,
      data.deals,
      data.projects,
      data.warehouses,
      isAr,
      logActivity,
      makeAuditEvent,
      pushToast,
      recordStockMovement,
      reviewLeaveRequest,
      sendConversationMessage,
    ]
  );

  const rejectAgentAction = useCallback(
    (messageId: string, proposalId: string) => {
      setAssistantMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                proposals: m.proposals?.map((p) =>
                  p.id === proposalId ? { ...p, status: "rejected" } : p
                ),
              }
            : m
        )
      );
      pushToast(isAr ? "تم رفض الإجراء المقترح" : "Proposed action rejected", undefined, "info");
    },
    [isAr, pushToast]
  );

  const reconnectIntegration = useCallback(
    (integrationId: string) => {
      setData((prev) => ({
        ...prev,
        integrations: prev.integrations.map((i) =>
          i.id === integrationId
            ? {
                ...i,
                connectionState:
                  i.connectionState === "not_configured" ? "real_connection_required" : "demo_connected",
                lastSyncAt: new Date().toISOString(),
              }
            : i
        ),
      }));
      pushToast(isAr ? "تم تحديث حالة التكامل" : "Integration status checked");
    },
    [isAr, pushToast]
  );

  const testRestEndpoint = useCallback(
    (restId: string) => {
      setData((prev) => ({
        ...prev,
        restConfigs: prev.restConfigs.map((r) =>
          r.id === restId
            ? {
                ...r,
                lastTestStatus: 200,
                lastResponsePreview: `{"ok":true,"simulated":true,"endpoint":"${r.endpointPath}","timestamp":"${new Date().toISOString()}"}`,
              }
            : r
        ),
      }));
      pushToast(isAr ? "نجح اختبار REST التجريبي (200 OK)" : "Simulated REST check succeeded (200 OK)");
    },
    [isAr, pushToast]
  );

  const triggerWebhookRetry = useCallback(
    (webhookId: string, deliveryId?: string) => {
      setData((prev) => ({
        ...prev,
        webhooks: prev.webhooks.map((w) => {
          if (w.id !== webhookId) return w;
          if (deliveryId) {
            return {
              ...w,
              deliveries: w.deliveries.map((d) =>
                d.id === deliveryId ? { ...d, status: "success", statusCode: 200, timestamp: new Date().toISOString() } : d
              ),
            };
          }
          return {
            ...w,
            deliveries: [
              {
                id: `whd_${Date.now()}`,
                event: "demo.test_ping",
                status: "success",
                statusCode: 200,
                timestamp: new Date().toISOString(),
                payloadPreview: '{"event":"demo.test_ping","verified":true}',
              },
              ...w.deliveries,
            ],
          };
        }),
      }));
      pushToast(isAr ? "تم إرسال حدث Webhook تجريبي" : "Simulated webhook delivery succeeded");
    },
    [isAr, pushToast]
  );

  const toggleSyncRule = useCallback((ruleId: string) => {
    setData((prev) => ({
      ...prev,
      syncRules: prev.syncRules.map((s) =>
        s.id === ruleId ? { ...s, enabled: !s.enabled, lastRunAt: new Date().toISOString() } : s
      ),
    }));
  }, []);

  const updateBusinessProfile = useCallback(
    (patch: Partial<BusinessProfile>) => {
      if (!can("settings", "manage_settings")) {
        const audit = makeAuditEvent("role", "Workspace settings edit blocked", "businessProfile", "blocked", "Missing settings:manage_settings permission");
        setData((prev) => ({ ...prev, auditEvents: [audit, ...prev.auditEvents] }));
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تعديل إعدادات المنشأة." : "Current role cannot update workspace settings.", "warning");
        return;
      }
      setData((prev) => ({
        ...prev,
        businessProfile: { ...prev.businessProfile, ...patch },
      }));
      pushToast(isAr ? "تم حفظ إعدادات المنشأة" : "Business settings saved");
    },
    [can, isAr, makeAuditEvent, pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = workspaceRepository.reset(businessId, seed);
    setData(fresh);
    setSelectedLeadId(null);
    setSelectedContactId(null);
    setSelectedCompanyId(null);
    setSelectedDealId(null);
    setSelectedTaskId(null);
    setSelectedProjectId(null);
    setSelectedConversationId(fresh.conversations[0]?.id || null);
    setSelectedEmployeeId(null);
    setSelectedOrderId(null);
    setSelectedDeliveryId(fresh.deliveries[0]?.id || null);
    pushToast(
      isAr ? "تمت إعادة تعيين البيانات التجريبية" : "Demo data reset",
      isAr ? "تمت استعادة جميع السجلات والعلاقات الأصلية." : "All workspace sample records restored."
    );
  }, [isAr, pushToast]);

  return (
    <WorkspaceContext.Provider
      value={{
        data,
        todayISO: DEMO_TODAY,
        currentUserId: CURRENT_USER_ID,
        activeSection,
        setActiveSection,
        language,
        isDark,
        activeRoleId,
        setActiveRoleId,
        activeRole,
        can,
        formatMoney,
        serverRole,
        serverUserId,
        serverModules,
        planModules,
        businessType,
        canSwitchType,
        workspaceStatus,
        refreshWorkspaceContext,
        retryWorkspaceContext,
        setCurrency,
        signedOut,
        signOutDemo,
        signInDemo,
        selectedLeadId,
        setSelectedLeadId,
        selectedContactId,
        setSelectedContactId,
        selectedCompanyId,
        setSelectedCompanyId,
        selectedDealId,
        setSelectedDealId,
        selectedTaskId,
        setSelectedTaskId,
        selectedProjectId,
        setSelectedProjectId,
        selectedConversationId,
        setSelectedConversationId,
        selectedEmployeeId,
        setSelectedEmployeeId,
        selectedOrderId,
        setSelectedOrderId,
        selectedDeliveryId,
        setSelectedDeliveryId,
        openEntity,
        commandPaletteOpen,
        setCommandPaletteOpen,
        quickCreateDefaults,
        openQuickCreate,
        closeQuickCreate,
        assistantOpen,
        setAssistantOpen,
        assistantMinimized,
        setAssistantMinimized,
        assistantActiveAgentId,
        setAssistantActiveAgentId,
        assistantMessages,
        sendAssistantPrompt,
        clearAssistantMessages,
        approveAndExecuteAgentAction,
        rejectAgentAction,
        markNotificationRead,
        markAllNotificationsRead,
        toasts,
        pushToast,
        dismissToast,
        insights,
        createLead,
        updateLead,
        deleteLead,
        bulkUpdateLeads,
        convertLead,
        createContact,
        updateContact,
        deleteContact,
        createCompany,
        updateCompany,
        deleteCompany,
        createDeal,
        updateDeal,
        moveDealStage,
        deleteDeal,
        createInvoiceFromDeal,
        recordInvoicePayment,
        voidInvoice,
        logActivity,
        toggleActivityComplete,
        deleteActivity,
        saveLeadFilter,
        createTask,
        updateTask,
        moveTaskStatus,
        deleteTask,
        addTaskDependency,
        removeTaskDependency,
        addTaskComment,
        toggleCommentReaction,
        createProject,
        updateProject,
        deleteProject,
        createMilestone,
        toggleMilestoneStatus,
        sendConversationMessage,
        updateConversationStatus,
        toggleOptInStatus,
        assignConversationEmployee,
        linkConversationToContact,
        createLeadFromConversation,
        createTaskFromConversation,
        toggleReminderRule,
        createSocialPost,
        approveSocialPost,
        createCampaign,
        createEmployee,
        updateEmployee,
        archiveEmployee,
        submitCheckInGeofence,
        updateGeofenceConfig,
        requestAttendanceCorrection,
        approveAttendanceCorrection,
        submitLeaveRequest,
        reviewLeaveRequest,
        toggleRolePermission,
        assignShift,
        createCatalogItem,
        updateCatalogItem,
        recordStockMovement,
        createOrder,
        advanceOrderStatus,
        createProjectFromServiceOrder,
        updateDeliveryStatus,
        reassignDeliveryCourier,
        createAgent,
        updateAgent,
        testProviderConnection,
        reconnectIntegration,
        testRestEndpoint,
        triggerWebhookRetry,
        toggleSyncRule,
        updateBusinessProfile,
        resetDemoData,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}

/** The workspace when inside its provider, else null (for screens shared with the legacy app). */
export function useOptionalWorkspace() {
  return useContext(WorkspaceContext);
}
