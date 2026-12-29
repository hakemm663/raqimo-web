import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useRef } from "react";
import { useLive } from "../../lib/useLive";
import { BOARD_TEMPLATES, CURRENT_USER_ID, DEMO_TODAY, WorkspaceSeed, WorkspaceSnapshot, WorkspaceStore } from "../services/workspaceSeed";
import { workspaceRepository, workspaceSync } from "../services/workspaceRepository";
import { workApi } from "../../features/work/workApi";
import { useLinkedRecords } from "../../features/work/linkedRecords";
import { apiRequest } from "../../lib/api";
import { commentIn, isServerId, milestoneIn, projectIn, projectOut, taskIn, taskOut } from "../../features/work/workMapping";
import { raqimoApi } from "../../lib/api";
import type { WorkspaceNotification } from "../types/shared";
import { chime, desktopAlert, toWorkspaceNotification } from "../notifications/alerts";
import { openTab } from "../social/postActivity";
import { supabase } from "../../lib/supabase";
import { Contact } from "../types/crm";
import { BoardTemplateId, Milestone, Project, Task, TaskComment, TaskStatus } from "../types/tasks";
import { BusinessProfile, CurrencyCode, DemoInvoice, DemoExpense, Language, NavSectionId, RelatedEntityType, ToastMessage } from "../types/shared";
import { wouldCreateCycle } from "../utils/taskMetrics";
import { formatCurrency } from "../utils/currency";
import { getEmployeeLeaveConflict } from "../utils/hrMetrics";

/** Roles that see only the tasks assigned to them. */
const FIELD_ROLES = new Set(["sales", "staff", "courier", "cashier"]);
const NO_PROJECTS = new Set(["courier", "cashier"]);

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
  formatMoney: (amountUSD: number, compact?: boolean) => string;
  /** Real role/user from the backend (owner, admin, accountant, viewer, sales, courier, staff). */
  serverRole: string | null;
  serverUserId: string | null;
  /** Raqimo's own owner: shows System health in the profile menu. The server checks again. */
  platformOwner: boolean;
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
  signOutDemo: () => void;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;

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

  // Notifications & Audit
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, variant?: ToastMessage["variant"]) => void;
  dismissToast: (id: string) => void;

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
  createMilestone: (milestone: Omit<Milestone, "id">) => Milestone;
  toggleMilestoneStatus: (id: string) => void;
  updateBusinessProfile: (patch: Partial<BusinessProfile>) => void;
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
  const [store, setData] = useState<WorkspaceStore>(() => workspaceRepository.load(businessId, seed));
  // The shell keeps this provider mounted when the business id first resolves
  // (OsApp), so switch the local store here, during render: the save effect
  // below must never write the provisional store under the real business key.
  const [storeFor, setStoreFor] = useState(businessId);
  if (storeFor !== businessId) {
    setStoreFor(businessId);
    setData(workspaceRepository.load(businessId, seed));
  }
  // Real role + global currency (Settings → business currency) from the backend.
  const [serverRole, setServerRole] = useState<string | null>(null);
  const [platformOwner, setPlatformOwner] = useState(false);
  const [serverUserId, setServerUserId] = useState<string | null>(null);
  const [serverModules, setServerModules] = useState<string[] | null>(null);
  const [planModules, setPlanModules] = useState<string[] | null>(null);
  const [businessType, setBusinessType] = useState<string | null>(null);
  const [canSwitchType, setCanSwitchType] = useState(false);
  const [workspaceStatus, setWorkspaceStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [quickCreateDefaults, setQuickCreateDefaults] = useState<QuickCreateDefaults | null>(null);

  // Customers, deals, employees and leave shown on the task screens: always the API's.
  const linksOpen = activeSection.startsWith("tasks-") || !!selectedTaskId || !!quickCreateDefaults;
  const links = useLinkedRecords(businessId, serverUserId, serverModules, linksOpen);
  const data = useMemo<WorkspaceSnapshot>(
    () => {
      // The business's name and currency always follow the real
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
      return { ...store, ...links, businessProfile, invoices: finance?.invoices ?? [], expenses: finance?.expenses ?? [] };
    },
    [store, links, finance, seed.businessName, seed.businessNameAr, seed.currency, seed.email, seed.phone]
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Floating AI Assistant state
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantMinimized, setAssistantMinimized] = useState(false);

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
    setPlatformOwner(res.data.me.platformOwner === true);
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

  const formatMoney = useCallback(
    (amountUSD: number, compact = false) =>
      formatCurrency(amountUSD, data.businessProfile.defaultCurrency, isAr, compact),
    [data.businessProfile.defaultCurrency, isAr]
  );

  const currencyRef = useRef<CurrencyCode>(data.businessProfile.defaultCurrency);
  currencyRef.current = data.businessProfile.defaultCurrency;

  const signOutDemo = useCallback(() => {
    if (onSignOut) {
      onSignOut();
      return;
    }
  }, [onSignOut]);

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
      } else if (type === "contact") {
        setActiveSection("crm-contacts");
      } else if (type === "company") {
        setActiveSection("crm-companies");
      } else if (type === "deal") {
        setActiveSection("crm-deals");
      } else if (type === "project") {
        setActiveSection("tasks-projects");
        setSelectedProjectId(id);
      } else if (type === "conversation") {
        setActiveSection("social-inbox");
      } else if (type === "employee") {
        setActiveSection("hr-employees");
      } else if (type === "order") {
        setActiveSection("ops-orders");
      } else if (type === "delivery") {
        setActiveSection("ops-deliveries");
      } else if (type === "invoice") {
        setActiveSection("invoices");
      }
    },
    [setActiveSection]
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
        desktopAlert(title, body, () => { setActiveSection(n.targetSection); openTab(n.tab); });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [serverUserId, isAr, pushToast, setActiveSection]);

  const meRef = useRef<string | null>(null);
  meRef.current = serverUserId;
  const pendingTask = useRef(new Map<string, Partial<Task>>());
  const [, setWorkStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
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
    const [p, t, team] = await Promise.all([
      // Couriers and cashiers have no projects: asking is refused, and that used to hide their tasks too.
      NO_PROJECTS.has(serverRoleRef.current ?? "") ? { success: true as const, data: [] as any[] } : workApi.projects(), workApi.tasks(ownOnly), apiRequest<any[]>("/team")]);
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
  }, [businessId, workspaceStatus, serverUserId, serverRole, loadWork]);
  // Task screens write through on their own, so only changes made elsewhere are read again.
  useLive(["work", "team"], () => {
    if (workspaceStatus === "ready" && serverUserId && !pendingTask.current.size && storeRef.current.tasks.every((x) => isServerId(x.id))) void loadWork(false);
  });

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
        return { ...prev, tasks };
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

  const updateBusinessProfile = useCallback(
    (patch: Partial<BusinessProfile>) => {
      // The API is the gate; this only avoids a save it would refuse.
      if (serverRole !== "owner" && serverRole !== "admin") {
        pushToast(isAr ? "صلاحية غير كافية" : "Permission denied", isAr ? "لا تملك صلاحية تعديل إعدادات المنشأة." : "Current role cannot update workspace settings.", "warning");
        return;
      }
      setData((prev) => ({
        ...prev,
        businessProfile: { ...prev.businessProfile, ...patch },
      }));
      pushToast(isAr ? "تم حفظ إعدادات المنشأة" : "Business settings saved");
    },
    [serverRole, isAr, pushToast]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        data,
        todayISO: DEMO_TODAY,
        currentUserId: CURRENT_USER_ID,
        activeSection,
        setActiveSection,
        language,
        formatMoney,
        serverRole,
        platformOwner,
        serverUserId,
        serverModules,
        planModules,
        businessType,
        canSwitchType,
        workspaceStatus,
        refreshWorkspaceContext,
        retryWorkspaceContext,
        signOutDemo,
        selectedTaskId,
        setSelectedTaskId,
        selectedProjectId,
        setSelectedProjectId,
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
        markNotificationRead,
        markAllNotificationsRead,
        toasts,
        pushToast,
        dismissToast,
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
        createMilestone,
        toggleMilestoneStatus,
        updateBusinessProfile,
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
