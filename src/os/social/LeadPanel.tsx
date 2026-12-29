import React, { useState } from "react";
import { Check, Copy, CreditCard, ExternalLink, FileText, Handshake, Loader2, MessageSquareText, Sparkles } from "lucide-react";
import { btnGhost, btnPrimary, ErrorBox, Loading, useLoad } from "../hr/ui";
import { StageBadge, useCrm } from "../crm/shared";
import { crmApi, type Deal } from "../crm/crmApi";
import { QualificationCard } from "../ai/QualificationCard";
import { isForbidden, isMissing, knowledgeApi, type PaymentLink, type Qualification } from "../ai/knowledgeApi";

/**
 * The lead behind a chat, as the AI salesperson sees it: qualification
 * answers, fit score, stage, next step and the open deal — plus a TEST-mode
 * payment link. The link is never sent by this panel: the person copies it or
 * puts it in the reply box and presses Send themselves.
 */
/** 404 = none yet / not on this server → null; 403 = this role may not read it → "forbidden" (not an error). */
export async function loadLeadQualification(customerId: string): Promise<Qualification | null | "forbidden"> {
  try { return await knowledgeApi.leadQualification(customerId); }
  catch (e) { if (isMissing(e)) return null; if (isForbidden(e)) return "forbidden"; throw e; }
}

export const LeadPanel: React.FC<{ customerId: string; onUseText?: (text: string) => void; onOpenDeal?: () => void }> = ({ customerId, onUseText, onOpenDeal }) => {
  const { t, isAr, canWrite, money, fail } = useCrm();
  const qual = useLoad(() => loadLeadQualification(customerId), [customerId]);
  const deals = useLoad(() => crmApi.deals({ customerId, status: "open" }).then((p) => p.data), [customerId]);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<PaymentLink | null>(null);
  const [copied, setCopied] = useState(false);

  const forbidden = qual.data === "forbidden";
  const q = qual.data === "forbidden" ? null : qual.data;
  const deal: Deal | undefined = (deals.data ?? []).find((d) => d.id === q?.dealId) ?? (deals.data ?? [])[0];

  const makeLink = async () => {
    if (!deal) return;
    setBusy(true);
    try {
      let invoiceId = deal.invoice_id;
      if (!invoiceId) invoiceId = (await crmApi.invoiceDeal(deal.id, { status: "sent" })).invoice.id;
      setLink(await knowledgeApi.paymentLink({ invoiceId }));
      void deals.reload();
    } catch (e) {
      fail(isMissing(e) ? new Error(t("Payment links are not on this server yet.", "روابط الدفع غير متاحة على هذا الخادم بعد.")) : e);
    } finally { setBusy(false); }
  };
  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link.url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };

  return (
    <section className="space-y-2" data-testid="lead-panel">
      <h3 className="text-[11px] font-black text-white/50 uppercase flex items-center gap-1"><Sparkles className="w-3 h-3" />{t("Lead & qualification", "العميل والتأهيل")}</h3>
      <div className="p-3 rounded-2xl rq-panel border border-white/5 space-y-3">
        {qual.error ? <ErrorBox message={qual.error} onRetry={qual.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
          : qual.loading && !q ? <Loading />
          : forbidden ? <p className="text-xs text-white/60" data-testid="lead-qual-forbidden">{t("The lead's qualification isn't available for your role. Ask the owner or an admin.", "تأهيل العميل غير متاح لدورك. اسأل المالك أو المسؤول.")}</p>
          : q ? <QualificationCard q={q} isAr={isAr} compact hasDeal={!!deal} />
          : <p className="text-xs text-white/40">{t("Not qualified yet. When the AI salesperson talks with this lead, the answers, fit and next step show here.", "لم يُؤهَّل بعد. عندما يتحدث مندوب المبيعات الذكي مع هذا العميل، تظهر الإجابات ومدى الملاءمة والخطوة التالية هنا.")}</p>}

        <div className="border-t border-white/5 pt-3 space-y-2">
          {deals.error ? <ErrorBox message={deals.error} onRetry={deals.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
            : !deals.data ? <Loading />
            : deal ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="min-w-0"><span className="flex items-center gap-1 text-white/50"><Handshake className="w-3.5 h-3.5" />{t("Open deal", "صفقة مفتوحة")}</span><b className="block text-white truncate" dir="auto">{deal.title}</b></span>
                <span className="text-end shrink-0 space-y-1"><StageBadge s={deal.stage} /><span className="block text-white font-bold tabular-nums">{money(deal.value, deal.currency_code)}</span></span>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-white/40">{t("No open deal for this lead.", "لا توجد صفقة مفتوحة لهذا العميل.")}</p>
                {canWrite && onOpenDeal && <button className={btnGhost + " w-full min-h-11"} onClick={onOpenDeal}><Handshake className="w-3.5 h-3.5" />{t("Open a deal", "فتح صفقة")}</button>}
              </div>
            )}

          {canWrite && deal && !link && deal.value <= 0 && <p className="text-[11px] text-amber-300" data-testid="lead-deal-no-price">{t("This deal has no price yet. Open Deals and give it one, then make the link.", "هذه الصفقة بلا سعر. افتح الصفقات وحدد السعر، ثم أنشئ الرابط.")}</p>}
          {canWrite && deal && !link && (
            <button className={btnPrimary + " w-full min-h-11"} disabled={busy || deal.value <= 0} onClick={() => void makeLink()} data-testid="lead-payment-link"
              title={deal.value <= 0 ? t("Give the deal a value first.", "حدد قيمة للصفقة أولًا.") : undefined}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
              {deal.invoice_id ? t("Create payment link (test)", "إنشاء رابط دفع (تجريبي)") : t("Invoice & payment link (test)", "فاتورة ورابط دفع (تجريبي)")}
            </button>
          )}
          {link && (
            <div className="space-y-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20" data-testid="lead-payment-link-result">
              <p className="text-[11px] text-emerald-300 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />{link.testMode ? t("Test-mode link — no real money is charged.", "رابط تجريبي — لا تُخصم أموال حقيقية.") : t("Payment link ready.", "رابط الدفع جاهز.")}</p>
              <p className="text-[11px] text-white/80 truncate" dir="ltr" title={link.url}>{link.url}</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button className={btnGhost + " min-h-11"} onClick={() => void copy()}>{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? t("Copied", "نُسخ") : t("Copy", "نسخ")}</button>
                <a className={btnGhost + " min-h-11"} href={link.url} target="_blank" rel="noreferrer"><ExternalLink className="w-3.5 h-3.5" />{t("Open", "فتح")}</a>
              </div>
              {onUseText && (
                <button className={btnGhost + " w-full min-h-11"} onClick={() => onUseText(t(`Here is your secure payment link: ${link.url}`, `ده رابط الدفع الآمن: ${link.url}`))}>
                  <MessageSquareText className="w-3.5 h-3.5" />{t("Put in reply box", "ضعه في خانة الرد")}
                </button>
              )}
              <p className="text-[10px] text-white/40">{t("Nothing is sent until you press Send.", "لا يُرسل شيء حتى تضغط إرسال.")}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
