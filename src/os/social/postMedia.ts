import type { Post } from "./socialApi";

/** What Facebook and Instagram take for a Reel and a Story, checked before the upload so nobody waits for a refusal. */
export type PostFormat = Post["format"];
export interface VideoInfo { seconds: number; width: number; height: number; bytes: number }
type T = (en: string, ar: string) => string;

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const isVideoUrl = (u?: string | null) => /\.(mp4|mov)$/i.test(String(u ?? "").split(/[?#]/)[0]);
export const isVideoFile = (f: File) => /^video\//.test(f.type) || /\.(mp4|mov)$/i.test(f.name);
/** Some browsers give a .mov no type at all. */
export const videoType = (f: File): "video/mp4" | "video/quicktime" | null => f.type === "video/mp4" || /\.mp4$/i.test(f.name) ? "video/mp4" : f.type === "video/quicktime" || /\.mov$/i.test(f.name) ? "video/quicktime" : null;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Why this video can not go out as it is; null when it can. */
export function videoProblem(v: VideoInfo, format: PostFormat, facebook: boolean, t: T): string | null {
  if (v.bytes > MAX_VIDEO_BYTES) return t("The video must be 50 MB or smaller. Export it at 1080p with a lower quality.", "الفيديو لازم يكون 50 ميجا أو أقل. صدّره بجودة 1080 بحجم أصغر.");
  if (v.seconds < 3) return t("The video must be at least 3 seconds.", "الفيديو لازم يكون 3 ثواني على الأقل.");
  const max = format === "story" ? 60 : 90;
  // A phone's "90 seconds" is often 90.03.
  if (v.seconds > max + 0.5) return format === "story" ? t("A Story can be up to 60 seconds. Cut the video, or post it as a Reel.", "الستوري لحد 60 ثانية. قص الفيديو أو انشره ريل.") : t("A Reel can be up to 90 seconds here. Cut the video first.", "الريل لحد 90 ثانية هنا. قص الفيديو الأول.");
  if (facebook && (v.width / v.height > 0.6 || v.width < 540)) return t("Facebook takes only a tall 9:16 video, at least 540 × 960. Turn Facebook off, or use a tall video.", "فيسبوك بياخد فيديو بالطول 9:16 بس، 540 × 960 على الأقل. اقفل فيسبوك أو استخدم فيديو بالطول.");
  return null;
}
/** Goes out, but will not fill the screen. */
export const videoAdvice = (v: VideoInfo, t: T) => v.width / v.height > 0.6 ? t("This video is not tall. Instagram will show it with empty space around it.", "الفيديو مش بالطول. إنستجرام هيعرضه وحواليه مساحة فاضية.") : null;

/** Opens the file in a hidden player. Rejects when the browser can not read it. */
export function openVideo(src: string): Promise<HTMLVideoElement> {
  return new Promise((ok, no) => {
    const v = document.createElement("video");
    const stop = setTimeout(() => no(new Error("timeout")), 15_000);
    v.muted = true; v.playsInline = true; v.preload = "auto";
    v.onloadeddata = () => { clearTimeout(stop); if (v.videoWidth && Number.isFinite(v.duration)) ok(v); else no(new Error("no picture")); };
    v.onerror = () => { clearTimeout(stop); no(new Error("unreadable")); };
    v.src = src;
  });
}
/** One frame as a JPEG, at most 1080 px wide. */
export async function frameAt(v: HTMLVideoElement, seconds: number): Promise<Blob> {
  const at = Math.min(Math.max(0, seconds), Math.max(0, v.duration - 0.05));
  if (Math.abs(v.currentTime - at) > 0.01) await new Promise<void>((ok, no) => {
    const stop = setTimeout(() => no(new Error("timeout")), 8000);
    v.onseeked = () => { clearTimeout(stop); ok(); }; v.currentTime = at;
  });
  const k = Math.min(1, 1080 / v.videoWidth);
  const c = document.createElement("canvas");
  c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
  c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no frame"))), "image/jpeg", 0.88));
}
