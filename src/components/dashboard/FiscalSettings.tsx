import React, { useEffect, useState } from "react";
import { CalendarRange, Check } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { raqimoApi } from "../../lib/api";

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/**
 * Financial-year + monthly-budget onboarding. Plain-language, powers the CFO
 * reports. Hidden until loaded; shows a one-time confirmation after saving.
 */
export const FiscalSettings: React.FC = () => {
  const { language, demoMode } = useApp();
  const isAr = language === "ar";
  const [month, setMonth] = useState(1);
  const [budget, setBudget] = useState<string>("");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (demoMode) return;
    let alive = true;
    (async () => {
      const res = await raqimoApi.getFiscalSettings();
      if (!alive) return;
      if (res.success && res.data) {
        setMonth(res.data.fiscal_year_start_month || 1);
        setBudget(res.data.monthly_budget != null ? String(res.data.monthly_budget) : "");
        setReady(true);
      }
    })();
    return () => { alive = false; };
  }, [demoMode]);

  if (!ready) return null;

  const save = async () => {
    setSaving(true); setSaved(false);
    const res = await raqimoApi.updateFiscalSettings({
      fiscalYearStartMonth: month,
      monthlyBudget: budget === "" ? null : Number(budget),
    });
    setSaving(false);
    if (res.success) { setSaved(true); setTimeout(() => setSaved(false), 3000); }
  };

  const months = isAr ? MONTHS_AR : MONTHS_EN;

  return (
    <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 shadow-xl">
      <div className="flex items-center gap-2 text-sm font-bold text-white font-mono pb-3 border-b border-white/5">
        <CalendarRange className="w-4 h-4 text-brand-teal" />
        {isAr ? "السنة المالية والميزانية" : "Financial year & budget"}
      </div>
      <p className="text-[11px] text-white/50 mt-3">
        {isAr ? "متى تبدأ السنة المالية لنشاطك؟ نستخدمها في تقاريرك." : "When does your business's financial year start? We use it in your reports."}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <label className="text-[10px] text-white/40 font-mono">{isAr ? "بداية السنة المالية" : "Financial year starts"}</label>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
            className="w-full mt-1 bg-[#050505] border border-white/10 rounded-2xl px-3 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-brand">
            {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[10px] text-white/40 font-mono">{isAr ? "ميزانية شهرية (اختياري)" : "Monthly budget (optional)"}</label>
          <input type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)}
            placeholder={isAr ? "مثال: 20000" : "e.g. 20000"}
            className="w-full mt-1 bg-[#050505] border border-white/10 rounded-2xl px-3 py-2.5 text-xs text-white font-mono placeholder:text-white/25 focus:outline-none focus:border-brand" />
        </div>
      </div>
      <button onClick={save} disabled={saving}
        className="mt-3 px-4 py-2 rounded-2xl bg-brand hover:bg-brand-hover text-white text-[11px] font-bold font-mono flex items-center gap-1.5 disabled:opacity-60">
        {saved ? <Check className="w-3.5 h-3.5" /> : null}
        {saving ? (isAr ? "جارٍ الحفظ..." : "Saving…") : saved ? (isAr ? "تم الحفظ" : "Saved") : (isAr ? "حفظ" : "Save")}
      </button>
    </div>
  );
};
