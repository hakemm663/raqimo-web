import { apiRequest, fetchAllPages, type ApiResponse } from "../../lib/api";

/** Backend work endpoints (`raqimo-backend` work module). Same auth + business scope as the rest. */
const id = (v: string) => encodeURIComponent(v);
const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const workApi = {
  projects: () => fetchAllPages<any>("/work/projects", 500),
  /** `mine`: only tasks assigned to the caller (employees' own work). */
  tasks: (mine = false) => fetchAllPages<any>(mine ? "/work/tasks?assignee=me" : "/work/tasks", 2000),
  task: (taskId: string) => apiRequest<any>(`/work/tasks/${id(taskId)}`),
  milestones: (projectId: string) => apiRequest<any[]>(`/work/projects/${id(projectId)}/milestones`),

  createProject: (body: Record<string, unknown>) => apiRequest<any>("/work/projects", json("POST", body)),
  updateProject: (projectId: string, body: Record<string, unknown>) => apiRequest<any>(`/work/projects/${id(projectId)}`, json("PATCH", body)),
  deleteProject: (projectId: string) => apiRequest<unknown>(`/work/projects/${id(projectId)}`, json("DELETE")),

  createTask: (body: Record<string, unknown>) => apiRequest<any>("/work/tasks", json("POST", body)),
  updateTask: (taskId: string, body: Record<string, unknown>) => apiRequest<any>(`/work/tasks/${id(taskId)}`, json("PATCH", body)),
  deleteTask: (taskId: string) => apiRequest<unknown>(`/work/tasks/${id(taskId)}`, json("DELETE")),

  createMilestone: (projectId: string, body: { title: string; dueDate?: string | null; status?: string }) =>
    apiRequest<any>(`/work/projects/${id(projectId)}/milestones`, json("POST", body)),
  updateMilestone: (milestoneId: string, body: { status?: string; title?: string; dueDate?: string | null }) =>
    apiRequest<any>(`/work/milestones/${id(milestoneId)}`, json("PATCH", body)),

  addDependency: (taskId: string, dependsOnTaskId: string) =>
    apiRequest<unknown>(`/work/tasks/${id(taskId)}/dependencies`, json("POST", { dependsOnTaskId, kind: "blocks" })),
  removeDependency: (taskId: string, dependsOnTaskId: string) =>
    apiRequest<unknown>(`/work/tasks/${id(taskId)}/dependencies/${id(dependsOnTaskId)}`, json("DELETE")),

  comments: (taskId: string) => apiRequest<any[]>(`/work/tasks/${id(taskId)}/comments`),
  addComment: (taskId: string, body: string, parentCommentId?: string) =>
    apiRequest<any>(`/work/tasks/${id(taskId)}/comments`, json("POST", { body, ...(parentCommentId ? { parentCommentId } : {}) })),

  /** Owner/admin, idempotent: copies the old shared workspace copy (projects, tasks…) into the work tables. */
  importOld: () => apiRequest<unknown>("/work/import", json("POST")),
};

export type WorkResponse<T> = ApiResponse<T>;
