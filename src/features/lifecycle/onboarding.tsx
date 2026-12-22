import React, { useState } from "react";
import { Loader2, Rocket } from "lucide-react";
import { apiRequest, type ApiResponse } from "../../lib/api";
import { useOptionalWorkspace } from "../../os/context/WorkspaceContext";
import type { WonAutomation } from "../../os/crm/crmApi";

/**
 * "Deal won — start onboarding?" (A6, data.event = 'onboarding_needs_approval'):
 * a team member won or got paid for a deal, and only the owner/admin may hand
 * out the project + checklist tasks. The button runs POST /lifecycle/deals/:id/onboard
 * (idempotent on the server).
 */
export function onboardingDealId(data: Record<string, unknown> | null | undefined): string | null {
  if (!data || data.event !== "onboarding_needs_approval") return null;
  const id = data.entity_id ?? data.entityId ?? data.dealId;
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

export type OnboardOutcome = { ok: true; message: string; projectId: string | null } | { ok: false; message: string };

export function onboardResult(r: ApiResponse<unknown>, t: (en: string, ar: string) => string): OnboardOutcome {
  if (!r.success) {
    if (r.status === 403) return { ok: false, message: t("Only the owner or an admin can start onboarding.", "يمكن للمالك أو المسؤول فقط بدء التنفيذ.") };
    if (r.status === 404) return { ok: false, message: t("This deal no longer exists.", "لم تعد هذه الصفقة موجودة.") };
    return { ok: false, message: r.error || t("Onboarding didn't start. Try again.", "لم يبدأ التنفيذ. حاول مرة أخرى.") };
  }
  const a = (r.data && typeof r.data === "object" ? r.data : {}) as WonAutomation & { skipped?: unknown; projectId?: string | null };
  const n = typeof a.tasksCreated === "number" ? a.tasksCreated : 0;
  const projectId = typeof a.projectId === "string" ? a.projectId : null;
  if (a.projectCreated || n > 0)
    return { ok: true, projectId, message: t(`Onboarding started: project ready, ${n} task${n === 1 ? "" : "s"} assigned.`, `بدأ التنفيذ: المشروع جاهز ووُزّعت ${n} مهمة.`) };
  return { ok: true, projectId, message: t("Onboarding is already running for this deal.", "التنفيذ جارٍ بالفعل لهذه الصفقة.") };
}

export const startOnboarding = async (dealId: string, t: (en: string, ar: string) => string) =>
  onboardResult(await apiRequest<unknown>(`/lifecycle/deals/${encodeURIComponent(dealId)}/onboard`, { method: "POST" }), t);

export const StartOnboardingButton: React.FC<{ dealId: string; t: (en: string, ar: string) => string }> = ({ dealId, t }) => {
  const ws = useOptionalWorkspace();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<OnboardOutcome | null>(null);
  if (ws?.serverRole !== "owner" && ws?.serverRole !== "admin") return null;
  const run = async () => {
    setBusy(true);
    const r = await startOnboarding(dealId, t);
    setBusy(false); setRes(r);
    if (r.ok) ws?.pushToast?.(r.message);
  };
  return (
    <div className="space-y-1.5">
      {res?.ok ? (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-300" role="status">
          <span>{res.message}</span>
          <button type="button" className="min-h-11 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold text-white/80"
            onClick={() => ws?.setActiveSection("tasks-projects")}>{t("Open projects", "فتح المشاريع")}</button>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => void run()} data-testid="start-onboarding"
          className="min-h-11 px-3.5 rounded-xl bg-brand-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}{t("Start onboarding", "ابدأ التنفيذ")}
        </button>
      )}
      {res && !res.ok && <p className="text-[11px] text-rose-400" role="alert">{res.message}</p>}
    </div>
  );
};
