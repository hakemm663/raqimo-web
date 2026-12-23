import React, { useState } from "react";
import { Check, Pencil, X } from "lucide-react";

/** Monthly spending budget: set it, change it, and see how much of it is used. */
export const BudgetBar: React.FC<{ spent: number; budget: number | null; money: (n: number) => string; isAr: boolean; onSave: (v: number | null) => Promise<string | null> }> =
  ({ spent, budget, money, isAr, onSave }) => {
    const [editing, setEditing] = useState(false);
    const [val, setVal] = useState(budget != null ? String(budget) : "");
    const [err, setErr] = useState<string | null>(null);
    const save = async () => {
      const t = val.trim();
      const n = t === "" ? null : Number(t);
      if (n != null && (!isFinite(n) || n < 0)) { setErr(isAr ? "أدخل مبلغًا صحيحًا." : "Enter a valid amount."); return; }
      const e = await onSave(n);
      if (e) setErr(e); else { setErr(null); setEditing(false); }
    };
    if (editing) {
      return (
        <div className="flex items-center gap-2 p-3 rounded-2xl rq-inset border border-white/10">
          <label htmlFor="budget" className="text-xs text-white/60 shrink-0">{isAr ? "ميزانية المصروفات الشهرية" : "Monthly spending budget"}</label>
          <input id="budget" type="number" min={0} step="0.01" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} dir="ltr"
            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl rq-panel border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500/50" placeholder={isAr ? "اتركه فارغًا للإلغاء" : "Leave empty to remove"} />
          <button onClick={save} aria-label={isAr ? "حفظ" : "Save"} className="p-2 rounded-xl bg-emerald-500 text-black"><Check className="w-3.5 h-3.5" /></button>
          <button onClick={() => { setEditing(false); setErr(null); }} aria-label={isAr ? "إلغاء" : "Cancel"} className="p-2 rounded-xl bg-white/5 text-white/60"><X className="w-3.5 h-3.5" /></button>
          {err && <span role="alert" className="text-[11px] text-rose-300">{err}</span>}
        </div>
      );
    }
    if (budget == null) {
      return (
        <button onClick={() => setEditing(true)} className="w-full p-3 rounded-2xl border border-dashed border-white/10 text-xs text-white/65 hover:text-white hover:border-white/20">
          {isAr ? "حدّد ميزانية شهرية لمصروفاتك لتعرف متى تقترب منها" : "Set a monthly spending budget to see when you're getting close"}
        </button>
      );
    }
    const pct = budget > 0 ? Math.round((spent / budget) * 100) : 100;
    const over = spent > budget;
    return (
      <div className="p-3 rounded-2xl rq-inset border border-white/5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-white/60">{isAr ? "من ميزانية الشهر" : "of this month's budget"} <span className="font-bold text-white">{money(budget)}</span></span>
          <span className="flex items-center gap-2">
            <span className={`font-bold ${over ? "text-rose-400" : pct >= 80 ? "text-amber-400" : "text-emerald-400"}`} dir="ltr">{pct}%</span>
            <button onClick={() => setEditing(true)} aria-label={isAr ? "تعديل الميزانية" : "Edit budget"} className="p-1 rounded-lg text-white/60 hover:text-white"><Pencil className="w-3 h-3" /></button>
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/5 overflow-hidden"><div className={`h-full rounded-full ${over ? "bg-rose-500" : pct >= 80 ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
        {over && <p className="text-[11px] text-rose-300">{isAr ? `تجاوزت الميزانية بـ ${money(spent - budget)}.` : `You're ${money(spent - budget)} over budget.`}</p>}
      </div>
    );
  };
