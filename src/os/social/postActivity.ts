/** Comments and post numbers: shapes from the server and the plain sentences made from them. */
export interface PostNumbers {
  id: string; channel_id: string; external_id: string; kind: "post" | "reel" | "story"; caption: string | null; permalink: string | null; picture_url: string | null; posted_at: string;
  likes: number; comments: number; shares: number | null; saves: number | null; views: number | null; reach: number | null; clicks: number | null; follows: number | null;
}
export interface PageActivity {
  id: string; platform: "messenger" | "instagram"; name: string; handle: string | null; picture_url: string | null; status: string; comment_mode: "off" | "suggest" | "auto";
  followers: number | null; followersGained: number | null; missing: string[]; problem: string | null; syncedAt: string | null;
}
export interface Activity {
  days: number; from: string; channels: PageActivity[]; posts: PostNumbers[];
  totals: { posts: number; likes: number | null; comments: number | null; shares: number | null; saves: number | null; views: number | null; reach: number | null };
}
export interface PostComment {
  id: string; channel_id: string; post_external_id: string; parent_external_id: string | null; author_name: string | null; body: string; commented_at: string;
  status: "new" | "working" | "draft" | "replied" | "done"; hidden: boolean; reply_body: string | null; reply_author: "ai" | "user" | null; replied_at: string | null; note: string | null;
  post: Pick<PostNumbers, "caption" | "picture_url" | "permalink" | "kind"> | null;
}
export interface CommentPage { comments: PostComment[]; waiting: number; more: boolean }

export const touches = (p: PostNumbers) => p.likes + p.comments + (p.shares ?? 0) + (p.saves ?? 0);

/** 1840 → 1.8K, the way Instagram writes it. null = Meta did not tell us. */
export function short(n: number | null | undefined, isAr = false): string {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", { notation: n >= 1000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);
}

/** "3m", "5h", "2d", then the date. */
export function since(iso: string, isAr: boolean, now = Date.now()): string {
  const m = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  if (m < 1) return isAr ? "الآن" : "now";
  if (m < 60) return isAr ? `${m} د` : `${m}m`;
  if (m < 1440) return isAr ? `${Math.floor(m / 60)} س` : `${Math.floor(m / 60)}h`;
  if (m < 10080) return isAr ? `${Math.floor(m / 1440)} ي` : `${Math.floor(m / 1440)}d`;
  return new Date(iso).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", timeZone: "Africa/Cairo" });
}

/** What the numbers say, in words. Only when there is enough to say it honestly. */
export function lessons(posts: PostNumbers[], isAr: boolean): string[] {
  if (posts.length < 3) return [];
  const out: string[] = []; const avg = (l: PostNumbers[]) => l.reduce((n, p) => n + touches(p), 0) / l.length;
  const all = avg(posts); const best = [...posts].sort((a, b) => touches(b) - touches(a))[0];
  if (all > 0 && touches(best) >= all * 1.5) {
    const x = Math.round((touches(best) / all) * 10) / 10; const name = `\u2068“${(best.caption ?? "").replace(/\s+/g, " ").trim().slice(0, 40) || (isAr ? "بلا نص" : "no text")}”\u2069`; // kept apart: an Arabic title must not turn an English line around
    out.push(isAr ? `${name} جاب تفاعل ${x} مرة أكتر من متوسط منشوراتك. اعمل زيه.` : `${name} got ${x} times the reactions of your average post. Make more like it.`);
  }
  const reels = posts.filter((p) => p.kind === "reel"), rest = posts.filter((p) => p.kind === "post");
  if (reels.length >= 2 && rest.length >= 2) {
    const r = avg(reels), q = avg(rest);
    if (r > q * 1.3) out.push(isAr ? "الريلز عندك بتجيب تفاعل أكتر من الصور." : "Your Reels get more reactions than your pictures.");
    else if (q > r * 1.3) out.push(isAr ? "الصور عندك بتجيب تفاعل أكتر من الريلز." : "Your pictures get more reactions than your Reels.");
  }
  const views = posts.filter((p) => p.views);
  if (views.length >= 3) {
    const rate = views.reduce((n, p) => n + touches(p), 0) / views.reduce((n, p) => n + (p.views ?? 0), 0) * 100;
    out.push(isAr ? `من كل 100 مشاهدة، ${rate.toFixed(1)} بيتفاعلوا.` : `Out of 100 views, ${rate.toFixed(1)} lead to a reaction.`);
  }
  return out;
}

/** Why a draft waits, in words the owner knows. */
export function waitReason(note: string | null, isAr: boolean): string | null {
  const w: Record<string, [string, string]> = {
    unknown_number: ["It has a number Raqimo could not find in your prices. Check it first.", "فيه رقم رقيمو ملقاهوش في أسعارك. راجعه الأول."],
    unknown_link: ["It has a link that is not your website. Check it first.", "فيه لينك مش بتاع موقعك. راجعه الأول."],
    address: ["It has an email address. Check it first.", "فيه إيميل. راجعه الأول."],
    too_long: ["It is long for a comment. Shorten it if you like.", "طويل على تعليق. اختصره لو تحب."],
    unsure: ["Meta did not confirm. Look at the post before you send.", "Meta ماأكدتش الإرسال. بص على المنشور قبل ما تبعت."],
    permission_missing: ["Meta did not allow Raqimo to answer comments yet. Connect Meta again.", "Meta لسه ماسمحتش لرقيمو يرد على التعليقات. اربط Meta تاني."],
    app_review_required: ["Meta has not approved this for Raqimo yet. Answer in the app for now.", "Meta لسه ماوافقتش على ده لرقيمو. رد من التطبيق دلوقتي."],
    token_expired: ["The Meta connection ended. Connect Meta again.", "الربط مع Meta انتهى. اربط تاني."],
  };
  if (!note) return null;
  if (w[note]) return w[note][isAr ? 1 : 0];
  return /^[a-z_]+$/.test(note) ? (isAr ? "Meta رفضت الإرسال. جرب تاني بعد شوية." : "Meta refused it. Try again later.") : note;
}

/** A notice opens the page on the right tab. */
const KEY = "raqimo_publish_tab";
export type PublishTab = "posts" | "comments" | "results";
export function openTab(tab: unknown) {
  if (tab !== "comments" && tab !== "results") return;
  try { sessionStorage.setItem(KEY, tab); } catch { /* the page opens on its first tab */ }
  window.dispatchEvent(new Event(KEY));
}
export function takeTab(): PublishTab | null {
  try { const v = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); return v === "comments" || v === "results" ? v : null; } catch { return null; }
}
export const TAB_EVENT = KEY;
