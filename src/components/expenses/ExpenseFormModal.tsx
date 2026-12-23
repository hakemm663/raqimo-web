import { DateField } from "@/src/components/ui/date-field";
import React, { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { businessToday } from "../../utils/formatters";
import { Expense, SUGGESTED_EXPENSE_CATEGORIES } from "../../types";

export const AR_CATEGORY: Record<string, string> = {
  Rent: "إيجار", Salaries: "رواتب", Utilities: "مرافق (كهرباء/إنترنت)", Supplies: "مستلزمات", Software: "برامج واشتراكات",
  Marketing: "تسويق", Transport: "مواصلات", Maintenance: "صيانة", Other: "أخرى",
};

/**
 * Create or edit an expense. Prefill comes from the receipt scanner; nothing
 * is saved until the owner presses Save, and the list only changes after the
 * server confirms.
 */
export const ExpenseFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  expense?: Expense | null;
  prefill?: { amount?: number | null; title?: string | null; category?: string | null; date?: string | null };
  onSaved?: (e: Expense) => void;
}> = ({ open, onClose, expense, prefill, onSaved }) => {
  const { language, currency, addExpense, updateExpense } = useApp();
  const isAr = language === "ar";
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Other");
  const [date, setDate] = useState(businessToday());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (expense) {
      setTitle(expense.title === expense.category ? "" : expense.title);
      setAmount(String(expense.amount));
      setCategory(expense.category);
      setDate(expense.date || businessToday());
    } else {
      setTitle(prefill?.title ?? "");
      setAmount(prefill?.amount ? String(prefill.amount) : "");
      setCategory(prefill?.category ?? "Other");
      setDate(prefill?.date ?? businessToday());
    }
  }, [open, expense?.id, prefill?.amount, prefill?.title, prefill?.category, prefill?.date]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError(isAr ? "أدخل مبلغًا أكبر من صفر." : "Enter an amount greater than zero.");
    if (date > businessToday()) return setError(isAr ? "التاريخ لا يمكن أن يكون في المستقبل." : "The date can't be in the future.");
    if (!category.trim()) return setError(isAr ? "اختر تصنيفًا." : "Choose a category.");
    setBusy(true);
    const input = { title: title.trim() || undefined, amount: Number(value.toFixed(2)), category: category.trim(), date };
    const res = expense ? await updateExpense(expense.id, input) : await addExpense({ ...input, currency });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onSaved?.(res.data);
    onClose();
  };

  const presets = SUGGESTED_EXPENSE_CATEGORIES as readonly string[];
  return (
    <div className="rq-scrim fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="exp-title" onClick={() => !busy && onClose()}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0D0D0D] rounded-3xl p-6 border border-white/10 text-white relative space-y-4">
        <button type="button" onClick={onClose} disabled={busy} aria-label={isAr ? "إغلاق" : "Close"} className="absolute top-4 end-4 p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
        <h3 id="exp-title" className="text-lg font-black">{expense ? (isAr ? "تعديل المصروف" : "Edit expense") : isAr ? "مصروف جديد" : "New expense"}</h3>

        <div>
          <label htmlFor="exp-amount" className="block text-[11px] font-bold text-white/60">{isAr ? "المبلغ" : "Amount"} ({expense?.currency ?? currency})</label>
          <input id="exp-amount" inputMode="decimal" required autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-4 py-3 text-lg font-mono font-bold focus:outline-none focus:border-emerald-500" />
        </div>

        <div>
          <span className="block text-[11px] font-bold text-white/60">{isAr ? "التصنيف" : "Category"}</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {presets.map((c) => (
              <button type="button" key={c} onClick={() => setCategory(c)} aria-pressed={category === c}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${category === c ? "bg-emerald-500 text-black border-emerald-500" : "bg-white/5 text-white/65 border-white/10 hover:text-white"}`}>
                {isAr ? AR_CATEGORY[c] ?? c : c}
              </button>
            ))}
          </div>
          {!presets.includes(category) && (
            <input aria-label={isAr ? "تصنيف مخصص" : "Custom category"} value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)}
              className="mt-2 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
          )}
        </div>

        <div>
          <label htmlFor="exp-desc" className="block text-[11px] font-bold text-white/60">{isAr ? "الوصف (اختياري)" : "Description (optional)"}</label>
          <input id="exp-desc" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} placeholder={isAr ? "مثال: اشتراك الإنترنت" : "e.g. Internet subscription"}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
        </div>

        <div>
          <label htmlFor="exp-date" className="block text-[11px] font-bold text-white/60">{isAr ? "التاريخ" : "Date"}</label>
          <DateField id="exp-date" max={businessToday()} value={date} onChange={(e) => setDate(e.target.value)}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
        </div>

        {error && <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">{error}</p>}

        <button type="submit" disabled={busy} className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm disabled:opacity-50 flex items-center justify-center gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {busy ? (isAr ? "جارٍ الحفظ…" : "Saving…") : isAr ? "حفظ المصروف" : "Save expense"}
        </button>
      </form>
    </div>
  );
};
