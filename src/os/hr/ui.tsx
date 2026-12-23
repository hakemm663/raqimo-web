import { createPortal } from "react-dom";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton";
import { useWorkspace } from "../context/WorkspaceContext";

/** Language helper + the caller's real role from the backend. */
export function useHrContext() {
  const { language, serverRole, serverUserId, pushToast } = useWorkspace();
  const isAr = language === "ar";
  const t = useCallback((en: string, ar: string) => (isAr ? ar : en), [isAr]);
  const isManager = serverRole === "owner" || serverRole === "admin";
  return { isAr, t, role: serverRole, userId: serverUserId, isManager, roleKnown: serverRole !== null, pushToast };
}

/** Loads data from the API with loading / error / reload. */
export function useLoad<T>(fn: () => Promise<T>, deps: React.DependencyList, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    if (!enabled) return;
    const n = ++seq.current;
    setLoading(true); setError(null);
    try { const v = await fn(); if (n === seq.current) setData(v); }
    catch (e) { if (n === seq.current) setError(e instanceof Error ? e.message : "Could not load data."); }
    finally { if (n === seq.current) setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);
  useEffect(() => { void reload(); }, [reload]);
  // A confirmed Raqimo AI action changes business data: refresh what's on screen.
  useEffect(() => {
    const on = () => void reload();
    window.addEventListener("raqimo:ai-action", on);
    return () => window.removeEventListener("raqimo:ai-action", on);
  }, [reload]);
  return { data, setData, loading, error, reload };
}

export const ROLE_LABEL: Record<string, { en: string; ar: string }> = {
  owner: { en: "Business owner", ar: "صاحب النشاط" },
  admin: { en: "Manager / HR (admin)", ar: "مدير / موارد بشرية" },
  accountant: { en: "Accountant", ar: "محاسب" },
  viewer: { en: "Viewer (read-only)", ar: "مشاهد (قراءة فقط)" },
  sales: { en: "Sales", ar: "مبيعات" },
  courier: { en: "Operations & delivery", ar: "العمليات والتوصيل" },
  staff: { en: "Team member", ar: "عضو فريق" },
  cashier: { en: "Cashier (sales register)", ar: "كاشير (شاشة البيع)" },
};
export const ASSIGNABLE = ["admin", "accountant", "viewer", "sales", "courier", "staff", "cashier"] as const;
export const EMPLOYMENT_LABEL: Record<string, { en: string; ar: string }> = {
  full_time: { en: "Full-time", ar: "دوام كامل" }, part_time: { en: "Part-time", ar: "دوام جزئي" },
  contract: { en: "Contract", ar: "عقد" }, intern: { en: "Intern", ar: "متدرب" },
};
export const DAYS = [
  { en: "Sun", ar: "أحد" }, { en: "Mon", ar: "إثنين" }, { en: "Tue", ar: "ثلاثاء" }, { en: "Wed", ar: "أربعاء" },
  { en: "Thu", ar: "خميس" }, { en: "Fri", ar: "جمعة" }, { en: "Sat", ar: "سبت" },
];
export const LEAVE_LABEL: Record<string, { en: string; ar: string }> = {
  annual: { en: "Annual", ar: "سنوية" }, sick: { en: "Sick", ar: "مرضية" }, unpaid: { en: "Unpaid", ar: "بدون أجر" }, other: { en: "Other", ar: "أخرى" },
};

export const card = "p-5 rounded-3xl bg-[#0F0F0F] border border-white/5";
export const tile = "p-3 rounded-2xl bg-[#0A0A0A] border border-white/5";
export const input = "w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-cyan-500/50";
export const btnPrimary = "px-3.5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:pointer-events-none";
export const btnGhost = "px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:pointer-events-none";
export const btnDanger = "px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50";

export const Badge: React.FC<{ tone?: "green" | "amber" | "rose" | "cyan" | "grey"; children: React.ReactNode }> = ({ tone = "grey", children }) => {
  const c = { green: "bg-emerald-500/15 text-emerald-400", amber: "bg-amber-500/15 text-amber-400", rose: "bg-rose-500/15 text-rose-400", cyan: "bg-cyan-500/15 text-cyan-400", grey: "bg-white/10 text-white/60" }[tone];
  return <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap ${c}`}>{children}</span>;
};

export const Loading: React.FC<{ label?: string }> = ({ label }) => (
  <div role="status" aria-busy="true" className="space-y-3 py-3">
    <span className="sr-only">{label ?? "Loading"}</span>
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2"><Skeleton className="h-3 rounded-md" style={{ width: `${70 - i * 9}%` }} /><Skeleton className="h-2.5 rounded-md" style={{ width: `${40 - i * 5}%` }} /></div>
      </div>
    ))}
  </div>
);

export const ErrorBox: React.FC<{ message: string; onRetry?: () => void; retryLabel?: string }> = ({ message, onRetry, retryLabel = "Retry" }) => (
  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center justify-between gap-3">
    <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />{message}</span>
    {onRetry && <button onClick={onRetry} className="font-bold underline cursor-pointer">{retryLabel}</button>}
  </div>
);

export const Empty: React.FC<{ icon?: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }> = ({ icon, title, hint, action }) => (
  <div className="py-10 flex flex-col items-center text-center gap-2">
    {icon && <div className="w-10 h-10 rounded-2xl bg-white/5 flex items-center justify-center text-white/40">{icon}</div>}
    <p className="text-sm font-bold text-white">{title}</p>
    {hint && <p className="text-xs text-white/50 max-w-sm">{hint}</p>}
    {action}
  </div>
);

export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // Portal: opened from inside a glass card it would otherwise be clipped to it.
  return createPortal(
    <div className="rq-scrim fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className={`w-full ${wide ? "max-w-2xl" : "max-w-lg"} max-h-[90vh] overflow-y-auto p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4`}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white">{title}</h3>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-xl bg-white/5 text-white/60 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
};

export const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <label className="block space-y-1 text-xs">
    <span className="text-white/60 font-semibold">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-white/40">{hint}</span>}
  </label>
);

/** Days between two ISO dates, inclusive. */
export const daysInclusive = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1);
export const fmtTime = (iso: string | null | undefined, isAr: boolean) =>
  iso ? new Date(iso).toLocaleTimeString(isAr ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" }) : "—";
export const fmtDate = (iso: string | null | undefined, isAr: boolean) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
/** Today in Africa/Cairo as YYYY-MM-DD. */
export const cairoToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

/** Minutes at work: "7h 05m", or "٧ س ٠٥ د" in Arabic. */
export const workedText = (minutes: number, isAr: boolean) => {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return isAr ? `${h.toLocaleString("ar-EG")} س ${m.toLocaleString("ar-EG", { minimumIntegerDigits: 2 })} د` : `${h}h ${String(m).padStart(2, "0")}m`;
};
