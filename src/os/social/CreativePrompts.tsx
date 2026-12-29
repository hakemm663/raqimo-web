import React, { useState } from "react";
import { Check, Clapperboard, Copy, Image as ImageIcon } from "lucide-react";

/**
 * Raqimo writes the words but can not make pictures or film. These are the ready
 * prompts for any image or video tool: copy, make it there, upload it here.
 */
export const CreativePrompts: React.FC<{ image?: string | null; video?: string | null; drawn?: boolean; t: (en: string, ar: string) => string }> = ({ image, video, drawn, t }) => {
  const [copied, setCopied] = useState<string | null>(null);
  const rows = [
    { key: "image", icon: ImageIcon, title: t("Picture prompt", "وصف الصورة"), text: image },
    { key: "video", icon: Clapperboard, title: t("Video prompt (15 seconds)", "وصف الفيديو (15 ثانية)"), text: video },
  ].filter((r) => r.text?.trim());
  if (!rows.length) return null;
  const copy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 1600); } catch { /* the text can still be selected by hand */ }
  };
  return (
    <section className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-xs" data-testid="creative-prompts">
      <p className="text-muted-foreground">{drawn ? t("The picture above is ready. For a real photo or a video, copy a prompt into your image or video tool and upload what you get.", "الصورة اللي فوق جاهزة. لو عايز صورة حقيقية أو فيديو، انسخ الوصف في أداة الصور أو الفيديو وارفع النتيجة.") : t("Raqimo can't make photos or film yet, but it can publish them. Copy a prompt into your image or video tool, then upload what you get.", "رقيمو لا يصنع صورًا أو فيديو بعد، لكنه ينشرها. انسخ الوصف في أداة الصور أو الفيديو، ثم ارفع النتيجة هنا.")}</p>
      {rows.map(({ key, icon: Icon, title, text }) => (
        <div key={key} className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <b className="flex items-center gap-1.5 text-foreground"><Icon className="size-4 text-primary" aria-hidden="true" />{title}</b>
            <button type="button" onClick={() => void copy(key, text!)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-semibold text-primary hover:bg-muted cursor-pointer" aria-label={`${t("Copy", "نسخ")}: ${title}`}>
              {copied === key ? <Check className="size-4" /> : <Copy className="size-4" />}<span aria-live="polite">{copied === key ? t("Copied", "تم النسخ") : t("Copy", "نسخ")}</span>
            </button>
          </div>
          <p dir={/[\u0600-\u06ff]/.test(text!) ? "rtl" : "ltr"} lang={/[\u0600-\u06ff]/.test(text!) ? "ar" : "en"} className="max-h-28 overflow-y-auto whitespace-pre-wrap text-start text-muted-foreground" tabIndex={0}>{text}</p>
        </div>
      ))}
    </section>
  );
};
