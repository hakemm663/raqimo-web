import React, { useEffect, useState } from "react";
import { TrendingDown, Wallet, ShieldCheck, AlertTriangle, CheckCircle2, ArrowRight } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { raqimoApi } from "../../lib/api";
import { formatCurrency } from "../../utils/formatters";

interface BurnRate {
  currency: string; monthly_revenue: number; monthly_expenses: number; monthly_net: number;
  burning: boolean; monthly_burn: number; runway_months: number | null; expected_inflow_90d: number;
}
interface Forecast { expected_total: number; overdue_amount: number; from_installments: number; from_open_invoices: number; }
interface Health { percent: number; completed: number; total: number; missing: Array<{ key: string; done?: boolean; labelEn: string; labelAr: string }>; }

/**
 * The "CFO for someone who knows nothing about accounting" snapshot — plain-language
 * money stories, not accounting jargon. Data-only (GET). Renders nothing until data
 * loads, and hides itself entirely if the intelligence endpoints aren't available
 * (e.g. an older backend deploy), so it's safe in every environment.
 */
export const CfoSnapshot: React.FC = () => {
  const { language, currency, demoMode } = useApp();
  const isAr = language === "ar";
  const [burn, setBurn] = useState<BurnRate | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (demoMode) return;
    let alive = true;
    (async () => {
      const [b, f, h] = await Promise.all([
        raqimoApi.getBurnRate(),
        raqimoApi.getCashFlowForecast(90),
        raqimoApi.getAccountHealth(),
      ]);
      if (!alive) return;
      if (b.success) setBurn(b.data as BurnRate);
      if (f.success) setForecast(f.data as Forecast);
      if (h.success) setHealth(h.data as Health);
      // Show only if at least one intelligence call succeeded.
      setReady(Boolean(b.success || f.success || h.success));
    })();
    return () => { alive = false; };
  }, [demoMode]);

  if (demoMode || !ready) return null;

  const cur = (burn?.currency || currency || "EGP") as any;
  const money = (n: number) => formatCurrency(n, cur, isAr);

  // Account-health ring geometry
  const pct = health?.percent ?? 0;
  const R = 30, C = 2 * Math.PI * R;
  const dash = (pct / 100) * C;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {/* Account health */}
      {health && health.percent < 100 && (
        <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 shadow-xl flex flex-col">
          <div className="flex items-center gap-4">
            <div className="relative w-[76px] h-[76px] shrink-0">
              <svg viewBox="0 0 76 76" className="w-full h-full -rotate-90">
                <circle cx="38" cy="38" r={R} fill="none" stroke="currentColor" strokeWidth="7" className="text-white/10" />
                <circle cx="38" cy="38" r={R} fill="none" stroke="#2680EB" strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={`${dash} ${C}`} />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-black text-white font-mono">{pct}%</span>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-brand-teal uppercase tracking-widest font-mono">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isAr ? "جاهزية الحساب" : "Account ready"}
              </div>
              <p className="text-sm font-bold text-white mt-1">
                {isAr ? `حسابك جاهز بنسبة ${pct}%` : `Your account is ${pct}% ready`}
              </p>
              <p className="text-[11px] text-white/50">
                {isAr ? `${health.completed} من ${health.total} مكتملة` : `${health.completed} of ${health.total} done`}
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            {health.missing.filter((m) => !m.done).slice(0, 3).map((m) => (
              <div key={m.key} className="flex items-center gap-2 text-[11px] text-white/60 font-mono">
                <span className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" />
                <span>{isAr ? m.labelAr : m.labelEn}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Money coming in (cash-flow forecast) */}
      {forecast && (
        <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-emerald-500/20 shadow-xl">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 uppercase tracking-widest font-mono">
            <Wallet className="w-3.5 h-3.5" />
            {isAr ? "أموال قادمة إليك" : "Money coming in"}
          </div>
          <p className="text-2xl font-black text-white mt-2 font-mono">{money(forecast.expected_total)}</p>
          <p className="text-xs text-white/60 mt-1 leading-relaxed">
            {isAr
              ? `من المتوقع تحصيل ${money(forecast.expected_total)} خلال ٩٠ يومًا القادمة.`
              : `You'll collect about ${money(forecast.expected_total)} in the next 90 days.`}
          </p>
          <div className="mt-3 pt-3 border-t border-white/5 space-y-1.5 text-[11px] font-mono">
            <Row label={isAr ? "من فواتير مفتوحة" : "From open invoices"} value={money(forecast.from_open_invoices)} />
            <Row label={isAr ? "من أقساط مجدولة" : "From scheduled installments"} value={money(forecast.from_installments)} />
            {forecast.overdue_amount > 0 && (
              <Row label={isAr ? "متأخرة (تحتاج متابعة)" : "Overdue (needs chasing)"} value={money(forecast.overdue_amount)} danger />
            )}
          </div>
        </div>
      )}

      {/* Burn rate */}
      {burn && (
        <div className={`p-5 rounded-3xl bg-[#0F0F0F] border shadow-xl ${burn.burning ? "border-rose-500/30" : "border-white/5"}`}>
          <div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest font-mono ${burn.burning ? "text-rose-400" : "text-brand-teal"}`}>
            {burn.burning ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            {isAr ? "الوضع الشهري" : "Monthly position"}
          </div>
          <p className={`text-2xl font-black mt-2 font-mono ${burn.monthly_net >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {burn.monthly_net >= 0 ? "+" : ""}{money(burn.monthly_net)}
          </p>
          <p className="text-xs text-white/60 mt-1 leading-relaxed">
            {burn.burning
              ? isAr
                ? `أنت تنفق أكثر مما تحصّل بمقدار ${money(burn.monthly_burn)} شهريًا${burn.runway_months != null ? ` — يكفيك ${burn.runway_months} شهرًا` : ""}.`
                : `You're spending ${money(burn.monthly_burn)} more than you collect each month${burn.runway_months != null ? ` — about ${burn.runway_months} months of runway` : ""}.`
              : isAr
                ? "تحصّل أكثر مما تنفق — وضع صحي."
                : "You collect more than you spend — a healthy position."}
          </p>
          <div className="mt-3 pt-3 border-t border-white/5 space-y-1.5 text-[11px] font-mono">
            <Row label={isAr ? "دخل شهري" : "Monthly income"} value={money(burn.monthly_revenue)} />
            <Row label={isAr ? "مصروف شهري" : "Monthly spend"} value={money(burn.monthly_expenses)} icon={<TrendingDown className="w-3 h-3 text-rose-400" />} />
          </div>
        </div>
      )}
    </div>
  );
};

const Row: React.FC<{ label: string; value: string; danger?: boolean; icon?: React.ReactNode }> = ({ label, value, danger, icon }) => (
  <div className="flex items-center justify-between">
    <span className="text-white/50 flex items-center gap-1.5">{icon}{label}</span>
    <span className={danger ? "text-rose-400 font-bold" : "text-white/80"}>{value}</span>
  </div>
);
