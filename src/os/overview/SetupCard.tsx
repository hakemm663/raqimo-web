import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Circle, Rocket, X } from "lucide-react";
import { onboardingApi } from "../../features/onboarding/onboardingApi";
import { stepTarget, type OnboardingSteps } from "../../features/onboarding/onboardingModel";
import { openOnboarding } from "../../features/onboarding/openOnboarding";
import { btnGhost, card, useLoad } from "../hr/ui";

/**
 * "Finish setting up" on the overview for owners/admins of a business that has
 * not done its first steps. The checklist is computed by the server from real
 * records (`/workspace/onboarding-steps`), so doing a step ticks it.
 */
export const SetupCard: React.FC<{ t: (en: string, ar: string) => string; isAr: boolean; go: (s: string) => void; businessKey: string }> = ({ t, isAr, go, businessKey }) => {
  const hideKey = `raqimo_setup_card_hidden:${businessKey}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(hideKey) === "1"; } catch { return false; } });
  const steps = useLoad(async () => {
    const r = await onboardingApi.steps();
    if (!r.success) throw new Error(r.error || "Could not load.");
    return r.data as OnboardingSteps;
  }, [], !hidden);
  const d = steps.data;
  if (hidden || !d) return null;
  const pending = d.steps.filter((s) => s.status === "pending");
  if (pending.length === 0) return null;
  const done = d.steps.filter((s) => s.status === "completed").length;
  const hide = () => { try { localStorage.setItem(hideKey, "1"); } catch { /* ignore */ } setHidden(true); };

  return (
    <section className={card + " space-y-3 border-cyan-500/20"}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-white flex items-center gap-2"><Rocket className="w-4 h-4 text-cyan-400" />{d.isFullyOnboarded ? t("Suggested next steps", "خطوات مقترحة") : t("Finish setting up", "أكمل إعداد نشاطك")}</h2>
          <p className="text-xs text-white/55 mt-0.5">{t(`${done} of ${d.steps.length} done — each step ticks itself when you do it.`, `أنجزت ${done} من ${d.steps.length} — تُعلَّم كل خطوة تلقائيًا عند إنجازها.`)}</p>
        </div>
        <button aria-label={t("Hide setup steps", "إخفاء خطوات الإعداد")} onClick={hide} className="p-1.5 rounded-xl bg-white/5 text-white/50 hover:text-white cursor-pointer shrink-0"><X className="w-4 h-4" /></button>
      </div>
      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={d.completionPercentage}>
        <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${Math.max(4, d.completionPercentage)}%` }} />
      </div>
      <ul className="grid sm:grid-cols-2 gap-2">
        {d.steps.filter((s) => s.status !== "skipped").slice(0, 8).map((s) => {
          const target = stepTarget(s.key);
          const isDone = s.status === "completed";
          return (
            <li key={s.key}>
              <button disabled={isDone || !target} onClick={() => target && go(target)}
                className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/5 hover:border-white/15 text-xs text-start cursor-pointer disabled:cursor-default disabled:hover:border-white/5">
                <span className="flex items-center gap-2 min-w-0">
                  {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <Circle className="w-4 h-4 text-white/30 shrink-0" />}
                  <span className={`truncate ${isDone ? "text-white/45 line-through" : "text-white"}`}>{isAr ? s.labelAr : s.labelEn}</span>
                  {!s.required && !isDone && <span className="text-[10px] text-white/35 shrink-0">{t("optional", "اختياري")}</span>}
                </span>
                {!isDone && (target
                  ? <span className="text-cyan-300 font-bold flex items-center gap-1 shrink-0">{t("Start", "ابدأ")}<ArrowRight className="w-3 h-3 rtl:rotate-180" /></span>
                  : <span className="text-[10px] text-white/35 shrink-0">{t("Not on web yet", "ليس على الويب بعد")}</span>)}
              </button>
            </li>
          );
        })}
      </ul>
      <button className={btnGhost} onClick={openOnboarding}>{t("Change business type or tools", "غيّر نوع النشاط أو الأدوات")}</button>
    </section>
  );
};
