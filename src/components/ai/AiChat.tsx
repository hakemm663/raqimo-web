import React, { useEffect, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import {
  Sparkles, Mic, Send, RotateCcw, FileText, Wallet, CheckCircle2, AlertTriangle, Loader2, X, UserPlus, MicOff, AlertCircle, Download,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { formatCurrency, formatDate, PAYMENT_METHOD_LABELS } from "../../utils/formatters";
import { raqimoApi } from "../../lib/api";
import { useSpeechInput } from "../../hooks/useSpeechInput";
import { AiChatMessage, CurrencyCode, PaymentMethod } from "../../types";

/**
 * Premium, safe markdown for assistant replies. react-markdown renders to React
 * nodes (no innerHTML) so it's XSS-safe and CSP-clean; we only restyle the
 * common elements the model emits (bold, lists, headings, code, links).
 */
const AiMarkdown: React.FC<{ text: string }> = ({ text }) => (
  <div className="ai-md space-y-2 [&_p]:m-0 [&_strong]:font-bold [&_strong]:text-white [&_em]:italic [&_h1]:text-sm [&_h1]:font-bold [&_h2]:text-xs [&_h2]:font-bold [&_h3]:text-xs [&_h3]:font-bold [&_h1]:text-white [&_h2]:text-white [&_h3]:text-white">
    <ReactMarkdown
      components={{
        ul: ({ node, ...p }) => <ul className="list-disc ps-4 space-y-0.5 marker:text-emerald-400" {...p} />,
        ol: ({ node, ...p }) => <ol className="list-decimal ps-4 space-y-0.5 marker:text-emerald-400" {...p} />,
        li: ({ node, ...p }) => <li className="text-white/80" {...p} />,
        a: ({ node, ...p }) => <a className="text-emerald-400 underline" target="_blank" rel="noopener noreferrer" {...p} />,
        code: ({ node, ...p }) => <code className="px-1 py-0.5 rounded bg-white/10 text-emerald-200 font-mono text-[10px]" {...p} />,
        strong: ({ node, ...p }) => <strong className="font-bold text-white" {...p} />,
      }}
    >
      {text}
    </ReactMarkdown>
  </div>
);

/**
 * Raqimo AI chat, shared by the full AI tab and the side panel.
 *
 * Answers come from the backend, which grounds them in the business's real
 * numbers. When the AI wants to change data it returns *proposals*: exactly
 * what will be saved, plus anything that would stop it. Nothing is written
 * until the owner presses Confirm, and the backend re-validates on confirm.
 */
export const AiChat: React.FC<{ variant: "full" | "panel" }> = ({ variant }) => {
  const { aiMessages, isAiThinking, sendAiMessage, clearAiChat, language } = useApp();
  const isAr = language === "ar";
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const voice = useSpeechInput(language, (t) => sendAiMessage(t, true));

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [aiMessages, isAiThinking]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || isAiThinking) return;
    setText("");
    sendAiMessage(q);
  };

  const suggestions = isAr
    ? ["كم لي عند العملاء؟", "ما أكبر مصروفاتي هذا الشهر؟", "أي خدمة جلبت لي أكثر دخل؟", "لماذا قلّ ربحي هذا الشهر؟", "سجّل مصروف إيجار 5000"]
    : ["How much am I waiting to collect?", "What were my biggest expenses this month?", "Which services made me the most money?", "Why was my profit lower this month?", "Record a 5000 rent expense"];

  const fresh = aiMessages.filter((m) => m.role === "user").length === 0;
  const full = variant === "full";

  return (
    <div className={full
      ? "flex flex-col h-[calc(100vh-140px)] bg-canvas text-white rounded-3xl border border-white/5 overflow-hidden"
      : "bg-gradient-to-b from-surface-2 to-surface-sunken rounded-3xl border border-white/10 p-4 h-full flex flex-col overflow-hidden"}>
      <div className={`flex items-center justify-between ${full ? "px-5 py-4 border-b border-white/5 bg-surface-sunken" : "pb-3 mb-3 border-b border-white/5"}`}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400" aria-hidden="true">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-xs text-white">{isAr ? "رقيمو AI" : "Raqimo AI"}</h3>
            <p className="text-[10px] text-white/60">
              {isAr ? "يجيب من بياناتك ويجهّز لك ما تحتاجه — أنت من يؤكد" : "Answers from your data and prepares things for you — you confirm"}
            </p>
          </div>
        </div>
        {!fresh && (
          <button onClick={clearAiChat} aria-label={isAr ? "محادثة جديدة" : "New conversation"} title={isAr ? "محادثة جديدة" : "New conversation"}
            className="p-2 text-white/60 hover:text-white hover:bg-white/5 rounded-xl">
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={`flex-1 overflow-y-auto space-y-4 ${full ? "p-5" : "pe-1 pb-2"}`} role="log" aria-live="polite" aria-relevant="additions">
        {aiMessages.map((m) => <Message key={m.id} msg={m} isAr={isAr} />)}

        {isAiThinking && (
          <div className="flex items-center gap-2.5 text-xs text-white/60 bg-surface p-3.5 rounded-2xl border border-white/5 w-fit">
            <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" aria-hidden="true" />
            <span>{isAr ? "رقيمو AI يراجع أرقامك…" : "Raqimo AI is looking at your numbers…"}</span>
          </div>
        )}

        {fresh && !isAiThinking && (
          <div className="space-y-2 pt-1">
            <p className="text-[10px] text-white/60 uppercase tracking-wider font-semibold">{isAr ? "جرّب أن تسأل" : "Try asking"}</p>
            {suggestions.map((q) => (
              <button key={q} onClick={() => sendAiMessage(q)}
                className="w-full text-start text-xs px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/75 hover:text-white flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{q}</span>
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {voice.listening && (
        <div className={`flex items-center justify-between gap-3 ${full ? "px-5" : ""} py-2.5 bg-emerald-950/60 border-t border-emerald-500/30`}>
          <span className="flex items-center gap-2 text-xs font-bold text-emerald-300">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
            {isAr ? "أستمع… تحدّث الآن" : "Listening… speak now"}
          </span>
          <button onClick={voice.stop} className="text-xs font-bold bg-white/10 hover:bg-white/20 px-3 py-1 rounded-lg">{isAr ? "تم" : "Done"}</button>
        </div>
      )}
      {voice.error && !voice.listening && (
        <p role="alert" className={`text-[11px] text-amber-300 ${full ? "px-5" : ""} pt-2`}>{voice.error}</p>
      )}

      <form onSubmit={submit} className={`flex items-center gap-2 ${full ? "p-4 border-t border-white/5 bg-surface-sunken" : "pt-3"}`}>
        {voice.supported && (
          <button type="button" onClick={voice.listening ? voice.stop : voice.start} disabled={isAiThinking}
            aria-label={voice.listening ? (isAr ? "إيقاف الاستماع" : "Stop listening") : isAr ? "تحدّث" : "Speak"}
            aria-pressed={voice.listening}
            className={`p-3 rounded-2xl disabled:opacity-40 ${voice.listening ? "bg-rose-600 text-white" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"}`}>
            {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}
        <label htmlFor={`ai-input-${variant}`} className="sr-only">{isAr ? "اسأل رقيمو AI" : "Ask Raqimo AI"}</label>
        <input id={`ai-input-${variant}`} value={text} onChange={(e) => setText(e.target.value)} disabled={isAiThinking} maxLength={1000}
          placeholder={isAr ? "اسأل عن عملك أو اطلب فاتورة أو مصروف…" : "Ask about your business, or ask for an invoice or expense…"}
          className="flex-1 min-w-0 px-4 py-3 rounded-2xl bg-canvas border border-white/10 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/30 disabled:opacity-50" />
        <button type="submit" disabled={!text.trim() || isAiThinking} aria-label={isAr ? "إرسال" : "Send"}
          className="p-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/5 text-black disabled:text-white/60">
          <Send className="w-4 h-4 rtl:rotate-180" />
        </button>
      </form>
    </div>
  );
};

// ── One message ───────────────────────────────────────────────────────────────

const Message: React.FC<{ msg: AiChatMessage; isAr: boolean }> = ({ msg, isAr }) => {
  const isUser = msg.role === "user";
  const proposals: any[] = msg.actionData?.proposals ?? [];
  return (
    <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
      <div className={`max-w-[92%] p-3.5 rounded-3xl text-xs leading-relaxed ${
        isUser ? "bg-emerald-500 text-black font-semibold rounded-ee-md"
        : msg.isError ? "bg-rose-500/10 text-rose-200 border border-rose-500/20 rounded-ss-md"
        : "bg-surface text-white border border-white/5 rounded-ss-md"}`}>
        {msg.isVoiceInput && (
          <div className="flex items-center gap-1.5 text-[10px] opacity-75 mb-1 font-bold"><Mic className="w-3 h-3" aria-hidden="true" />{isAr ? "بالصوت" : "Voice"}</div>
        )}
        {msg.isError && <AlertCircle className="w-3.5 h-3.5 inline me-1.5 -mt-0.5" aria-hidden="true" />}
        {isUser || msg.isError
          ? <span className="whitespace-pre-wrap">{msg.content}</span>
          : <AiMarkdown text={msg.content} />}
        {proposals.length > 0 && (
          <div className="mt-3 space-y-3">
            {proposals.map((p) => <ProposalCard key={p.id} messageId={msg.id} proposal={p} state={msg.actionData?.states?.[p.id]} isAr={isAr} />)}
          </div>
        )}
      </div>
      <span className="text-[9px] text-white/60 px-2 mt-1">{msg.timestamp}</span>
    </div>
  );
};

// ── A proposal the owner must confirm ─────────────────────────────────────────

const ProposalCard: React.FC<{ messageId: string; proposal: any; state?: { status: string; error?: string; result?: any }; isAr: boolean }> =
  ({ messageId, proposal, state, isAr }) => {
    const { executeAiAction, rejectAiAction, business, currency, setDetailInvoiceId } = useApp();
    const [busy, setBusy] = useState<"confirm" | "reject" | null>(null);
    const [pdfBusy, setPdfBusy] = useState(false);
    const a = proposal.arguments ?? {};
    const problems: string[] = proposal.problems ?? [];
    const cur = (a.currency || currency) as CurrencyCode;
    const status = state?.status;
    const done = status === "done", rejected = status === "rejected", working = status === "working" || busy === "confirm";

    const confirm = async () => { setBusy("confirm"); await executeAiAction(messageId, proposal.id); setBusy(null); };
    const reject = async () => { setBusy("reject"); await rejectAiAction(messageId, proposal.id); setBusy(null); };

    let title = "", icon = <FileText className="w-4 h-4" aria-hidden="true" />, body: React.ReactNode = null;

    if (proposal.tool === "create_invoice") {
      const items: any[] = a.items ?? [];
      const subtotal = items.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.unit_price || 0), 0);
      const afterDiscount = Math.max(subtotal - Number(a.discount || 0), 0);
      const vat = Number(business.defaultVatRate || 0);
      const total = Math.round(afterDiscount * (1 + vat / 100) * 100) / 100;
      title = isAr ? "فاتورة جديدة" : "New invoice";
      body = (
        <>
          <Row label={isAr ? "العميل" : "Customer"}>
            <span className="font-bold">{a.customer_name || (isAr ? "بدون عميل" : "No customer")}</span>
            {a.new_customer && <span className="ms-2 inline-flex items-center gap-1 text-[10px] text-sky-300"><UserPlus className="w-3 h-3" aria-hidden="true" />{isAr ? "سيُضاف كعميل جديد" : "will be added as a new customer"}</span>}
          </Row>
          <ul className="space-y-1 py-1">
            {items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3">
                <span className="text-white/80">{Number(i.quantity)} × {i.description}</span>
                <span className="text-white/70 shrink-0">{i.unit_price == null ? <span className="text-amber-300">{isAr ? "السعر؟" : "price?"}</span> : formatCurrency(Number(i.unit_price), cur, isAr)}</span>
              </li>
            ))}
          </ul>
          {Number(a.discount) > 0 && <Row label={isAr ? "خصم" : "Discount"}>{formatCurrency(Number(a.discount), cur, isAr)}</Row>}
          {a.due_date && <Row label={isAr ? "الاستحقاق" : "Due"}>{formatDate(a.due_date, isAr)}</Row>}
          <div className="flex justify-between pt-2 border-t border-white/5 font-bold text-emerald-300">
            <span>{vat > 0 ? (isAr ? `الإجمالي شامل ضريبة ${vat}%` : `Total incl. ${vat}% VAT`) : isAr ? "الإجمالي" : "Total"}</span>
            <span>{formatCurrency(total, cur, isAr)}</span>
          </div>
        </>
      );
    } else if (proposal.tool === "record_expense") {
      icon = <Wallet className="w-4 h-4" aria-hidden="true" />;
      title = isAr ? "مصروف جديد" : "New expense";
      body = (
        <>
          <Row label={isAr ? "المبلغ" : "Amount"}><span className="font-bold">{a.amount != null ? formatCurrency(Number(a.amount), cur, isAr) : "—"}</span></Row>
          <Row label={isAr ? "الفئة" : "Category"}>{a.category}</Row>
          {a.description && <Row label={isAr ? "الوصف" : "Description"}>{a.description}</Row>}
          <Row label={isAr ? "التاريخ" : "Date"}>{formatDate(a.spent_at, isAr)}</Row>
        </>
      );
    } else if (proposal.tool === "record_payment") {
      icon = <CheckCircle2 className="w-4 h-4" aria-hidden="true" />;
      title = isAr ? "تسجيل دفعة" : "Record a payment";
      const m = PAYMENT_METHOD_LABELS[a.method as PaymentMethod];
      body = (
        <>
          <Row label={isAr ? "الفاتورة" : "Invoice"}><span className="font-mono font-bold">{a.invoice_number || "—"}</span></Row>
          <Row label={isAr ? "المبلغ" : "Amount"}><span className="font-bold">{a.amount != null ? formatCurrency(Number(a.amount), cur, isAr) : "—"}</span></Row>
          <Row label={isAr ? "الطريقة" : "Method"}>{m ? (isAr ? m.ar : m.en) : a.method}</Row>
          <Row label={isAr ? "التاريخ" : "Date"}>{formatDate(a.paid_at, isAr)}</Row>
        </>
      );
    } else {
      title = proposal.summary || proposal.tool;
    }

    return (
      <div className={`p-3.5 rounded-2xl border space-y-2 ${done ? "bg-emerald-500/5 border-emerald-500/30" : rejected ? "bg-white/[0.02] border-white/5 opacity-60" : "bg-surface-sunken border-white/10"}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-bold text-emerald-400">{icon}{title}</span>
          {done && <span className="text-[10px] font-bold text-emerald-400">{isAr ? "تم الحفظ" : "Saved"}</span>}
          {rejected && <span className="text-[10px] font-bold text-white/60">{isAr ? "أُلغي" : "Cancelled"}</span>}
        </div>
        <div className="space-y-1 text-[11px]">{body}</div>

        {problems.length > 0 && !done && (
          <ul className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-[11px] space-y-1">
            {problems.map((p, i) => <li key={i} className="flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />{p}</li>)}
          </ul>
        )}
        {status === "failed" && state?.error && (
          <p role="alert" className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5">{state.error}</p>
        )}

        {done ? (
          proposal.tool === "create_invoice" && state?.result?.id ? (
            <div className="flex gap-2">
              <button onClick={() => setDetailInvoiceId(state.result.id)} className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold">
                {isAr ? `افتح ${state.result.invoice_number}` : `Open ${state.result.invoice_number}`}
              </button>
              <button
                onClick={async () => {
                  setPdfBusy(true);
                  const res = await raqimoApi.downloadInvoicePdf(state.result.id);
                  if (res.success && res.data) {
                    const url = URL.createObjectURL(res.data);
                    const link = document.createElement("a");
                    link.href = url; link.download = `${state.result.invoice_number || "invoice"}.pdf`;
                    document.body.appendChild(link); link.click(); link.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 2000);
                  }
                  setPdfBusy(false);
                }}
                disabled={pdfBusy}
                className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                aria-label={isAr ? "تنزيل PDF" : "Download PDF"}
              >
                {pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Download className="w-3.5 h-3.5" aria-hidden="true" />} PDF
              </button>
            </div>
          ) : null
        ) : !rejected && (
          <div className="flex gap-2 pt-1">
            <button onClick={reject} disabled={!!busy || working}
              className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40">
              <X className="w-3.5 h-3.5" aria-hidden="true" />{isAr ? "إلغاء" : "Cancel"}
            </button>
            <button onClick={confirm} disabled={!!busy || working || problems.length > 0}
              title={problems.length ? (isAr ? "صحّح المشكلة أولاً — اكتب التفاصيل الناقصة لرقيمو AI" : "Fix the issue first — tell Raqimo AI the missing details") : undefined}
              className="flex-[2] py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40">
              {working ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
              {isAr ? "تأكيد وحفظ" : "Confirm & save"}
            </button>
          </div>
        )}
      </div>
    );
  };

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-3"><span className="text-white/60 shrink-0">{label}</span><span className="text-white/90 text-end">{children}</span></div>
);
