import { SocialChannel } from "../types/social";

export interface MetaChannelSpecification {
  channel: SocialChannel;
  productName: string;
  apiVersion: string;
  eligibleAccountRequirementEn: string;
  eligibleAccountRequirementAr: string;
  requiredPermissions: string[];
  appReviewNotesEn: string;
  appReviewNotesAr: string;
  messagingPolicyEn: string;
  messagingPolicyAr: string;
  officialDocsPath: string;
}

export interface MetaWebhookSecuritySpec {
  verificationChallengeParam: string;
  verificationTokenEnvVar: string;
  signatureHeader: "X-Hub-Signature-256";
  signatureAlgorithm: "HMAC-SHA256";
  appSecretEnvVar: string;
  idempotencyKeyPath: string;
  retryBackoffSeconds: number[];
  notesEn: string;
  notesAr: string;
}

export interface BackendModuleContract {
  moduleName: string;
  nestControllerPrefix: string;
  postgresTables: string[];
  keyEndpoints: Array<{
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string;
    rbacPermission: string;
    summaryEn: string;
  }>;
}

/**
 * Verified architectural contract aligned with official Meta Developers documentation:
 * https://developers.facebook.com/docs/
 */
export const META_CHANNEL_SPECS: Record<SocialChannel, MetaChannelSpecification> = {
  whatsapp: {
    channel: "whatsapp",
    productName: "WhatsApp Business Cloud API",
    apiVersion: "v21.0",
    eligibleAccountRequirementEn:
      "Requires a verified Meta Business Portfolio, a registered WABA (WhatsApp Business Account), and a verified Phone Number ID.",
    eligibleAccountRequirementAr:
      "يتطلب حساب Meta Business موثقاً وحساب WABA مسجلاً ومعرف رقم هاتف معتمداً.",
    requiredPermissions: [
      "whatsapp_business_messaging",
      "whatsapp_business_management",
      "business_management",
    ],
    appReviewNotesEn:
      "Production requires Meta Business Verification + App Review approval for Advanced Access on whatsapp_business_messaging.",
    appReviewNotesAr:
      "يتطلب الإنتاج توثيق الأعمال من Meta ومراجعة التطبيق للحصول على صلاحية Advanced Access.",
    messagingPolicyEn:
      "Free-form messages are only permitted within an active 24-hour customer service window opened by an inbound user message. Outside the 24h window, only Meta-approved UTILITY/AUTHENTICATION/MARKETING message templates with explicit customer opt-in may be sent.",
    messagingPolicyAr:
      "الرسائل الحرة مسموحة فقط داخل نافذة خدمة العملاء (24 ساعة) بعد رسالة العميل. خارج النافذة يُسمح فقط بقوالب Meta المعتمدة مع وجود موافقة مسبقة.",
    officialDocsPath: "https://developers.facebook.com/docs/whatsapp/cloud-api",
  },
  messenger: {
    channel: "messenger",
    productName: "Messenger Platform for Facebook Pages",
    apiVersion: "v21.0",
    eligibleAccountRequirementEn:
      "Requires a Facebook Business Page linked with a Page Access Token issued via Facebook Login for Business / System User.",
    eligibleAccountRequirementAr:
      "يتطلب صفحة أعمال فيسبوك مرتبطة برمز وصول الصفحة عبر نظام المستخدم الموثق.",
    requiredPermissions: ["pages_messaging", "pages_manage_metadata", "pages_read_engagement"],
    appReviewNotesEn:
      "Uses standard 24-hour messaging window rules and supported Message Tags only where eligible; legacy One-Time Notification (OTN) & deprecated recurring promotional blast workarounds are excluded.",
    appReviewNotesAr:
      "يلتزم بسياسة الـ 24 ساعة القياسية؛ تم استبعاد الميزات المتوقفة أو غير المدعومة في واجهات Messenger الحديثة.",
    messagingPolicyEn:
      "Standard replies permitted within 24 hours of the last user interaction; tagged follow-ups restricted strictly to eligible post-purchase or account updates.",
    messagingPolicyAr:
      "الردود القياسية مسموحة خلال 24 ساعة من آخر رسالة للعميل؛ المتابعات خارج النافذة مقيدة بوسوم التحديثات المؤهلة فقط.",
    officialDocsPath: "https://developers.facebook.com/docs/messenger-platform",
  },
  instagram: {
    channel: "instagram",
    productName: "Instagram Messaging & Content Publishing API",
    apiVersion: "v21.0",
    eligibleAccountRequirementEn:
      "Eligible for Instagram Professional accounts (Business or Creator linked to a Facebook Page). Personal Instagram accounts cannot access Messaging or Content Publishing APIs.",
    eligibleAccountRequirementAr:
      "مقتصر على حسابات Instagram Professional (أعمال أو صانع محتوى مرتبط بصفحة فيسبوك). الحسابات الشخصية غير مدعومة.",
    requiredPermissions: [
      "instagram_basic",
      "instagram_manage_messages",
      "instagram_content_publish",
    ],
    appReviewNotesEn:
      "Requires connected Professional IG account consent, App Review for instagram_manage_messages & instagram_content_publish, and two-step media container publishing.",
    appReviewNotesAr:
      "يتطلب موافقة حساب إنستغرام احترافي ومراجعة التطبيق للنشر والرسائل عبر حاوية الوسائط الثنائية.",
    messagingPolicyEn:
      "DM replies follow Instagram's 24-hour messaging window (or 7-day Human Agent tag window where approved). Media publishing requires container creation followed by publish confirmation.",
    messagingPolicyAr:
      "ردود الرسائل الخاصة تتبع نافذة الـ 24 ساعة على إنستغرام، ونشر المحتوى يتم عبر خطوتين (إنشاء حاوية الوسائط ثم النشر).",
    officialDocsPath: "https://developers.facebook.com/docs/instagram-platform",
  },
};

export const META_WEBHOOK_SPEC: MetaWebhookSecuritySpec = {
  verificationChallengeParam: "hub.challenge",
  verificationTokenEnvVar: "META_WEBHOOK_VERIFY_TOKEN",
  signatureHeader: "X-Hub-Signature-256",
  signatureAlgorithm: "HMAC-SHA256",
  appSecretEnvVar: "META_APP_SECRET",
  idempotencyKeyPath: "entry[].changes[].value.messages[].id | entry[].messaging[].message.mid",
  retryBackoffSeconds: [5, 30, 120, 600],
  notesEn:
    "Incoming webhooks MUST verify X-Hub-Signature-256 against the raw request body using META_APP_SECRET on the NestJS backend, return HTTP 200 quickly, enqueue idempotently by message ID, and handle Meta token expiration/refresh securely server-side.",
  notesAr:
    "يجب على خادم NestJS التحقق من توقيع X-Hub-Signature-256 باستخدام META_APP_SECRET ومطابقة رمز التحدي، مع منع تكرار الرسائل عبر معرف الرسالة وتدوير التوكن على الخادم فقط.",
};

/**
 * Checks whether a WhatsApp 24-hour customer service window is currently active.
 * Returns true if window timestamp is still strictly >= reference ISO date/timestamp.
 */
export function isWhatsAppFreeformWindowOpen(
  whatsappWindowOpenUntil: string | undefined,
  referenceDateOrISO: string
): boolean {
  if (!whatsappWindowOpenUntil) return false;
  const windowMs = Date.parse(whatsappWindowOpenUntil);
  // If reference is YYYY-MM-DD (DEMO_TODAY), compare at noon UTC of that day so 2026-11-22 is clearly expired on 2026-11-23
  const refIso = referenceDateOrISO.length === 10 ? `${referenceDateOrISO}T12:00:00Z` : referenceDateOrISO;
  const refMs = Date.parse(refIso);
  if (Number.isNaN(windowMs) || Number.isNaN(refMs)) return false;
  return windowMs >= refMs;
}

/**
 * NestJS + PostgreSQL Backend Integration Contract mapping Raqimo Workspace OS modules
 * to production REST endpoints, RBAC guards, and relational tables.
 */
export const NESTJS_POSTGRES_CONTRACT: BackendModuleContract[] = [
  {
    moduleName: "CRM & Social Inbox",
    nestControllerPrefix: "/api/v1/crm & /api/v1/social",
    postgresTables: [
      "leads",
      "contacts",
      "companies",
      "deals",
      "crm_activities",
      "social_accounts",
      "conversations",
      "messages",
      "whatsapp_templates",
    ],
    keyEndpoints: [
      { method: "POST", path: "/api/v1/social/webhooks/meta", rbacPermission: "webhook_hmac_verified", summaryEn: "Verify Meta signature & ingest WhatsApp/IG/FB events idempotently" },
      { method: "POST", path: "/api/v1/social/conversations/:id/messages", rbacPermission: "social:create", summaryEn: "Enforce 24h window / template check & dispatch via Meta Graph API" },
      { method: "POST", path: "/api/v1/crm/leads/:id/convert", rbacPermission: "crm:edit", summaryEn: "Transactional conversion to Contact, Company, Deal, Project & Task" },
    ],
  },
  {
    moduleName: "Finance, Orders & Inventory",
    nestControllerPrefix: "/api/v1/finance & /api/v1/operations",
    postgresTables: [
      "catalog_items",
      "warehouses",
      "inventory_records",
      "stock_movements",
      "orders",
      "order_items",
      "deliveries",
      "invoices",
      "invoice_payments",
      "expenses",
    ],
    keyEndpoints: [
      { method: "POST", path: "/api/v1/orders", rbacPermission: "operations:create", summaryEn: "Create order, lock stock transactionally, and issue linked invoice & delivery" },
      { method: "POST", path: "/api/v1/invoices/:id/payments", rbacPermission: "finance:edit", summaryEn: "Record partial/full payment & sync linked order payment status" },
      { method: "GET", path: "/api/v1/reports/financial", rbacPermission: "finance:view", summaryEn: "Aggregate period revenue, cash collected, aging buckets & FX rates" },
    ],
  },
  {
    moduleName: "Team, HRMS, RBAC & Audit",
    nestControllerPrefix: "/api/v1/hr & /api/v1/audit",
    postgresTables: [
      "roles",
      "employees",
      "shift_templates",
      "shift_assignments",
      "attendance_records",
      "leave_requests",
      "audit_events",
    ],
    keyEndpoints: [
      { method: "POST", path: "/api/v1/hr/attendance/check-in", rbacPermission: "hr:create", summaryEn: "Validate GPS coordinates server-side against warehouse/office geofence" },
      { method: "PATCH", path: "/api/v1/hr/leave-requests/:id/review", rbacPermission: "hr:approve", summaryEn: "Approve/reject leave, deduct balance atomically, flag task conflicts" },
      { method: "GET", path: "/api/v1/audit-events", rbacPermission: "settings:view", summaryEn: "Immutable append-only audit log across HR, Finance, Social & AI" },
    ],
  },
  {
    moduleName: "Raqimo AI Agent Gateway",
    nestControllerPrefix: "/api/v1/ai",
    postgresTables: ["ai_providers", "ai_agents", "ai_action_proposals", "ai_execution_history"],
    keyEndpoints: [
      { method: "POST", path: "/api/v1/ai/chat", rbacPermission: "intelligence:view", summaryEn: "Retrieve authorized workspace context & route to OpenAI/Anthropic/Gemini server-side" },
      { method: "POST", path: "/api/v1/ai/proposals/:id/approve", rbacPermission: "intelligence:approve", summaryEn: "Validate human approval, RBAC & Level-4 guardrail before executing mutation" },
    ],
  },
];
