import React, { useState } from "react";
import { X, Banknote, Smartphone, Landmark, CreditCard, Wallet, Check, CalendarClock } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { raqimoApi } from "../../lib/api";
import { formatCurrency } from "../../utils/formatters";
import { Invoice } from "../../types";

type Method = "cash" | "instapay" | "mobile_wallet" | "bank_transfer" | "card";
const METHODS: { id: Method; en: string; ar: string; icon: React.ElementType }[] = [
  { id: "instapay", en: "InstaPay", ar: "إنستاباي", icon: Smartphone },
  { id: "cash", en: "Cash", ar: "نقدًا", icon: Banknote },
  { id: "mobile_wallet", en: "Mobile Wallet", ar: "محفظة إلكترونية", icon: Wallet },
  { id: "bank_transfer", en: "Bank Transfer", ar: "تحويل بنكي", icon: Landmark },
  { id: "card", en: "Card", ar: "بطاقة", icon: CreditCard },
];

/**
 * Mark-Paid card — the founder's flow: how was it paid, full or partial, and if
 * partial, when's the rest due (schedules a reminder). Wired to POST /invoices/:id/pay.
 */
export const MarkPaidModal: React.FC<{ invoice: Invoice | null; onClose: () => void }> = ({ invoice, onClose }) => {
  const { language, refreshData } = useApp();
  const isAr = language === "ar";
  const [method, setMethod] = useState<Method>("instapay");
  const [partial, setPartial] = useState(false);
  const [amount, setAmount] = useState<number>(0);
  const [remainderDate, setRemainderDate] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!invoice) return null;
  const cur = invoice.currency;
  const outstanding = invoice.total; // server is source of truth; full = outstanding
  const payAmount = partial ? amount : outstanding;
  const remaining = Math.max(0, outstanding - payAmount);
  const money = (n: number) => formatCurrency(n, cur, isAr);

  const submit = async () => {
    setError(null);
    if (payAmount <= 0) { setError(isAr ? "أدخل مبلغًا صحيحًا." : "Enter a valid amount."); return; }
    setBusy(true);
    const res = await raqimoApi.payInvoice(invoice.id, {
      amount: payAmount,
      method,
      currency: cur,
      ...(partial && remaining > 0 && remainderDate ? { remainderDueDate: remainderDate } : {}),
    });
    setBusy(false);
    if (!res.success) { setError(res.error || (isAr ? "تعذّر تسجيل الدفعة." : "Couldn't record the payment.")); return; }
    await refreshData();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-[#0D0D0D] rounded-3xl p-6 shadow-2xl border border-white/10 text-white relative">
        <button onClick={onClose} className="absolute top-4 right-4 rtl:right-auto rtl:left-4 p-2 rounded-full text-white/40 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
        <h3 className="text-lg font-black">{isAr ? "تسجيل تحصيل" : "Record payment"}</h3>
        <p className="text-xs text-white/50 mt-0.5">
          {isAr ? `فاتورة ${invoice.invoiceNumber} · ${money(outstanding)}` : `Invoice ${invoice.invoiceNumber} · ${money(outstanding)}`}
        </p>

        {/* 1. Method */}
        <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mt-5 mb-2 font-mono">{isAr ? "كيف تم الدفع؟" : "How was it paid?"}</p>
        <div className="grid grid-cols-3 gap-2">
          {METHODS.map((m) => {
            const Icon = m.icon; const active = method === m.id;
            return (
              <button key={m.id} onClick={() => setMethod(m.id)}
                className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1.5 transition-all ${active ? "bg-brand/15 border-brand text-brand-teal" : "bg-[#141414] border-white/10 text-white/60 hover:text-white"}`}>
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-mono">{isAr ? m.ar : m.en}</span>
              </button>
            );
          })}
        </div>

        {/* 2. Full or partial */}
        <div className="grid grid-cols-2 gap-2 mt-4 p-1 bg-[#050505] rounded-2xl border border-white/5">
          <button onClick={() => setPartial(false)} className={`py-2 rounded-xl text-xs font-bold font-mono ${!partial ? "bg-white text-black" : "text-white/50"}`}>{isAr ? "دفع كامل" : "Full"}</button>
          <button onClick={() => { setPartial(true); if (!amount) setAmount(Math.round(outstanding / 2)); }} className={`py-2 rounded-xl text-xs font-bold font-mono ${partial ? "bg-white text-black" : "text-white/50"}`}>{isAr ? "دفع جزئي" : "Partial"}</button>
        </div>

        {partial && (
          <div className="mt-4 space-y-3">
            <div>
              <label className="text-[11px] text-white/50 font-mono">{isAr ? "المبلغ المدفوع" : "Amount paid"}</label>
              <input type="number" value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} min={0} max={outstanding}
                className="w-full mt-1 bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-brand" />
            </div>
            {remaining > 0 && (
              <div>
                <label className="text-[11px] text-white/50 font-mono flex items-center gap-1.5"><CalendarClock className="w-3.5 h-3.5" />{isAr ? "متى سيسددون الباقي؟" : "When will they pay the rest?"}</label>
                <input type="date" value={remainderDate} onChange={(e) => setRemainderDate(e.target.value)}
                  className="w-full mt-1 bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-brand" />
              </div>
            )}
          </div>
        )}

        {/* Summary */}
        <div className="mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 font-mono leading-relaxed">
          {partial && remaining > 0
            ? (isAr
                ? `دُفع ${money(payAmount)} عبر ${isAr ? METHODS.find(m=>m.id===method)?.ar : ""}. المتبقي ${money(remaining)}${remainderDate ? ` مستحق ${remainderDate} — سنذكّرك` : ""}.`
                : `Paid ${money(payAmount)} by ${METHODS.find(m=>m.id===method)?.en}. Remaining ${money(remaining)}${remainderDate ? ` due ${remainderDate} — we'll remind you` : ""}.`)
            : (isAr ? `سيُسجَّل ${money(payAmount)} كمدفوع بالكامل.` : `${money(payAmount)} will be recorded as paid in full.`)}
        </div>

        {error && <div className="mt-3 text-xs text-rose-400 font-mono">{error}</div>}

        <button onClick={submit} disabled={busy}
          className="mt-4 w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs font-mono flex items-center justify-center gap-2 disabled:opacity-60">
          {busy ? <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
          <span>{isAr ? "تأكيد التحصيل" : "Confirm payment"}</span>
        </button>
      </div>
    </div>
  );
};
