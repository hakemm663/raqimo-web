/**
 * Confirmation (https://ui.shadcn.com/docs/ai-elements/base/confirmation): an
 * action the agent prepared, waiting for the person. Nothing is written until
 * they press Confirm; the backend re-validates on POST /ai/confirm/:id. Once
 * answered it becomes a plain Trace line ("Saved …" / "Cancelled …").
 */
import React, { useState } from "react";
import { CheckCircle2, CircleAlert, CircleCheck, CircleSlash, Download, FileText, LoaderCircle, TriangleAlert, UserPlus, Wallet, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemFooter, ItemMedia, ItemTitle } from "@/src/components/ui/item";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/src/components/ui/trace";
import { useApp } from "../../../context/AppContext";
import { raqimoApi } from "../../../lib/api";
import { formatCurrency, formatDate, PAYMENT_METHOD_LABELS } from "../../../utils/formatters";
import type { CurrencyCode, PaymentMethod } from "../../../types";
import type { AgentProposal } from "../../../lib/ai/askContract";
import type { ProposalState } from "../../../lib/ai/agentChat";
import { actionLabel } from "../../../os/ai/agentApi";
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
  return { icon: <CircleCheck />, title: actionLabel(proposal.tool, isAr), body: null as React.ReactNode };
}

export const ProposalConfirmation: React.FC<{
  proposal: AgentProposal;
  state?: ProposalState;
  isAr: boolean;
  t: T;
  onDecide: (confirm: boolean) => void;
}> = ({ proposal, state, isAr, t, onDecide }) => {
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
        <Trace><TraceLine><TraceIcon><CircleCheck className="text-emerald-600 dark:text-emerald-400" /></TraceIcon><TraceTitle dir="auto">{t("Saved", "تم الحفظ")}: {proposal.summary || title}</TraceTitle></TraceLine></Trace>
        {proposal.tool === "create_invoice" && result?.id && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setDetailInvoiceId(result.id!)}>
              {isAr ? `افتح ${result.invoice_number ?? "الفاتورة"}` : `Open ${result.invoice_number ?? "invoice"}`}
            </Button>
            <Button size="sm" variant="outline" disabled={pdfBusy} aria-label={t("Download PDF", "تنزيل PDF")}
              onClick={async () => {
                setPdfBusy(true);
                const res = await raqimoApi.downloadInvoicePdf(result.id!);
                if (res.success && res.data) {
                  const url = URL.createObjectURL(res.data);
                  const link = document.createElement("a");
                  link.href = url; link.download = `${result.invoice_number || "invoice"}.pdf`;
                  document.body.appendChild(link); link.click(); link.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 2000);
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
  return (
    <Item variant="outline" size="sm" className="flex-wrap items-start bg-card" data-testid="ai-proposal">
      <ItemMedia variant="icon">{icon}</ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle>{title}</ItemTitle>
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
      <ItemActions className="w-full justify-end">
        <Button size="sm" variant="outline" disabled={working} onClick={() => onDecide(false)}>
          <X data-icon="inline-start" />{t("Cancel", "إلغاء")}
        </Button>
        <Button size="sm" disabled={working || problems.length > 0} onClick={() => onDecide(true)}
          title={problems.length ? t("Fix the issue first — tell Raqimo AI the missing details", "صحّح المشكلة أولاً — اكتب التفاصيل الناقصة لرقيمو AI") : undefined}>
          {working ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <CheckCircle2 data-icon="inline-start" />}
          {t("Confirm & save", "تأكيد وحفظ")}
        </Button>
      </ItemActions>
    </Item>
  );
};
