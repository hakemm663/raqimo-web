import React, { useEffect, useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import { useCrm } from "../crm/shared";
import { btnGhost, btnPrimary, Modal } from "../hr/ui";
import { BrandIcon } from "./brands";
import { statusFile } from "./chatCards";

/**
 * WhatsApp gives no app a way to post a Status, and unofficial tools get numbers banned. So this does what a phone does:
 * it hands the picture or video to WhatsApp, and the person taps "My status". It never says "published".
 */
export const ShareStatus: React.FC<{ url: string; video: boolean; caption: string; onClose: () => void }> = ({ url, video, caption, onClose }) => {
  const { t, pushToast } = useCrm();
  const [file, setFile] = useState<File | null>(null);
  const [lost, setLost] = useState(false);
  const [blob, setBlob] = useState<string | null>(null);
  // Fetched before the tap: the share sheet opens only straight from a tap.
  useEffect(() => {
    let on = true; let made: string | null = null;
    fetch(url).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); const b = await r.blob(); if (!on) return; made = URL.createObjectURL(b); setBlob(made); setFile(new File([b], statusFile(url, b.type), { type: b.type })); }).catch(() => on && setLost(true));
    return () => { on = false; if (made) URL.revokeObjectURL(made); };
  }, [url]);
  const can = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  const copy = async () => { try { await navigator.clipboard.writeText(caption); return true; } catch { return false; } };
  const share = async () => {
    if (!file) return;
    // WhatsApp drops the text that comes with a file on some phones: it is on the clipboard too.
    if (caption) void copy();
    try { await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name !== "AbortError") pushToast(t("Your device did not open the share window. Download the file instead.", "جهازك مفتحش نافذة المشاركة. نزّل الملف بدلها."), "warning"); }
  };
  return (
    <Modal title={t("WhatsApp Status", "حالة واتساب")} onClose={onClose}>
      <div className="mx-auto aspect-[9/16] max-h-[42vh] overflow-hidden rounded-3xl bg-black">
        {video ? <video src={blob ?? url} controls muted playsInline className="size-full object-contain" /> : <img src={blob ?? url} alt={t("The picture for your Status", "صورة الحالة")} className="size-full object-contain" />}
      </div>
      {can ? (
        <p className="text-xs text-white/65">{t("Tap Share, choose WhatsApp, then My status. WhatsApp lets only you post a Status, so the last tap is yours.", "اضغط مشاركة، اختار واتساب، وبعدها «حالتي». واتساب بيسمح لك إنت بس تنشر الحالة، فآخر ضغطة عليك.")}</p>
      ) : (
        <ol className="list-decimal space-y-1 ps-5 text-xs text-white/65">
          <li>{t("Download the file here, or open Raqimo on your phone and share it in one tap.", "نزّل الملف من هنا، أو افتح رقيمو على موبايلك وشاركه بضغطة.")}</li>
          <li>{t("Open WhatsApp and go to Status (Updates).", "افتح واتساب وادخل على الحالات (المستجدات).")}</li>
          <li>{t("Add the file, paste the text and post it.", "أضف الملف والصق النص وانشر.")}</li>
        </ol>
      )}
      {lost && <p role="alert" className="text-xs text-amber-400">{t("The file could not be prepared here.", "تعذر تجهيز الملف هنا.")} <a className="underline" href={url} target="_blank" rel="noreferrer">{t("Open it in a new tab", "افتحه في صفحة جديدة")}</a></p>}
      <div className="flex flex-wrap justify-end gap-2">
        {caption && <button className={`${btnGhost} min-h-11`} onClick={async () => pushToast((await copy()) ? t("Text copied.", "تم نسخ النص.") : t("Could not copy. Select the text and copy it yourself.", "تعذر النسخ. حدد النص وانسخه بنفسك."), "info")}><Copy className="size-3.5" />{t("Copy text", "انسخ النص")}</button>}
        {blob && file && <a className={`${can ? btnGhost : btnPrimary} min-h-11`} href={blob} download={file.name}><Download className="size-3.5" />{t("Download", "تنزيل")}</a>}
        {can && <button className={`${btnPrimary} min-h-11`} onClick={() => void share()}><Share2 className="size-3.5" />{t("Share", "مشاركة")}</button>}
      </div>
    </Modal>
  );
};

export const StatusButton: React.FC<{ onClick: () => void; label?: boolean }> = ({ onClick, label }) => {
  const { t } = useCrm(); const name = t("Share to WhatsApp Status", "شارك في حالة واتساب");
  return <button type="button" className={`${btnGhost} min-h-11 min-w-11`} onClick={onClick} aria-label={name} title={name}><BrandIcon brand="whatsapp" size={14} />{label && name}</button>;
};
