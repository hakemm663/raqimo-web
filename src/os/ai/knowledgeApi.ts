import { apiRequest, ApiResponse } from "../../lib/api";

/**
 * Business & AI knowledge, the AI salesperson and the owner's feed — the
 * autonomous-agent endpoints on the NestJS backend (raqimo-backend
 * businesses / social / payments / notifications / lifecycle modules).
 *
 * The server enforces every permission (and the autonomy level, read fresh
 * from the database at execution time); these types only describe payloads.
 * Row mappers accept camelCase or snake_case so the UI does not break on
 * either serializer.
 */

export type Autonomy = "suggest" | "approve" | "auto";
export type KnowledgeStatus = "idle" | "learning" | "ready" | "failed";

export interface BusinessProfile {
  websiteUrl: string;
  about: string;
  idealCustomer: string;
  /** Stored as [{key, question}]; the key is what the AI records the answer under. */
  qualifyingQuestions: Question[];
  aiAutonomy: Autonomy;
  knowledgeStatus: KnowledgeStatus;
  knowledgeUpdatedAt: string | null;
  knowledgeError: string | null;
}

export interface Question { key: string; question: string }

export interface KnowledgeItem {
  id: string;
  sourceUrl: string | null;
  kind: "page" | "product" | "faq" | "policy" | "manual" | string;
  title: string;
  content: string;
  createdAt: string | null;
}

export type SimRole = "lead" | "agent";
export interface SimTurn { role: SimRole; content: string }

export type QualStage = "new" | "qualifying" | "qualified" | "ready_to_buy" | "not_fit" | string;
export type Fit = "fit" | "not_fit" | "unknown";

export interface Qualification {
  answers: Record<string, unknown>;
  fit: Fit;
  fitScore: number | null;
  stage: QualStage | null;
  readyToBuy: boolean;
  recommendedOffer: string | null;
  nextAction: { type: string; questionKey?: string | null; reason?: string | null } | null;
  missingQuestions: string[];
  dealId: string | null;
  updatedAt: string | null;
}

export interface SimulateResult {
  reply: string;
  qualification: Qualification | null;
  actions: SimAction[];
  /** The AI thinks a person should answer. */
  handoff: boolean;
  handoffReason: string | null;
  /** Knowledge the reply was grounded in. */
  knowledgeUsed: { title: string; sourceUrl: string | null }[];
  /** false = the business has no saved profile yet, so the AI answers but does not qualify the lead. */
  salesMode: boolean | null;
}

export interface PaymentLink { url: string; testMode: boolean; invoiceId: string | null; kind?: string }

export interface AttentionItem {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  titleAr: string | null;
  bodyAr: string | null;
  count: number | null;
  severity: "info" | "warn" | "urgent";
  /** The money behind the card, when there is any. */
  amount: number | null;
  currency: string | null;
  href: string | null;
  createdAt: string | null;
}

export interface HistoryItem {
  id: string;
  type: string;
  title: string;
  titleAr: string | null;
  actor: string | null;
  href: string | null;
  createdAt: string | null;
}

/** An API failure that keeps the HTTP status, so a 404 (feature not on this server yet) can be told apart. */
export class ApiError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string) { super(message); }
}

async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new ApiError(r.error || "Something went wrong. Please try again.", r.status, r.code);
  return r.data as T;
}
const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

type Row = Record<string, unknown>;
const pick = (r: Row, ...keys: string[]): unknown => { for (const k of keys) if (r[k] !== undefined && r[k] !== null) return r[k]; return undefined; };
const s = (v: unknown): string => (typeof v === "string" ? v : "");
const sn = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const isRow = (v: unknown): v is Row => !!v && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : isRow(v) && Array.isArray(v.data) ? (v.data as unknown[]) : []);

const AUTONOMY: Autonomy[] = ["suggest", "approve", "auto"];
const STATUS: KnowledgeStatus[] = ["idle", "learning", "ready", "failed"];

const KEY_MAX = 40;
/** A stable snake_case answer key for a new question ("How many people?" → "q_how_many_people"). */
export function questionKey(text: string, taken: Set<string>): string {
  // Backend rule (profile.dto.ts): /^[a-z][a-z0-9_]{0,39}$/ — at most 40 characters, suffix included.
  const base = "q_" + (text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "custom");
  const fit = (suffix: string) => base.slice(0, KEY_MAX - suffix.length) + suffix;
  let k = fit(""), n = 2;
  while (taken.has(k)) k = fit(`_${n++}`);
  return k;
}

function questionsIn(v: unknown): Question[] {
  if (!Array.isArray(v)) return [];
  const taken = new Set<string>();
  const out: Question[] = [];
  for (const q of v) {
    const question = (typeof q === "string" ? q : isRow(q) ? s(q.question ?? q.text ?? q.label) : "").trim();
    if (!question) continue;
    const key = (isRow(q) && typeof q.key === "string" && q.key.trim()) || questionKey(question, taken);
    taken.add(key);
    out.push({ key, question });
  }
  return out;
}

export function profileIn(v: unknown): BusinessProfile {
  const r = isRow(v) ? (isRow(v.profile) ? v.profile : v) : {};
  const autonomy = s(pick(r, "aiAutonomy", "ai_autonomy")) as Autonomy;
  const status = s(pick(r, "knowledgeStatus", "knowledge_status")) as KnowledgeStatus;
  return {
    websiteUrl: s(pick(r, "websiteUrl", "website_url")),
    about: s(pick(r, "about")),
    idealCustomer: s(pick(r, "idealCustomer", "ideal_customer")),
    qualifyingQuestions: questionsIn(pick(r, "qualifyingQuestions", "qualifying_questions")),
    aiAutonomy: AUTONOMY.includes(autonomy) ? autonomy : "approve",
    knowledgeStatus: STATUS.includes(status) ? status : "idle",
    knowledgeUpdatedAt: sn(pick(r, "knowledgeUpdatedAt", "knowledge_updated_at")),
    knowledgeError: sn(pick(r, "knowledgeError", "knowledge_error")),
  };
}

export function knowledgeIn(v: unknown): KnowledgeItem[] {
  return list(v).filter(isRow).map((r, i) => ({
    id: s(pick(r, "id")) || `k-${i}`,
    sourceUrl: sn(pick(r, "sourceUrl", "source_url")),
    kind: s(pick(r, "kind")) || "page",
    title: s(pick(r, "title")) || s(pick(r, "sourceUrl", "source_url")),
    content: s(pick(r, "content", "snippet", "excerpt")),
    createdAt: sn(pick(r, "createdAt", "created_at")),
  }));
}

export function qualificationIn(v: unknown): Qualification | null {
  if (!isRow(v)) return null;
  // GET /crm/leads/:id/qualification answers {available, qualification: null} for a lead with none yet.
  if ("qualification" in v && !isRow(v.qualification)) return null;
  if (v.available === false) return null;
  const r = isRow(v.qualification) ? v.qualification : v;
  const stage = sn(pick(r, "stage"));
  const fit = s(pick(r, "fit"));
  const na = pick(r, "nextAction", "next_action");
  const answers = pick(r, "answers");
  return {
    answers: isRow(answers) ? answers : {},
    fit: fit === "fit" || fit === "not_fit" ? fit : "unknown",
    fitScore: num(pick(r, "fitScore", "fit_score")),
    stage,
    readyToBuy: pick(r, "readyToBuy", "ready_to_buy") === true || stage === "ready_to_buy",
    recommendedOffer: sn(pick(r, "recommendedOffer", "recommended_offer")),
    nextAction: isRow(na) ? { type: s(na.type) || "none", questionKey: sn(pick(na, "questionKey", "question_key")), reason: sn(na.reason) } : null,
    missingQuestions: (Array.isArray(pick(r, "missingQuestions", "missing_questions")) ? (pick(r, "missingQuestions", "missing_questions") as unknown[]) : []).filter((x): x is string => typeof x === "string"),
    dealId: sn(pick(r, "dealId", "deal_id")),
    updatedAt: sn(pick(r, "updatedAt", "updated_at")),
  };
}

/** SimulateLeadDto.history takes at most 20 earlier turns: keep the latest ones so long chats keep working. */
export const SIM_HISTORY_MAX = 20;
export const simHistory = (turns: { role: "lead" | "agent"; content: string }[]): SimTurn[] =>
  turns.slice(-SIM_HISTORY_MAX).map(({ role, content }) => ({ role, content }));

export type SimAction = { tool: string; summary: string; autonomy: Autonomy | null };

/** What the live inbox would run next: `wouldRun` [{tool, args, autonomy, channelAuto, executed}] (older: actions/proposals). */
export function simulatedActions(r: Record<string, unknown>): SimAction[] {
  const src = Array.isArray(r.wouldRun) ? r.wouldRun : Array.isArray(r.would_run) ? r.would_run : list(pick(r, "actions", "proposals"));
  return src.filter(isRow).map((a) => {
    const args = isRow(a.args) ? a.args : isRow(a.arguments) ? a.arguments : {};
    const au = s(a.autonomy) as Autonomy;
    return { tool: s(a.tool), summary: s(a.summary) || argsSummary(args), autonomy: AUTONOMY.includes(au) ? au : null };
  }).filter((a) => a.tool);
}
/** A short, plain hint from a planned action's arguments (model/lead text, shown as plain text only). */
function argsSummary(a: Record<string, unknown>): string {
  for (const k of ["plan", "requested", "title", "message", "caption", "scenario", "question", "stage"]) {
    const v = a[k];
    if (typeof v === "string" && v.trim()) return v.trim().replace(/\s+/g, " ").slice(0, 120);
  }
  return "";
}

/** A6's route keys (attention + history) → in-app paths. */
const ROUTE_PATH: Record<string, string> = {
  tasks: "/app/tasks-my", projects: "/app/tasks-projects", crm: "/app/crm-deals", deals: "/app/crm-deals", leads: "/app/crm-leads",
  invoices: "/app/invoices", followups: "/app/crm-followups", attendance: "/app/hr-approvals", leave: "/app/hr-approvals",
  orders: "/app/ops-orders", products: "/app/products", inbox: "/app/social-inbox", social: "/app/social-publishing", team: "/app/hr-employees", ai: "/app/ai",
};
export function routeHref(route: unknown, _params?: unknown, _entityId?: unknown): string | null {
  if (typeof route !== "string" || !route) return null;
  if (route.startsWith("/app")) return route;
  return ROUTE_PATH[route] ?? (/^[a-z0-9-]+$/.test(route) ? `/app/${route}` : null);
}

const SEVERITY = ["info", "warn", "urgent"] as const;
function attentionIn(v: unknown): AttentionItem[] {
  return list(v).filter(isRow).map((r, i) => {
    const sev = s(pick(r, "severity"));
    return {
      id: s(pick(r, "id")) || `a-${i}`,
      kind: s(pick(r, "kind", "type")),
      title: s(pick(r, "title")),
      body: sn(pick(r, "body", "description")),
      titleAr: sn(pick(r, "titleAr", "title_ar")),
      bodyAr: sn(pick(r, "bodyAr", "body_ar")),
      count: num(pick(r, "count")),
      amount: num(pick(r, "amount")),
      currency: sn(pick(r, "currency")),
      severity: (SEVERITY as readonly string[]).includes(sev) ? (sev as AttentionItem["severity"]) : "info",
      href: sn(pick(r, "href", "link")) ?? routeHref(pick(r, "route"), pick(r, "params"), pick(r, "entityId", "entity_id")),
      createdAt: sn(pick(r, "createdAt", "created_at")),
    };
  }).filter((a) => a.title);
}
function historyIn(v: unknown): HistoryItem[] {
  return list(v).filter(isRow).map((r, i) => ({
    id: s(pick(r, "id")) || `h-${i}`,
    type: s(pick(r, "type", "kind", "event_type")),
    title: s(pick(r, "title", "summary")),
    titleAr: sn(pick(r, "titleAr", "title_ar")),
    actor: sn(pick(r, "actor", "actor_name")),
    href: sn(pick(r, "href", "link")) ?? routeHref(pick(r, "route"), pick(r, "params"), pick(r, "entityId", "entity_id")),
    createdAt: sn(pick(r, "createdAt", "created_at")),
  })).filter((h) => h.title);
}

export const knowledgeApi = {
  /** "missing" = not on this server yet (404), or its database update is not applied (`available: false` / 503). */
  profile: (): Promise<BusinessProfile | "missing"> =>
    ok(apiRequest<unknown>("/businesses/profile")).then(
      (v) => (isRow(v) && v.available === false ? "missing" as const : profileIn(v)),
      (e) => { if (isMissing(e) || isUnavailable(e)) return "missing" as const; throw e; }),
  saveProfile: (b: Partial<Pick<BusinessProfile, "websiteUrl" | "about" | "idealCustomer" | "qualifyingQuestions" | "aiAutonomy">>) =>
    ok(apiRequest<unknown>("/businesses/profile", send("PUT", b))).then(profileIn),
  learn: (url: string) => ok(apiRequest<{ status?: string }>("/businesses/knowledge/learn", send("POST", { url }))),
  knowledge: () => ok(apiRequest<unknown>("/businesses/knowledge")).then(knowledgeIn, (e) => { if (isMissing(e)) return [] as KnowledgeItem[]; throw e; }),
  /** Dry run of the AI salesperson. The backend never sends anything to a real person from here. */
  simulateLead: (b: { message: string; history: SimTurn[]; channel?: "whatsapp" | "messenger" | "instagram" }) =>
    ok(apiRequest<unknown>("/ai/simulate-lead", send("POST", b))).then((v): SimulateResult => {
      const r = isRow(v) ? v : {};
      const actions = simulatedActions(r);
      const used = list(pick(r, "knowledgeUsed", "knowledge_used")).filter(isRow).map((k) => ({ title: s(k.title), sourceUrl: sn(pick(k, "sourceUrl", "source_url")) })).filter((k) => k.title);
      return {
        reply: s(pick(r, "reply", "text", "answer")), qualification: qualificationIn(pick(r, "qualification")), actions,
        handoff: pick(r, "handoff") === true, handoffReason: sn(pick(r, "handoffReason", "handoff_reason")), knowledgeUsed: used,
        salesMode: typeof pick(r, "salesMode", "sales_mode") === "boolean" ? (pick(r, "salesMode", "sales_mode") as boolean) : null,
      };
    }),
  leadQualification: (customerId: string) =>
    ok(apiRequest<unknown>(`/crm/leads/${encodeURIComponent(customerId)}/qualification`)).then(qualificationIn),
  /** Paymob TEST-mode link for an invoice (amount and customer come from the invoice on the server). */
  paymentLink: (b: { invoiceId: string }) => ok(apiRequest<PaymentLink>("/payments/links", send("POST", b))),
  attention: () => ok(apiRequest<unknown>("/notifications/attention")).then(attentionIn),
  history: (limit = 30) => ok(apiRequest<unknown>(`/lifecycle/history?limit=${limit}`)).then(historyIn),
};

/** "Not on this server yet": hide the card instead of showing an error. */
export const isMissing = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 405);
/** Signed in, but this role may not read it (403). */
export const isForbidden = (e: unknown) => e instanceof ApiError && e.status === 403;
/** The feature exists but its database update has not been applied yet (503 feature_unavailable). */
export const isUnavailable = (e: unknown) => e instanceof ApiError && (e.status === 503 || e.code === "feature_unavailable");

/** The backend's crawl messages (business-profile.service.ts), in Arabic. */
const CRAWL_AR: [RegExp, string][] = [
  [/not a valid web address/i, "هذا ليس عنوان موقع صحيحًا."],
  [/only https/i, "يمكن تعلّم المواقع التي تبدأ بـ https:// فقط."],
  [/username or password/i, "لا يُسمح بعناوين تحتوي على اسم مستخدم أو كلمة مرور."],
  [/standard https port/i, "يمكن تعلّم المواقع على منفذ https العادي فقط."],
  [/redirected to a different site/i, "الموقع حوّل إلى موقع آخر؛ نتعلّم نفس الموقع فقط."],
  [/readable text/i, "لم نجد نصًا يمكن قراءته على هذا الموقع."],
  [/could not read that website/i, "تعذّرت قراءة هذا الموقع. تأكد أن العنوان عام وحاول مرة أخرى."],
  [/add your website address first/i, "أضف عنوان موقعك أولًا."],
];
/** A failed crawl's reason (stored knowledge_error), shown in the person's language. */
export function crawlErrorText(msg: string | null | undefined, isAr: boolean): string {
  const m = (msg ?? "").trim();
  const generic = isAr ? "تعذّرت قراءة هذا الموقع. تأكد أن العنوان صحيح وعام ثم حاول مرة أخرى." : "We could not read that website. Check the address is correct and public, then try again.";
  if (!m) return generic;
  if (!isAr) return m;
  return CRAWL_AR.find(([re]) => re.test(m))?.[1] ?? generic;
}
export type LearnFailure = { message: string; alreadyLearning: boolean };
/** Why "Learn my website" could not start — a clear sentence, never a raw HTTP error. */
export function learnErrorMessage(e: unknown, isAr: boolean): LearnFailure {
  const t = (en: string, ar: string) => ({ message: isAr ? ar : en, alreadyLearning: false });
  const status = e instanceof ApiError ? e.status : undefined;
  const code = e instanceof ApiError ? e.code ?? "" : "";
  const msg = e instanceof Error ? e.message : "";
  if (status === 409 || code === "learning_in_progress" || /already learning/i.test(msg))
    return { message: isAr ? "رقيمو يقرأ موقعك بالفعل. يستغرق ذلك دقيقتين على الأكثر." : "Raqimo is already reading your website. This takes up to two minutes.", alreadyLearning: true };
  if (status === 503 || code === "feature_unavailable")
    return t("Reading websites is not switched on yet — the server is waiting for a database update. Try again after it is applied.", "قراءة المواقع غير مفعّلة بعد — الخادم ينتظر تحديث قاعدة البيانات. حاول بعد تطبيقه.");
  if (status === 403) return t("Only the business owner or an admin can teach Raqimo AI the website.", "يمكن لمالك النشاط أو المسؤول فقط تعليم رقيمو الموقع.");
  if (status === 429) return t("Too many tries in a short time. Wait a minute and try again.", "محاولات كثيرة في وقت قصير. انتظر دقيقة وحاول مرة أخرى.");
  if (status === 400 || code === "url_not_allowed") return { message: crawlErrorText(msg, isAr), alreadyLearning: false };
  return t("Could not start reading the website. Check your connection and try again.", "تعذّر بدء قراءة الموقع. تحقق من الاتصال وحاول مرة أخرى.");
}

/** Plain-language names for the qualification answer keys (raqimo-backend docs/autonomous-agent/SPEC.md). */
export const ANSWER_LABEL: Record<string, [string, string]> = {
  business_type: ["Business type", "نوع النشاط"],
  business_name: ["Business name", "اسم النشاط"],
  city: ["City", "المدينة"],
  team_size: ["Team size", "حجم الفريق"],
  branches: ["Branches", "الفروع"],
  main_needs: ["Needs", "الاحتياجات"],
  channels: ["Channels", "القنوات"],
  monthly_invoices: ["Invoices / month", "فواتير شهريًا"],
  current_tool: ["Uses today", "يستخدم حاليًا"],
  budget_monthly_egp: ["Budget / month (EGP)", "الميزانية شهريًا (ج.م)"],
  timeline: ["Timeline", "التوقيت"],
  decision_maker: ["Decision maker", "صاحب القرار"],
  contact_phone: ["Phone", "الهاتف"],
  contact_email: ["E-mail", "البريد"],
  wants_social_setup: ["Wants social setup", "يريد تجهيز السوشيال"],
  plan_choice: ["Plan they chose", "الباقة التي اختارها"],
  contact: ["Contact details", "بيانات التواصل"],
};
/** The fixed words the AI saves (playbook.py), for people who read Arabic. Free text stays as the customer wrote it. */
const VALUE_AR: Record<string, string> = {
  whatsapp: "واتساب", messenger: "ماسنجر", facebook: "فيسبوك", instagram: "إنستجرام", tiktok: "تيك توك", phone: "الهاتف", website: "الموقع",
  now: "الآن", this_month: "هذا الشهر", this_quarter: "خلال ٣ شهور", later: "لاحقًا", exploring: "يستكشف",
  starter: "المبتدئ", pro: "برو", business: "أعمال",
  restaurant: "مطعم أو كافيه", retail: "متجر تجزئة", pharmacy: "صيدلية", furniture: "أثاث", ecommerce: "متجر إلكتروني", agency: "وكالة", services: "شركة خدمات", freelancer: "فريلانسر", other: "نشاط آخر",
  social_inbox: "الرد على الرسائل", pos: "كاشير", inventory: "مخزون", invoicing: "فواتير", invoices: "فواتير", stock: "مخزون", team_hr: "موظفين وحضور", excel: "إكسل", paper: "دفتر", other_app: "برنامج آخر", none: "لا شيء", accounting: "حسابات", expenses: "مصروفات", crm: "عملاء وصفقات", projects: "مشاريع", hr: "موظفين", team: "فريق", deliveries: "توصيل", delivery: "توصيل", orders: "طلبات", reports: "تقارير", ai: "ذكاء اصطناعي", marketing: "تسويق",
};
const word = (x: unknown, isAr: boolean) => (isAr && VALUE_AR[String(x).toLowerCase()]) || String(x).replace(/_/g, " ");
export const answerLabel = (k: string, isAr: boolean) => (ANSWER_LABEL[k] ? ANSWER_LABEL[k][isAr ? 1 : 0] : k.replace(/_/g, " "));
export const answerValue = (v: unknown, isAr: boolean): string => {
  if (v === true) return isAr ? "نعم" : "Yes";
  if (v === false) return isAr ? "لا" : "No";
  if (Array.isArray(v)) return v.map((x) => word(x, isAr)).join(isAr ? "، " : ", ");
  if (v === null || v === undefined || v === "") return "—";
  return typeof v === "object" ? JSON.stringify(v) : word(v, isAr);
};

export const STAGE_LABEL: Record<string, [string, string]> = {
  new: ["New", "جديد"],
  qualifying: ["Asking questions", "يجمع المعلومات"],
  qualified: ["Qualified", "مؤهّل"],
  ready_to_buy: ["Ready to buy", "جاهز للشراء"],
  not_fit: ["Not a fit", "غير مناسب"],
  proposal: ["Offer sent", "تم إرسال العرض"],
  negotiation: ["Negotiating", "تفاوض"],
  won: ["Won", "تم الفوز"],
  lost: ["Lost", "خسارة"],
};
export const stageLabel = (st: string | null | undefined, isAr: boolean) => (st ? (STAGE_LABEL[st]?.[isAr ? 1 : 0] ?? st.replace(/_/g, " ")) : "—");

export const NEXT_ACTION_LABEL: Record<string, [string, string]> = {
  ask_question: ["Ask the next question", "اسأل السؤال التالي"],
  send_payment_link: ["Send the payment link", "أرسل رابط الدفع"],
  create_deal: ["Open a deal", "افتح صفقة"],
  handoff: ["A person should reply", "يحتاج ردًا من شخص"],
  send_trial_link: ["Send the free trial link", "أرسل رابط التجربة المجانية"],
  offer_discount: ["Offer the pre-approved discount", "اعرض الخصم المعتمد"],
  request_discount_approval: ["Ask you to approve a discount", "اطلب موافقتك على خصم"],
  none: ["Nothing right now", "لا شيء الآن"],
};
export const nextActionLabel = (type: string, isAr: boolean) => NEXT_ACTION_LABEL[type]?.[isAr ? 1 : 0] ?? type.replace(/_/g, " ");
