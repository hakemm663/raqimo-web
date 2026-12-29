/**
 * Confirmation (https://ui.shadcn.com/docs/ai-elements/base/confirmation): an
 * action the agent prepared, waiting for the person. Nothing is written until
 * they press Confirm; the backend re-validates on POST /ai/confirm/:id. Once
 * answered it becomes a plain Trace line ("Saved …" / "Cancelled …").
 */
import { CreativePrompts } from "../../../os/social/CreativePrompts";
import { PostPicture } from "../../../os/social/PostPicture";
import { readCard, siteIn } from "../../../os/social/postCard";
import React, { useState } from "react";
import {
  CalendarClock, CheckCircle2, CircleAlert, CircleCheck, CircleSlash, Copy, CreditCard, Download, ExternalLink, FileText, Handshake, Lightbulb,
  BadgePercent, Gift, Headset, ListChecks, LoaderCircle, Megaphone, Package, Pencil, Reply, TriangleAlert, UserPlus, Users, Wallet, X,
} from "lucide-react";
import { Button, buttonVariants } from "@/src/components/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemFooter, ItemMedia, ItemTitle } from "@/src/components/ui/item";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/src/components/ui/trace";
import { useApp } from "../../../context/AppContext";
import { raqimoApi } from "../../../lib/api";
import { saveFile } from "../../../lib/saveFile";
import { formatCurrency, formatDate, PAYMENT_METHOD_LABELS } from "../../../utils/formatters";
import type { CurrencyCode, PaymentMethod } from "../../../types";
import type { AgentProposal } from "../../../lib/ai/askContract";
import type { ProposalState } from "../../../lib/ai/agentChat";
import { discountSummary, handoffScenarioLabel, planLabel } from "../../../os/ai/discount";
import { actionLabel } from "../../../os/ai/agentApi";
import { socialApi } from "../../../os/social/socialApi";
import { paymentCardInfo, replyTargetOf, replyTextFor } from "../../../os/ai/paymentCard";
import { requestInboxOpen } from "../../../features/whatsapp/inboxRoute";
import { useOptionalWorkspace } from "../../../os/context/WorkspaceContext";
import { answerLabel, answerValue } from "../../../os/ai/knowledgeApi";
import { ROLE_LABEL } from "../../../os/hr/ui";
import type { T } from "./AgentTrace";

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-3"><span className="shrink-0 text-muted-foreground">{label}</span><span className="text-end text-foreground" dir="auto">{children}</span></div>
);

function useDetails(proposal: AgentProposal, isAr: boolean) {
  const { business, currency } = useApp();
  const a = (proposal.arguments ?? {}) as Record<string, any>;
  const cur = (a.currency || currency) as CurrencyCode;
  if (proposal.tool === "create_invoice") {
    const items: any[] = Array.isArray(a.items) ? a.items : [];
    const subtotal = items.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.unit_price || 0), 0);
    const afterDiscount = Math.max(subtotal - Number(a.discount || 0), 0);
    const vat = Number(business.defaultVatRate || 0);
    const total = Math.round(afterDiscount * (1 + vat / 100) * 100) / 100;
    return {
      icon: <FileText />, title: isAr ? "فاتورة جديدة" : "New invoice",
      body: (
        <>
          <Row label={isAr ? "العميل" : "Customer"}>
            <span className="font-semibold">{a.customer_name || (isAr ? "بدون عميل" : "No customer")}</span>
            {a.new_customer && <span className="ms-2 inline-flex items-center gap-1 text-[11px] text-primary"><UserPlus className="size-3" aria-hidden="true" />{isAr ? "سيُضاف كعميل جديد" : "new customer"}</span>}
          </Row>
          <ul className="space-y-1 py-1">
            {items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3">
                <span className="text-foreground" dir="auto">{Number(i.quantity)} × {i.description}</span>
                <span className="shrink-0 text-muted-foreground">{i.unit_price == null ? <span className="text-amber-600 dark:text-amber-300">{isAr ? "السعر؟" : "price?"}</span> : formatCurrency(Number(i.unit_price), cur, isAr)}</span>
              </li>
            ))}
          </ul>
          {Number(a.discount) > 0 && <Row label={isAr ? "خصم" : "Discount"}>{formatCurrency(Number(a.discount), cur, isAr)}</Row>}
          {a.due_date && <Row label={isAr ? "الاستحقاق" : "Due"}>{formatDate(a.due_date, isAr)}</Row>}
          <div className="flex justify-between border-t border-border pt-2 font-semibold text-foreground">
            <span>{vat > 0 ? (isAr ? `الإجمالي شامل ضريبة ${vat}%` : `Total incl. ${vat}% VAT`) : isAr ? "الإجمالي" : "Total"}</span>
            <span>{formatCurrency(total, cur, isAr)}</span>
          </div>
        </>
      ),
    };
  }
  if (proposal.tool === "record_expense") {
    return {
      icon: <Wallet />, title: isAr ? "مصروف جديد" : "New expense",
      body: (
        <>
          <Row label={isAr ? "المبلغ" : "Amount"}><span className="font-semibold">{a.amount != null ? formatCurrency(Number(a.amount), cur, isAr) : "—"}</span></Row>
          {a.category && <Row label={isAr ? "الفئة" : "Category"}>{a.category}</Row>}
          {a.description && <Row label={isAr ? "الوصف" : "Description"}>{a.description}</Row>}
          {a.spent_at && <Row label={isAr ? "التاريخ" : "Date"}>{formatDate(a.spent_at, isAr)}</Row>}
        </>
      ),
    };
  }
  if (proposal.tool === "record_payment") {
    const m = PAYMENT_METHOD_LABELS[a.method as PaymentMethod];
    return {
      icon: <CheckCircle2 />, title: isAr ? "تسجيل دفعة" : "Record a payment",
      body: (
        <>
          <Row label={isAr ? "الفاتورة" : "Invoice"}><span className="font-mono font-semibold">{a.invoice_number || "—"}</span></Row>
          <Row label={isAr ? "المبلغ" : "Amount"}><span className="font-semibold">{a.amount != null ? formatCurrency(Number(a.amount), cur, isAr) : "—"}</span></Row>
          {a.method && <Row label={isAr ? "الطريقة" : "Method"}>{m ? (isAr ? m.ar : m.en) : a.method}</Row>}
          {a.paid_at && <Row label={isAr ? "التاريخ" : "Date"}>{formatDate(a.paid_at, isAr)}</Row>}
        </>
      ),
    };
  }
  if (proposal.tool === "create_social_post" || proposal.tool === "draft_social_post") {
    const mode = String(a.mode || "draft");
    const mediaArg = a.media_url ?? a.image_url;
    const media = typeof mediaArg === "string" && mediaArg.startsWith("https://") ? mediaArg : null;
    const picture = media ? null : readCard(a.headline, a.card_rows);
    return {
      icon: <Megaphone />, title: isAr ? "منشور على السوشيال" : "Social media post",
      body: (
        <>
          {/* Post preview, as it will look on the page. Caption is model text: plain text only. */}
          <div className="rounded-xl border border-border bg-background p-3 space-y-2" data-testid="ai-post-preview">
            {media && <img src={media} alt="" className="max-h-48 w-full rounded-lg object-cover" />}
            {typeof a.audience === "string" && a.audience && <p className="font-semibold text-primary" dir="auto">{a.audience}</p>}
            {picture && <PostPicture card={picture} brand={{ name: business.businessName || "", logoUrl: business.logoUrl, site: siteIn(a.caption ?? a.message) }} theme={(proposal.step ?? 1) - 1} />}
            <p className="whitespace-pre-wrap text-foreground" dir="auto">{String(a.caption ?? a.message ?? "")}</p>
            {typeof a.link_url === "string" && a.link_url && <p className="truncate text-primary" dir="ltr">{a.link_url}</p>}
          </div>
          {!media && <CreativePrompts drawn={!!picture} image={str(a.image_prompt)} video={str(a.video_prompt)} t={(en, ar) => (isAr ? ar : en)} />}
          <Row label={isAr ? "الإجراء" : "Action"}>
            {mode === "publish" ? (isAr ? "نشر الآن" : "Publish now") : mode === "schedule" ? (isAr ? "جدولة" : "Schedule") : (isAr ? "حفظ كمسودة" : "Save as draft")}
          </Row>
          {!a.scheduled_at && typeof a.publish_on === "string" && <Row label={isAr ? "اليوم المقترح" : "Suggested day"}>{formatDate(a.publish_on, isAr)}</Row>}
          {a.scheduled_at && <Row label={isAr ? "الموعد" : "When"}><span className="inline-flex items-center gap-1"><CalendarClock className="size-3" />{new Date(String(a.scheduled_at)).toLocaleString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" })}</span></Row>}
        </>
      ),
    };
  }
  if (proposal.tool === "send_payment_link") {
    const info = paymentCardInfo(a, proposal.summary);
    return {
      icon: <CreditCard />, title: isAr ? "رابط دفع (صفحة دفع الفاتورة)" : "Payment link (invoice pay page)",
      body: (
        <>
          {info.lead && <Row label={isAr ? "العميل" : "Lead"}><span className="font-semibold">{info.lead}</span></Row>}
          {info.offer && <Row label={isAr ? "العرض" : "Offer"}>{info.offer}</Row>}
          <Row label={isAr ? "المبلغ" : "Amount"}>
            {info.amount != null ? <span className="font-semibold">{formatCurrency(info.amount, (info.currency || cur) as CurrencyCode, isAr)}</span>
              : info.needsPrice ? <span className="text-amber-700 dark:text-amber-300">{isAr ? "لا يوجد سعر بعد" : "No price yet"}</span>
              : <span className="text-muted-foreground">{isAr ? "من قيمة الصفقة أو عروضك عند التأكيد" : "From the deal value or your offers, on confirm"}</span>}
          </Row>
          <Row label={isAr ? "الرابط" : "Link"}>{isAr ? "صفحة دفع الفاتورة — العميل يدفع لك مباشرة" : "The invoice's pay page — the customer pays you directly"}</Row>
          <Row label={isAr ? "الإرسال" : "Sending"}>{isAr ? "لا يُرسل شيء تلقائيًا — تضعه أنت في الرد" : "Nothing is sent for you — you put it in the reply"}</Row>
          {info.needsPrice && <NeedsPrice on={info.on} isAr={isAr} />}
        </>
      ),
    };
  }
  if (proposal.tool === "create_payment_link" || proposal.tool === "close_deal") {
    return {
      icon: proposal.tool === "close_deal" ? <Handshake /> : <CreditCard />, title: proposal.tool === "close_deal" ? (isAr ? "إغلاق الصفقة" : "Close the deal") : (isAr ? "رابط دفع" : "Payment link"),
      body: (
        <>
          {proposal.tool === "close_deal" && <Row label={isAr ? "الخطوات" : "Steps"}>{isAr ? "فوز ← فاتورة" : "Won → invoice"}{a.send_link ? (isAr ? " ← رابط دفع" : " → payment link") : ""}</Row>}
          <Row label={isAr ? "الوضع" : "Mode"}><span className="text-amber-700 dark:text-amber-300">{isAr ? "تجريبي — لا تُخصم أموال حقيقية" : "Test mode — no real money"}</span></Row>
        </>
      ),
    };
  }
  if (proposal.tool === "assign_task_smart" || proposal.tool === "create_task") {
    const role = typeof a.role === "string" ? (ROLE_LABEL[a.role]?.[isAr ? "ar" : "en"] ?? a.role) : null;
    return {
      icon: <ListChecks />, title: isAr ? "مهمة" : "Task",
      body: (
        <>
          {a.title && <Row label={isAr ? "المهمة" : "Task"}><span className="font-semibold">{String(a.title)}</span></Row>}
          {role && <Row label={isAr ? "لـ" : "For"}>{isAr ? `أقل ${role} انشغالًا` : `least busy ${role}`}</Row>}
          {a.due_date && <Row label={isAr ? "الاستحقاق" : "Due"}>{formatDate(String(a.due_date), isAr)}</Row>}
          {a.priority && <Row label={isAr ? "الأولوية" : "Priority"}>{String(a.priority)}</Row>}
        </>
      ),
    };
  }
  if (proposal.tool === "invite_employee") {
    const role = typeof a.role === "string" ? (ROLE_LABEL[a.role]?.[isAr ? "ar" : "en"] ?? a.role) : "—";
    return {
      icon: <Users />, title: isAr ? "إضافة موظف" : "Add an employee",
      body: (
        <>
          {a.display_name && <Row label={isAr ? "الاسم" : "Name"}>{String(a.display_name)}</Row>}
          {a.email && <Row label={isAr ? "البريد" : "E-mail"}><span dir="ltr">{String(a.email)}</span></Row>}
          <Row label={isAr ? "الدور" : "Role"}>{role}</Row>
        </>
      ),
    };
  }
  if (proposal.tool === "update_lead_qualification") {
    const ans = a.answers && typeof a.answers === "object" ? Object.entries(a.answers as Record<string, unknown>) : [];
    return {
      icon: <UserPlus />, title: isAr ? "تحديث تأهيل العميل" : "Update lead qualification",
      body: (
        <>
          {ans.map(([k, v]) => <Row key={k} label={answerLabel(k, isAr)}>{answerValue(v, isAr)}</Row>)}
          {a.fit && <Row label={isAr ? "الملاءمة" : "Fit"}>{answerValue(a.fit, isAr)}{a.fit_score != null ? ` · ${a.fit_score}/100` : ""}</Row>}
          {a.stage && <Row label={isAr ? "المرحلة" : "Stage"}>{answerValue(a.stage, isAr)}</Row>}
        </>
      ),
    };
  }
  if (proposal.tool === "send_trial_link") {
    return {
      icon: <Gift />, title: isAr ? "رابط التجربة المجانية" : "Free trial link",
      body: (
        <>
          {a.plan && <Row label={isAr ? "الخطة" : "Plan"}><span className="font-semibold">{planLabel(String(a.plan), isAr)}</span></Row>}
          <Row label={isAr ? "المدة" : "Trial"}>{isAr ? "7 أيام مجانًا — بدون بطاقة" : "7 days free — no card"}</Row>
          {a.social_setup === true && <Row label={isAr ? "الإضافة" : "Add-on"}>{isAr ? "إعداد السوشيال ميديا" : "Social media setup"}</Row>}
          <Row label={isAr ? "الدفع" : "Payment"}>{isAr ? "داخل التطبيق بعد التجربة" : "Inside the app, after the trial"}</Row>
        </>
      ),
    };
  }
  if (proposal.tool === "hand_off_to_human") {
    return {
      icon: <Headset />, title: isAr ? "تحويل المحادثة لشخص" : "Hand the chat to a person",
      body: (
        <>
          <Row label={isAr ? "السبب" : "Why"}>{handoffScenarioLabel(String(a.scenario ?? a.reason ?? ""), isAr)}</Row>
          <Row label={isAr ? "ما سيحدث" : "What happens"}>{isAr ? "يتوقف الذكاء في هذه المحادثة ويُبلَّغ الشخص المناسب وأنت" : "The AI pauses in this chat; the right person and you are notified"}</Row>
          {a.note && <Row label={isAr ? "ملاحظة" : "Note"}><span dir="auto">{String(a.note)}</span></Row>}
        </>
      ),
    };
  }
  if (proposal.tool === "request_discount_approval" || proposal.tool === "approve_discount" || proposal.tool === "offer_discount") {
    const title = proposal.tool === "approve_discount" ? (isAr ? "الموافقة على خصم" : "Approve a discount")
      : proposal.tool === "offer_discount" ? (isAr ? "عرض خصم معتمد" : "Offer a pre-approved discount")
      : (isAr ? "طلب موافقة على خصم" : "Ask you to approve a discount");
    return {
      icon: <BadgePercent />, title,
      body: (
        <>
          <Row label={isAr ? "الخصم" : "Discount"}><span className="font-semibold">{discountSummary(a, isAr, cur)}</span></Row>
          {a.requested && <Row label={isAr ? "الطلب" : "Request"}><span dir="auto">{String(a.requested)}</span></Row>}
          {a.reason && <Row label={isAr ? "السبب" : "Reason"}><span dir="auto">{String(a.reason)}</span></Row>}
          {proposal.tool === "approve_discount" && <Row label={isAr ? "بعد الموافقة" : "After you approve"}>{isAr ? "يُسجَّل على الصفقة ويُبلَّغ من طلبه" : "Logged on the deal; whoever asked is told"}</Row>}
        </>
      ),
    };
  }
  if (proposal.tool === "create_service") {
    return {
      icon: <Package />, title: isAr ? "خدمة / منتج جديد" : "New service",
      body: (
        <>
          {a.name && <Row label={isAr ? "الاسم" : "Name"}><span className="font-semibold">{String(a.name)}</span></Row>}
          {a.price != null && <Row label={isAr ? "السعر" : "Price"}>{formatCurrency(Number(a.price), cur, isAr)}</Row>}
          {a.description && <Row label={isAr ? "الوصف" : "Description"}>{String(a.description)}</Row>}
        </>
      ),
    };
  }
  return { icon: <CircleCheck />, title: actionLabel(proposal.tool, isAr), body: null as React.ReactNode };
}

/** No price on the lead's offer yet: the owner sets one, then confirms the same card (it waits 24 h). */
const NeedsPrice: React.FC<{ on: "invoice" | "deal" | "lead" | null; isAr: boolean }> = ({ on, isAr }) => {
  const ws = useOptionalWorkspace();
  return (
    <div className="mt-1 flex flex-col gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200" data-testid="payment-needs-price">
      <span dir="auto">{on === "deal"
        ? (isAr ? "حدد قيمة الصفقة أولًا، ثم ارجع وأكّد." : "Set the deal's value first, then come back and confirm.")
        : (isAr ? "أضف هذا العرض كمنتج أو خدمة بسعر (أو حدد قيمة الصفقة)، ثم ارجع وأكّد." : "Add this offer as a product or service with a price (or set the deal's value), then come back and confirm.")}</span>
      {ws && <Button size="sm" variant="outline" className="self-start" onClick={() => ws.setActiveSection(on === "deal" ? "crm-deals" : "products")}>
        {isAr ? "حدد السعر" : "Set the price"}
      </Button>}
    </div>
  );
};

const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const isPostTool = (tool: string) => tool === "draft_social_post" || tool === "create_social_post";

/** The payment-link URL an executed action returned, if any (create_payment_link / close_deal). */
function linkOf(result: unknown): { url: string; testMode: boolean; trial?: boolean; invoicePage?: boolean } | null {
  const r = (result ?? null) as Record<string, any> | null;
  const l = r && (typeof r.url === "string" ? r : r.paymentLink ?? r.payment_link ?? r.link);
  if (!l || typeof l.url !== "string" || !/^https:\/\//.test(l.url)) return null;
  // send_trial_link: a sign-up link, not a payment (`checkout: 'in_app'`, `trialDays`).
  if (l.checkout === "in_app" || typeof l.trialDays === "number") return { url: l.url, testMode: false, trial: true };
  if (l.kind === "invoice_page") return { url: l.url, testMode: false, invoicePage: true };
  return { url: l.url, testMode: l.testMode !== false };
}

/** After an AI-drafted post is saved: publish it now or open it to schedule. The person presses the button. */
const PostResult: React.FC<{ result: unknown; t: T }> = ({ result, t }) => {
  const ws = useOptionalWorkspace();
  const r = (result ?? null) as { id?: string; status?: string; post?: { id?: string; status?: string } } | null;
  const id = r?.id ?? r?.post?.id;
  const initial = r?.status ?? r?.post?.status;
  const [status, setStatus] = useState<string | undefined>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!id) return null;
  const canPublish = ws?.serverRole === "owner" || ws?.serverRole === "admin";
  if (status && status !== "draft" && status !== "failed") {
    return <p className="text-xs text-muted-foreground">{status === "published" ? t("Published.", "تم النشر.") : status === "scheduled" ? t("Scheduled.", "تمت الجدولة.") : status}</p>;
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-2">
        {canPublish && <Button size="sm" disabled={busy} onClick={async () => {
          setBusy(true); setError(null);
          try { const p = await socialApi.publish(id); setStatus(p.status); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
        }}>{busy ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Megaphone data-icon="inline-start" />}{t("Publish now", "انشر الآن")}</Button>}
        {ws && <Button size="sm" variant="outline" onClick={() => ws.setActiveSection("social-publishing")}><CalendarClock data-icon="inline-start" />{canPublish ? t("Schedule…", "جدولة…") : t("Open in Publishing", "افتح في النشر")}</Button>}
      </div>
      {error && <p role="alert" className="text-xs text-destructive" dir="auto">{error}</p>}
    </div>
  );
};

const LinkResult: React.FC<{ link: { url: string; testMode: boolean; trial?: boolean; invoicePage?: boolean }; args?: Record<string, unknown>; t: T }> = ({ link, args, t }) => {
  const [copied, setCopied] = useState(false);
  const ws = useOptionalWorkspace();
  // G6: "Put in reply" opens the lead's chat with the link typed in the reply box. A person still presses Send.
  const target = replyTargetOf(args);
  const canReply = !!ws && !!target && !!ws.serverModules?.includes("crm") && ["owner", "admin", "sales"].includes(ws.serverRole ?? "");
  return (
    <div className="flex w-full flex-col gap-1.5 rounded-xl border border-border bg-card p-2.5 text-xs" data-testid="ai-payment-link">
      <span className="text-muted-foreground">{link.trial ? t("Free trial sign-up link:", "رابط التسجيل في التجربة المجانية:") : link.invoicePage ? t("Payment link (invoice pay page):", "رابط الدفع (صفحة دفع الفاتورة):") : link.testMode ? t("Test-mode payment link (no real money):", "رابط دفع تجريبي (بدون أموال حقيقية):") : t("Payment link:", "رابط الدفع:")}</span>
      <span className="truncate text-foreground" dir="ltr" title={link.url}>{link.url}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(link.url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* blocked */ } }}>
          <Copy data-icon="inline-start" />{copied ? t("Copied", "نُسخ") : t("Copy", "نسخ")}
        </Button>
        <a className={buttonVariants({ size: "sm", variant: "outline" })} href={link.url} target="_blank" rel="noreferrer"><ExternalLink data-icon="inline-start" />{t("Open", "فتح")}</a>
        {canReply && (
          <Button size="sm" variant="outline" data-testid="ai-link-put-in-reply" onClick={() => {
            requestInboxOpen({ ...target!, draft: replyTextFor(link, ws!.language === "ar") });
            ws!.setActiveSection("social-inbox");
          }}><Reply data-icon="inline-start" />{t("Put in reply", "ضعه في الرد")}</Button>
        )}
      </div>
    </div>
  );
};

export const ProposalConfirmation: React.FC<{
  proposal: AgentProposal;
  state?: ProposalState;
  isAr: boolean;
  t: T;
  onDecide: (confirm: boolean) => void;
  /** Ask the agent to change this action (puts a "change …" request in the composer). */
  onEdit?: () => void;
}> = ({ proposal, state, isAr, t, onDecide, onEdit }) => {
  const { setDetailInvoiceId } = useApp();
  const [pdfBusy, setPdfBusy] = useState(false);
  const { icon, title, body } = useDetails(proposal, isAr);
  const status = state?.status ?? "pending";
  const problems = proposal.problems ?? [];
  const result = (state?.result ?? null) as { id?: string; invoice_number?: string } | null;

  // Answered: it is activity now, not a prompt — a Trace line, like the docs' "Ran …" / "Denied …".
  if (status === "rejected") {
    return (
      <Trace><TraceLine><TraceIcon><CircleSlash /></TraceIcon><TraceTitle dir="auto">{t("Cancelled", "أُلغي")}: {proposal.summary || title}</TraceTitle></TraceLine></Trace>
    );
  }
  if (status === "done") {
    return (
      <div className="flex flex-col items-start gap-2">
        <Trace><TraceLine><TraceIcon><CircleCheck className="text-emerald-600 dark:text-emerald-400" /></TraceIcon><TraceTitle dir="auto">{t("Done", "تم")}: {proposal.summary || title}</TraceTitle></TraceLine></Trace>
        {linkOf(state?.result) && <LinkResult link={linkOf(state?.result)!} args={proposal.arguments} t={t} />}
        {isPostTool(proposal.tool) && <PostResult result={state?.result} t={t} />}
        {proposal.tool === "create_invoice" && result?.id && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setDetailInvoiceId(result.id!)}>
              {isAr ? `افتح ${result.invoice_number ?? "الفاتورة"}` : `Open ${result.invoice_number ?? "invoice"}`}
            </Button>
            <Button size="sm" variant="outline" disabled={pdfBusy} aria-label={t("Download PDF", "تنزيل PDF")}
              onClick={async () => {
                setPdfBusy(true);
                const res = await raqimoApi.downloadInvoicePdf(result.id!, isAr ? "ar" : "en");
                if (res.success && res.data) {
                  saveFile(res.data, `${result.invoice_number || "invoice"}.pdf`);
                }
                setPdfBusy(false);
              }}>
              {pdfBusy ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Download data-icon="inline-start" />}PDF
            </Button>
          </div>
        )}
      </div>
    );
  }

  const working = status === "working";
  // "Suggest only": the owner does it themselves; no Approve button.
  const suggestOnly = proposal.autonomy === "suggest";
  const step = proposal.stepCount && proposal.stepCount > 1 && proposal.step ? proposal.step : null;
  return (
    <Item variant="outline" size="sm" className="flex-wrap items-start bg-card" data-testid="ai-proposal" data-status={status}>
      <ItemMedia variant="icon">{icon}</ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="flex-wrap">
          {step && <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">{proposal.arguments?.headline ? t(`Post ${step} of ${proposal.stepCount}`, `منشور ${step} من ${proposal.stepCount}`) : t(`Step ${step} of ${proposal.stepCount}`, `الخطوة ${step} من ${proposal.stepCount}`)}</span>}
          {title}
          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${status === "failed" ? "bg-destructive/10 text-destructive" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}>
            {status === "failed" ? t("Failed", "فشل") : suggestOnly ? t("Suggestion", "اقتراح") : t("Waiting for your OK", "بانتظار موافقتك")}
          </span>
        </ItemTitle>
        {proposal.summary && <ItemDescription dir="auto" className="line-clamp-none">{proposal.summary}</ItemDescription>}
      </ItemContent>
      {(body || problems.length > 0 || status === "failed") && (
        <ItemFooter className="flex-col items-stretch gap-2 text-xs">
          {body && <div className="space-y-1">{body}</div>}
          {problems.length > 0 && (
            <ul className="space-y-1 rounded-xl bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-200">
              {problems.map((p, i) => <li key={i} className="flex gap-1.5" dir="auto"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />{p}</li>)}
            </ul>
          )}
          {status === "failed" && (
            <p role="alert" className="flex gap-1.5 rounded-xl bg-destructive/10 p-2.5 text-destructive" dir="auto">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />{state?.error || t("Couldn't save. Try again.", "تعذّر الحفظ. حاول مرة أخرى.")}
            </p>
          )}
        </ItemFooter>
      )}
      {suggestOnly && (
        <p className="flex w-full gap-1.5 text-xs text-muted-foreground"><Lightbulb className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {t("Your AI is set to “Suggest only”, so it won't do this for you. Change it in Settings → Business & AI knowledge.", "المساعد مضبوط على «اقتراح فقط» فلن ينفّذ هذا. غيّره من الإعدادات ← معرفة النشاط والذكاء.")}</p>
      )}
      <ItemActions className="w-full flex-wrap justify-end">
        <Button size="sm" variant="outline" disabled={working} onClick={() => onDecide(false)}>
          <X data-icon="inline-start" />{suggestOnly ? t("Dismiss", "تجاهل") : t("Reject", "رفض")}
        </Button>
        {onEdit && (
          <Button size="sm" variant="outline" disabled={working} onClick={onEdit}>
            <Pencil data-icon="inline-start" />{t("Edit", "تعديل")}
          </Button>
        )}
        {!suggestOnly && (
          <Button size="sm" disabled={working || problems.length > 0} onClick={() => onDecide(true)} data-testid="ai-proposal-approve"
            title={problems.length ? t("Fix the issue first — tell Raqimo AI the missing details", "صحّح المشكلة أولاً — اكتب التفاصيل الناقصة لرقيمو AI") : undefined}>
            {working ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <CheckCircle2 data-icon="inline-start" />}
            {status === "failed" ? t("Try again", "حاول مرة أخرى")
              : isPostTool(proposal.tool) ? (String(proposal.arguments?.mode) === "publish" ? t("Approve & publish", "موافقة ونشر") : String(proposal.arguments?.mode) === "schedule" ? t("Approve & schedule", "موافقة وجدولة") : t("Approve & save draft", "موافقة وحفظ المسودة"))
              : t("Approve", "موافقة")}
          </Button>
        )}
      </ItemActions>
    </Item>
  );
};
