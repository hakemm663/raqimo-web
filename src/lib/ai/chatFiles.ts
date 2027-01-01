/**
 * Files in the Raqimo AI chat: made ready in the browser (big photos made smaller, iPhone photos turned into JPEG, still
 * pictures taken out of a video), sent straight to private storage with a one-time link, then read by the server.
 * Limits repeat raqimo-backend `attachments.service.ts`; the server checks them again.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../api";

export type FileKind = "image" | "document" | "sheet" | "audio" | "video";
export interface ChatFile { id: string; name: string; kind: FileKind; mime: string; size: number; url?: string }
export interface DraftFile { key: string; name: string; kind: FileKind; size: number; progress: number; status: "preparing" | "uploading" | "reading" | "ready" | "failed"; error?: string; preview?: string; file?: ChatFile }

const MB = 1_048_576;
export const MAX_FILES = 6;
const TYPES: Record<string, { mime: string; kind: FileKind; max: number }> = {
  png: { mime: "image/png", kind: "image", max: 10 * MB }, jpg: { mime: "image/jpeg", kind: "image", max: 10 * MB }, jpeg: { mime: "image/jpeg", kind: "image", max: 10 * MB },
  webp: { mime: "image/webp", kind: "image", max: 10 * MB }, gif: { mime: "image/gif", kind: "image", max: 10 * MB },
  pdf: { mime: "application/pdf", kind: "document", max: 25 * MB }, docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "document", max: 25 * MB },
  txt: { mime: "text/plain", kind: "document", max: 5 * MB }, md: { mime: "text/markdown", kind: "document", max: 5 * MB }, json: { mime: "application/json", kind: "document", max: 5 * MB },
  csv: { mime: "text/csv", kind: "sheet", max: 10 * MB }, xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "sheet", max: 25 * MB },
  mp4: { mime: "video/mp4", kind: "video", max: 50 * MB }, mov: { mime: "video/quicktime", kind: "video", max: 50 * MB }, webm: { mime: "video/webm", kind: "video", max: 50 * MB },
  mp3: { mime: "audio/mpeg", kind: "audio", max: 25 * MB }, m4a: { mime: "audio/mp4", kind: "audio", max: 25 * MB }, wav: { mime: "audio/wav", kind: "audio", max: 25 * MB }, ogg: { mime: "audio/ogg", kind: "audio", max: 25 * MB },
};
export const ACCEPT = [...Object.keys(TYPES).map((e) => `.${e}`), "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime"].join(",");
const HEIC = /\.(heic|heif)$/i;

/** What a file is, from its name first: phones and Windows often send no type, or a wrong one, for csv, md and m4a. */
export function typeOf(name: string, mime: string): { mime: string; kind: FileKind; max: number } | null {
  if (HEIC.test(name) || /^image\/hei[cf]$/.test(mime)) return { mime: "image/heic", kind: "image", max: 40 * MB };
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? "";
  if (ext === "webm" && mime.startsWith("audio/")) return { mime: "audio/webm", kind: "audio", max: 25 * MB };
  return TYPES[ext] ?? Object.values(TYPES).find((t) => t.mime === mime) ?? null;
}

class FileError extends Error { constructor(readonly code: string) { super(code); } }
const SAY: Record<string, [string, string]> = {
  file_type: ["Raqimo can read pictures, PDF, Word, Excel, CSV, text, sound and video.", "يقرأ رقيمو الصور وPDF وWord وExcel وCSV والنصوص والصوت والفيديو."],
  file_too_large: ["This file is too large.", "الملف كبير جدًا."], file_empty: ["Nothing could be read in this file.", "لا يوجد في الملف ما يُقرأ."],
  file_locked: ["This file has a password. Remove it and try again.", "الملف محمي بكلمة مرور. أزلها وحاول مرة أخرى."],
  file_unreadable: ["This file is damaged or not what its name says.", "الملف تالف أو ليس من النوع المكتوب في اسمه."],
  file_missing: ["The upload did not finish. Try again.", "لم يكتمل الرفع. حاول مرة أخرى."], ai_file_limit: ["You reached today's file limit of your plan.", "وصلت لحد ملفات اليوم في باقتك."],
  heic: ["This browser cannot open iPhone (HEIC) photos. Save it as JPG first.", "هذا المتصفح لا يفتح صور HEIC. احفظها JPG أولًا."],
};
export function fileErrorText(code: string | undefined, isAr: boolean): string {
  return (code && SAY[code]?.[isAr ? 1 : 0]) ?? (isAr ? "تعذّرت قراءة الملف الآن. أزله وحاول مرة أخرى." : "This file could not be read just now. Remove it and try again.");
}

const toBlob = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/jpeg", q));
function draw(src: CanvasImageSource, w: number, h: number, most: number): HTMLCanvasElement {
  const k = Math.min(1, most / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // see-through pictures would turn black in JPEG
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
/** 2048 px is plenty to read a receipt, and a phone photo drops from several MB to a few hundred KB. */
async function smaller(file: File, heic: boolean): Promise<File> {
  if (file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) { if (heic) throw new FileError("heic"); throw new FileError("file_unreadable"); }
  try {
    if (!heic && Math.max(bmp.width, bmp.height) <= 2048 && file.size <= 2 * MB) return file;
    const blob = await toBlob(draw(bmp, bmp.width, bmp.height, 2048), 0.88);
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } finally { bmp.close(); }
}
/** Up to five still pictures, spread over the video. None (an unplayable format) is fine: the sound is still read. */
async function frames(file: File): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
  const until = (ev: string) => new Promise<void>((ok, no) => {
    const end = setTimeout(() => no(new Error("slow")), 5000);
    v.addEventListener(ev, () => { clearTimeout(end); ok(); }, { once: true });
    v.addEventListener("error", () => { clearTimeout(end); no(new Error("video")); }, { once: true });
  });
  const out: Blob[] = [];
  try {
    await until("loadeddata");
    const long = Number.isFinite(v.duration) ? v.duration : 0;
    for (const at of long > 1 ? [0.05, 0.28, 0.5, 0.72, 0.94] : [0.5]) {
      const seeked = until("seeked");
      v.currentTime = long * at;
      await seeked;
      out.push(await toBlob(draw(v, v.videoWidth, v.videoHeight, 1024), 0.8));
    }
  } catch { /* keep what was taken */ } finally { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(url); }
  return out;
}
function put(url: string, body: Blob, mime: string, signal: AbortSignal, onProgress?: (p: number) => void): Promise<void> {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", mime);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : no(new FileError("file_missing")));
    x.onerror = () => no(new FileError("file_missing"));
    x.onabort = () => no(new DOMException("stopped", "AbortError"));
    signal.addEventListener("abort", () => x.abort(), { once: true });
    x.send(body);
  });
}
async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
  const r = await apiRequest<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.success) throw new FileError(r.code ?? "file_not_read");
  return r.data as T;
}
export const openChatFile = (id: string) => call<{ url: string; name: string; mime: string }>(`/ai/attachments/${id}`, "GET");

/** The files waiting in the composer. */
export function useDraftFiles(onFull: () => void) {
  const [files, setFiles] = useState<DraftFile[]>([]);
  const stops = useRef(new Map<string, AbortController>());
  const now = useRef(files);
  now.current = files;
  const patch = useCallback((key: string, p: Partial<DraftFile>) => setFiles((l) => l.map((f) => (f.key === key ? { ...f, ...p } : f))), []);

  const run = useCallback(async (key: string, original: File) => {
    const stop = new AbortController();
    stops.current.set(key, stop);
    const alive = () => { if (stop.signal.aborted) throw new DOMException("stopped", "AbortError"); };
    let id: string | undefined;
    try {
      const t = typeOf(original.name, original.type);
      if (!t) throw new FileError("file_type");
      if (original.size > t.max && t.kind !== "image") throw new FileError("file_too_large");
      if (!original.size) throw new FileError("file_empty");
      const heic = t.mime === "image/heic";
      const file = t.kind === "image" ? await smaller(original, heic) : original;
      const mime = file === original ? t.mime : "image/jpeg";
      if (file.size > (heic ? 10 * MB : t.max)) throw new FileError("file_too_large");
      alive();
      patch(key, { name: file.name, size: file.size, status: "uploading", ...(t.kind === "image" ? { preview: URL.createObjectURL(file) } : {}) });
      const slot = await call<{ id: string; uploadUrl: string; frameUploadUrls?: string[] }>("/ai/attachments", "POST", { name: file.name, mime, size: file.size });
      id = slot.id;
      alive();
      const stills = slot.frameUploadUrls ? (await frames(file)).slice(0, slot.frameUploadUrls.length) : [];
      alive();
      await Promise.all([put(slot.uploadUrl, file, mime, stop.signal, (p) => patch(key, { progress: p })), ...stills.map((b, i) => put(slot.frameUploadUrls![i], b, "image/jpeg", stop.signal))]);
      patch(key, { status: "reading", progress: 1 });
      const done = await call<ChatFile>(`/ai/attachments/${id}/ready`, "POST", stills.length ? { frames: stills.length } : {});
      alive();
      patch(key, { status: "ready", file: done, name: done.name });
    } catch (e) {
      if (stop.signal.aborted) { if (id) void call(`/ai/attachments/${id}`, "DELETE").catch(() => undefined); return; }
      patch(key, { status: "failed", error: e instanceof FileError ? e.code : "file_not_read" });
    } finally { stops.current.delete(key); }
  }, [patch]);

  const add = useCallback((list: Iterable<File>) => {
    const room = MAX_FILES - now.current.length;
    const all = [...list];
    if (all.length > room) onFull();
    const fresh = all.slice(0, Math.max(0, room)).map((file) => ({ file, draft: { key: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name: file.name || "file", kind: typeOf(file.name, file.type)?.kind ?? "document", size: file.size, progress: 0, status: "preparing" } as DraftFile }));
    if (!fresh.length) return;
    now.current = [...now.current, ...fresh.map((f) => f.draft)];
    setFiles((l) => [...l, ...fresh.map((f) => f.draft)]);
    for (const f of fresh) void run(f.draft.key, f.file);
  }, [onFull, run]);

  const remove = useCallback((key: string) => {
    const f = now.current.find((x) => x.key === key);
    stops.current.get(key)?.abort();
    if (f?.preview) URL.revokeObjectURL(f.preview);
    if (f?.file) void call(`/ai/attachments/${f.file.id}`, "DELETE").catch(() => undefined); // never sent: the daily clean-up takes what this misses
    setFiles((l) => l.filter((x) => x.key !== key));
  }, []);

  /** Hands the ready files to the question and empties the tray. The pictures stay open: the message shows them. */
  const take = useCallback((): ChatFile[] => {
    const out = now.current.filter((f) => f.status === "ready" && f.file).map((f) => ({ ...f.file!, ...(f.preview ? { url: f.preview } : {}) }));
    now.current = [];
    setFiles([]);
    return out;
  }, []);

  useEffect(() => () => { for (const s of stops.current.values()) s.abort(); }, []);
  return { files, add, remove, take, busy: files.some((f) => !["ready", "failed"].includes(f.status)), ready: files.some((f) => f.status === "ready") };
}
