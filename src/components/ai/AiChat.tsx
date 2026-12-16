import React, { useEffect, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import {
  Sparkles, Mic, RotateCcw, Maximize2, ArrowUp, Copy, Check, FileText, Wallet, CheckCircle2, AlertTriangle, Loader2, X, UserPlus, MicOff, AlertCircle, Download,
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
export const AiChat: React.FC<{ variant: "full" | "panel" | "dock"; onClose?: () => void; onExpand?: () => void }> = ({ variant, onClose, onExpand }) => {
  const { aiMessages, isAiThinking, sendAiMessage, clearAiChat, language } = useApp();
  const isAr = language === "ar";
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const voice = useSpeechInput(language, (t) => sendAiMessage(t, true));

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [aiMessages, isAiThinking]);
  useEffect(() => { if (variant === "dock") inputRef.current?.focus(); }, [variant]);
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const send = () => {
    const q = text.trim();
    if (!q || isAiThinking) return;
    setText("");
    sendAiMessage(q);
  };
  const submit = (e: React.FormEvent) => { e.preventDefault(); send(); };
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
  };

  const suggestions: { icon: React.ReactNode; q: string }[] = isAr
    ? [
        { icon: <Wallet className="w-4 h-4" />, q: "كم لي عند العملاء؟" },
        { icon: <AlertTriangle className="w-4 h-4" />, q: "ما أكبر مصروفاتي هذا الشهر؟" },
        { icon: <Sparkles className="w-4 h-4" />, q: "أي خدمة جلبت لي أكثر دخل؟" },
        { icon: <FileText className="w-4 h-4" />, q: "سجّل مصروف إيجار 5000" },
      ]
    : [
        { icon: <Wallet className="w-4 h-4" />, q: "How much am I waiting to collect?" },
        { icon: <AlertTriangle className="w-4 h-4" />, q: "What were my biggest expenses this month?" },
        { icon: <Sparkles className="w-4 h-4" />, q: "Which services made me the most money?" },
        { icon: <FileText className="w-4 h-4" />, q: "Record a 5000 rent expense" },
      ];

  const fresh = aiMessages.filter((m) => m.role === "user").length === 0;
  const full = variant === "full";
  const h = new Date().getHours();
  const greet = isAr
    ? h < 12 ? "صباح الخير" : h < 18 ? "مساء الخير" : "مساء النور"
    : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";

  const shell = full
    ? "rq-ai h-[calc(100vh-150px)] rounded-[28px] border border-white/10 bg-[#0A0A0A] overflow-hidden"
    : variant === "panel" ? "rq-ai rounded-3xl border border-white/10 bg-[#0A0A0A] overflow-hidden" : "rq-ai";
  const pad = full ? "px-5 sm:px-8" : "px-4";

  return (
    <div className={shell}>
      <div className={`flex items-center justify-between gap-3 py-3.5 ${pad} border-b border-white/5`}>
        <div className="flex items-center gap-3 min-w-0">
          <span className={`rq-ai-orb w-9 h-9 shrink-0 ${isAiThinking ? "think" : ""}`} aria-hidden="true"><Sparkles className="w-4 h-4" /></span>
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-white leading-tight">{isAr ? "رقيمو AI" : "Raqimo AI"}</h3>
            <p className="text-[11px] text-white/55 truncate">
              {isAr ? "يجيب من أرقامك الحقيقية — لا شيء يُحفظ بدون تأكيدك" : "Answers from your real numbers — nothing is saved without you"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!fresh && (
            <button onClick={clearAiChat} aria-label={isAr ? "محادثة جديدة" : "New conversation"} title={isAr ? "محادثة جديدة" : "New conversation"}
              className="p-2 text-white/60 hover:text-white hover:bg-white/5 rounded-xl"><RotateCcw className="w-4 h-4" /></button>
          )}
          {onExpand && (
            <button onClick={onExpand} aria-label={isAr ? "فتح بملء الشاشة" : "Open full screen"} title={isAr ? "ملء الشاشة" : "Full screen"}
              className="p-2 text-white/60 hover:text-white hover:bg-white/5 rounded-xl"><Maximize2 className="w-4 h-4" /></button>
          )}
          {onClose && (
            <button onClick={onClose} aria-label={isAr ? "إغلاق" : "Close"} className="p-2 text-white/60 hover:text-white hover:bg-white/5 rounded-xl"><X className="w-4 h-4" /></button>
          )}
        </div>
      </div>

      <div className={`flex-1 min-h-0 overflow-y-auto ${pad} py-5`} role="log" aria-live="polite" aria-relevant="additions">
        <div className={`${full ? "max-w-3xl mx-auto" : ""} space-y-6`}>
          {fresh && !isAiThinking ? (
            <div className={`flex flex-col items-center text-center ${full ? "pt-[8vh]" : "pt-6"}`}>
              <span className="rq-ai-orb rq-ai-hero-orb" aria-hidden="true"><Sparkles className="w-7 h-7" /></span>
              <h2 className={`mt-7 font-extrabold tracking-tight ${full ? "text-3xl sm:text-4xl" : "text-2xl"}`}>
                <span className="text-white">{greet}</span> <span className="rq-ai-grad">{isAr ? "كيف أساعدك؟" : "how can I help?"}</span>
              </h2>
              <p className="mt-2 text-sm text-white/55 max-w-md">
                {isAr ? "اسألني عن فلوسك وعملائك ومصروفاتك، أو اطلب فاتورة أو مصروف — سأعرضه عليك قبل الحفظ."
                  : "Ask about your money, customers and spending — or ask me to prepare an invoice or expense. I'll show you before saving."}
              </p>
              <div className={`mt-7 grid gap-2.5 w-full ${full ? "sm:grid-cols-2 max-w-2xl" : ""}`}>
                {suggestions.map((s) => (
                  <button key={s.q} onClick={() => sendAiMessage(s.q)}
                    className="rq-ai-chip text-start text-[13px] px-4 py-3.5 rounded-2xl text-white/80 hover:text-white flex items-center gap-3">
                    <span className="w-8 h-8 shrink-0 rounded-xl grid place-items-center bg-cyan-500/10 text-cyan-300" aria-hidden="true">{s.icon}</span>
                    <span>{s.q}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            aiMessages.map((m) => <Message key={m.id} msg={m} isAr={isAr} />)
          )}

          {isAiThinking && (
            <div className="rq-ai-msg flex items-center gap-3">
              <span className="rq-ai-orb think w-7 h-7 shrink-0" aria-hidden="true"><Sparkles className="w-3.5 h-3.5" /></span>
              <span className="rq-ai-shimmer text-[13px] font-semibold">{isAr ? "أراجع أرقامك…" : "Looking at your numbers…"}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      <div className={`${pad} pb-4 pt-2`}>
        <div className={full ? "max-w-3xl mx-auto" : ""}>
          {voice.listening && (
            <div className="mb-2 flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/30">
              <span className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
                {isAr ? "أستمع… تحدّث الآن" : "Listening… speak now"}
              </span>
              <button onClick={voice.stop} className="text-xs font-bold bg-white/10 hover:bg-white/20 px-3 py-1 rounded-lg">{isAr ? "تم" : "Done"}</button>
            </div>
          )}
          {voice.error && !voice.listening && <p role="alert" className="text-[11px] text-amber-300 pb-2">{voice.error}</p>}

          <form onSubmit={submit} className="rq-ai-composer flex items-end gap-2 p-2">
            <label htmlFor={`ai-input-${variant}`} className="sr-only">{isAr ? "اسأل رقيمو AI" : "Ask Raqimo AI"}</label>
            <textarea id={`ai-input-${variant}`} ref={inputRef} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
              disabled={isAiThinking} maxLength={1000}
              placeholder={isAr ? "اسأل رقيمو AI…" : "Ask Raqimo AI anything…"}
              className="flex-1 min-w-0 resize-none bg-transparent border-0 px-3 py-2.5 text-[14px] leading-6 text-white placeholder:text-white/40 focus:outline-none disabled:opacity-50" />
            {voice.supported && (
              <button type="button" onClick={voice.listening ? voice.stop : voice.start} disabled={isAiThinking}
                aria-label={voice.listening ? (isAr ? "إيقاف الاستماع" : "Stop listening") : isAr ? "تحدّث" : "Speak"}
                aria-pressed={voice.listening}
                className={`w-10 h-10 shrink-0 grid place-items-center rounded-2xl disabled:opacity-40 ${voice.listening ? "bg-rose-600 text-white" : "text-white/60 hover:text-white hover:bg-white/5"}`}>
                {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}
            <button type="submit" disabled={!text.trim() || isAiThinking} aria-label={isAr ? "إرسال" : "Send"}
              className="rq-ai-send w-10 h-10 shrink-0 grid place-items-center rounded-2xl">
              {isAiThinking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
            </button>
          </form>
          <p className="mt-2 text-center text-[10px] text-white/40">
            {isAr ? "رقيمو AI يقرأ بيانات عملك فقط، ويطلب تأكيدك قبل أي حفظ." : "Raqimo AI reads only your business data and asks before it saves anything."}
          </p>
        </div>
      </div>
    </div>
  );
};

// ── One message ───────────────────────────────────────────────────────────────

const Message: React.FC<{ msg: AiChatMessage; isAr: boolean }> = ({ msg, isAr }) => {
  const isUser = msg.role === "user";
  const proposals: any[] = msg.actionData?.proposals ?? [];
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg.content); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  if (isUser) {
    return (
      <div className="rq-ai-msg flex flex-col items-end">
        <div className="rq-ai-user max-w-[86%] px-4 py-2.5 rounded-[20px] rounded-ee-md text-[14px] leading-relaxed">
          {msg.isVoiceInput && <div className="flex items-center gap-1.5 text-[10px] opacity-75 mb-1 font-bold"><Mic className="w-3 h-3" aria-hidden="true" />{isAr ? "بالصوت" : "Voice"}</div>}
          <span className="whitespace-pre-wrap">{msg.content}</span>
        </div>
        <span className="text-[10px] text-white/40 px-2 mt-1">{msg.timestamp}</span>
      </div>
    );
  }
  return (
    <div className="rq-ai-msg flex items-start gap-3">
      <span className="rq-ai-orb w-7 h-7 shrink-0 mt-0.5" aria-hidden="true"><Sparkles className="w-3.5 h-3.5" /></span>
      <div className="min-w-0 flex-1">
        <div className={`text-[14px] leading-7 ${msg.isError ? "text-rose-200 bg-rose-500/10 border border-rose-500/20 rounded-2xl px-4 py-3" : "text-white/90"}`}>
          {msg.isError && <AlertCircle className="w-4 h-4 inline me-1.5 -mt-0.5" aria-hidden="true" />}
          {msg.isError ? <span className="whitespace-pre-wrap">{msg.content}</span> : <AiMarkdown text={msg.content} />}
        </div>
        {proposals.length > 0 && (
          <div className="mt-3 space-y-3">
            {proposals.map((p) => <ProposalCard key={p.id} messageId={msg.id} proposal={p} state={msg.actionData?.states?.[p.id]} isAr={isAr} />)}
          </div>
        )}
        <div className="mt-1.5 flex items-center gap-2 text-[10px] text-white/40">
          <span>{msg.timestamp}</span>
          {!msg.isError && (
            <button onClick={copy} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-white/5 hover:text-white/80" aria-label={isAr ? "نسخ" : "Copy"}>
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}{copied ? (isAr ? "نُسخ" : "Copied") : (isAr ? "نسخ" : "Copy")}
            </button>
          )}
        </div>
      </div>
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
      <div className={`p-3.5 rounded-2xl border space-y-2 ${done ? "bg-emerald-500/5 border-emerald-500/30" : rejected ? "bg-white/[0.02] border-white/5 opacity-60" : "bg-[#0A0A0A] border-white/10"}`}>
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
