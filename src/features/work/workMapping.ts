import type { Milestone, Project, ProjectStatus, Task, TaskComment, TaskPriority, TaskStatus, BoardTemplateId } from "../../os/types/tasks";

/**
 * Mapping between the backend work tables (`/work/*`, snake_case, lowercase
 * enums, auth user ids) and the task/project shapes the existing task screens
 * use. The current user is `"me"` in those screens.
 */

export const ME = "me";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isServerId = (id: string | null | undefined): id is string => !!id && UUID.test(id);

const TASK_STATUS: Record<TaskStatus, string> = {
  Backlog: "backlog", "To Do": "todo", "In Progress": "in_progress", "In Review": "review",
  Blocked: "blocked", Done: "done", Cancelled: "cancelled",
};
const PRIORITY: Record<TaskPriority, string> = { "No Priority": "none", Low: "low", Medium: "medium", High: "high", Urgent: "urgent" };
const PROJECT_STATUS: Record<ProjectStatus, string> = {
  Planning: "planning", Active: "active", "On Hold": "on_hold", Completed: "done", Archived: "archived",
};
const invert = <K extends string>(m: Record<K, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<string, K>;
const TASK_STATUS_IN = invert(TASK_STATUS);
const PRIORITY_IN = invert(PRIORITY);
const PROJECT_STATUS_IN: Record<string, ProjectStatus> = { ...invert(PROJECT_STATUS), cancelled: "Archived" };
const TEMPLATES: BoardTemplateId[] = ["general", "software", "marketing", "client", "personal"];

export const taskStatusOut = (s: TaskStatus) => TASK_STATUS[s] ?? "todo";
export const taskStatusIn = (s: string): TaskStatus => TASK_STATUS_IN[s] ?? "To Do";

const userIn = (id: string | null | undefined, me: string | null) => (!id ? "" : id === me ? ME : id);
/** A task/project person id for the API; local-only people (not real members) are dropped. */
export const userOut = (id: string | null | undefined, me: string | null): string | null =>
  !id ? null : id === ME ? me : isServerId(id) ? id : null;
const day = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : "");
const orNull = (v: string | null | undefined) => (v ? v : null);

export function taskIn(r: any, me: string | null): Task {
  return {
    id: r.id,
    title: r.title ?? "",
    description: r.description ?? "",
    status: taskStatusIn(r.status),
    priority: PRIORITY_IN[r.priority] ?? "No Priority",
    projectId: r.project_id ?? "",
    assigneeId: userIn(r.assignee_user_id, me),
    reporterId: userIn(r.created_by ?? r.reporter_user_id, me),
    parentTaskId: r.parent_task_id ?? undefined,
    startDate: day(r.start_date),
    dueDate: day(r.due_date),
    estimatedMinutes: Number(r.estimate_minutes ?? 0),
    actualMinutes: Number(r.actual_minutes ?? 0),
    labels: Array.isArray(r.tags) ? r.tags : [],
    dependencyIds: Array.isArray(r.blocked_by) ? r.blocked_by.map((t: any) => t.id) : [],
    relatedTaskIds: Array.isArray(r.related) ? r.related.map((t: any) => t.id) : undefined,
    relatedEntityType: r.deal_id ? "deal" : r.customer_id ? "contact" : r.company_id ? "company" : undefined,
    relatedEntityId: r.deal_id ?? r.customer_id ?? r.company_id ?? undefined,
    createdAt: r.created_at ?? new Date().toISOString(),
    updatedAt: r.updated_at ?? r.created_at ?? new Date().toISOString(),
  } as Task;
}

/** Only the fields present in `patch` are sent (PATCH semantics). */
export function taskOut(patch: Partial<Task>, me: string | null): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if (patch.title !== undefined) o.title = patch.title.trim() || "Untitled task";
  if (patch.description !== undefined) o.description = patch.description ?? "";
  if (patch.status !== undefined) o.status = taskStatusOut(patch.status);
  if (patch.priority !== undefined) o.priority = PRIORITY[patch.priority] ?? "none";
  if (patch.projectId !== undefined) o.projectId = isServerId(patch.projectId) ? patch.projectId : null;
  if (patch.parentTaskId !== undefined) o.parentTaskId = isServerId(patch.parentTaskId) ? patch.parentTaskId : null;
  if (patch.assigneeId !== undefined) o.assigneeUserId = userOut(patch.assigneeId, me);
  if (patch.startDate !== undefined) o.startDate = orNull(day(patch.startDate));
  if (patch.dueDate !== undefined) o.dueDate = orNull(day(patch.dueDate));
  if (patch.estimatedMinutes !== undefined) o.estimateMinutes = Math.max(0, Math.round(Number(patch.estimatedMinutes) || 0)) || null;
  if (patch.actualMinutes !== undefined) o.actualMinutes = Math.max(0, Math.round(Number(patch.actualMinutes) || 0));
  if (patch.labels !== undefined) o.tags = patch.labels;
  if (patch.relatedEntityType !== undefined || patch.relatedEntityId !== undefined) {
    const id = isServerId(patch.relatedEntityId) ? patch.relatedEntityId : null;
    o.dealId = patch.relatedEntityType === "deal" ? id : null;
    o.customerId = patch.relatedEntityType === "contact" ? id : null;
    o.companyId = patch.relatedEntityType === "company" ? id : null;
  }
  return o;
}

export function projectIn(r: any, me: string | null): Project {
  const template = TEMPLATES.includes(r.board_template) ? (r.board_template as BoardTemplateId) : "general";
  return {
    id: r.id,
    name: r.name ?? "",
    description: r.description ?? "",
    status: PROJECT_STATUS_IN[r.status] ?? "Active",
    priority: PRIORITY_IN[r.priority] ?? "No Priority",
    ownerId: userIn(r.owner_user_id, me),
    memberIds: Array.isArray(r.members) ? r.members.map((m: any) => userIn(m.user_id, me)) : [],
    startDate: day(r.start_date),
    dueDate: day(r.due_date),
    customerId: r.customer_id ?? undefined,
    companyId: r.company_id ?? undefined,
    dealId: r.deal_id ?? undefined,
    budget: Number(r.budget ?? 0),
    currency: r.currency ?? "",
    labels: Array.isArray(r.tags) ? r.tags : [],
    templateId: template,
  } as Project;
}

export function projectOut(patch: Partial<Project>, me: string | null): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if (patch.name !== undefined) o.name = patch.name.trim() || "Untitled project";
  if (patch.description !== undefined) o.description = patch.description || null;
  if (patch.status !== undefined) o.status = PROJECT_STATUS[patch.status] ?? "active";
  if (patch.priority !== undefined) o.priority = PRIORITY[patch.priority] ?? "none";
  if (patch.ownerId !== undefined) o.ownerUserId = userOut(patch.ownerId, me);
  if (patch.startDate !== undefined) o.startDate = orNull(day(patch.startDate));
  if (patch.dueDate !== undefined) o.dueDate = orNull(day(patch.dueDate));
  if (patch.customerId !== undefined) o.customerId = isServerId(patch.customerId) ? patch.customerId : null;
  if (patch.companyId !== undefined) o.companyId = isServerId(patch.companyId) ? patch.companyId : null;
  if (patch.dealId !== undefined) o.dealId = isServerId(patch.dealId) ? patch.dealId : null;
  if (patch.budget !== undefined) o.budget = patch.budget ? Math.max(0, Number(patch.budget)) : null;
  if (patch.labels !== undefined) o.tags = patch.labels;
  if (patch.templateId !== undefined) o.boardTemplate = TEMPLATES.includes(patch.templateId) ? patch.templateId : "general";
  return o;
}

export function milestoneIn(r: any, projectId: string): Milestone {
  const s = r.status === "completed" || r.status === "at_risk" ? r.status : "upcoming";
  return { id: r.id, projectId: r.project_id ?? projectId, title: r.title ?? "", dueDate: day(r.due_date), status: s };
}

export function commentIn(r: any, me: string | null): TaskComment {
  return {
    id: r.id, taskId: r.task_id, authorId: userIn(r.author_user_id, me), content: r.body ?? "",
    parentCommentId: r.parent_comment_id ?? undefined, reactions: {}, createdAt: r.created_at,
  } as TaskComment;
}
