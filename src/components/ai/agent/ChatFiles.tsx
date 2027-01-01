/** Files in the chat: the tray above the input, the files on a sent message, and the full-size viewer. */
import React, { useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText, FileVideo2, ImageIcon, Loader2, Music, TriangleAlert, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/src/components/ui/dialog";
import { cn } from "@/src/lib/utils";
import { fileErrorText, openChatFile, type ChatFile, type DraftFile, type FileKind } from "../../../lib/ai/chatFiles";
import type { T } from "./AgentTrace";

const ICON: Record<FileKind, React.ReactNode> = { image: <ImageIcon />, document: <FileText />, sheet: <FileSpreadsheet />, audio: <Music />, video: <FileVideo2 /> };
const size = (n: number) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export const FileTray: React.FC<{ files: DraftFile[]; onRemove: (key: string) => void; t: T; isAr: boolean }> = ({ files, onRemove, t, isAr }) => (
  <ul data-testid="ai-file-tray" aria-label={t("Files to send", "ملفات للإرسال")} className="flex w-full flex-wrap gap-2 px-3 pt-3">
    {files.map((f) => {
      const busy = f.status === "preparing" || f.status === "uploading" || f.status === "reading";
      const note = f.status === "failed" ? fileErrorText(f.error, isAr) : f.status === "reading" ? t("Reading…", "جارٍ القراءة…") : f.status === "uploading" ? `${Math.round(f.progress * 100)}%` : f.status === "preparing" ? t("Preparing…", "جارٍ التجهيز…") : size(f.size);
      return (
        <li key={f.key} data-status={f.status} className={cn("relative flex min-w-0 max-w-full items-center gap-2.5 overflow-hidden rounded-2xl border bg-background p-1.5 pe-1", f.status === "failed" ? "w-full border-destructive/40" : "w-56 border-border")}>
          {f.preview ? <img src={f.preview} alt="" className="size-11 shrink-0 rounded-xl object-cover" />
            : <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-foreground [&_svg]:size-5" aria-hidden="true">{f.status === "failed" ? <TriangleAlert /> : ICON[f.kind]}</span>}
          <span className="min-w-0 flex-1 text-start">
            <span className="block truncate text-xs font-medium text-foreground" dir="auto">{f.name}</span>
            <span role="status" className={cn("flex items-center gap-1 text-[11px]", f.status === "failed" ? "text-destructive" : "text-muted-foreground")}>{busy && <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden="true" />}{note}</span>
          </span>
          <Button type="button" variant="ghost" size="icon-sm" className="size-11 shrink-0 sm:size-8" onClick={() => onRemove(f.key)} aria-label={t(`Remove ${f.name}`, `إزالة ${f.name}`)}><X /></Button>
          {f.status === "uploading" && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-muted" aria-hidden="true"><span className="block h-full bg-primary transition-[width]" style={{ width: `${f.progress * 100}%` }} /></span>}
        </li>
      );
    })}
  </ul>
);

const Viewer: React.FC<{ file: ChatFile; onClose: () => void; t: T }> = ({ file, onClose, t }) => {
  const local = file.url?.startsWith("blob:") ? file.url : undefined;
  const [url, setUrl] = useState<string | undefined>(local);
  const [failed, setFailed] = useState(false);
  // A saved link lasts an hour; a fresh one is asked each time the file is opened.
  useEffect(() => {
    if (local) return;
    let on = true;
    openChatFile(file.id).then((r) => on && setUrl(r.url), () => on && setFailed(true));
    return () => { on = false; };
  }, [file.id, local]);
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent closeLabel={t("Close", "إغلاق")} className={cn(file.kind === "image" || file.kind === "video" || file.mime === "application/pdf" ? "max-w-5xl" : "max-w-lg")}>
        <DialogHeader><DialogTitle className="truncate text-base" dir="auto">{file.name}</DialogTitle><DialogDescription>{size(file.size)}</DialogDescription></DialogHeader>
        {failed ? <p role="alert" className="py-8 text-center text-sm text-muted-foreground">{t("This file is not available just now.", "الملف غير متاح الآن.")}</p>
          : !url ? <div role="status" className="grid h-40 place-items-center"><Loader2 className="size-6 animate-spin" /><span className="sr-only">{t("Loading…", "جارٍ التحميل…")}</span></div>
            : file.kind === "image" ? <img src={url} alt={file.name} onError={() => setFailed(true)} className="mx-auto max-h-[70dvh] w-auto max-w-full rounded-2xl object-contain" />
              : file.kind === "video" ? <video src={url} controls playsInline className="max-h-[70dvh] w-full rounded-2xl bg-black" />
                : file.kind === "audio" ? <audio src={url} controls className="w-full" /> : null}
        {url && file.kind !== "image" && file.kind !== "audio" && file.kind !== "video" && (
          <Button className="min-h-11" nativeButton={false} render={<a href={url} target="_blank" rel="noreferrer" />}><Download data-icon="inline-start" />{t("Open the file", "افتح الملف")}</Button>
        )}
      </DialogContent>
    </Dialog>
  );
};

/** The files of a sent message, like a chat app: pictures as thumbnails, the rest as chips. Press one to open it. */
export const MessageFiles: React.FC<{ files: ChatFile[]; t: T }> = ({ files, t }) => {
  const [open, setOpen] = useState<ChatFile | null>(null);
  return (
    <div data-testid="ai-message-files" className="flex max-w-[85%] flex-wrap items-end justify-end gap-2 self-end">
      {files.map((f) => f.kind === "image" && f.url ? (
        <button key={f.id} type="button" onClick={() => setOpen(f)} className="cursor-pointer overflow-hidden rounded-2xl border border-border outline-none focus-visible:ring-3 focus-visible:ring-ring/50" aria-label={t(`Open ${f.name}`, `افتح ${f.name}`)}>
          <img src={f.url} alt={f.name} loading="lazy" className={cn("object-cover", files.length === 1 ? "max-h-64 max-w-full sm:max-w-80" : "size-28")} />
        </button>
      ) : (
        <button key={f.id} type="button" onClick={() => setOpen(f)} className="flex min-h-11 max-w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-border bg-background p-2 pe-4 text-start outline-none focus-visible:ring-3 focus-visible:ring-ring/50" aria-label={t(`Open ${f.name}`, `افتح ${f.name}`)}>
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground [&_svg]:size-4" aria-hidden="true">{ICON[f.kind] ?? <FileText />}</span>
          <span className="min-w-0"><span className="block max-w-52 truncate text-xs font-medium text-foreground" dir="auto">{f.name}</span><span className="block text-[11px] text-muted-foreground">{size(f.size)}</span></span>
        </button>
      ))}
      {open && <Viewer file={open} onClose={() => setOpen(null)} t={t} />}
    </div>
  );
};

/** Why another model answered than the one chosen. */
export function switchedText(s: { model: string; reason: string }, t: T): string {
  const why: Record<string, [string, string]> = {
    key: ["the linked key no longer works", "المفتاح المربوط لم يعد يعمل"], credit: ["the linked account has no credit left", "لا يوجد رصيد في الحساب المربوط"],
    limit: ["the linked account reached its provider's limit", "وصل الحساب المربوط لحد المزوّد"], budget: ["this month's limit for the linked account is reached", "تم الوصول للحد الشهري للحساب المربوط"],
    model: ["this model is not open for the linked account", "النموذج غير متاح للحساب المربوط"], busy: ["the chosen model did not answer", "لم يرد النموذج المختار"],
    owner_only: ["only the owner and admins may use that model", "هذا النموذج للمالك والمسؤولين فقط"], not_linked: ["that account is no longer linked", "لم يعد هذا الحساب مربوطًا"],
  };
  const w = why[s.reason];
  return t(`Raqimo's own model answered: ${w?.[0] ?? "the chosen model was not available"}.`, `أجاب نموذج رقيمو: ${w?.[1] ?? "النموذج المختار غير متاح"}.`);
}
