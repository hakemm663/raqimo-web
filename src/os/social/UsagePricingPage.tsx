import { MonthField } from "@/src/components/ui/date-field";
import React, { useState } from "react";
import { Bot, ExternalLink, Receipt } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { card, ErrorBox, Loading, useLoad } from "../hr/ui";
import { Stat, useCrm } from "../crm/shared";
import { BrandIcon } from "./brands";
import { socialApi } from "./socialApi";

const usd = (n: number, d = 4) => `$${Number(n).toFixed(d).replace(/0+$/, "").replace(/\.$/, ".00")}`;
const thisMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).format(new Date());

/** What WhatsApp messages and Raqimo AI cost this business, plus the published price list. */
export const UsagePricingPage: React.FC = () => {
  const { t } = useCrm();
  const [month, setMonth] = useState(thisMonth());
  const u = useLoad(() => socialApi.usage(month), [month]);
  const rows = u.data?.summary.rows ?? [];
  const wa = rows.filter((r) => r.source === "whatsapp");
  // One row per kind of AI work: the API splits rows by model too, which showed
  // several identical "Suggestions" lines. Sum the models of each kind together.
  const ai = Object.values(rows.filter((r) => r.source === "ai").reduce<Record<string, (typeof rows)[number]>>((acc, r) => {
    const k = r.kind;
    const p = acc[k];
    acc[k] = p ? { ...p, count: Number(p.count) + Number(r.count), inputTokens: Number(p.inputTokens) + Number(r.inputTokens),
      outputTokens: Number(p.outputTokens) + Number(r.outputTokens), costUsd: Number(p.costUsd) + Number(r.costUsd) } : { ...r };
    return acc;
  }, {}));
  const aiLabel = (kind: string) => ({
    ai_reply: t("Chat replies sent automatically", "ردود محادثات أُرسلت تلقائيًا"),
    ai_suggest: t("Chat reply drafts for your team", "مسودات ردود لفريقك"),
    ai_ask: t("Questions to Raqimo AI", "أسئلة لمساعد رقيمو"),
    ai_audit: t("Screen insights & CFO notes", "تحليلات الشاشات وملاحظات المدير المالي"),
  } as Record<string, string>)[kind] ?? t("Other AI work", "أعمال ذكاء أخرى");
  const sum =(xs: typeof rows, k: "costUsd" | "count") => xs.reduce((a, r) => a + Number(r[k] ?? 0), 0);
  const label = (c: string) => ({ marketing: t("Marketing", "تسويق"), utility: t("Utility", "خدمات"), authentication: t("Authentication", "تحقق"), service: t("Service (replies)", "خدمة (ردود)") } as Record<string, string>)[c] ?? c;

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      <PageHeader icon={<Receipt className="w-5 h-5" />} breadcrumb={t("Sales & Social / Usage & pricing", "المبيعات / الاستخدام والأسعار")}
        title={t("Usage & pricing", "الاستخدام والأسعار")}
        subtitle={t("Exactly what WhatsApp messages and AI replies cost you this month — from Meta's delivery reports and the AI's token counts.", "تكلفة رسائل واتساب وردود الذكاء الاصطناعي هذا الشهر — من تقارير Meta وعدد التوكنز.")}
        actions={<MonthField className="px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white" value={month} max={thisMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} />} />
      {u.error ? <ErrorBox message={u.error} onRetry={u.reload} /> : !u.data ? <Loading /> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label={t("Total this month", "الإجمالي هذا الشهر")} value={usd(u.data.summary.totalUsd, 2)} hint="USD" />
            <Stat label={t("WhatsApp messages", "رسائل واتساب")} value={sum(wa, "count")} hint={usd(sum(wa, "costUsd"), 2)} />
            <Stat label={t("Raqimo AI (all uses)", "مساعد رقيمو (كل الاستخدامات)")} value={sum(ai, "count")} hint={usd(sum(ai, "costUsd"), 4)} />
            <Stat label={t("Messenger & Instagram", "ماسنجر وإنستجرام")} value={t("Free", "مجاني")} hint={t("no Meta charge", "بدون رسوم Meta")} tone="green" />
          </div>

          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white flex items-center gap-2"><BrandIcon brand="whatsapp" size={16} />{t("WhatsApp this month", "واتساب هذا الشهر")}</h2>
            {wa.length === 0 ? <p className="text-xs text-white/40">{t("No WhatsApp messages sent yet this month.", "لم تُرسل رسائل واتساب هذا الشهر.")}</p> : (
              <table className="w-full text-xs"><thead><tr className="text-white/40">{[t("Type", "النوع"), t("Delivered", "تم التسليم"), t("Charged", "مدفوعة"), t("Cost", "التكلفة")].map((h) => <th key={h} className="py-1.5 text-start font-semibold">{h}</th>)}</tr></thead>
                <tbody>{wa.map((r) => <tr key={r.category} className="border-t border-white/5"><td className="py-2 text-white">{label(r.category)}</td><td className="text-white/70">{r.count}</td><td className="text-white/70">{r.billable ?? 0}</td><td className="font-bold text-white">{usd(r.costUsd, 4)}</td></tr>)}</tbody></table>
            )}
            <p className="text-[11px] text-white/40">{t("Meta bills your WhatsApp Business Account directly, in USD. Free replies (1,000 service messages per number each month, ad-click chats) show as not charged.", "تحاسب Meta حساب واتساب للأعمال مباشرة بالدولار. الردود المجانية (1000 رسالة خدمة لكل رقم شهريًا) تظهر بدون رسوم.")}</p>
          </section>

          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white flex items-center gap-2"><Bot className="w-4 h-4 text-cyan-400" />{t("Raqimo AI this month", "مساعد رقيمو هذا الشهر")}</h2>
            {ai.length === 0 ? <p className="text-xs text-white/40">{t("The AI hasn't answered any chat yet this month.", "لم يرد المساعد على أي محادثة هذا الشهر.")}</p> : (
              <table className="w-full text-xs"><thead><tr className="text-white/40">{[t("Action", "الإجراء"), t("Count", "العدد"), t("Tokens in / out", "التوكنز دخول / خروج"), t("Cost", "التكلفة")].map((h) => <th key={h} className="py-1.5 text-start font-semibold">{h}</th>)}</tr></thead>
                <tbody>{ai.map((r) => <tr key={r.kind} className="border-t border-white/5"><td className="py-2 text-white">{aiLabel(r.kind)}</td><td className="text-white/70">{r.count}</td><td className="text-white/60" dir="ltr">{r.inputTokens.toLocaleString()} / {r.outputTokens.toLocaleString()}</td><td className="font-bold text-white">{usd(r.costUsd, 4)}</td></tr>)}</tbody></table>
            )}
            <p className="text-[11px] text-white/40">{u.data.ai.provider} · {u.data.ai.model} · ${u.data.ai.usdPerMInput} / 1M {t("input tokens", "توكن دخول")} · ${u.data.ai.usdPerMOutput} / 1M {t("output tokens", "توكن خروج")}</p>
          </section>

          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white">{t("WhatsApp price list", "أسعار واتساب")}</h2>
            <table className="w-full text-xs"><thead><tr className="text-white/40">{[t("Market", "السوق"), t("Marketing", "تسويق"), t("Utility", "خدمات"), t("Authentication", "تحقق"), t("Service", "خدمة")].map((h) => <th key={h} className="py-1.5 text-start font-semibold">{h}</th>)}</tr></thead>
              <tbody>{Object.values(u.data.rateCard.markets).map((m) => <tr key={m.label} className="border-t border-white/5"><td className="py-2 text-white">{m.label}</td><td className="text-white/80">{usd(m.marketing)}</td><td className="text-white/80">{usd(m.utility)}</td><td className="text-white/80">{usd(m.authentication)}</td><td className="text-white/80">{usd(m.service)}*</td></tr>)}</tbody></table>
            <ul className="text-[11px] text-white/50 space-y-1 list-disc ps-4">
              <li>{t(`* First ${u.data.rateCard.freeServicePerNumberPerMonth.toLocaleString()} service messages per number each month are free.`, `* أول ${u.data.rateCard.freeServicePerNumberPerMonth} رسالة خدمة لكل رقم شهريًا مجانية.`)}</li>
              {u.data.rateCard.notes.map((n) => <li key={n}>{n}</li>)}
              <li>{t("Free with no Meta charge:", "مجاني بدون رسوم Meta:")} {u.data.freeFor.join(" · ")}</li>
            </ul>
            <a href={u.data.rateCard.source} target="_blank" rel="noreferrer" className="text-[11px] text-cyan-400 underline inline-flex items-center gap-1">{t(`Meta's rate card (USD, effective ${u.data.rateCard.effective})`, `جدول أسعار Meta (ساري من ${u.data.rateCard.effective})`)}<ExternalLink className="w-3 h-3" /></a>
          </section>
        </>
      )}
    </div>
  );
};
