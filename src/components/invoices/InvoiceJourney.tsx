import React, { useState } from "react";
import { Check, ChevronDown, Eye, Send, Wallet } from "lucide-react";
import { arDigits } from "../../utils/digits";
import { invoiceJourney, type InvoiceEvent, type StageKey } from "./journey";

const NAME: Record<StageKey, [string, string, React.ElementType]> = { sent: ["Sent", "أُرسلت", Send], opened: ["Opened", "فُتحت", Eye], paid: ["Paid", "دُفعت", Wallet] };
const EVENT: Record<string, [string, string]> = {
  sent: ["Invoice sent", "أُرسلت الفاتورة"], delivered: ["Shared with the customer", "شوركت مع العميل"], link_opened: ["Customer opened the link", "فتح العميل الرابط"],
  viewed: ["Customer read the invoice", "قرأ العميل الفاتورة"], pdf_downloaded: ["Customer downloaded the PDF", "حمّل العميل ملف PDF"], paid: ["Paid in full", "دُفعت بالكامل"],
};

/** Three steps an owner cares about, one sentence that says what it means, and the full log on request. */
export const InvoiceJourney: React.FC<{ events: InvoiceEvent[]; invoice: { status: string; total: number; amountPaid: number }; isAr: boolean }> = ({ events, invoice, isAr }) => {
  const [open, setOpen] = useState(false);
  const t = (en: string, ar: string) => (isAr ? arDigits(ar) : en);
  const j = invoiceJourney(events, invoice), d = j.daysWaiting;
  const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", timeZone: "Africa/Cairo" }) : "");
  const full = (iso: string) => new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
  const pct = Math.round(j.paidShare * 100), opens = j.stages[1].times;
  const ago = d == null ? "" : d === 0 ? t("today", "اليوم") : t(`${d} ${d === 1 ? "day" : "days"} ago`, `منذ ${d} يوم`);
  const says = j.next === "none" ? t("This invoice is finished.", "انتهت هذه الفاتورة.")
    : j.next === "remind_open" ? (d == null ? t("Not opened yet.", "لم تُفتح بعد.") : t(`Sent ${ago}, not opened yet. A reminder may help.`, `أُرسلت ${ago} ولم تُفتح بعد. قد يفيد التذكير.`))
    : t(`The customer first opened it ${ago}${opens > 1 ? ` and has looked ${opens} times` : ""}.`, `فتحها العميل أول مرة ${ago}${opens > 1 ? ` وشاهدها ${opens} مرات` : ""}.`);
  const log = [...events].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <section aria-label={t("Invoice progress", "سير الفاتورة")} className="p-4 rounded-2xl rq-inset border">
      <ol className="flex items-start">
        {j.stages.map((s, i) => {
          const [en, ar, I] = NAME[s.key], partly = s.key === "paid" && !s.done && pct > 0;
          return (
            <li key={s.key} className="relative flex-1 flex flex-col items-center text-center" aria-current={!s.done && (i === 0 || j.stages[i - 1].done) ? "step" : undefined}>
              {i > 0 && <span aria-hidden="true" className={`absolute top-[17px] h-0.5 end-[calc(50%+26px)] start-[calc(-50%+26px)] rounded-full ${s.done ? "bg-brand-gradient" : "bg-slate-400/35"}`} />}
              <span className={`grid place-items-center size-9 rounded-full border ${s.done ? "bg-brand-gradient text-white border-transparent" : partly ? "border-amber-500/60 rqx-warning" : "rq-panel border-white/15 text-white/50"}`}>{s.done ? <Check className="size-4" aria-hidden="true" /> : <I className="size-4" aria-hidden="true" />}</span>
              <span className={`mt-2 text-[13px] font-bold ${s.done || partly ? "rqx-strong" : "rqx-muted"}`}>{partly ? t(`${pct}% paid`, `دُفع ${pct}%`) : t(en, ar)}</span>
              <span className="text-xs rqx-muted">{s.done ? day(s.at) || t("Done", "تم") : partly ? t("in parts", "على دفعات") : t("Not yet", "ليس بعد")}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-[13px] rqx-strong text-center">{says}</p>
      {log.length > 0 && <div className="mt-3 pt-3 border-t border-white/10">
        <button className="w-full min-h-9 flex items-center justify-between text-xs font-bold rqx-muted cursor-pointer" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t(`Full history (${log.length})`, `السجل الكامل (${log.length})`)}<ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" /></button>
        {open && <ol className="mt-1 max-h-64 overflow-y-auto">{log.map((e) => (
          <li key={e.id} className="flex justify-between gap-4 py-1.5 text-[13px]"><span className="rqx-strong">{EVENT[e.type] ? t(...EVENT[e.type]) : t("Updated", "تحديث")}</span><time className="rqx-muted shrink-0" dateTime={e.created_at}>{full(e.created_at)}</time></li>))}</ol>}
      </div>}
    </section>
  );
};
