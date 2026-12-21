import React, { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { FileText, Receipt, ScanLine, Sparkles, UserPlus, X } from "lucide-react";
import { ExpenseFormModal } from "./expenses/ExpenseFormModal";

/** The "+" sheet: the four things an owner does most, one tap each. */
export const QuickActionModal: React.FC = () => {
  const { quickActionOpen, setQuickActionOpen, setActiveTab, setIsReceiptScanModalOpen, language } = useApp();
  const isAr = language === "ar";
  const [expenseOpen, setExpenseOpen] = useState(false);

  useEffect(() => {
    if (!quickActionOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setQuickActionOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quickActionOpen]);

  const go = (fn: () => void) => { setQuickActionOpen(false); fn(); };
  const actions = [
    { icon: FileText, en: "New invoice", ar: "فاتورة جديدة", run: () => go(() => setActiveTab("create")) },
    { icon: Receipt, en: "Record expense", ar: "تسجيل مصروف", run: () => { setQuickActionOpen(false); setExpenseOpen(true); } },
    { icon: ScanLine, en: "Scan a receipt", ar: "مسح إيصال", run: () => go(() => setIsReceiptScanModalOpen(true)) },
    { icon: UserPlus, en: "Add customer", ar: "إضافة عميل", run: () => go(() => setActiveTab("customers")) },
    { icon: Sparkles, en: "Ask Raqimo AI", ar: "اسأل رقيمو AI", run: () => go(() => setActiveTab("ai")) },
  ];

  return (
    <>
      {quickActionOpen && (
        <div className="rq-scrim fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="qa-title" onClick={() => setQuickActionOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0A0A0A] rounded-3xl p-6 border border-white/10 text-white">
            <div className="flex items-center justify-between pb-4 border-b border-white/5">
              <h3 id="qa-title" className="font-bold text-base">{isAr ? "ماذا تريد أن تفعل؟" : "What would you like to do?"}</h3>
              <button onClick={() => setQuickActionOpen(false)} aria-label={isAr ? "إغلاق" : "Close"} className="p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {actions.map((a, i) => (
                <button key={i} onClick={a.run} className={`p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 text-start transition-colors ${i === actions.length - 1 ? "col-span-2" : ""}`}>
                  <a.icon className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                  <div className="text-sm font-bold mt-2">{isAr ? a.ar : a.en}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <ExpenseFormModal open={expenseOpen} onClose={() => setExpenseOpen(false)} />
    </>
  );
};
