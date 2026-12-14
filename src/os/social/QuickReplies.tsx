import React, { useMemo, useState } from "react";
import { Edit3, MessageSquareText, Plus, Trash2 } from "lucide-react";
import { btnDanger, btnGhost, btnPrimary, Field, input, Modal, useLoad } from "../hr/ui";
import { useCrm } from "../crm/shared";
import { QuickReply, socialApi } from "./socialApi";

/** Saved answers: type "/" in the reply box to pick one, or manage them from the button. */
export function useQuickReplies() {
  return useLoad(() => socialApi.quickReplies(), []);
}

/** Suggestions shown above the reply box while the text starts with "/". */
export const QuickReplyMenu: React.FC<{ text: string; items: QuickReply[]; onPick: (body: string) => void }> = ({ text, items, onPick }) => {
  const { t } = useCrm();
  const q = text.startsWith("/") ? text.slice(1).trim().toLowerCase() : null;
  const matches = useMemo(() => (q === null ? [] : items.filter((r) => r.shortcut.startsWith(q) || r.body.toLowerCase().includes(q)).slice(0, 6)), [q, items]);
  if (q === null) return null;
  return (
    <div className="absolute bottom-full mb-2 inset-x-0 rounded-2xl bg-[#0F0F0F] border border-white/10 shadow-2xl p-1.5 z-10" role="listbox" aria-label={t("Saved replies", "الردود المحفوظة")}>
      {matches.length === 0 ? (
        <p className="px-2 py-1.5 text-[11px] text-white/50">{items.length ? t("No saved reply matches.", "لا يوجد رد محفوظ مطابق.") : t("No saved replies yet — add them from the saved replies button.", "لا توجد ردود محفوظة بعد — أضفها من زر الردود المحفوظة.")}</p>
      ) : matches.map((r) => (
        <button key={r.id} type="button" role="option" aria-selected="false" onMouseDown={(e) => { e.preventDefault(); onPick(r.body); }}
          className="w-full text-start px-2 py-1.5 rounded-xl hover:bg-white/5 cursor-pointer">
          <span className="text-[11px] font-bold text-cyan-400" dir="ltr">/{r.shortcut}</span>
          <span className="block text-[11px] text-white/70 truncate" dir="auto">{r.body}</span>
        </button>
      ))}
    </div>
  );
};

/** Pick, add, edit and delete saved replies. */
export const QuickRepliesModal: React.FC<{ items: QuickReply[]; canWrite: boolean; onClose: () => void; onPick: (body: string) => void; onChanged: () => void }> = ({ items, canWrite, onClose, onPick, onChanged }) => {
  const { t, fail, pushToast } = useCrm();
  const [form, setForm] = useState<{ id?: string; shortcut: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!form) return;
    setBusy(true);
    try {
      const body = { shortcut: form.shortcut, body: form.body };
      if (form.id) await socialApi.updateQuickReply(form.id, body); else await socialApi.addQuickReply(body);
      pushToast(t("Saved.", "تم الحفظ."), "success"); setForm(null); onChanged();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const remove = async (id: string) => { try { await socialApi.removeQuickReply(id); onChanged(); } catch (e) { fail(e); } };

  return (
    <Modal title={t("Saved replies", "الردود المحفوظة")} onClose={onClose}>
      {form ? (
        <div className="space-y-3">
          <Field label={t("Shortcut", "الاختصار")} hint={t("Type /shortcut in the reply box. Lowercase letters, numbers, - or _.", "اكتب /الاختصار في خانة الرد. حروف إنجليزية صغيرة وأرقام و - أو _.")}>
            <input className={input} dir="ltr" value={form.shortcut} maxLength={30} placeholder="price" onChange={(e) => setForm({ ...form, shortcut: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "") })} />
          </Field>
          <Field label={t("Message", "الرسالة")}>
            <textarea className={input} rows={4} dir="auto" maxLength={2000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <button className={btnGhost} onClick={() => setForm(null)}>{t("Back", "رجوع")}</button>
            <button className={btnPrimary} disabled={busy || !form.shortcut || !form.body.trim()} onClick={save}>{t("Save", "حفظ")}</button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {items.length === 0 && <p className="text-xs text-white/55">{t("Save the answers you send every day — prices, address, delivery times — and send them in one tap.", "احفظ الإجابات التي ترسلها يوميًا — الأسعار والعنوان ومواعيد التوصيل — وأرسلها بضغطة.")}</p>}
          {items.map((r) => (
            <div key={r.id} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-start gap-2">
              <button type="button" className="flex-1 min-w-0 text-start cursor-pointer" onClick={() => { onPick(r.body); onClose(); }}>
                <span className="text-[11px] font-bold text-cyan-400" dir="ltr">/{r.shortcut}</span>
                <span className="block text-xs text-white/80 whitespace-pre-wrap" dir="auto">{r.body}</span>
              </button>
              {canWrite && <>
                <button className={btnGhost} aria-label={t("Edit", "تعديل")} onClick={() => setForm({ id: r.id, shortcut: r.shortcut, body: r.body })}><Edit3 className="w-3.5 h-3.5" /></button>
                <button className={btnDanger} aria-label={t("Delete", "حذف")} onClick={() => void remove(r.id)}><Trash2 className="w-3.5 h-3.5" /></button>
              </>}
            </div>
          ))}
          {canWrite && <button className={btnGhost} onClick={() => setForm({ shortcut: "", body: "" })}><Plus className="w-3.5 h-3.5" />{t("New saved reply", "رد محفوظ جديد")}</button>}
        </div>
      )}
    </Modal>
  );
};

export const QuickRepliesButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { t } = useCrm();
  return <button type="button" className={btnGhost} title={t("Saved replies", "الردود المحفوظة")} aria-label={t("Saved replies", "الردود المحفوظة")} onClick={onClick}><MessageSquareText className="w-4 h-4" /></button>;
};
