import React, { useState } from "react";
import { Activity, Bot, CheckCircle2, Eye, Lock, MessageCircle, Send, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { useWorkspace } from "../context/WorkspaceContext";
import { Badge, card, ErrorBox, Loading, useLoad } from "../hr/ui";
import { Stat } from "../crm/shared";
import { agentApi, actionLabel, askRaqimo } from "./agentApi";
import { DiscountApprovals } from "./DiscountApprovals";
import { PaymentLinkApprovals } from "./PaymentLinkApprovals";

const GROUPS: { key: string; en: string; ar: string; icon: React.ElementType; tools: string[] }[] = [
  { key: "money", en: "Money", ar: "الفلوس", icon: Wallet, tools: ["create_invoice", "edit_invoice", "void_invoice", "record_payment", "record_expense", "send_payment_reminder", "create_customer"] },
  { key: "sales", en: "Sales", ar: "المبيعات", icon: Activity, tools: ["create_lead", "update_lead_status", "qualify_lead", "create_deal", "move_deal", "schedule_follow_up", "log_activity", "complete_follow_up", "update_lead_qualification", "close_deal", "send_payment_link", "send_trial_link", "request_discount_approval", "approve_discount", "create_service"] },
  { key: "team", en: "Team & work", ar: "الفريق والعمل", icon: CheckCircle2, tools: ["create_task", "assign_task_smart", "update_task_status", "start_onboarding", "invite_employee", "decide_leave", "set_working_hours", "set_workflow"] },
  { key: "chats", en: "Customer chats", ar: "محادثات العملاء", icon: MessageCircle, tools: ["reply_to_chat", "assign_conversation", "hand_off_to_human", "draft_social_post"] },
];
const READS: [string, string][] = [
  ["Money: invoiced, collected, owed, cash forecast, aging", "الفلوس: الفواتير والتحصيل والمستحقات وتوقع السيولة"],
  ["Expenses by category and biggest costs", "المصروفات حسب الفئة وأكبر التكاليف"],
  ["Customers, statements, top customers & products", "العملاء وكشوف الحساب وأفضل العملاء والمنتجات"],
  ["Leads, pipeline, deals and follow-ups", "العملاء المحتملون والصفقات والمتابعات"],
  ["Team today, leave requests and tasks", "الفريق اليوم وطلبات الإجازة والمهام"],
  ["Stock levels and unread customer chats", "المخزون ورسائل العملاء غير المقروءة"],
];
const STATUS: Record<string, { en: string; ar: string; tone: "green" | "amber" | "rose" | "grey" | "cyan" }> = {
  executed: { en: "Done", ar: "تم", tone: "green" },
  pending: { en: "Waiting for you", ar: "بانتظارك", tone: "amber" },
  executing: { en: "Running", ar: "قيد التنفيذ", tone: "cyan" },
  rejected: { en: "Cancelled", ar: "ملغي", tone: "grey" },
  expired: { en: "Expired", ar: "منتهي", tone: "grey" },
  failed: { en: "Failed", ar: "فشل", tone: "rose" },
};

/** Raqimo AI: one agent connected to every part of the business, governed by role, limits and confirmation. */
export const AgentsHubPage: React.FC = () => {
  const { language, setActiveSection } = useWorkspace();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const hub = useLoad(() => agentApi.hub(), []);
  const [q, setQ] = useState("");

  const ask = (text: string) => { if (text.trim()) { askRaqimo(text.trim()); setQ(""); } };
  const h = hub.data;
  const used = h ? Math.min(100, Math.round((h.allowance.usedToday / Math.max(1, h.allowance.limit)) * 100)) : 0;
  const when = (iso: string) => new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-5 pb-12">
      <PageHeader icon={<Sparkles className="w-5 h-5" />} breadcrumb={t("Raqimo Intelligence / AI agent", "ذكاء رقيمو / الوكيل الذكي")}
        title={t("Raqimo AI agent", "وكيل رقيمو الذكي")}
        subtitle={t("One agent connected to your invoices, expenses, sales, team, stock and chats. It reads with your permissions and changes nothing until you confirm.",
          "وكيل واحد متصل بفواتيرك ومصروفاتك ومبيعاتك وفريقك ومخزونك ومحادثاتك. يقرأ بصلاحياتك ولا يغيّر شيئًا قبل تأكيدك.")} />

      <DiscountApprovals t={t} isAr={isAr} />
      <PaymentLinkApprovals t={t} isAr={isAr} hideWhenEmpty />

      {hub.error ? <ErrorBox message={hub.error} onRetry={hub.reload} /> : !h ? <Loading /> : (
        <>
          {!h.connected && (
            <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-300">
              {t("Raqimo AI isn't connected on this server yet. The owner adds AI_AGENT_URL and AI_AGENT_KEY to the backend settings.",
                "رقيمو الذكي غير متصل على الخادم بعد. يضيف المالك AI_AGENT_URL و AI_AGENT_KEY في إعدادات الخادم.")}
            </div>
          )}

          <section className={card + " space-y-3"}>
            <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} disabled={!h.connected} maxLength={2000}
                placeholder={t("Ask anything or give an instruction…", "اسأل أي سؤال أو اطلب أي إجراء…")}
                className="flex-1 px-4 py-3 rounded-2xl rq-inset border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-500/50" />
              <button type="submit" disabled={!h.connected || !q.trim()} className="px-4 rounded-2xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:pointer-events-none">
                <Send className="w-4 h-4" />{t("Ask", "اسأل")}
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {[t("What needs my attention today?", "إيه اللي محتاج انتباهي النهارده؟"), t("Who owes me money and how late are they?", "مين عليه فلوس ومتأخر قد إيه؟"),
                t("Which deals are likely to close this month?", "إيه الصفقات اللي ممكن تتقفل الشهر ده؟"), t("Approve the pending leave requests", "وافق على طلبات الإجازة المعلقة")].map((s) => (
                <button key={s} type="button" disabled={!h.connected} onClick={() => ask(s)} className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-white/80 cursor-pointer disabled:opacity-40">{s}</button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label={t("Questions today", "أسئلة اليوم")} value={`${h.allowance.usedToday} / ${h.allowance.limit}`}
              hint={t(`${h.allowance.remainingToday} left · ${h.plan} plan`, `متبقي ${h.allowance.remainingToday} · باقة ${h.plan}`)} tone={h.allowance.remainingToday === 0 ? "rose" : undefined} />
            <Stat label={t("Actions done this month", "إجراءات تمت هذا الشهر")} value={h.actionsThisMonth.executed} tone="green"
              hint={t(`${h.actionsThisMonth.rejected} cancelled · ${h.actionsThisMonth.failed} failed`, `${h.actionsThisMonth.rejected} ملغي · ${h.actionsThisMonth.failed} فشل`)} />
            <Stat label={t("Waiting for you", "بانتظارك")} value={h.actionsThisMonth.pending} tone={h.actionsThisMonth.pending ? "amber" : undefined} hint={t("open the assistant to confirm", "افتح المساعد للتأكيد")} />
            {h.month ? (
              <button type="button" onClick={() => setActiveSection("social-usage")} className="text-start cursor-pointer">
                <Stat label={t("AI cost this month", "تكلفة الذكاء هذا الشهر")} value={`$${h.month.totalUsd.toFixed(4)}`}
                  hint={t(`${(h.month.inputTokens + h.month.outputTokens).toLocaleString()} tokens · see Usage & pricing`, `${(h.month.inputTokens + h.month.outputTokens).toLocaleString()} توكن · الاستخدام والأسعار`)} />
              </button>
            ) : <Stat label={t("Your role", "دورك")} value={h.role ?? "—"} />}
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" aria-label={t("Daily allowance used", "المستخدم من الحد اليومي")}>
            <div className={`h-full ${used >= 90 ? "bg-rose-500" : used >= 70 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${used}%` }} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className={card + " lg:col-span-2 space-y-4"}>
              <h2 className="text-sm font-black text-white flex items-center gap-2"><Bot className="w-4 h-4 text-cyan-400" />{t("What it can do for you", "ماذا يستطيع أن يفعل لك")}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {GROUPS.map((g) => {
                  const tools = g.tools.filter((x) => h.allowedActions.includes(x));
                  const Icon = g.icon;
                  return (
                    <div key={g.key} className="p-3 rounded-2xl rq-inset border border-white/5">
                      <p className="text-xs font-bold text-white flex items-center gap-1.5 mb-2"><Icon className="w-3.5 h-3.5 text-cyan-400" />{t(g.en, g.ar)}</p>
                      {tools.length === 0 ? <p className="text-[11px] text-white/40 flex items-center gap-1"><Lock className="w-3 h-3" />{t("Not available for your role", "غير متاح لدورك")}</p> : (
                        <ul className="space-y-1">{tools.map((x) => <li key={x} className="text-[11px] text-white/75 flex gap-1.5"><CheckCircle2 className="w-3 h-3 mt-0.5 text-emerald-400 shrink-0" />{actionLabel(x, isAr)}</li>)}</ul>
                      )}
                    </div>
                  );
                })}
              </div>
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5 mb-2"><Eye className="w-3.5 h-3.5 text-cyan-400" />{t("It can look at", "يمكنه الاطلاع على")}</p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">{READS.map(([en, ar]) => <li key={en} className="text-[11px] text-white/65">• {t(en, ar)}</li>)}</ul>
                <p className="mt-2 text-[11px] text-white/45">{t("Only what your role can already see in Raqimo.", "فقط ما يسمح به دورك داخل رقيمو.")}</p>
              </div>
            </section>

            <section className={card + " space-y-3"}>
              <h2 className="text-sm font-black text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" />{t("How it stays safe", "كيف يبقى آمنًا")}</h2>
              {[
                [t("Your permissions", "صلاحياتك"), t("It reads through Raqimo as you — it never sees what your role can't.", "يقرأ من خلال رقيمو بصلاحياتك فقط.")],
                [t("You confirm every change", "أنت تؤكد كل تغيير"), t("Invoices, payments, deals, leave and replies are prepared as a card. Nothing changes until you tap Confirm.", "الفواتير والمدفوعات والصفقات والإجازات والردود تُجهّز كبطاقة ولا يتغير شيء قبل التأكيد.")],
                [t("Same rules as you", "نفس القواعد"), t("Confirmed actions run through the same checks as the app, and every one is in the audit log.", "الإجراءات تمر بنفس فحوصات التطبيق وتُسجّل في سجل التدقيق.")],
                [t("Numbers from your data", "أرقام من بياناتك"), t("It answers only from your records. If the data isn't there, it says so.", "يجيب من سجلاتك فقط، وإن لم تتوفر البيانات يقول ذلك.")],
              ].map(([a, b]) => (
                <div key={a}><p className="text-xs font-bold text-white">{a}</p><p className="text-[11px] text-white/60 leading-relaxed">{b}</p></div>
              ))}
            </section>
          </div>

          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white">{t("Recent actions", "آخر الإجراءات")}</h2>
            {h.recent.length === 0 ? (
              <p className="text-xs text-white/50">{t("No actions yet. Ask Raqimo to add a lead, record an expense or remind a customer — you'll see every action here.",
                "لا توجد إجراءات بعد. اطلب من رقيمو إضافة عميل محتمل أو تسجيل مصروف أو تذكير عميل — وستظهر كل الإجراءات هنا.")}</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {h.recent.map((r) => {
                  const s = STATUS[r.status] ?? { en: r.status, ar: r.status, tone: "grey" as const };
                  return (
                    <li key={r.id} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0"><p className="text-xs font-semibold text-white truncate">{actionLabel(r.tool, isAr)}</p><p className="text-[10px] text-white/45">{when(r.executedAt ?? r.createdAt)}</p></div>
                      <Badge tone={s.tone}>{t(s.en, s.ar)}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
};
