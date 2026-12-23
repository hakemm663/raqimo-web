import { DateField } from "@/src/components/ui/date-field";
import React, { useEffect, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import { X, UploadCloud, Camera, Loader2, Sparkles, AlertCircle, FileText } from "lucide-react";
import { raqimoApi } from "../../lib/api";
import { businessToday, formatCurrency } from "../../utils/formatters";
import { SUGGESTED_EXPENSE_CATEGORIES } from "../../types";

/** Downscale a photo to ≤1600px JPEG — receipts stay readable, uploads stay small. */
async function toJpeg(file: File, maxSide = 1600, quality = 0.85): Promise<{ blob: Blob; base64: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("unreadable"));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob: Blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", quality));
    const base64 = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
      r.readAsDataURL(blob);
    });
    return { blob, base64 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Scan a receipt: Raqimo reads the photo (amount, date, what it was for) and
 * prefills an expense for the owner to check. Nothing is saved until they press
 * Save; the photo is then stored privately and attached to that expense.
 * If reading fails, the owner fills the form by hand — the photo is still kept.
 */
export const ReceiptScanModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { language, currency, addExpense, uploadExpenseReceipt } = useApp();
  const isAr = language === "ar";
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Other");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(businessToday());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const reset = () => {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setScanNote(null);
    setAmount("");
    setCategory("Other");
    setTitle("");
    setDate(businessToday());
    setError(null);
  };

  useEffect(() => { if (!isOpen) reset(); }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const accept = async (f: File) => {
    setError(null);
    setScanNote(null);
    const okTypes = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];
    if (!okTypes.includes(f.type)) return setError(isAr ? "اختر صورة (JPG/PNG/WEBP) أو ملف PDF." : "Choose a photo (JPG, PNG, WEBP) or a PDF.");
    if (f.size > 8 * 1024 * 1024) return setError(isAr ? "الملف أكبر من 8 ميجابايت." : "The file is larger than 8 MB.");
    setFile(f);
    if (f.type === "application/pdf" || f.type === "image/heic") {
      setPreview(null);
      setScanNote(isAr ? "سيُرفق الملف بالمصروف. القراءة التلقائية تعمل مع صور JPG/PNG." : "The file will be attached. Automatic reading works with JPG/PNG photos.");
      return;
    }
    setPreview(URL.createObjectURL(f));
    setScanning(true);
    try {
      const { base64 } = await toJpeg(f);
      const res = await raqimoApi.scanReceipt(base64, "image/jpeg");
      if (!res.success || !res.data) {
        setScanNote(res.error || (isAr ? "تعذّرت قراءة الإيصال — أدخل البيانات يدويًا." : "We couldn't read that receipt — fill it in below."));
      } else if (!res.data.isReceipt) {
        setScanNote(isAr ? "لا يبدو أنها صورة إيصال — أدخل البيانات يدويًا." : "That doesn't look like a receipt — fill it in below.");
      } else {
        const d = res.data.draft;
        if (d.amount) setAmount(String(d.amount));
        if (d.category) setCategory(d.category);
        if (d.description) setTitle(d.description);
        if (d.spentAt) setDate(d.spentAt);
        setScanNote(res.data.confidence === "high"
          ? (isAr ? "قرأنا الإيصال — راجع البيانات ثم احفظ." : "We read the receipt — check the details, then save.")
          : (isAr ? "قرأنا بعض البيانات — تأكد منها جيدًا قبل الحفظ." : "We read some details — please double-check them before saving."));
      }
    } catch {
      setScanNote(isAr ? "تعذّرت قراءة الصورة — أدخل البيانات يدويًا." : "We couldn't read that image — fill it in below.");
    } finally {
      setScanning(false);
    }
  };

  const save = async () => {
    setError(null);
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError(isAr ? "أدخل المبلغ." : "Enter the amount.");
    if (date > businessToday()) return setError(isAr ? "التاريخ لا يمكن أن يكون في المستقبل." : "The date can't be in the future.");
    setSaving(true);
    const res = await addExpense({ title: title.trim() || undefined, amount: Number(value.toFixed(2)), category, date, currency });
    if (!res.ok) {
      setSaving(false);
      return setError(res.error);
    }
    if (file) {
      // Store a compact JPEG for photos; PDFs/HEIC as they are.
      let upload: File = file;
      if (file.type.startsWith("image/") && file.type !== "image/heic") {
        try {
          const { blob } = await toJpeg(file);
          upload = new File([blob], "receipt.jpg", { type: "image/jpeg" });
        } catch { /* keep the original */ }
      }
      const up = await uploadExpenseReceipt(res.data.id, upload);
      if (!up.success) {
        setSaving(false);
        // The expense IS saved — be precise about what didn't work.
        return setError(isAr ? `حُفظ المصروف، لكن لم يُرفق الإيصال: ${up.error}` : `The expense was saved, but the receipt wasn't attached: ${up.error}`);
      }
    }
    setSaving(false);
    onClose();
  };

  return (
    <div className="rq-overlay rq-modal rq-scrim fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="scan-title" onClick={() => !saving && onClose()}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-[#0D0D0D] rounded-3xl p-6 border border-white/10 text-white relative space-y-4">
        <button onClick={onClose} disabled={saving} aria-label={isAr ? "إغلاق" : "Close"} className="absolute top-4 end-4 p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
        <div>
          <h3 id="scan-title" className="text-lg font-black">{isAr ? "مسح إيصال" : "Scan a receipt"}</h3>
          <p className="text-xs text-white/65 mt-0.5">{isAr ? "صوّر الإيصال وسنقرأ المبلغ والتاريخ لك." : "Snap the receipt and we'll read the amount and date for you."}</p>
        </div>

        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && accept(e.target.files[0])} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => e.target.files?.[0] && accept(e.target.files[0])} />

        {!file ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) accept(f); }}
            className={`p-8 rounded-2xl border-2 border-dashed text-center transition-colors ${dragging ? "border-emerald-500 bg-emerald-500/5" : "border-white/10"}`}
          >
            <UploadCloud className="w-8 h-8 text-white/60 mx-auto" aria-hidden="true" />
            <p className="text-sm text-white/70 mt-3">{isAr ? "اسحب الصورة هنا أو" : "Drop a photo here, or"}</p>
            <div className="flex justify-center gap-2 mt-3">
              <button onClick={() => fileRef.current?.click()} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold">{isAr ? "اختر ملفًا" : "Choose a file"}</button>
              <button onClick={() => cameraRef.current?.click()} className="px-4 py-2 rounded-xl bg-emerald-500 text-black text-xs font-black flex items-center gap-1.5 sm:hidden">
                <Camera className="w-4 h-4" /> {isAr ? "الكاميرا" : "Camera"}
              </button>
            </div>
            <p className="text-[10.5px] text-white/60 mt-3">{isAr ? "JPG أو PNG أو PDF حتى 8 ميجابايت. يُحفظ الإيصال بشكل خاص." : "JPG, PNG or PDF up to 8 MB. Receipts are stored privately."}</p>
          </div>
        ) : (
          <div className="flex gap-3 items-start">
            <div className="w-24 h-32 rounded-xl overflow-hidden bg-white/5 border border-white/10 shrink-0 flex items-center justify-center">
              {preview ? <img src={preview} alt={isAr ? "معاينة الإيصال" : "Receipt preview"} className="w-full h-full object-cover" /> : <FileText className="w-8 h-8 text-white/60" />}
            </div>
            <div className="flex-1 min-w-0 text-xs">
              <div className="font-bold truncate">{file.name}</div>
              {scanning ? (
                <div className="mt-2 flex items-center gap-2 text-white/60"><Loader2 className="w-4 h-4 animate-spin" />{isAr ? "نقرأ الإيصال…" : "Reading the receipt…"}</div>
              ) : scanNote ? (
                <div className="mt-2 flex items-start gap-2 text-white/70"><Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />{scanNote}</div>
              ) : null}
              <button onClick={reset} disabled={saving || scanning} className="mt-2 text-[11px] font-bold text-white/65 hover:text-white underline">{isAr ? "اختر صورة أخرى" : "Use a different photo"}</button>
            </div>
          </div>
        )}

        {file && !scanning && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="scan-amount" className="block text-[11px] font-bold text-white/60">{isAr ? "المبلغ" : "Amount"} ({currency})</label>
                <input id="scan-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                  className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono font-bold focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label htmlFor="scan-date" className="block text-[11px] font-bold text-white/60">{isAr ? "التاريخ" : "Date"}</label>
                <DateField id="scan-date" max={businessToday()} value={date} onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
              </div>
            </div>
            <div>
              <label htmlFor="scan-cat" className="block text-[11px] font-bold text-white/60">{isAr ? "التصنيف" : "Category"}</label>
              <input id="scan-cat" list="scan-cats" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
              <datalist id="scan-cats">{SUGGESTED_EXPENSE_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
            <div>
              <label htmlFor="scan-title" className="block text-[11px] font-bold text-white/60">{isAr ? "الوصف" : "Description"}</label>
              <input id="scan-title" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)}
                className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
            </div>
          </div>
        )}

        {error && <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{error}</p>}

        {file && !scanning && (
          <button onClick={save} disabled={saving} className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm disabled:opacity-50 flex items-center justify-center gap-2">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? (isAr ? "جارٍ الحفظ…" : "Saving…") : isAr ? `حفظ المصروف ${Number(amount) > 0 ? formatCurrency(Number(amount), currency, true) : ""}` : `Save expense ${Number(amount) > 0 ? formatCurrency(Number(amount), currency, false) : ""}`}
          </button>
        )}
      </div>
    </div>
  );
};
