import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Loader2 } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { osApi, ModuleKey, Role, TeamMember, WorkspaceContext, ApiResponse } from "../../lib/osApi";
import { LoadError } from "../../components/v2/ui";

/** "en" | "ar" helper: tr(isAr, "Save", "حفظ"). */
export const tr = (isAr: boolean, en: string, ar: string) => (isAr ? ar : en);

export function useLang() {
  const { language, business } = useApp();
  const isAr = language === "ar";
  const currency = (business as any)?.default_currency ?? (business as any)?.currency ?? "EGP";
  // Whole amounts stay short (EGP 1,026); any piastres always show two places (EGP 461.70).
  const money = (n: number | null | undefined, cur?: string) => {
    const v = Math.round(Number(n ?? 0) * 100) / 100;
    const dp = Number.isInteger(v) ? 0 : 2;
    return `${cur ?? currency} ${v.toLocaleString(isAr ? "ar-EG" : "en-US", { minimumFractionDigits: dp, maximumFractionDigits: 2 })}`;
  };
  const date = (d: string | null | undefined) =>
    d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short" }) : "—";
  const time = (d: string | null | undefined) =>
    d ? new Date(d).toLocaleTimeString(isAr ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit" }) : "—";
  return { isAr, money, date, time, t: (en: string, ar: string) => tr(isAr, en, ar) };
}

/** Load once, reload on demand. Errors are values, never silent empties. */
export function useLoad<T>(fn: () => Promise<ApiResponse<T>>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    const res = await fn();
    if (my !== seq.current) return;
    if (res.success) { setData((res.data ?? null) as T | null); setError(null); }
    else setError(res.error ?? "error");
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

/** Shared states for a page body: spinner, error with retry, then children. */
export const Body: React.FC<{ loading: boolean; error: string | null; onRetry: () => void; empty?: boolean; emptyNode?: React.ReactNode; children: React.ReactNode }> = ({
  loading, error, onRetry, empty, emptyNode, children,
}) => {
  const { isAr } = useLang();
  if (error) return <LoadError isAr={isAr} onRetry={onRetry} message={error === "error" ? undefined : error} />;
  if (loading && empty !== false) return <div className="py-14 flex justify-center rqx-sub"><Loader2 className="w-5 h-5 animate-spin" aria-label={tr(isAr, "Loading", "جارٍ التحميل")} /></div>;
  if (empty) return <>{emptyNode}</>;
  return <>{children}</>;
};

// ── Workspace access (role + modules), cached for the session ──────────────
let ctxPromise: Promise<ApiResponse<WorkspaceContext>> | null = null;
let ctxBusiness: string | null = null;
export function invalidateAccess() { ctxPromise = null; }

export function useAccess() {
  const { business } = useApp();
  const bid = (business as any)?.id ?? null;
  const [ctx, setCtx] = useState<WorkspaceContext | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!bid) return;
    if (ctxBusiness !== bid) { ctxPromise = null; ctxBusiness = bid; }
    ctxPromise ??= osApi.workspace.context();
    let live = true;
    ctxPromise.then((r) => { if (!live) return; if (r.success && r.data) setCtx(r.data); else { setFailed(true); ctxPromise = null; } });
    return () => { live = false; };
  }, [bid]);
  const role: Role | null = ctx?.me.role ?? null;
  const can = (m: ModuleKey) => !ctx || ctx.modules.some((x) => x.key === m);
  const canWrite = (m: ModuleKey) => !!ctx && ctx.modules.some((x) => x.key === m && x.canWrite);
  const isManager = role === "owner" || role === "admin";
  return { ctx, role, can, canWrite, isManager, failed, isEmployee: !!ctx?.me.isEmployee };
}

// ── Team (names for assignees / couriers) ───────────────────────────────────
let teamPromise: Promise<ApiResponse<TeamMember[]>> | null = null;
export function invalidateTeam() { teamPromise = null; }
export function useTeam() {
  const [team, setTeam] = useState<TeamMember[]>([]);
  useEffect(() => {
    teamPromise ??= osApi.team.list();
    let live = true;
    teamPromise.then((r) => { if (live && r.success) setTeam(r.data ?? []); else if (!r.success) teamPromise = null; });
    return () => { live = false; };
  }, []);
  const nameOf = (id: string | null | undefined) => {
    if (!id) return null;
    const m = team.find((x) => x.userId === id);
    return m ? (m.fullName || m.email || "—") : null;
  };
  return { team, nameOf };
}

// ── Small UI pieces on the v2 kit ─────────────────────────────────────────────
export const Modal: React.FC<{ open: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }> = ({
  open, title, onClose, children, footer, wide,
}) => {
  const { isAr } = useLang();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  // Portal to <body>: a modal opened inside a glass card (backdrop-filter)
  // would otherwise be positioned and clipped by that card, not the screen.
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={title} dir={isAr ? "rtl" : "ltr"}>
      <button className="absolute inset-0 bg-black/55 backdrop-blur-sm" aria-label={tr(isAr, "Close", "إغلاق")} onClick={onClose} />
      <div className={`relative rqx-glass rqx-modal w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-6`}>
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 className="text-lg font-bold rqx-strong">{title}</h2>
          <button onClick={onClose} className="rqx-chip !px-2.5" aria-label={tr(isAr, "Close", "إغلاق")}><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-4">{children}</div>
        {footer && <div className="mt-6 flex items-center justify-end gap-2 flex-wrap">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
};

export const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <label className="block">
    <span className="rqx-label block mb-1.5">{label}</span>
    {children}
    {hint && <span className="rqx-sub text-xs mt-1 block">{hint}</span>}
  </label>
);
export const inputCls = "w-full rounded-xl border px-3.5 py-2.5 text-sm rqx-strong";

export const GhostButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = "", ...p }) => (
  <button {...p} className={`rqx-chip ${className}`} />
);

/** Inline alert for a failed action (shows the server's safe message). */
export const ActionError: React.FC<{ error: string | null }> = ({ error }) =>
  error ? <p role="alert" className="text-sm rounded-xl px-3 py-2 bg-rose-500/10 text-rose-400 border border-rose-500/20">{error}</p> : null;

/** Runs an action with busy + error state; returns true on success. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async <T,>(fn: () => Promise<ApiResponse<T>>): Promise<ApiResponse<T>> => {
    setBusy(true); setError(null);
    const r = await fn();
    setBusy(false);
    if (!r.success) setError(r.error ?? "Something went wrong.");
    return r;
  }, []);
  return { busy, error, setError, run };
}

/** Browser position (one shot). Resolves null when denied/unavailable. */
export function currentPosition(timeoutMs = 8000): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
    );
  });
}

export const STATUS_TONE: Record<string, "positive" | "negative" | "warning" | "info" | "muted"> = {
  won: "positive", lost: "negative", delivered: "positive", done: "positive", approved: "positive", paid: "positive",
  failed: "negative", cancelled: "muted", rejected: "negative", overdue: "negative",
  pending: "warning", assigned: "info", picked_up: "info", in_transit: "info", confirmed: "info", fulfilling: "warning",
  ready: "info", dispatched: "info", draft: "muted", todo: "muted", in_progress: "info", review: "warning", blocked: "negative",
  new: "muted", qualified: "info", proposal: "info", negotiation: "warning", lead: "warning", prospect: "info", customer: "positive", inactive: "muted",
};

const LABELS: Record<string, [string, string]> = {
  new: ["New", "جديد"], qualified: ["Qualified", "مؤهل"], proposal: ["Proposal", "عرض سعر"], negotiation: ["Negotiation", "تفاوض"],
  won: ["Won", "مكسوبة"], lost: ["Lost", "خاسرة"], lead: ["Lead", "عميل محتمل"], prospect: ["Prospect", "مهتم"], customer: ["Customer", "عميل"],
  inactive: ["Inactive", "غير نشط"], draft: ["Draft", "مسودة"], confirmed: ["Confirmed", "مؤكد"], fulfilling: ["Preparing", "قيد التجهيز"],
  ready: ["Ready", "جاهز"], dispatched: ["Out for delivery", "خرج للتوصيل"], delivered: ["Delivered", "تم التسليم"], cancelled: ["Cancelled", "ملغي"],
  pending: ["Pending", "معلّق"], assigned: ["Assigned", "مُسند"], picked_up: ["Picked up", "تم الاستلام"], in_transit: ["On the way", "في الطريق"],
  failed: ["Failed", "تعذّر"], backlog: ["Backlog", "مؤجل"], todo: ["To do", "للتنفيذ"], in_progress: ["In progress", "قيد التنفيذ"],
  review: ["Review", "مراجعة"], blocked: ["Blocked", "متوقف"], done: ["Done", "منجز"], approved: ["Approved", "موافق عليها"], rejected: ["Rejected", "مرفوضة"],
  manual: ["Manual", "يدوي"], pos: ["Counter", "كاشير"], online: ["Online", "أونلاين"], social: ["Social", "سوشيال"], whatsapp: ["WhatsApp", "واتساب"],
  low: ["Low", "منخفضة"], medium: ["Medium", "متوسطة"], high: ["High", "عالية"], urgent: ["Urgent", "عاجلة"],
  owner: ["Owner", "المالك"], admin: ["Admin", "مدير"], accountant: ["Accountant", "محاسب"], viewer: ["Viewer", "مشاهد"],
  sales: ["Sales", "مبيعات"], courier: ["Courier", "مندوب توصيل"], staff: ["Staff", "موظف"], cashier: ["Cashier", "كاشير"],
  call: ["Call", "مكالمة"], meeting: ["Meeting", "اجتماع"], note: ["Note", "ملاحظة"], email: ["Email", "بريد"], follow_up: ["Follow-up", "متابعة"],
  annual: ["Annual", "سنوية"], sick: ["Sick", "مرضية"], unpaid: ["Unpaid", "بدون أجر"], other: ["Other", "أخرى"],
};
export const label = (isAr: boolean, key: string | null | undefined) => (key ? (LABELS[key]?.[isAr ? 1 : 0] ?? key) : "—");
