import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CalendarDays, Check, HandCoins, Loader2, Megaphone, Repeat2, ShoppingBag, Sparkles, Truck, X } from "lucide-react";
import { arDigits } from "../../utils/digits";
import { useCrm } from "../../os/crm/shared";
import { btnGhost, btnPrimary, input } from "../../os/hr/ui";
import { ACTION_LABEL, AI_ACTION_EVENT, actionLabel } from "../../os/ai/agentApi";
import { PostPicture } from "../../os/social/PostPicture";
import { pictureAfterSave, readCard, siteIn } from "../../os/social/postCard";
import { useApp } from "../../context/AppContext";
import { flowApi, shareLeft, timeLeft, type SaleLine, type WaitingItem } from "./api";

const LOOK: Record<string, { icon: React.ElementType; yes: [string, string]; no: [string, string]; tone: string }> = {
  leave: { icon: CalendarDays, yes: ["Approve leave", "الموافقة على الإجازة"], no: ["Refuse", "رفض"], tone: "text-cyan-400" },
  sale: { icon: ShoppingBag, yes: ["Confirm order", "تأكيد الطلب"], no: ["Refuse", "رفض"], tone: "text-cyan-400" },
  purchase: { icon: Truck, yes: ["Buy", "شراء"], no: ["Not now", "ليس الآن"], tone: "text-amber-400" },
  cost: { icon: HandCoins, yes: ["Keep it", "نجدده"], no: ["Stop it", "إيقافه"], tone: "text-amber-400" },
  returning: { icon: Repeat2, yes: ["Yes, contact", "نعم، تواصل"], no: ["No", "لا"], tone: "text-emerald-400" },
  ads: { icon: Megaphone, yes: ["Make the draft", "جهّز المسودة"], no: ["Skip", "تخطي"], tone: "text-cyan-400" },
  season: { icon: Megaphone, yes: ["Prepare", "استعد"], no: ["Skip", "تخطي"], tone: "text-emerald-400" },
};
const AI_LOOK = { icon: Sparkles, yes: ["Do it", "نفّذ"], no: ["Cancel", "إلغاء"], tone: "text-cyan-400" } as (typeof LOOK)[string];

/** How much of the time to answer is left: the ring empties, and turns amber in the last hour. */
export const TimeRing: React.FC<{ share: number; urgent: boolean; children: React.ReactNode }> = ({ share, urgent, children }) => {
  const still = useReducedMotion();
  const r = 20, c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-12 shrink-0 place-items-center" aria-hidden="true">
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" strokeWidth="3" className="stroke-white/10" />
        <motion.circle cx="24" cy="24" r={r} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={c}
          className={urgent ? "stroke-amber-400" : "stroke-cyan-400"} initial={still ? false : { strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - share) }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      {children}
    </span>
  );
};

/** One question for one person: what it is, what a yes does, and how long there is to answer. */
export const ApprovalCard: React.FC<{ item: WaitingItem; onDone: () => void; compact?: boolean }> = ({ item, onDone, compact }) => {
  const { t, isAr, money, fail, pushToast } = useCrm();
  const { business } = useApp();
  const [busy, setBusy] = useState<"yes" | "no" | null>(null);
  const [refusing, setRefusing] = useState(false);
  const [note, setNote] = useState("");
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(i); }, []);
  const look = item.source === "ai" ? AI_LOOK : LOOK[item.kind] ?? AI_LOOK;
  const Icon = look.icon;
  const left = timeLeft(item.expiresAt);
  const d = item.data ?? {};
  const lines: SaleLine[] = item.kind === "sale" && Array.isArray(d.lines) ? d.lines : [];
  const quote = d.path === "quote";
  const post = item.kind === "draft_social_post" ? readCard(d.headline, d.card_rows) : null;
  const brand = { name: business.businessName || "", logoUrl: business.logoUrl };
  const detail = (isAr ? arDigits(item.detail.ar ?? "") : item.detail.en) ?? "";
  // A tool's code name says nothing to an owner.
  const about = item.source === "ai" && ACTION_LABEL[detail] ? actionLabel(detail, isAr) : detail;
  const yes = item.kind === "sale" && quote ? t("Make the quotation", "إنشاء عرض السعر") : post ? t("Save as draft", "احفظ كمسودة") : t(...look.yes);

  const answer = async (approve: boolean) => {
    setBusy(approve ? "yes" : "no");
    try {
      const r = await flowApi.decide(item, approve, note);
      const outcome = r?.run?.outcome;
      if (approve && post && !(await pictureAfterSave(r?.result, d, brand))) {
        pushToast(t("Saved without the picture. Open the draft in Publishing and press Make the picture.", "تم الحفظ بدون الصورة. افتح المسودة في النشر واضغط «اعمل الصورة»."), "warning");
        return;
      }
      pushToast(item.source === "leave" ? (approve ? t("Leave approved. The employee is told.", "تمت الموافقة على الإجازة وسيصل إشعار للموظف.") : t("Leave refused. The employee is told.", "تم رفض الإجازة وسيصل إشعار للموظف.")) : !approve ? t("Done. Nothing was made.", "تم. لم يتم إنشاء شيء.")
        : outcome === "sold_out" ? t("Too late: the item was sold. The customer needs a call.", "للأسف بيع الصنف. تواصل مع العميل.") : t("Done.", "تم."), outcome === "sold_out" ? "warning" : "success");
      if (item.source === "ai") window.dispatchEvent(new CustomEvent(AI_ACTION_EVENT, { detail: { tool: item.kind } }));
    } catch (e) { fail(e); } finally { setBusy(null); onDone(); }
  };

  return (
    <article className={`rq-panel rounded-3xl border border-white/5 ${compact ? "p-4" : "p-5"} flex min-w-0 flex-col gap-3`} data-testid="approval-card" data-kind={item.kind}>
      <div className="flex items-start gap-3">
        <TimeRing share={shareLeft(item.createdAt, item.expiresAt)} urgent={!!left?.urgent}><Icon className={`size-5 ${look.tone}`} /></TimeRing>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-black text-white" dir={isAr ? "rtl" : "ltr"}>{(isAr ? arDigits(item.title.ar ?? "") : item.title.en) ?? ""}</h3>
          {left && <p className={`mt-0.5 text-[11px] font-bold ${left.urgent ? "text-amber-400" : "text-white/50"}`}>{t(left.en, left.ar)}</p>}
        </div>
      </div>
      {lines.length > 0 ? (
        <ul className="divide-y divide-white/5 rounded-2xl rq-inset border border-white/5 px-3">
          {lines.map((l) => (
            <li key={l.productId} className="flex items-baseline justify-between gap-3 py-2 text-xs">
              <span className="min-w-0 break-words text-white/80" dir="auto"><b className="tabular-nums text-white">{l.qty}</b> × {l.name}</span>
              <span className={`shrink-0 tabular-nums ${l.unitPrice === null ? "text-amber-400" : "font-bold text-white"}`}>{l.unitPrice === null ? t("Needs a price", "يحتاج سعرًا") : money(l.qty * l.unitPrice, d.currency)}</span>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 py-2 text-xs"><span className="text-white/50">{t("Total before VAT", "الإجمالي قبل الضريبة")}</span><b className="tabular-nums text-white">{money(Number(d.total ?? 0), d.currency)}</b></li>
        </ul>
      ) : <p className="whitespace-pre-line break-words text-xs text-white/65" dir={isAr ? "rtl" : "ltr"}>{about}</p>}
      {(d.address || d.startWeek || d.notes) && lines.length > 0 && (
        <p className="break-words text-[11px] text-white/55" dir="auto">{[d.address && `${t("To", "إلى")}: ${d.address}`, d.startWeek && t(`Can start in the week of ${d.startWeek}`, `يمكن البدء في أسبوع ${d.startWeek}`), d.notes].filter(Boolean).join(" · ")}</p>
      )}
      {post && <PostPicture card={post} brand={{ ...brand, site: siteIn(d.caption) }} className="h-auto w-full max-w-56 self-center rounded-2xl border border-white/10" />}
      {d.caption ? <blockquote className="whitespace-pre-line rounded-2xl rq-inset border border-white/5 p-3 text-xs text-white/75 max-h-56 overflow-y-auto" dir={/[\u0600-\u06ff]/.test(String(d.caption)) ? "rtl" : "ltr"}>{String(d.caption ?? "")}</blockquote> : null}
      {refusing && item.source === "workflow" && (
        <input className={input} autoFocus maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Why? (optional, only your team sees it)", "السبب؟ (اختياري، يراه فريقك فقط)")} aria-label={t("Reason", "السبب")} />
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {refusing ? <>
          <button className={`${btnPrimary} min-h-11 flex-1`} disabled={!!busy} onClick={() => void answer(false)}>{busy === "no" ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}{t(...look.no)}</button>
          <button className={`${btnGhost} min-h-11`} disabled={!!busy} onClick={() => setRefusing(false)}>{t("Back", "رجوع")}</button>
        </> : <>
          <button className={`${btnPrimary} min-h-11 flex-1`} disabled={!!busy || left?.ended} onClick={() => void answer(true)} data-testid="approve">{busy === "yes" ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}{yes}</button>
          <button className={`${btnGhost} min-h-11`} disabled={!!busy || left?.ended} onClick={() => setRefusing(true)} data-testid="refuse">{t(...look.no)}</button>
        </>}
      </div>
    </article>
  );
};
