import { apiRequest, type ApiResponse } from "../../lib/api";

/**
 * Onboarding checklists (`task_templates`) on the backend's work module:
 * GET/POST /work/task-templates, PATCH/DELETE /work/task-templates/:id,
 * POST /work/task-templates/seed-defaults. Members can read; only the owner or
 * an admin can write (the backend checks the role; the page hides the buttons).
 */
export const TEMPLATE_TRIGGERS = ["deal_won", "invoice_paid", "manual"] as const;
export type TemplateTrigger = (typeof TEMPLATE_TRIGGERS)[number];
export const TEMPLATE_PRIORITIES = ["none", "low", "medium", "high", "urgent"] as const;
export type TemplatePriority = (typeof TEMPLATE_PRIORITIES)[number];
export const TEMPLATE_ROLES = ["admin", "accountant", "sales", "courier", "staff", "cashier", "viewer", "owner"] as const;

/** One step, as stored (snake_case jsonb). */
export interface TemplateItemRow {
  title: string; role: string | null; job_title: string | null; condition: string | null;
  due_days: number; priority: TemplatePriority; description: string | null; estimate_minutes: number | null;
}
export interface TaskTemplate {
  id: string; name: string; trigger: TemplateTrigger; business_type: string | null; items: TemplateItemRow[]; active: boolean;
  created_at?: string; updated_at?: string;
}

/** The form's shape (camelCase, as the DTOs take it). */
export interface StepForm { title: string; role: string; jobTitle: string; condition: string; dueDays: string; priority: TemplatePriority; description: string }
export interface TemplateForm { name: string; trigger: TemplateTrigger; active: boolean; items: StepForm[] }

export const LIMITS = { name: 120, title: 200, jobTitle: 80, condition: 60, description: 2000, steps: 30, dueDays: 365 } as const;
const CONDITION_RE = /^[a-z0-9_]+$/;

export const emptyStep = (): StepForm => ({ title: "", role: "", jobTitle: "", condition: "", dueDays: "0", priority: "medium", description: "" });
export const emptyTemplate = (): TemplateForm => ({ name: "", trigger: "deal_won", active: true, items: [emptyStep()] });

export function templateRows(d: unknown): TaskTemplate[] {
  const arr = Array.isArray(d) ? d : Array.isArray((d as any)?.data) ? (d as any).data : [];
  return (arr as any[]).filter((r) => r && typeof r.id === "string" && typeof r.name === "string").map((r) => ({
    ...r,
    trigger: (TEMPLATE_TRIGGERS as readonly string[]).includes(r.trigger) ? r.trigger : "manual",
    items: Array.isArray(r.items) ? r.items : [],
    active: r.active !== false,
  }));
}

export function formFrom(t: TaskTemplate): TemplateForm {
  return {
    name: t.name, trigger: t.trigger, active: t.active,
    items: (t.items.length ? t.items : [null]).map((x) => x ? {
      title: x.title ?? "", role: x.role ?? "", jobTitle: x.job_title ?? "", condition: x.condition ?? "",
      dueDays: String(Number.isInteger(x.due_days) ? x.due_days : 0),
      priority: (TEMPLATE_PRIORITIES as readonly string[]).includes(x.priority) ? x.priority : "medium",
      description: x.description ?? "",
    } : emptyStep()),
  };
}

/** What is wrong with the form, as an English/Arabic pair, or null. Mirrors the backend DTO limits. */
export function templateProblem(f: TemplateForm): [string, string] | null {
  const name = f.name.trim();
  if (!name) return ["Give the checklist a name.", "اكتب اسمًا لقائمة المهام."];
  if (name.length > LIMITS.name) return [`Keep the name under ${LIMITS.name} letters.`, `الاسم أطول من ${LIMITS.name} حرفًا.`];
  if (!f.items.length) return ["Add at least one step.", "أضف خطوة واحدة على الأقل."];
  if (f.items.length > LIMITS.steps) return [`A checklist can have up to ${LIMITS.steps} steps.`, `الحد الأقصى ${LIMITS.steps} خطوة.`];
  for (let i = 0; i < f.items.length; i++) {
    const s = f.items[i]; const n = i + 1;
    if (!s.title.trim()) return [`Step ${n} needs a title.`, `الخطوة ${n} تحتاج عنوانًا.`];
    if (s.title.trim().length > LIMITS.title) return [`Step ${n}: the title is too long.`, `الخطوة ${n}: العنوان طويل جدًا.`];
    const d = Number(s.dueDays);
    if (s.dueDays.trim() === "" || !Number.isInteger(d) || d < 0 || d > LIMITS.dueDays) return [`Step ${n}: due in 0 to ${LIMITS.dueDays} days.`, `الخطوة ${n}: الاستحقاق من 0 إلى ${LIMITS.dueDays} يومًا.`];
    if (s.jobTitle.trim().length > LIMITS.jobTitle) return [`Step ${n}: the job title is too long.`, `الخطوة ${n}: المسمى الوظيفي طويل جدًا.`];
    const c = s.condition.trim();
    if (c && (c.length > LIMITS.condition || !CONDITION_RE.test(c))) return [`Step ${n}: the condition uses lower-case letters, numbers and _ only.`, `الخطوة ${n}: الشرط بحروف إنجليزية صغيرة وأرقام و _ فقط.`];
    if (s.description.length > LIMITS.description) return [`Step ${n}: the description is too long.`, `الخطوة ${n}: الوصف طويل جدًا.`];
    if (s.role && !(TEMPLATE_ROLES as readonly string[]).includes(s.role)) return [`Step ${n}: pick a role from the list.`, `الخطوة ${n}: اختر دورًا من القائمة.`];
  }
  return null;
}

/** The body for POST/PATCH (CreateTaskTemplateDto). Empty optional fields are sent as null, never as "". */
export function templatePayload(f: TemplateForm) {
  return {
    name: f.name.trim(), trigger: f.trigger, active: f.active,
    items: f.items.map((s) => ({
      title: s.title.trim(),
      role: s.role || null,
      jobTitle: s.jobTitle.trim() || null,
      condition: s.condition.trim() || null,
      dueDays: Number(s.dueDays),
      priority: s.priority,
      description: s.description.trim() || null,
    })),
  };
}

async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) {
    const e = new Error(r.error || "Something went wrong. Please try again.") as Error & { status?: number };
    e.status = r.status;
    throw e;
  }
  return r.data as T;
}
const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const enc = encodeURIComponent;

export const templatesApi = {
  list: async () => templateRows(await ok(apiRequest<unknown>("/work/task-templates"))),
  create: (f: TemplateForm) => ok(apiRequest<TaskTemplate>("/work/task-templates", json("POST", templatePayload(f)))),
  update: (id: string, f: TemplateForm) => ok(apiRequest<TaskTemplate>(`/work/task-templates/${enc(id)}`, json("PATCH", templatePayload(f)))),
  setActive: (id: string, active: boolean) => ok(apiRequest<TaskTemplate>(`/work/task-templates/${enc(id)}`, json("PATCH", { active }))),
  remove: (id: string) => ok(apiRequest<{ id: string; deleted: true }>(`/work/task-templates/${enc(id)}`, json("DELETE"))),
  seedDefaults: () => ok(apiRequest<{ created: number; preset?: string | null }>("/work/task-templates/seed-defaults", json("POST"))),
};

export const TRIGGER_LABEL: Record<TemplateTrigger, [string, string]> = {
  deal_won: ["When a deal is won", "عند الفوز بصفقة"],
  invoice_paid: ["When an invoice is paid", "عند دفع فاتورة"],
  manual: ["Only when started by hand", "يدويًا فقط"],
};
export const PRIORITY_LABEL: Record<TemplatePriority, [string, string]> = {
  none: ["No priority", "بدون"], low: ["Low", "منخفضة"], medium: ["Medium", "متوسطة"], high: ["High", "عالية"], urgent: ["Urgent", "عاجلة"],
};

// ── WhatsApp reminder template (G13) ────────────────────────────────────────

/** Meta template names: lower-case letters, numbers and _ (the backend DTO's rule). */
export const WA_TEMPLATE_RE = /^[a-z0-9_]{1,200}$/;
export const validTemplateName = (v: string | null | undefined) => !!v && WA_TEMPLATE_RE.test(v);
/** The reminder fills 5 variables: name, invoice, amount, due date, link. */
export const REMINDER_PARAMS = 5;

export interface ApprovedTemplate { name: string; language: string; category: string; params: number }

/**
 * Approved templates for one WhatsApp number, if the backend can list them. The
 * backend lists a WABA's templates through any chat on that number, so with no
 * chat yet (or on an error) this returns null and the page falls back to typing.
 */
export async function approvedTemplatesFor(
  channelId: string,
  api: { conversations: (q: { platform: "whatsapp" }) => Promise<{ data: { id: string; channel_id: string }[] }>; templates: (id: string) => Promise<ApprovedTemplate[]> },
): Promise<ApprovedTemplate[] | null> {
  try {
    const { data } = await api.conversations({ platform: "whatsapp" });
    const conv = data.find((c) => c.channel_id === channelId);
    if (!conv) return null;
    const list = await api.templates(conv.id);
    if (!Array.isArray(list) || !list.length) return null;
    // Utility templates with the reminder's 5 variables first; the rest after.
    const fit = (x: ApprovedTemplate) => (x.params === REMINDER_PARAMS ? 0 : 2) + (x.category === "utility" ? 0 : 1);
    return list.filter((x) => x && validTemplateName(x.name)).sort((a, b) => fit(a) - fit(b) || a.name.localeCompare(b.name));
  } catch { return null; }
}
