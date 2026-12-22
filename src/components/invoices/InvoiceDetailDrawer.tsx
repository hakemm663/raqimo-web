import React, { useCallback, useEffect, useState } from "react";
import { confirmDialog } from "../ConfirmHost";
import { vatPercent } from "../../lib/vat";
import {
  X, Send, Truck, Eye, FileDown, CheckCircle2, Radio, Share2, Download, Wallet, Ban, Trash2, MessageCircle, Loader2, AlertCircle, ExternalLink, Inbox,
} from "lucide-react";
import { useApp, mapApiInvoice } from "../../context/AppContext";
import { raqimoApi } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { formatCurrency, formatDate, getStatusBadge, generateWhatsAppLink, PAYMENT_METHOD_LABELS } from "../../utils/formatters";
import { Invoice, PaymentMethod } from "../../types";
import { RecordPaymentModal } from "./RecordPaymentModal";
import { requestInboxOpen, sendInvoiceReminder, useWhatsAppConnected, type RemindOutcome } from "../../features/whatsapp/inboxRoute";
import { useOptionalWorkspace } from "../../os/context/WorkspaceContext";

interface Ev { id: string; type: string; channel?: string; created_at: string }
interface Pay { id: string; amount: number; method: PaymentMethod; reference?: string | null; paid_at: string }

const STEPS = [
  { key: "sent", en: "Sent", ar: "أُرسلت", icon: Send, match: ["sent"] },
  { key: "delivered", en: "Shared with customer", ar: "شوركت مع العميل", icon: Truck, match: ["delivered"] },
  // These three can happen many times — the customer may reopen, re-view or
  // re-download the invoice — so the UI collapses the repeats into a count plus
  // the most recent time ("Opened 5 times · last 2h ago").
  { key: "opened", en: "Link opened", ar: "فُتح الرابط", icon: Radio, match: ["link_opened"], repeat: true },
  { key: "viewed", en: "Viewed by customer", ar: "شاهدها العميل", icon: Eye, match: ["viewed"], repeat: true },
  { key: "downloaded", en: "PDF downloaded", ar: "حُمّل الـ PDF", icon: FileDown, match: ["pdf_downloaded"], repeat: true },
  { key: "paid", en: "Paid in full", ar: "دُفعت بالكامل", icon: CheckCircle2, match: ["paid"] },
];

/**
 * Everything about one invoice in one place: what was billed, what has been
 * paid, what is still due, what the customer did with the link (live), and the
 * actions that are allowed right now — the same rules the database enforces.
 */
export const InvoiceDetailDrawer: React.FC = () => {
  const { detailInvoiceId, setDetailInvoiceId, language, setShareModalInvoice, sendInvoice, voidInvoice, deletePayment, dataVersion } = useApp();
  const isAr = language === "ar";
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [payments, setPayments] = useState<Pay[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [live, setLive] = useState(false);
  // WhatsApp reminder through Raqimo's Social Inbox (wa.me only when no channel is connected).
  const [remind, setRemind] = useState<RemindOutcome | null>(null);
  const waConnected = useWhatsAppConnected(!!detailInvoiceId);
  const ws = useOptionalWorkspace();
  useEffect(() => { setRemind(null); }, [detailInvoiceId]);

  const close = () => { setDetailInvoiceId(null); setConfirmVoid(false); setActionError(null); };

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setLoadError(null);
    const [inv, pays, tl] = await Promise.all([
      raqimoApi.getInvoiceById(id),
      raqimoApi.listPayments({ invoiceId: id, limit: 100 }),
      raqimoApi.getInvoiceTimeline(id),
    ]);
    setLoading(false);
    if (!inv.success || !inv.data) {
      setLoadError(inv.error || (isAr ? "تعذّر تحميل الفاتورة." : "This invoice couldn't be loaded."));
      return;
    }
    setInvoice(mapApiInvoice(inv.data));
    setPayments((pays.data as any[]) ?? []);
    setEvents(tl.success && tl.data ? tl.data : []);
  }, [isAr]);

  useEffect(() => {
    if (!detailInvoiceId) { setInvoice(null); return; }
    load(detailInvoiceId);
  }, [detailInvoiceId, dataVersion, load]);

  // Live: the customer opening/viewing/paying lights the timeline up instantly.
  useEffect(() => {
    if (!detailInvoiceId) return;
    const channel = supabase
      .channel(`inv-${detailInvoiceId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "invoice_events", filter: `invoice_id=eq.${detailInvoiceId}` },
        (payload) => {
          const ev = payload.new as Ev;
          setEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev : [ev, ...prev]));
        })
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => { supabase.removeChannel(channel); setLive(false); };
  }, [detailInvoiceId]);

  useEffect(() => {
    if (!detailInvoiceId) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !paying && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailInvoiceId, paying]);

  if (!detailInvoiceId) return null;

  const run = async (key: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(key);
    setActionError(null);
    const res = await fn();
    setBusy(null);
    if (!res.ok) setActionError(res.error || (isAr ? "لم يتم تنفيذ الإجراء." : "That didn't work."));
    return res.ok;
  };

  const downloadPdf = async () => {
    if (!invoice) return;
    await run("pdf", async () => {
      const res = await raqimoApi.downloadInvoicePdf(invoice.id);
      if (!res.success || !res.data) return { ok: false, error: res.error };
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${invoice.invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      return { ok: true };
    });
  };

  const shareUrl = invoice ? `${window.location.origin}/i/${invoice.publicShareToken}` : "";
  const reminder = invoice && invoice.customerPhone && invoice.balanceDue > 0
    ? generateWhatsAppLink(
        invoice.customerPhone,
        isAr
          ? `مرحبًا ${invoice.customerName}، تذكير ودّي بالفاتورة ${invoice.invoiceNumber} والمتبقي منها ${formatCurrency(invoice.balanceDue, invoice.currency, true)}. يمكنك الاطلاع عليها هنا: ${shareUrl}`
          : `Hi ${invoice.customerName}, a friendly reminder about invoice ${invoice.invoiceNumber} — ${formatCurrency(invoice.balanceDue, invoice.currency, false)} is still due. You can view it here: ${shareUrl}`
      )
    : null;

  const canRemind = !!invoice && invoice.balanceDue > 0 && invoice.status !== "draft" && invoice.status !== "void";
  const sendRemind = async () => {
    if (!invoice) return;
    setBusy("remind"); setActionError(null);
    const out = await sendInvoiceReminder(invoice.id, isAr);
    setBusy(null);
    setRemind(out);
    if (out.kind === "error") setActionError(out.message);
    if (out.kind === "sent") void load(invoice.id);
  };
  const openInbox = (conversationId: string | null) => {
    if (!invoice || !ws) return;
    requestInboxOpen({ conversationId, customerId: invoice.customerId, phone: invoice.customerPhone });
    close();
    ws.setActiveSection("social-inbox");
  };

  const has = (m: string[]) => events.some((e) => m.includes(e.type)) || (m.includes("paid") && invoice?.status === "paid");
  const at = (m: string[]) => events.find((e) => m.includes(e.type))?.created_at;
  const money = (n: number) => formatCurrency(n, invoice?.currency ?? "EGP", isAr);

  // Collapse repeated events: how many times it happened, and when it last did.
  const countOf = (m: string[]) => events.filter((e) => m.includes(e.type)).length;
  const lastAt = (m: string[]) => {
    const times = events.filter((e) => m.includes(e.type)).map((e) => e.created_at).sort();
    return times.length ? times[times.length - 1] : undefined;
  };
  const absTime = (iso: string) =>
    new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });
  const relTime = (iso: string) => {
    const rtf = new Intl.RelativeTimeFormat(isAr ? "ar-EG" : "en", { numeric: "auto" });
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (Math.abs(mins) < 1) return isAr ? "الآن" : "just now";
    if (Math.abs(mins) < 60) return rtf.format(-mins, "minute");
    const hrs = Math.round(mins / 60);
    if (Math.abs(hrs) < 24) return rtf.format(-hrs, "hour");
    return rtf.format(-Math.round(hrs / 24), "day");
  };

  return (
    <div className="rq-overlay rq-drawer rq-scrim fixed inset-0 z-[60] flex justify-end bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="inv-title" onClick={close}>
      <aside onClick={(e) => e.stopPropagation()} className="w-full max-w-xl h-full overflow-y-auto rq-sheet border-s border-white/10 text-white shadow-2xl">
        <div className="sticky top-0 z-10 rq-sheet-bar px-6 py-4 border-b border-white/5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="inv-title" className="text-base font-black tabular-nums truncate">{invoice?.invoiceNumber ?? (isAr ? "فاتورة" : "Invoice")}</h2>
            {invoice && (
              <div className="flex items-center gap-2 mt-1">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(invoice.status, isAr).bg}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${getStatusBadge(invoice.status, isAr).dot}`} />
                  {getStatusBadge(invoice.status, isAr).label}
                </span>
                {live && <span className="flex items-center gap-1 text-[10px] tabular-nums text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />{isAr ? "مباشر" : "live"}</span>}
              </div>
            )}
          </div>
          <button onClick={close} aria-label={isAr ? "إغلاق" : "Close"} className="p-2 rounded-full text-white/65 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
        </div>

        {loading && !invoice && (
          <div className="p-10 flex items-center justify-center text-white/65 text-sm gap-2"><Loader2 className="w-4 h-4 animate-spin" />{isAr ? "جارٍ التحميل…" : "Loading…"}</div>
        )}
        {loadError && (
          <div className="m-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1">{loadError}</div>
            <button onClick={() => load(detailInvoiceId)} className="text-xs font-bold underline">{isAr ? "إعادة" : "Retry"}</button>
          </div>
        )}

        {invoice && (
          <div className="p-6 space-y-6">
            {/* Who + amounts */}
            <div>
              <div className="text-[11px] text-white/45">{isAr ? "العميل" : "Customer"}</div>
              <div className="text-lg font-bold">{invoice.customerName || (isAr ? "بدون عميل" : "No customer")}</div>
              <div className="text-xs text-white/65 mt-0.5 tabular-nums">
                {isAr ? "أُصدرت" : "Issued"} {formatDate(invoice.issueDate, isAr)}
                {invoice.dueDate ? ` · ${isAr ? "تستحق" : "Due"} ${formatDate(invoice.dueDate, isAr)}` : ` · ${isAr ? "بدون تاريخ استحقاق" : "No due date"}`}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5">
                <div className="text-[10px] text-white/45">{isAr ? "الإجمالي" : "Total"}</div>
                <div className="text-sm font-bold tabular-nums mt-0.5">{money(invoice.total)}</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5">
                <div className="text-[10px] text-white/45">{isAr ? "المدفوع" : "Paid"}</div>
                <div className="text-sm font-bold tabular-nums mt-0.5 text-emerald-400">{money(invoice.amountPaid)}</div>
              </div>
              <div className={`p-3 rounded-2xl border ${invoice.balanceDue > 0 && invoice.status !== "void" ? "bg-amber-500/[0.06] border-amber-500/20" : "bg-white/[0.03] border-white/5"}`}>
                <div className="text-[10px] text-white/45">{isAr ? "المتبقي" : "Still due"}</div>
                <div className="text-sm font-bold tabular-nums mt-0.5 text-amber-300">{invoice.status === "void" ? "—" : money(invoice.balanceDue)}</div>
              </div>
            </div>

            {/* Actions allowed right now */}
            {invoice.status !== "void" && (
              <div className="grid grid-cols-2 gap-2">
                {invoice.status === "draft" ? (
                  <button disabled={!!busy} onClick={() => run("send", async () => { const r = await sendInvoice(invoice.id); if (r.ok) await load(invoice.id); return r; })}
                    className="col-span-2 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50">
                    {busy === "send" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    {isAr ? "إرسال الفاتورة (تفعيل الرابط)" : "Send invoice (activate link)"}
                  </button>
                ) : (
                  <>
                    {invoice.canRecordPayment && (
                      <button onClick={() => setPaying(true)} className="py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-black flex items-center justify-center gap-2">
                        <Wallet className="w-4 h-4" /> {isAr ? "تسجيل دفعة" : "Record payment"}
                      </button>
                    )}
                    <button onClick={() => setShareModalInvoice(invoice)} className="py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-bold flex items-center justify-center gap-2">
                      <Share2 className="w-4 h-4" /> {isAr ? "مشاركة" : "Share"}
                    </button>
                  </>
                )}
                {invoice.status !== "draft" && (
                  <button disabled={!!busy} onClick={downloadPdf} className="py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                    {busy === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} PDF
                  </button>
                )}
                {canRemind && (waConnected === false || remind?.kind === "fallback") ? (
                  reminder && (
                    <a href={reminder} target="_blank" rel="noopener noreferrer" onClick={() => raqimoApi.recordInvoiceShared(invoice.id, "whatsapp")} data-testid="invoice-remind-wa-link"
                      className="py-3 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 text-[#25D366] text-sm font-bold flex items-center justify-center gap-2">
                      <MessageCircle className="w-4 h-4" /> {isAr ? "تذكير من واتساب الخاص بك" : "Remind from your WhatsApp"}
                    </a>
                  )
                ) : canRemind && (
                  <button disabled={!!busy} onClick={() => void sendRemind()} data-testid="invoice-remind"
                    className="py-3 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 text-[#25D366] text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                    {busy === "remind" ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />} {isAr ? "تذكير واتساب" : "WhatsApp reminder"}
                  </button>
                )}
              </div>
            )}
            {canRemind && remind?.kind === "sent" && (
              <div className="text-xs rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex flex-wrap items-center justify-between gap-2" role="status" data-testid="invoice-remind-sent">
                <span>
                  {remind.alreadySent
                    ? (isAr ? "أُرسل تذكير لهذه الفاتورة اليوم بالفعل." : "A reminder for this invoice was already sent today.")
                    : remind.queued
                      ? (isAr ? "التذكير في الطريق عبر واتساب رقيمو." : "Reminder queued on Raqimo's WhatsApp.")
                      : (isAr ? "أُرسل التذكير عبر واتساب رقيمو" : "Reminder sent from Raqimo's WhatsApp")}
                  {remind.mode === "template" && !remind.alreadySent ? (isAr ? " (بقالب معتمد — خارج نافذة 24 ساعة)." : " (approved template — outside the 24-hour window).") : !remind.alreadySent && !remind.queued ? "." : ""}
                </span>
                {ws && (
                  <button onClick={() => openInbox(remind.conversationId)} className="min-h-11 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold inline-flex items-center gap-1.5 text-white/80">
                    <Inbox className="w-3.5 h-3.5" /> {isAr ? "فتح المحادثة" : "Open the chat"}
                  </button>
                )}
              </div>
            )}
            {canRemind && (waConnected === false || remind?.kind === "fallback") && (
              <p className="text-[11px] text-white/60 flex items-start gap-1.5" data-testid="invoice-remind-hint">
                <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                {isAr ? "هذا يفتح واتساب على جهازك. اربط واتساب من القنوات لترسل من رقيمو وتظهر الرسالة في صندوق المحادثات."
                  : "This opens WhatsApp on your device. Connect WhatsApp in Channels to send from Raqimo and keep the message in the Social Inbox."}
                {ws && (ws.serverRole === "owner" || ws.serverRole === "admin") && <button className="underline font-bold ms-1" onClick={() => { close(); ws.setActiveSection("social-channels"); }}>{isAr ? "القنوات" : "Channels"}</button>}
              </p>
            )}
            {actionError && <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">{actionError}</p>}

            {/* Items */}
            <section>
              <h3 className="text-[11px] font-bold text-white/45 uppercase tracking-widest tabular-nums mb-2">{isAr ? "البنود" : "Items"}</h3>
              <div className="rounded-2xl border border-white/5 divide-y divide-white/5">
                {invoice.items.map((it) => (
                  <div key={it.id} className="p-3 flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-semibold break-words">{it.name}</div>
                      <div className="text-[11px] text-white/45 tabular-nums">{it.quantity} × {money(it.price)}</div>
                    </div>
                    <div className="font-mono font-bold shrink-0">{money(it.quantity * it.price)}</div>
                  </div>
                ))}
                <div className="p-3 text-xs space-y-1 tabular-nums">
                  <div className="flex justify-between text-white/60"><span>{isAr ? "المجموع" : "Subtotal"}</span><span>{money(invoice.subtotal)}</span></div>
                  {invoice.discount > 0 && <div className="flex justify-between text-white/60"><span>{isAr ? "الخصم" : "Discount"}</span><span>−{money(invoice.discount)}</span></div>}
                  {(invoice.vatRate > 0 || invoice.vatAmount > 0) && <div className="flex justify-between text-white/60"><span>{vatPercent(invoice.subtotal, invoice.discount, invoice.vatRate, invoice.vatAmount) == null ? (isAr ? "ضريبة القيمة المضافة" : "VAT") : (isAr ? `ضريبة ${invoice.vatRate}%` : `VAT ${invoice.vatRate}%`)}</span><span>{money(invoice.vatAmount)}</span></div>}
                  <div className="flex justify-between font-bold text-white pt-1 border-t border-white/5"><span>{isAr ? "الإجمالي" : "Total"}</span><span>{money(invoice.total)}</span></div>
                </div>
              </div>
              {invoice.notes && <p className="text-xs text-white/60 mt-2 whitespace-pre-wrap">{invoice.notes}</p>}
            </section>

            {/* Payments */}
            <section>
              <h3 className="text-[11px] font-bold text-white/45 uppercase tracking-widest tabular-nums mb-2">{isAr ? "المدفوعات" : "Payments"}</h3>
              {payments.length === 0 ? (
                <p className="text-xs text-white/60">{isAr ? "لم تُسجل أي مدفوعات بعد." : "No payments recorded yet."}</p>
              ) : (
                <div className="rounded-2xl border border-white/5 divide-y divide-white/5">
                  {payments.map((p) => (
                    <div key={p.id} className="p-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <div className="font-mono font-bold text-emerald-400">{money(Number(p.amount))}</div>
                        <div className="text-[11px] text-white/45">
                          {isAr ? PAYMENT_METHOD_LABELS[p.method]?.ar : PAYMENT_METHOD_LABELS[p.method]?.en} · {formatDate(p.paid_at, isAr)}{p.reference ? ` · ${p.reference}` : ""}
                        </div>
                      </div>
                      {invoice.status !== "void" && (
                        <button disabled={!!busy}
                          onClick={async () => {
                            if (!(await confirmDialog({ tone: "danger", title: isAr ? "إزالة هذه الدفعة؟" : "Remove this payment?", description: isAr ? "سيعود المبلغ مستحقًا على الفاتورة." : "The amount will be owed on the invoice again.", confirmLabel: isAr ? "إزالة الدفعة" : "Remove payment" }))) return;
                            run(`del-${p.id}`, async () => { const r = await deletePayment(p.id, invoice.id); if (r.ok) await load(invoice.id); return r; });
                          }}
                          aria-label={isAr ? "إزالة الدفعة" : "Remove payment"}
                          className="p-2 rounded-xl text-white/60 hover:text-rose-300 hover:bg-rose-500/10 disabled:opacity-40">
                          {busy === `del-${p.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Activity */}
            {invoice.status !== "draft" && invoice.status !== "void" && (
              <section>
                <h3 className="text-[11px] font-bold text-white/45 uppercase tracking-widest tabular-nums mb-3">{isAr ? "نشاط الفاتورة" : "What happened"}</h3>
                <ol>
                  {STEPS.map((s, i) => {
                    const done = has(s.match);
                    const Icon = s.icon;
                    const times = countOf(s.match);
                    const last = lastAt(s.match) ?? at(s.match);
                    let detail: string;
                    if (!done) {
                      detail = isAr ? "لم يحدث بعد" : "Not yet";
                    } else if (s.repeat && times > 1 && last) {
                      // "5 times · last 2h ago" / "٥ مرات · آخرها قبل ساعتين"
                      detail = isAr
                        ? `${times.toLocaleString("ar-EG")} مرات · آخرها ${relTime(last)}`
                        : `${times} times · last ${relTime(last)}`;
                    } else if (last) {
                      detail = absTime(last);
                    } else {
                      detail = isAr ? "تم" : "Done";
                    }
                    return (
                      <li key={s.key} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span className={`w-8 h-8 rounded-xl flex items-center justify-center border ${done ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400" : "bg-[#141414] border-white/10 text-white/60"}`}>
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </span>
                          {i < STEPS.length - 1 && <span className={`w-px flex-1 min-h-[14px] ${done ? "bg-emerald-500/40" : "bg-white/10"}`} />}
                        </div>
                        <div className={`pb-3 ${done ? "" : "opacity-45"}`}>
                          <p className="text-sm font-bold">{isAr ? s.ar : s.en}</p>
                          <p className="text-[11px] text-white/45 tabular-nums">{detail}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {/* Danger zone */}
            {invoice.status !== "void" && (
              <section className="pt-4 border-t border-white/5">
                {invoice.canVoid ? (
                  confirmVoid ? (
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20">
                      <p className="text-sm text-rose-100">
                        {isAr ? "إلغاء الفاتورة نهائي: تبقى في السجل لكن لا تُحسب ولا يمكن مشاركتها." : "Voiding is final: the invoice stays in your records but stops counting and can't be shared."}
                      </p>
                      <div className="flex gap-2 mt-3">
                        <button disabled={!!busy} onClick={() => run("void", async () => { const r = await voidInvoice(invoice.id); if (r.ok) { setConfirmVoid(false); await load(invoice.id); } return r; })}
                          className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold disabled:opacity-50">
                          {busy === "void" ? (isAr ? "جارٍ الإلغاء…" : "Voiding…") : isAr ? "نعم، ألغِ الفاتورة" : "Yes, void it"}
                        </button>
                        <button onClick={() => setConfirmVoid(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs font-bold">{isAr ? "تراجع" : "Cancel"}</button>
                      </div>
                    </div>
                  ) : (
                    <button onClick={() => setConfirmVoid(true)} className="text-xs font-bold text-rose-300 hover:text-rose-200 flex items-center gap-1.5">
                      <Ban className="w-3.5 h-3.5" /> {isAr ? "إلغاء الفاتورة" : "Void this invoice"}
                    </button>
                  )
                ) : (
                  <p className="text-[11px] text-white/60">
                    {isAr ? "لإلغاء هذه الفاتورة، أزل المدفوعات المسجلة عليها أولًا." : "To void this invoice, remove its recorded payments first."}
                  </p>
                )}
              </section>
            )}
          </div>
        )}
      </aside>
      <RecordPaymentModal invoice={paying ? invoice : null} onClose={() => setPaying(false)} onDone={(inv) => { setInvoice(inv); load(inv.id); }} />
    </div>
  );
};

