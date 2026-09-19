import React, { useEffect, useState } from "react";
import { X, Send, Truck, Eye, FileDown, CheckCircle2, Radio } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { raqimoApi } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { Invoice } from "../../types";

interface Ev { id: string; type: string; channel?: string; meta?: any; created_at: string }

// The customer-facing journey, in order.
const STEPS = [
  { key: "sent", en: "Sent", ar: "أُرسلت", icon: Send, match: ["sent"] },
  { key: "delivered", en: "Delivered", ar: "وصلت", icon: Truck, match: ["delivered"] },
  { key: "opened", en: "Opened", ar: "فُتحت", icon: Radio, match: ["link_opened", "opened"] },
  { key: "viewed", en: "Viewed", ar: "شاهدها العميل", icon: Eye, match: ["viewed"] },
  { key: "downloaded", en: "PDF downloaded", ar: "حمّل الـPDF", icon: FileDown, match: ["pdf_downloaded"] },
  { key: "paid", en: "Paid", ar: "دُفعت", icon: CheckCircle2, match: ["paid"] },
];

/** Live customer-preview timeline (Realtime on invoice_events). Lights up in real
 *  time as the customer receives, opens, views and pays the invoice. */
export const InvoiceTimelineModal: React.FC<{ invoice: Invoice | null; onClose: () => void }> = ({ invoice, onClose }) => {
  const { language } = useApp();
  const isAr = language === "ar";
  const [events, setEvents] = useState<Ev[]>([]);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!invoice) return;
    let alive = true;
    (async () => {
      const res = await raqimoApi.getInvoiceTimeline(invoice.id);
      if (alive && res.success && res.data) setEvents(Array.isArray(res.data) ? res.data : []);
    })();
    const channel = supabase
      .channel(`inv-${invoice.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "invoice_events", filter: `invoice_id=eq.${invoice.id}` },
        (payload) => setEvents((prev) => [payload.new as Ev, ...prev]))
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => { alive = false; supabase.removeChannel(channel); };
  }, [invoice]);

  if (!invoice) return null;
  const has = (m: string[]) => events.some((e) => m.includes(e.type)) || (m.includes("paid") && invoice.status === "paid") || (m.includes("sent") && invoice.status !== "draft");
  const at = (m: string[]) => events.find((e) => m.includes(e.type))?.created_at;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-[#0D0D0D] rounded-3xl p-6 shadow-2xl border border-white/10 text-white relative">
        <button onClick={onClose} className="absolute top-4 right-4 rtl:right-auto rtl:left-4 p-2 rounded-full text-white/40 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-black">{isAr ? "رحلة الفاتورة" : "Invoice activity"}</h3>
          {live && <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />{isAr ? "مباشر" : "live"}</span>}
        </div>
        <p className="text-xs text-white/50 mt-0.5">{invoice.invoiceNumber} · {invoice.customerName}</p>

        <div className="mt-5 space-y-0">
          {STEPS.map((s, i) => {
            const done = has(s.match);
            const when = at(s.match);
            const Icon = s.icon;
            const isViewed = s.key === "viewed";
            return (
              <div key={s.key} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={`w-9 h-9 rounded-2xl flex items-center justify-center border transition-all ${done ? (isViewed ? "bg-brand/20 border-brand text-brand-teal" : "bg-emerald-500/15 border-emerald-500/40 text-emerald-400") : "bg-[#141414] border-white/10 text-white/25"}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  {i < STEPS.length - 1 && <span className={`w-px flex-1 min-h-[18px] ${done ? "bg-emerald-500/40" : "bg-white/10"}`} />}
                </div>
                <div className={`pb-4 ${done ? "" : "opacity-40"}`}>
                  <p className={`text-sm font-bold ${done && isViewed ? "text-brand-teal" : "text-white"}`}>{isAr ? s.ar : s.en}</p>
                  <p className="text-[11px] text-white/40 font-mono">
                    {done
                      ? (when ? new Date(when).toLocaleString(isAr ? "ar-EG" : "en-US", { dateStyle: "medium", timeStyle: "short" }) : (isAr ? "تم" : "done"))
                      : (isAr ? "بانتظار" : "waiting")}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
