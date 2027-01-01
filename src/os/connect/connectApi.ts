/** Apps connected to Raqimo, the business's own AI accounts, and linked stores. Contract: raqimo-backend `docs/connect.md`. */
import { apiRequest, type ApiResponse } from "../../lib/api";

export type ConnectApp = "claude" | "chatgpt" | "cursor" | "vscode" | "api" | "other";
export type Scope = "read" | "write";
/** What a connection holds. Customer chats and comments are a permission of their own, for apps only. */
export type Held = Scope | "chats";
export interface ConnectInfo { mcpUrl: string; apiUrl: string; docsUrl: string; tools: { name: string; title: string; write: boolean }[] }
export interface Connection {
  id: string; userId: string; kind: "app" | "key"; app: ConnectApp; name: string; scopes: Held[]; hint: string | null;
  calls: number; createdAt: string; lastUsedAt: string | null; expiresAt: string | null;
}
export interface ConnectionCall { tool: string; write: boolean; ok: boolean; ms: number | null; at: string }
export interface ConnectRequest { name: string; app: ConnectApp; verified: boolean; returnsTo: string; scopes: Scope[]; /** The app also asks for customer chats and comments. */ chats?: boolean; problem: string | null }

export type AiProvider = "anthropic" | "openai";
export interface LinkedModel { id: string; name: string; family: string; inPerM: number; outPerM: number }
export interface AiAccount {
  provider: AiProvider; models: LinkedModel[]; status: "active" | "error"; lastError: string | null; workModel: string | null; teamUse: boolean;
  /** Owner and admins only. */
  hint?: string; monthlyLimitUsd?: number | null; linkedAt?: string; spentUsd?: number;
}
export interface AiAccounts { canManage: boolean; accounts: AiAccount[] }

export interface StoreResult { products?: number; customers?: number; orders?: number; updated?: number; skipped?: number; closed?: string[]; more?: boolean; url?: string; at?: string; [k: string]: unknown }
export interface StoreAccount { provider: "shopify" | "google"; label: string; status: string; lastError: string | null; shop: string | null; more: boolean; lastSyncAt: string | null; lastResult: StoreResult | null; linkedAt: string }

/** What the server said, with the code the page translates. */
export class ConnectError extends Error {
  constructor(message: string, readonly code?: string) { super(message); this.name = "ConnectError"; }
}
async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new ConnectError(r.error || "Something went wrong. Please try again.", r.code);
  return r.data as T;
}
const body = (method: string, data?: unknown, headers?: Record<string, string>): RequestInit => ({ method, headers, body: data === undefined ? undefined : JSON.stringify(data) });

export const connectApi = {
  request: (search: string) => ok(apiRequest<ConnectRequest>(`/connect/request${search}`)),
  decide: (params: Record<string, string>, decision: "allow" | "deny", scopes: Scope[], chats: boolean, businessId?: string) =>
    ok(apiRequest<{ redirectTo: string }>("/connect/decide", body("POST", { params, decision, scopes, ...(chats ? { chats } : {}) }, businessId ? { "x-business-id": businessId } : undefined))),
  info: () => ok(apiRequest<ConnectInfo>("/connect/info")),
  connections: () => ok(apiRequest<{ items: Connection[] }>("/connect/connections")).then((r) => r.items),
  calls: (id: string) => ok(apiRequest<{ items: ConnectionCall[] }>(`/connect/connections/${id}/calls`)).then((r) => r.items),
  remove: (id: string) => ok(apiRequest<unknown>(`/connect/connections/${id}`, body("DELETE"))),
  createKey: (k: { name: string; scopes: Scope[]; expiresInDays: number | null }) =>
    ok(apiRequest<{ id: string; key: string }>("/connect/keys", body("POST", { name: k.name, scopes: k.scopes, ...(k.expiresInDays ? { expiresInDays: k.expiresInDays } : {}) }))),

  aiAccounts: () => ok(apiRequest<AiAccounts>("/ai/accounts")),
  linkAi: (p: AiProvider, key: string) => ok(apiRequest<unknown>(`/ai/accounts/${p}`, body("PUT", { key }))),
  setAi: (p: AiProvider, s: { monthlyLimitUsd?: number | null; teamUse?: boolean; workModel?: string | null }) => ok(apiRequest<unknown>(`/ai/accounts/${p}`, body("PATCH", s))),
  removeAi: (p: AiProvider) => ok(apiRequest<unknown>(`/ai/accounts/${p}`, body("DELETE"))),

  stores: () => ok(apiRequest<{ googleReady: boolean; items: StoreAccount[] }>("/integrations/accounts")),
  linkShopify: (s: { shop: string; clientId: string; clientSecret: string }) => ok(apiRequest<{ linked: boolean; name: string; missing: string[] }>("/integrations/shopify", body("PUT", s))),
  syncStore: (p: "shopify" | "google") => ok(apiRequest<StoreResult>(`/integrations/${p}/sync`, body("POST"))),
  startGoogle: () => ok(apiRequest<{ url: string }>("/integrations/google/start", body("POST"))),
  finishGoogle: (code: string, state: string, locale: "ar" | "en") => ok(apiRequest<StoreResult>("/integrations/google/finish", body("POST", { code, state, locale }))),
  removeStore: (p: "shopify" | "google") => ok(apiRequest<unknown>(`/integrations/accounts/${p}`, body("DELETE"))),
};

/** Arabic for what the server answers in English. */
const AR: Record<string, string> = {
  ai_key_wrong: "هذا ليس مفتاح API لهذه الخدمة.", ai_key_refused: "لم تقبل الخدمة هذا المفتاح. راجعه وحاول مرة أخرى.",
  ai_provider_busy: "الخدمة لم ترد. حاول بعد دقيقة.", ai_no_models: "المفتاح يعمل لكن لا يوجد به نموذج يستطيع رقيمو استخدامه.", ai_model_unknown: "هذا النموذج غير موجود في الحساب.",
  shopify_address: "اكتب عنوان المتجر هكذا: my-store.myshopify.com", shopify_scopes: "التطبيق يحتاج صلاحية read_products على الأقل.",
  shopify_currency: "عملة المتجر مختلفة عن عملة نشاطك، فستكون الأسعار خاطئة.", shopify_not_installed: "التطبيق غير مثبّت على المتجر. ثبّته ثم حاول مرة أخرى.",
  shopify_not_same_owner: "التطبيق والمتجر ليسا في نفس حساب Shopify. أنشئ التطبيق من حساب المتجر نفسه.", shopify_keys: "لم يقبل Shopify المعرّف والسر. انسخهما مرة أخرى من إعدادات التطبيق.",
  shopify_not_found: "لا يوجد متجر بهذا العنوان.", shopify_denied: "لا يُسمح للتطبيق بالقراءة بعد. أعطه الصلاحيات المذكورة ثم ثبّته مرة أخرى.", shopify_busy: "لم يرد Shopify. حاول بعد دقيقة.",
  google_not_ready: "الربط مع Google غير متاح بعد.", google_expired: "انتهت صلاحية الرابط. اربط مرة أخرى.", google_scope: "يحتاج رقيمو إذن إنشاء ملفه. اربط مرة أخرى واترك الإذن محددًا.",
  google_ended: "أنهت Google الربط. اربط مرة أخرى.", google_busy: "لم ترد Google. حاول بعد دقيقة.",
  file_type: "يقرأ رقيمو الصور وPDF وWord وExcel والنصوص والصوت والفيديو.", file_too_large: "الملف كبير جدًا.", ai_file_limit: "وصلت لحد ملفات اليوم في باقتك. حاول غدًا.",
  file_missing: "لم يكتمل الرفع. حاول مرة أخرى.", file_not_ready: "الملف لم يجهز بعد.", file_not_read: "تعذّرت قراءة الملف الآن. حاول بعد دقيقة.", file_locked: "الملف محمي بكلمة مرور. أزلها وارفعه مرة أخرى.",
  file_empty: "لا يوجد في الملف ما يُقرأ.", file_unreadable: "الملف تالف أو ليس من النوع المكتوب في اسمه.",
  network: "تعذّر الوصول إلى رقيمو. تحقق من الإنترنت وحاول مرة أخرى.", timeout: "يستغرق رقيمو وقتًا طويلًا. حاول مرة أخرى.", too_many_requests: "طلبات كثيرة. انتظر لحظة ثم حاول مرة أخرى.",
};
export function sayError(e: unknown, isAr: boolean): string {
  const code = e instanceof ConnectError ? e.code : undefined;
  if (isAr) return (code && AR[code]) || "حدث خطأ. حاول مرة أخرى.";
  return e instanceof Error ? e.message : "Something went wrong. Please try again.";
}
/** A saved failure reason (linked account or store) in plain words. */
export function sayReason(reason: string | null, isAr: boolean): string {
  const w: Record<string, [string, string]> = {
    key: ["The key no longer works. Enter a new one.", "المفتاح لم يعد يعمل. أدخل مفتاحًا جديدًا."],
    credit: ["This account has no credit left. Add credit at the provider.", "لا يوجد رصيد في الحساب. أضف رصيدًا لدى مزوّد الخدمة."],
    limit: ["The provider's limit was reached. It works again later.", "تم الوصول لحد المزوّد. سيعمل لاحقًا."],
    model: ["This model is not open for this account.", "هذا النموذج غير متاح لهذا الحساب."],
    ended: ["The connection ended. Connect again.", "انتهى الربط. اربط مرة أخرى."],
    keys: ["Shopify no longer accepts the app's keys. Connect again.", "لم يعد Shopify يقبل مفاتيح التطبيق. اربط مرة أخرى."],
    not_installed: ["The app was removed from the store. Install it again.", "أُزيل التطبيق من المتجر. ثبّته مرة أخرى."],
    denied: ["The app may not read the store. Check its permissions.", "لا يُسمح للتطبيق بقراءة المتجر. راجع الصلاحيات."],
    not_found: ["The store address no longer exists.", "عنوان المتجر لم يعد موجودًا."],
    busy: ["The last try got no answer. Raqimo will try again.", "لم يصل رد في آخر محاولة. سيحاول رقيمو مرة أخرى."],
  };
  const x = reason ? w[reason] : undefined;
  return x ? x[isAr ? 1 : 0] : isAr ? "يحتاج الربط إلى مراجعة." : "This connection needs attention.";
}
