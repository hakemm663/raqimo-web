import React, { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ShieldAlert } from "lucide-react";
import { verdictView, type VerdictTone } from "../../lib/ai/verdict";

const TONE: Record<VerdictTone, { pill: string; dot: string; Icon: typeof CheckCircle2 }> = {
  good: { pill: "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500", Icon: CheckCircle2 },
  warn: { pill: "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300", dot: "bg-amber-500", Icon: AlertTriangle },
  bad: { pill: "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300", dot: "bg-rose-500", Icon: ShieldAlert },
};

/**
 * Healthy / Needs attention / At risk — the verdict computed from the numbers, with the reasons
 * behind it on hover (title) and on tap (expandable list, so it works on touch screens too).
 */
export const VerdictBadge: React.FC<{ verdict: unknown; reasons?: unknown; isAr: boolean; className?: string }> = ({ verdict, reasons, isAr, className }) => {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const v = verdictView(verdict, reasons, isAr);
  if (!v) return null;
  const s = TONE[v.tone];
  const has = v.reasons.length > 0;
  const hint = has ? v.reasons.map((r) => r.text).join(" · ") : undefined;
  const pill = `inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${s.pill}`;
  const content = (
    <>
      <s.Icon className="w-3 h-3" aria-hidden="true" />
      <span>{v.label}</span>
      {has && <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />}
    </>
  );
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      {has ? (
        <button type="button" className={`${pill} cursor-pointer`} title={hint} aria-expanded={open} aria-controls={listId}
          aria-label={`${isAr ? "حالة النشاط" : "Business health"}: ${v.label}. ${open ? (isAr ? "إخفاء الأسباب" : "Hide reasons") : (isAr ? "عرض الأسباب" : "Show reasons")}`}
          onClick={() => setOpen((o) => !o)}>
          {content}
        </button>
      ) : (
        <span className={pill} role="status" aria-label={`${isAr ? "حالة النشاط" : "Business health"}: ${v.label}`}>{content}</span>
      )}
      {has && open && (
        <ul id={listId} className="space-y-1">
          {v.reasons.map((r, i) => (
            <li key={`${r.code}-${i}`} className="flex gap-1.5 text-[11px] text-white/75 leading-relaxed">
              <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${TONE[r.tone].dot}`} aria-hidden="true" />
              <span dir="auto">{r.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
