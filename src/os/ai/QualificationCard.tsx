import React from "react";
import { ArrowRight, BadgeCheck, CircleHelp, CircleSlash, Gauge } from "lucide-react";
import { Badge } from "../hr/ui";
import { answerLabel, answerValue, nextActionLabel, stageLabel, type Qualification } from "./knowledgeApi";

const FIT: Record<Qualification["fit"], { en: string; ar: string; tone: "green" | "rose" | "grey"; icon: React.ElementType }> = {
  fit: { en: "Good fit", ar: "مناسب", tone: "green", icon: BadgeCheck },
  not_fit: { en: "Not a fit", ar: "غير مناسب", tone: "rose", icon: CircleSlash },
  unknown: { en: "Still learning", ar: "قيد التقييم", tone: "grey", icon: CircleHelp },
};

/** What the AI salesperson learned about a lead: answers, fit score, stage and the next step. Real data only. */
export const QualificationCard: React.FC<{ q: Qualification; isAr: boolean; compact?: boolean; hasDeal?: boolean }> = ({ q, isAr, compact, hasDeal }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const f = FIT[q.fit];
  const FitIcon = f.icon;
  const answers = Object.entries(q.answers).filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0));
  const score = q.fitScore == null ? null : Math.max(0, Math.min(100, Math.round(q.fitScore)));
  return (
    <div className="space-y-3 text-xs" data-testid="lead-qualification">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone={f.tone}><span className="inline-flex items-center gap-1"><FitIcon className="w-3 h-3" />{t(f.en, f.ar)}</span></Badge>
        {q.stage && <Badge tone={q.stage === "ready_to_buy" ? "green" : q.stage === "not_fit" ? "rose" : "cyan"}>{stageLabel(q.stage, isAr)}</Badge>}
        {q.readyToBuy && q.stage !== "ready_to_buy" && <Badge tone="green">{t("Ready to buy", "جاهز للشراء")}</Badge>}
      </div>
      {score != null && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-white/60"><span className="flex items-center gap-1"><Gauge className="w-3.5 h-3.5" />{t("Fit score", "درجة الملاءمة")}</span><b className="text-white tabular-nums" dir="ltr">{score} / 100</b></div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-label={t("Fit score", "درجة الملاءمة")}>
            <div className={`h-full rounded-full ${score >= 60 ? "bg-emerald-500" : score >= 35 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${score}%` }} />
          </div>
        </div>
      )}
      {q.recommendedOffer && <p className="text-white/70">{t("Suggested plan", "الخطة المقترحة")}: <b className="text-white" dir="auto">{q.recommendedOffer}</b></p>}
      {answers.length > 0 ? (
        <dl className={`grid gap-x-3 gap-y-1 ${compact ? "grid-cols-1" : "sm:grid-cols-2"}`}>
          {answers.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 min-w-0">
              <dt className="text-white/50 shrink-0">{answerLabel(k, isAr)}</dt>
              <dd className="text-white font-semibold text-end truncate" dir="auto" title={answerValue(v, isAr)}>{answerValue(v, isAr)}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="text-white/40">{t("No answers recorded yet.", "لم تُسجَّل إجابات بعد.")}</p>}
      {q.missingQuestions.length > 0 && (
        <p className="text-white/50">{t("Still to ask", "لم يُسأل بعد")}: <span className="text-white/80">{q.missingQuestions.map((k) => answerLabel(k, isAr)).join(isAr ? "، " : ", ")}</span></p>
      )}
      {q.nextAction && q.nextAction.type !== "none" && !(hasDeal && q.nextAction.type === "create_deal") && (
        <p className={`flex items-start gap-1.5 p-2 rounded-xl border ${q.nextAction.type === "handoff" ? "bg-amber-500/10 border-amber-500/20 text-amber-200" : "bg-cyan-500/10 border-cyan-500/20 text-cyan-200"}`}>
          <ArrowRight className="w-3.5 h-3.5 mt-0.5 shrink-0 rtl:rotate-180" />
          <span><b>{t("Next", "التالي")}:</b> {nextActionLabel(q.nextAction.type, isAr)}{q.nextAction.questionKey ? ` — ${answerLabel(q.nextAction.questionKey, isAr)}` : ""}{q.nextAction.reason ? <span className="block opacity-80" dir="auto">{q.nextAction.reason}</span> : null}</span>
        </p>
      )}
    </div>
  );
};
