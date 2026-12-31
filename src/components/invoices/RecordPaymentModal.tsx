import { DateField } from "@/src/components/ui/date-field";
import React, { useEffect, useState } from "react";
import { X, Banknote, Smartphone, Landmark, CreditCard, Wallet, CalendarClock, FileCheck2, CircleEllipsis } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { businessToday, formatCurrency } from "../../utils/formatters";
import { accountsFor, PickField, usePick } from "../../features/accounts/LinkFields";
import { Invoice, PaymentMethod } from "../../types";

const METHODS: { id: PaymentMethod; en: string; ar: string; icon: React.ElementType }[] = [
  { id: "instapay", en: "InstaPay", ar: "إنستاباي", icon: Smartphone },
  { id: "cash", en: "Cash", ar: "نقدًا", icon: Banknote },
  { id: "mobile_wallet", en: "Mobile wallet", ar: "محفظة إلكترونية", icon: Wallet },
  { id: "bank_transfer", en: "Bank transfer", ar: "تحويل بنكي", icon: Landmark },
  { id: "card", en: "Card", ar: "بطاقة", icon: CreditCard },
  { id: "cheque", en: "Cheque", ar: "شيك", icon: FileCheck2 },
  { id: "other", en: "Other", ar: "أخرى", icon: CircleEllipsis },
];

/**
 * Record money received against an invoice. Defaults to the full balance still
 * due (not the invoice total — that would overpay a partly-paid invoice). The
 * database rejects overpayments and payments on void/draft invoices; this form
 * explains those rules before the user hits them.
 */
export const RecordPaymentModal: React.FC<{ invoice: Invoice | null; onClose: () => void; onDone?: (inv: Invoice) => void }> = ({ invoice, onClose, onDone }) => {
  const { language, recordPayment } = useApp();
  const isAr = language === "ar";
  const [method, setMethod] = useState<PaymentMethod>("instapay");
  const [amountText, setAmountText] = useState("");
  const [paidOn, setPaidOn] = useState(businessToday());
  const [reference, setReference] = useState("");
  const [remainderDate, setRemainderDate] = useState("");
  const [account, setAccount] = useState(""); const accounts = accountsFor(usePick(!!invoice), method);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (invoice) {
      setAmountText(invoice.balanceDue.toFixed(2));
      setPaidOn(businessToday());
      setReference("");
      setRemainderDate(""); setAccount("");
      setError(null);
    }
  }, [invoice?.id]);

  useEffect(() => {
    if (!invoice) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [invoice, busy, onClose]);

  if (!invoice) return null;
  const cur = invoice.currency;
  const money = (n: number) => formatCurrency(n, cur, isAr);
  const amount = Number(amountText);
  const valid = Number.isFinite(amount) && amount > 0;
  const remaining = valid ? Math.max(0, Number((invoice.balanceDue - amount).toFixed(2))) : invoice.balanceDue;
  const tooMuch = valid && amount > invoice.balanceDue + 0.005;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!valid) return setError(isAr ? "أدخل مبلغًا أكبر من صفر." : "Enter an amount greater than zero.");
    if (tooMuch) return setError(isAr ? `المتبقي على الفاتورة ${money(invoice.balanceDue)} فقط.` : `Only ${money(invoice.balanceDue)} is still due on this invoice.`);
    if (paidOn > businessToday()) return setError(isAr ? "تاريخ الدفع لا يمكن أن يكون في المستقبل." : "The payment date can't be in the future.");
    setBusy(true);
    const res = await recordPayment(invoice.id, {
      amount: Number(amount.toFixed(2)),
      method,
      paidAt: paidOn === businessToday() ? undefined : `${paidOn}T12:00:00Z`,
      reference: reference.trim() || undefined,
      moneyAccountId: accounts.some((a) => a.id === account) ? account : undefined,
      remainderDueDate: remaining > 0 && remainderDate ? remainderDate : undefined,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onDone?.(res.data);
    onClose();
  };

  return (
    <div className="rq-overlay rq-modal rq-scrim fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="pay-title" onClick={(e) => e.stopPropagation()}>
      <form onSubmit={submit} className="w-full max-w-md max-h-[92vh] overflow-y-auto rq-panel rounded-3xl p-6 shadow-2xl border border-white/10 text-white relative">
        <button type="button" onClick={onClose} disabled={busy} aria-label={isAr ? "إغلاق" : "Close"}
          className="absolute top-4 end-4 p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
        <h3 id="pay-title" className="text-lg font-black">{isAr ? "تسجيل دفعة" : "Record a payment"}</h3>
        <p className="text-xs text-white/65 mt-0.5">
          {invoice.invoiceNumber} · {invoice.customerName || (isAr ? "بدون عميل" : "No customer")}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/5">
            <div className="text-[10px] text-white/45">{isAr ? "الإجمالي" : "Total"}</div>
            <div className="text-xs font-bold font-mono mt-0.5">{money(invoice.total)}</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/5">
            <div className="text-[10px] text-white/45">{isAr ? "المدفوع" : "Paid"}</div>
            <div className="text-xs font-bold font-mono mt-0.5 text-emerald-400">{money(invoice.amountPaid)}</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-amber-500/[0.06] border border-amber-500/20">
            <div className="text-[10px] text-white/45">{isAr ? "المتبقي" : "Still due"}</div>
            <div className="text-xs font-bold font-mono mt-0.5 text-amber-300">{money(invoice.balanceDue)}</div>
          </div>
        </div>

        <label className="block mt-5 text-[11px] font-bold text-white/60" htmlFor="pay-amount">{isAr ? "المبلغ المستلم" : "Amount received"} ({cur})</label>
        <input id="pay-amount" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ""))}
          className={`mt-1.5 w-full rq-inset border rounded-xl px-4 py-3 text-lg font-mono font-bold focus:outline-none focus:border-cyan-500 ${tooMuch ? "border-rose-500" : "border-white/10"}`}
          aria-invalid={tooMuch} autoFocus />
        <div className="flex gap-2 mt-2">
          <button type="button" onClick={() => setAmountText(invoice.balanceDue.toFixed(2))} className="px-3 py-1 rounded-full text-[11px] font-bold bg-white/5 border border-white/10 hover:bg-white/10">
            {isAr ? "المبلغ كاملًا" : "Full balance"}
          </button>
          <button type="button" onClick={() => setAmountText((invoice.balanceDue / 2).toFixed(2))} className="px-3 py-1 rounded-full text-[11px] font-bold bg-white/5 border border-white/10 hover:bg-white/10">
            {isAr ? "النصف" : "Half"}
          </button>
        </div>

        <div className="mt-5 text-[11px] font-bold text-white/60">{isAr ? "طريقة الدفع" : "How was it paid?"}</div>
        <div className="mt-2 grid grid-cols-4 gap-2" role="radiogroup">
          {METHODS.map((m) => {
            const Icon = m.icon;
            const on = method === m.id;
            return (
              <button type="button" key={m.id} role="radio" aria-checked={on} onClick={() => setMethod(m.id)}
                className={`p-2 rounded-xl border text-[10px] font-bold flex flex-col items-center gap-1 transition-colors ${on ? "border-emerald-500 bg-emerald-500/10 text-emerald-300" : "border-white/10 bg-white/[0.02] text-white/60 hover:text-white"}`}>
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="leading-tight text-center">{isAr ? m.ar : m.en}</span>
              </button>
            );
          })}
        </div>

        {accounts.length > 1 && <div className="mt-5"><PickField id="pay-account" label={isAr ? "وصلت على أي حساب" : "Which account received it"} none={isAr ? "الحساب الأساسي" : "The main account"} value={account} onChange={setAccount} options={accounts} /></div>}
        <div className="grid grid-cols-2 gap-3 mt-5">
          <div>
            <label className="block text-[11px] font-bold text-white/60" htmlFor="pay-date">{isAr ? "تاريخ الدفع" : "Date paid"}</label>
            <DateField id="pay-date" max={businessToday()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)}
              className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-white/60" htmlFor="pay-ref">{isAr ? "مرجع (اختياري)" : "Reference (optional)"}</label>
            <input id="pay-ref" value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} placeholder={isAr ? "رقم العملية" : "Transaction no."}
              className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
          </div>
        </div>

        {valid && remaining > 0 && !tooMuch && (
          <div className="mt-5 p-3.5 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className="flex items-center gap-2 text-xs font-bold text-white/80">
              <CalendarClock className="w-4 h-4 text-amber-300" aria-hidden="true" />
              {isAr ? `سيتبقى ${money(remaining)}. متى سيُدفع الباقي؟` : `${money(remaining)} will remain. When will the rest be paid?`}
            </div>
            <DateField min={businessToday()} value={remainderDate} onChange={(e) => setRemainderDate(e.target.value)}
              aria-label={isAr ? "تاريخ دفع الباقي" : "Date for the remaining balance"}
              className="mt-2 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
            <p className="text-[10.5px] text-white/60 mt-1.5">{isAr ? "اختياري — سنذكّرك قبل الموعد." : "Optional — we'll remind you before that date."}</p>
          </div>
        )}

        {error && <p role="alert" className="mt-4 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">{error}</p>}

        <button type="submit" disabled={busy || !valid || tooMuch}
          className="mt-5 w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm disabled:opacity-50 transition-colors">
          {busy ? (isAr ? "جارٍ الحفظ…" : "Saving…") : isAr ? `تسجيل ${valid ? money(amount) : ""}` : `Record ${valid ? money(amount) : "payment"}`}
        </button>
      </form>
    </div>
  );
};
