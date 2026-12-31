import { DateField } from "@/src/components/ui/date-field";
import React, { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { SelectField } from "@/src/components/ui/select-field";
import { useApp } from "../../context/AppContext";
import { accountsFor, PickField, usePick } from "../../features/accounts/LinkFields";
import { businessToday } from "../../utils/formatters";
import { Expense, SUGGESTED_EXPENSE_CATEGORIES } from "../../types";

type PaidFrom = NonNullable<Expense["paidFrom"]>;
const PAID_FROM: { id: PaidFrom; en: string; ar: string }[] = [
  { id: "cash", en: "Cash", ar: "نقدًا" }, { id: "bank", en: "Bank or InstaPay", ar: "البنك أو إنستاباي" }, { id: "wallet", en: "Mobile wallet", ar: "محفظة إلكترونية" },
  { id: "card", en: "Card", ar: "بطاقة" }, { id: "unpaid", en: "Not paid yet", ar: "لم يُدفع بعد" },
];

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
  const [vat, setVat] = useState("");
  const [paid, setPaid] = useState<PaidFrom>("cash");
  const [supplier, setSupplier] = useState(""); const [account, setAccount] = useState(""); const [center, setCenter] = useState("");
  const pick = usePick(open); const accounts = accountsFor(pick, paid);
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
      setVat(expense.vatAmount ? String(expense.vatAmount) : "");
      setPaid(expense.paidFrom ?? "cash"); setSupplier(expense.supplierId ?? ""); setAccount(expense.moneyAccountId ?? ""); setCenter(expense.costCenterId ?? "");
    } else {
      setTitle(prefill?.title ?? "");
      setAmount(prefill?.amount ? String(prefill.amount) : "");
      setCategory(prefill?.category ?? "Other");
      setDate(prefill?.date ?? businessToday());
      setVat("");
      setPaid("cash"); setSupplier(""); setAccount(""); setCenter("");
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
    const tax = Number(vat || 0);
    if (!Number.isFinite(tax) || tax >= value) return setError(isAr ? "الضريبة جزء من المبلغ، فيجب أن تكون أقل منه." : "The VAT is part of the amount, so it must be smaller.");
    setBusy(true);
    const books = {
      ...(tax !== (expense?.vatAmount ?? 0) ? { vatAmount: Number(tax.toFixed(2)) } : {}),
      ...(paid !== (expense?.paidFrom ?? "cash") ? { paidFrom: paid, ...(expense?.paidFrom === "unpaid" ? { paidOn: businessToday() } : {}) } : {}),
    };
    // An account of another kind (chosen before "how it was paid" changed) is never sent.
    // One that was not touched stays as it is, also when it is switched off now or the list did not load.
    const same = !!expense && account === (expense.moneyAccountId ?? "") && paid === (expense.paidFrom ?? "cash");
    const from = same || accounts.some((a) => a.id === account) ? account : "";
    for (const [k, now, was] of [["supplierId", supplier, expense?.supplierId], ["moneyAccountId", from, expense?.moneyAccountId], ["costCenterId", center, expense?.costCenterId]] as const)
      if (now !== (was ?? "")) Object.assign(books, { [k]: now || null });
    const input = { title: title.trim() || undefined, amount: Number(value.toFixed(2)), category: category.trim(), date, ...books };
    const res = expense ? await updateExpense(expense.id, input) : await addExpense({ ...input, currency });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onSaved?.(res.data);
    onClose();
  };

  const presets = SUGGESTED_EXPENSE_CATEGORIES as readonly string[];
  return (
    <div className="rq-scrim fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="exp-title" onClick={() => !busy && onClose()}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md max-h-[92vh] overflow-y-auto rq-panel rounded-3xl p-6 border border-white/10 text-white relative space-y-4">
        <button type="button" onClick={onClose} disabled={busy} aria-label={isAr ? "إغلاق" : "Close"} className="absolute top-4 end-4 p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
        <h3 id="exp-title" className="text-lg font-black">{expense ? (isAr ? "تعديل المصروف" : "Edit expense") : isAr ? "مصروف جديد" : "New expense"}</h3>

        <div>
          <label htmlFor="exp-amount" className="block text-[11px] font-bold text-white/60">{isAr ? "المبلغ" : "Amount"} ({expense?.currency ?? currency})</label>
          <input id="exp-amount" inputMode="decimal" required autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-4 py-3 text-lg font-mono font-bold focus:outline-none focus:border-cyan-500" />
        </div>

        <div>
          <span className="block text-[11px] font-bold text-white/60">{isAr ? "التصنيف" : "Category"}</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {presets.map((c) => (
              <button type="button" key={c} onClick={() => setCategory(c)} aria-pressed={category === c}
                className={`rqx-chip ${category === c ? "is-on" : ""}`}>
                {isAr ? AR_CATEGORY[c] ?? c : c}
              </button>
            ))}
          </div>
          {!presets.includes(category) && (
            <input aria-label={isAr ? "تصنيف مخصص" : "Custom category"} value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)}
              className="mt-2 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
          )}
        </div>

        <div>
          <label htmlFor="exp-desc" className="block text-[11px] font-bold text-white/60">{isAr ? "الوصف (اختياري)" : "Description (optional)"}</label>
          <input id="exp-desc" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} placeholder={isAr ? "مثال: اشتراك الإنترنت" : "e.g. Internet subscription"}
            className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
        </div>

        <div>
          <label htmlFor="exp-date" className="block text-[11px] font-bold text-white/60">{isAr ? "التاريخ" : "Date"}</label>
          <DateField id="exp-date" max={businessToday()} value={date} onChange={(e) => setDate(e.target.value)}
            className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="exp-paid" className="block text-[11px] font-bold text-white/60">{isAr ? "كيف دُفع" : "Paid from"}</label>
            <SelectField id="exp-paid" value={paid} onChange={(e) => setPaid(e.target.value as PaidFrom)} className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm">
              {PAID_FROM.map((p) => <option key={p.id} value={p.id}>{isAr ? p.ar : p.en}</option>)}
            </SelectField>
          </div>
          <div>
            <label htmlFor="exp-vat" className="block text-[11px] font-bold text-white/60">{isAr ? "منها ضريبة قيمة مضافة (اختياري)" : "VAT inside it (optional)"}</label>
            <input id="exp-vat" inputMode="decimal" value={vat} onChange={(e) => setVat(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0"
              className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
          </div>
        </div>

        {(pick.suppliers.length > 0 || pick.centers.length > 0 || accounts.length > 0) && <div className="grid gap-4 sm:grid-cols-2">
          <PickField id="exp-supplier" label={isAr ? "المورد (اختياري)" : "Supplier (optional)"} none="—" value={supplier} onChange={setSupplier} options={pick.suppliers} />
          <PickField id="exp-center" label={isAr ? "مركز التكلفة (اختياري)" : "Cost centre (optional)"} none="—" value={center} onChange={setCenter} options={pick.centers} />
          <PickField id="exp-account" label={isAr ? "من أي حساب" : "From which account"} none={isAr ? "الحساب الأساسي" : "The main account"} value={account} onChange={setAccount} options={accounts} />
        </div>}

        {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">{error}</p>}

        <button type="submit" disabled={busy} className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm disabled:opacity-50 flex items-center justify-center gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {busy ? (isAr ? "جارٍ الحفظ…" : "Saving…") : isAr ? "حفظ المصروف" : "Save expense"}
        </button>
      </form>
    </div>
  );
};
