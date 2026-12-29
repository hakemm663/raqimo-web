import type { Activity, CommentPage, PostComment } from "./postActivity";
import { apiRequest, ApiResponse } from "../../lib/api";

export type Platform = "whatsapp" | "messenger" | "instagram";
export type AiMode = "off" | "suggest" | "auto";

export interface Channel {
  id: string; platform: Platform; external_id: string; name: string; handle: string | null; picture_url: string | null;
  status: "active" | "disconnected" | "error"; last_error: string | null; ai_mode: AiMode; ai_instructions: string | null; created_at: string;
}
export interface SocialStatus {
  configured: boolean; missing: string[]; aiAgent: boolean; graphVersion: string; webhookUrl: string | null; callbackUrl: string | null;
  permissions: string[]; webhookFields: Record<string, string[]>;
  account: { meta_user_name: string | null; scopes: string[]; token_expires_at: string | null; ad_accounts: { id: string; name: string; currency: string }[]; connected_at: string } | null;
  channels: Channel[];
  embeddedSignup?: { available: boolean; appId: string | null; configId: string | null; graphVersion: string };
}
export interface Conversation {
  id: string; channel_id: string; platform: Platform; external_user_id: string; display_name: string | null; status: "open" | "closed";
  assigned_user_id: string | null; ai_paused: boolean; unread_count: number; last_message_at: string | null; last_inbound_at: string | null;
  last_message_preview: string | null; customer_id: string | null; avatar_url?: string | null; window_open: boolean; window_closes_at: string | null; human_agent_until: string | null;
  ai_summary: { intent?: string; interest?: string | null; budget?: number | null; name?: string | null; handoff?: boolean; reason?: string | null; at?: string } | null;
  channel: { id: string; platform: Platform; name: string; handle: string | null; picture_url: string | null; ai_mode: AiMode; catalog_id?: string | null } | null;
  customer: { id: string; name: string; phone: string | null; email: string | null; lifecycle_stage: string; lead_status: string | null } | null;
}
export interface Message {
  id: string; direction: "in" | "out"; author: "customer" | "agent" | "ai"; author_user_id: string | null; kind: string; body: string | null;
  template_name: string | null; media_url?: string | null; reaction?: string | null; customer_reaction?: string | null; status: "received" | "pending_approval" | "queued" | "sent" | "delivered" | "read" | "failed" | "discarded";
  error: string | null; created_at: string;
  /** A product, cart or order card, or the product a message is about (chatCards.ts reads it). */
  payload?: unknown;
}
export interface WhatsAppCatalog {
  catalogId: string | null; visible: boolean | null; cart: boolean | null; feedUrl: string;
  products: number; ready: number; withoutPicture: number; withoutPrice: number; found: { id: string; name: string }[];
}
export interface QuickReply { id: string; shortcut: string; body: string; updated_at: string }
export interface Template { name: string; language: string; category: string; body: string; params: number }
export interface Post {
  id: string; caption: string | null; media_url: string | null; link_url: string | null; channel_ids: string[]; status: "draft" | "scheduled" | "publishing" | "published" | "partly_failed" | "failed";
  scheduled_at: string | null; published_at: string | null; created_at: string;
  /** post = feed, reel = video, story = 24 hours. */
  format: "post" | "reel" | "story";
  /** The picture shown for a video. */
  cover_url?: string | null;
  /** "processing" = Meta is still preparing the video. */
  results: { channelId: string; platform?: Platform; status: "processing" | "published" | "failed"; url?: string | null; error?: string }[];
  /** Who wrote it: "ai" when Raqimo AI drafted it (newer backends; absent = a person). */
  source?: string | null;
  created_by_ai?: boolean | null;
  /** Prompts to make the picture and the video in any AI tool. */
  creative?: { image_prompt?: string; video_prompt?: string; card?: { headline: string; rows: [string, string][] }; publish_on?: string } | null;
}
export interface AdsInsights {
  connected: boolean; adsPermission?: boolean; asOf: string;
  campaigns: { account: string; currency: string; id: string; name: string; spend: number; impressions: number; reach: number; clicks: number; ctr: number; leads: number; conversations: number; costPerLead: number | null }[];
  attribution: { source: string; leads: number; qualified: number; wonValue: number }[];
}
export interface Usage {
  month: string;
  summary: { from: string; to: string; totalUsd: number; rows: { source: string; kind: string; category: string; count: number; billable: number | null; inputTokens: number; outputTokens: number; costUsd: number }[] };
  rateCard: { effective: string; currency: string; source: string; freeServicePerNumberPerMonth: number; markets: Record<string, { label: string; marketing: number; utility: number; authentication: number; authentication_international: number; service: number }>; notes: string[] };
  ai: { provider: string; model: string; usdPerMInput: number; usdPerMOutput: number; source: string };
  freeFor: string[];
}

export async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Something went wrong. Please try again.");
  return r.data as T;
}
/** What a post is made of when it is saved. */
export interface PostBody { caption?: string; mediaUrl?: string | null; linkUrl?: string | null; channelIds?: string[]; scheduledAt?: string | null; format?: Post["format"]; coverUrl?: string | null }
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const qs = (o: Record<string, string | number | boolean | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== "" && v !== false) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

/** Any picture the browser can open → JPEG, at most 1440 px on its long side, on white (a clear background turns black in JPEG). */
export async function toJpeg(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1440 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("This picture could not be read."))), "image/jpeg", 0.9));
}

export const socialApi = {
  /** Followers, likes, comments, views and every post of the last days. */
  activity: (days: number) => ok(apiRequest<Activity>(`/social/activity${qs({ days })}`)),
  syncActivity: () => ok(apiRequest<{ synced: number }>("/social/activity/sync", json("POST"))),
  comments: (q: { status?: "waiting" | "answered" | "all"; postId?: string; channelId?: string; before?: string }) => ok(apiRequest<CommentPage>(`/social/comments${qs(q)}`)),
  replyComment: (id: string, text: string) => ok(apiRequest<PostComment>(`/social/comments/${id}/reply`, json("POST", { text }))),
  suggestComment: (id: string) => ok(apiRequest<PostComment>(`/social/comments/${id}/suggest`, json("POST"))),
  hideComment: (id: string, hidden: boolean) => ok(apiRequest<PostComment>(`/social/comments/${id}/hide`, json("POST", { hidden }))),
  commentStatus: (id: string, status: "new" | "done") => ok(apiRequest<PostComment>(`/social/comments/${id}`, json("PATCH", { status }))),
  quickReplies: () => ok(apiRequest<QuickReply[]>("/social/quick-replies")),
  addQuickReply: (b: { shortcut: string; body: string }) => ok(apiRequest<QuickReply>("/social/quick-replies", json("POST", b))),
  updateQuickReply: (id: string, b: { shortcut: string; body: string }) => ok(apiRequest<QuickReply>(`/social/quick-replies/${id}`, json("PATCH", b))),
  removeQuickReply: (id: string) => ok(apiRequest<{ ok: true }>(`/social/quick-replies/${id}`, json("DELETE"))),
  status: () => ok(apiRequest<SocialStatus>("/social/status")),
  whatsappSignup: (body: { code: string; wabaId?: string; phoneNumberId?: string; redirectUri?: string; pin?: string }) =>
    ok(apiRequest<{ channelId: string; name: string; handle: string | null }>("/social/whatsapp/embedded-signup", json("POST", body))),
  connectUrl: () => ok(apiRequest<{ url: string }>("/social/connect-url")),
  /** Questions a new customer can tap. Read from Meta and saved there. */
  starters: (id: string) => ok(apiRequest<{ questions: string[]; suggested: { ar: string[]; en: string[] } }>(`/social/channels/${id}/starters`)),
  saveStarters: (id: string, questions: string[]) => ok(apiRequest<{ questions: string[] }>(`/social/channels/${id}/starters`, json("PUT", { questions }))),
  updateChannel: (id: string, body: { aiMode?: AiMode; commentMode?: AiMode; aiInstructions?: string | null }) => ok(apiRequest<Channel>(`/social/channels/${id}`, json("PATCH", body))),
  react: (messageId: string, emoji: string | null) => ok(apiRequest<{ id: string; reaction: string | null }>(`/social/messages/${messageId}/react`, json("POST", { emoji }))),
  hideMessage: (messageId: string) => ok(apiRequest<{ id: string }>(`/social/messages/${messageId}`, json("DELETE"))),
  avatars: (ids: string[]) => ok(apiRequest<Record<string, string | null>>("/social/conversations/avatars", json("POST", { ids }))),
  /** Upload a file to the chat's storage, then send it (with the typed text as its caption). */
  sendFile: async (conversationId: string, file: File, caption?: string) => {
    const start = await ok(apiRequest<{ signedUrl: string; storagePath: string }>(`/social/conversations/${conversationId}/attachments/upload-url`, json("POST", { contentType: file.type })));
    const put = await fetch(start.signedUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
    if (!put.ok) throw new Error("The upload failed. Check your connection and try again.");
    return ok(apiRequest<Message>(`/social/conversations/${conversationId}/attachments`, json("POST", { storagePath: start.storagePath, caption: caption || undefined, fileName: file.name.slice(0, 120) })));
  },
  syncChannel: (id: string) => ok(apiRequest<{ conversations: number; messages: number }>(`/social/channels/${id}/sync`, json("POST"))),
  disconnect: (id: string) => ok(apiRequest<{ ok: true }>(`/social/channels/${id}`, json("DELETE"))),

  conversations: (q: { status?: "open" | "closed"; platform?: Platform; unread?: boolean; assigned?: "me" | "none"; search?: string } = {}) =>
    // apiRequest already unwraps { data, pagination } into the array.
    ok(apiRequest<Conversation[]>(`/social/conversations${qs(q)}`)).then((data) => ({ data: Array.isArray(data) ? data : [] })),
  conversation: (id: string) => ok(apiRequest<Conversation & { messages: Message[] }>(`/social/conversations/${id}`)),
  updateConversation: (id: string, body: { status?: "open" | "closed"; assignedUserId?: string | null; aiPaused?: boolean; customerId?: string | null }) =>
    ok(apiRequest<Conversation>(`/social/conversations/${id}`, json("PATCH", body))),
  read: (id: string) => ok(apiRequest<{ ok: true }>(`/social/conversations/${id}/read`, json("POST"))),
  send: (id: string, text: string) => ok(apiRequest<Message>(`/social/conversations/${id}/messages`, json("POST", { text }))),
  sendProducts: (id: string, body: { productIds: string[]; text?: string; clientKey?: string }) => ok(apiRequest<Message>(`/social/conversations/${id}/products`, json("POST", body))),
  chatOrders: (id: string) => ok(apiRequest<{ id: string; order_number: string; status: string; total: number; currency_code: string; created_at: string }[]>(`/social/conversations/${id}/orders`)),
  sendOrder: (id: string, body: { orderId: string; clientKey?: string }) => ok(apiRequest<Message>(`/social/conversations/${id}/order`, json("POST", body))),
  catalog: (channelId: string) => ok(apiRequest<WhatsAppCatalog>(`/social/channels/${channelId}/catalog`)),
  setCatalog: (channelId: string, body: { catalogId: string | null; visible?: boolean }) => ok(apiRequest<WhatsAppCatalog>(`/social/channels/${channelId}/catalog`, json("PUT", body))),
  templates: (id: string) => ok(apiRequest<Template[]>(`/social/conversations/${id}/templates`)),
  sendTemplate: (id: string, body: { name: string; language: string; params?: string[] }) => ok(apiRequest<Message>(`/social/conversations/${id}/template`, json("POST", body))),
  aiDraft: (id: string) => ok(apiRequest<{ ok: true; handoff: boolean }>(`/social/conversations/${id}/ai-draft`, json("POST"))),
  approve: (messageId: string, text?: string) => ok(apiRequest<Message>(`/social/messages/${messageId}/approve`, json("POST", { text }))),
  discard: (messageId: string) => ok(apiRequest<{ ok: true }>(`/social/messages/${messageId}/discard`, json("POST"))),

  posts: () => ok(apiRequest<Post[]>("/social/posts")),
  createPost: (body: PostBody) => ok(apiRequest<Post>("/social/posts", json("POST", body))),
  updatePost: (id: string, body: PostBody) => ok(apiRequest<Post>(`/social/posts/${id}`, json("PATCH", body))),
  /** Uploads a video for a Reel or a Story straight to storage, telling how far it is (0 to 1). */
  uploadPostVideo: async (file: File, contentType: "video/mp4" | "video/quicktime", onProgress: (part: number) => void, signal?: AbortSignal) => {
    const u = await ok(apiRequest<{ signedUrl: string; publicUrl: string }>("/social/posts/video-upload-url", json("POST", { fileSizeBytes: file.size, contentType })));
    signal?.throwIfAborted();
    // fetch can not tell how much was sent; this can.
    await new Promise<void>((done, no) => {
      const x = new XMLHttpRequest();
      const failed = () => no(new Error("The upload failed. Check your connection and try again."));
      x.open("PUT", u.signedUrl); x.setRequestHeader("Content-Type", contentType);
      x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      x.onload = () => (x.status >= 200 && x.status < 300 ? done() : failed());
      x.onerror = failed; x.onabort = () => no(new DOMException("Stopped", "AbortError"));
      signal?.addEventListener("abort", () => x.abort());
      x.send(file);
    });
    return u.publicUrl;
  },
  /** Uploads a picture for a post (converted to JPEG, the only kind Instagram takes) and returns its public address. */
  uploadPostImage: async (file: Blob) => {
    const jpeg = await toJpeg(file);
    const u = await ok(apiRequest<{ signedUrl: string; publicUrl: string }>("/social/posts/image-upload-url", json("POST", { fileSizeBytes: jpeg.size })));
    const put = await fetch(u.signedUrl, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: jpeg });
    if (!put.ok) throw new Error("The upload failed. Check your connection and try again.");
    return u.publicUrl;
  },
  removePost: (id: string) => ok(apiRequest<{ ok: true }>(`/social/posts/${id}`, json("DELETE"))),
  publish: (id: string) => ok(apiRequest<Post>(`/social/posts/${id}/publish`, json("POST"))),
  ads: (days = 30) => ok(apiRequest<AdsInsights>(`/social/ads/insights?days=${days}`)),
  usage: (month?: string) => ok(apiRequest<Usage>(`/social/usage${qs({ month })}`)),
};
