import React from "react";
import { AlertTriangle, ArrowRight, CalendarClock, Handshake, LayoutDashboard, Plus, TrendingUp, UserPlus } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { useWorkspace } from "../context/WorkspaceContext";
import { btnGhost, btnPrimary, card, ErrorBox, fmtDate, Loading, useLoad } from "../hr/ui";
import { crmApi } from "./crmApi";
import { KIND, relDay, srcLabel, STAGE, StageBadge, Stat, useCrm } from "./shared";
import type { DealStage } from "./crmApi";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const STAGE_COLOR: Record<DealStage, string> = { new: "#3B82F6", qualified: "#06B6D4", proposal: "#10B981", negotiation: "#F59E0B", won: "#22C55E", lost: "#F43F5E" };
const PALETTE = ["#06B6D4", "#3B82F6", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6", "#64748B"];

/** The sales morning view: what needs action now, then how sales are going. */
export const CrmOverviewPage: React.FC = () => {
  const { t, isAr, money, canWrite } = useCrm();
  const { setActiveSection } = useWorkspace();
  const ov = useLoad(() => crmApi.overview(), []);
  const open = useLoad(() => crmApi.activities({ state: "open", limit: 5 }).then((r) => r.data), []);
  const done = useLoad(() => crmApi.activities({ state: "done", limit: 6 }).then((r) => r.data), []);
  if (ov.error) return <div className="max-w-7xl mx-auto"><ErrorBox message={ov.error} onRetry={ov.reload} /></div>;
  if (!ov.data) return <Loading />;
  const o = ov.data;
  const go = (s: string) => setActiveSection(s as Parameters<typeof setActiveSection>[0]);

  const actions = [
    o.followUps.overdue > 0 && { tone: "rose", icon: CalendarClock, text: t(`${o.followUps.overdue} follow-up(s) are overdue`, `${o.followUps.overdue} متابعة متأخرة`), cta: t("Clear them", "ابدأ بها"), to: "crm-followups" },
    o.leads.uncontacted > 0 && { tone: "amber", icon: UserPlus, text: t(`${o.leads.uncontacted} new lead(s) not contacted for 2+ days`, `${o.leads.uncontacted} عميل محتمل لم يتم التواصل معه منذ يومين`), cta: t("Call now", "اتصل الآن"), to: "crm-leads" },
    o.pipeline.overdueClose > 0 && { tone: "amber", icon: Handshake, text: t(`${o.pipeline.overdueClose} deal(s) passed their close date`, `${o.pipeline.overdueClose} صفقة تجاوزت موعد الإغلاق`), cta: t("Update", "حدّث"), to: "crm-deals" },
    o.pipeline.stale > 0 && { tone: "amber", icon: AlertTriangle, text: t(`${o.pipeline.stale} deal(s) had no activity for 14 days`, `${o.pipeline.stale} صفقة بلا نشاط منذ 14 يومًا`), cta: t("Follow up", "تابع"), to: "crm-deals" },
    o.followUps.today > 0 && { tone: "cyan", icon: CalendarClock, text: t(`${o.followUps.today} follow-up(s) due today`, `${o.followUps.today} متابعة اليوم`), cta: t("Open list", "افتح القائمة"), to: "crm-followups" },
  ].filter(Boolean) as { tone: string; icon: React.ElementType; text: string; cta: string; to: string }[];

  const funnel = [
    { k: t("New", "جديد"), v: o.leads.new }, { k: t("Contacted", "تم التواصل"), v: o.leads.contacted }, { k: t("Qualified", "مؤهل"), v: o.leads.qualified },
  ];
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.v));
  const empty = o.leads.open === 0 && o.pipeline.openCount === 0 && o.pipeline.wonThisMonth === 0;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader icon={<LayoutDashboard className="w-5 h-5" />} breadcrumb={t("Sales / Overview", "المبيعات / نظرة عامة")}
        title={t("Sales Overview", "نظرة عامة على المبيعات")}
        subtitle={t("What to do today to close more sales, and how your pipeline is doing — all from your real leads and deals.", "ما يجب فعله اليوم لإغلاق مبيعات أكثر، وحالة خط المبيعات — من بياناتك الحقيقية.")}
        actions={canWrite && <div className="flex gap-2">
          <button className={btnGhost} onClick={() => go("crm-leads")}><UserPlus className="w-3.5 h-3.5" />{t("Leads", "العملاء المحتملون")}</button>
          <button className={btnPrimary} onClick={() => go("crm-deals")}><Handshake className="w-3.5 h-3.5" />{t("Pipeline", "خط المبيعات")}</button>
        </div>} />

      {empty ? (
        <div className={card + " text-center space-y-3 py-10"}>
          <p className="text-base font-black text-white">{t("Start your sales pipeline", "ابدأ خط مبيعاتك")}</p>
          <p className="text-xs text-white/50 max-w-md mx-auto">{t("1) Add a lead when someone asks about your product. 2) Log every call or WhatsApp. 3) Qualify serious buyers into deals. 4) Mark won deals and invoice them.", "١) أضف عميلًا محتملًا عندما يسأل أحد عن منتجك. ٢) سجّل كل مكالمة أو رسالة. ٣) حوّل الجادين إلى صفقات. ٤) سجّل الفوز وأصدر الفاتورة.")}</p>
          {canWrite && <button className={btnPrimary + " mx-auto"} onClick={() => go("crm-leads")}><Plus className="w-3.5 h-3.5" />{t("Add your first lead", "أضف أول عميل محتمل")}</button>}
        </div>
      ) : (
        <section className={card + " space-y-2"}>
          <h2 className="text-sm font-black text-white">{t("Needs you today", "يحتاجك اليوم")}</h2>
          {actions.length === 0 ? <p className="text-xs text-emerald-400">{t("All caught up — no overdue follow-ups or cold leads.", "كل شيء محدث — لا متابعات متأخرة أو عملاء مهملون.")}</p> : actions.map((a, i) => { const I = a.icon; return (
            <button key={i} onClick={() => go(a.to)} className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-xs text-start cursor-pointer ${a.tone === "rose" ? "bg-rose-500/10 border-rose-500/20 text-rose-200" : a.tone === "amber" ? "bg-amber-500/10 border-amber-500/20 text-amber-200" : "bg-cyan-500/10 border-cyan-500/20 text-cyan-200"}`}>
              <span className="flex items-center gap-2"><I className="w-4 h-4 shrink-0" />{a.text}</span><span className="font-bold flex items-center gap-1 shrink-0">{a.cta}<ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" /></span>
            </button>
          ); })}
        </section>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label={t("Won this month", "ربح هذا الشهر")} value={money(o.pipeline.wonValueThisMonth)} hint={`${o.pipeline.wonThisMonth} ${t("deals", "صفقة")}`} tone="green" />
        <Stat label={t("Open pipeline", "الصفقات المفتوحة")} value={money(o.pipeline.openValue)} hint={`${o.pipeline.openCount} ${t("deals", "صفقة")} · ${t("expected", "متوقع")} ${money(o.pipeline.weighted)}`} />
        <Stat label={t("Active leads", "عملاء محتملون نشطون")} value={o.leads.open} hint={`+${o.leads.addedThisMonth} ${t("this month", "هذا الشهر")}`} />
        <Stat label={t("Win rate", "معدل الفوز")} value={o.pipeline.winRate == null ? "—" : `${o.pipeline.winRate}%`} hint={o.conversionRate == null ? t("of closed deals", "من الصفقات المغلقة") : `${t("lead → prospect", "تحويل العملاء")} ${o.conversionRate}%`} />
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <section className={card + " lg:col-span-3 space-y-3"}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-white flex items-center gap-2"><TrendingUp className="w-4 h-4 text-cyan-400" />{t("Pipeline by stage", "الصفقات حسب المرحلة")}</h2>
            <button className="text-[11px] font-bold text-cyan-400 cursor-pointer" onClick={() => go("crm-deals")}>{t("Open pipeline", "افتح خط المبيعات")}</button>
          </div>
          {o.stages.every((s) => s.count === 0) ? <p className="text-xs text-white/40">{t("No deals yet.", "لا توجد صفقات بعد.")}</p> : (
            <div className="h-56" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={o.stages.map((s) => ({ name: isAr ? STAGE[s.stage].ar : STAGE[s.stage].en, value: Number(s.value), count: s.count, stage: s.stage }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" vertical={false} />
                  <XAxis dataKey="name" interval={0} tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} width={64} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                  <Tooltip cursor={{ fill: "rgba(148,163,184,.08)" }} contentStyle={{ borderRadius: 12, fontSize: 12 }}
                    formatter={(v, _n, item) => [`${money(Number(v ?? 0))} · ${(item?.payload as { count?: number } | undefined)?.count ?? 0} ${t("deals", "صفقة")}`, t("Value", "القيمة")]} />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]} onClick={() => go("crm-deals")} className="cursor-pointer">
                    {o.stages.map((s) => <Cell key={s.stage} fill={STAGE_COLOR[s.stage]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="text-[11px] text-white/40">{t(`${o.pipeline.closingThisMonth} deal(s) expected to close by month end.`, `${o.pipeline.closingThisMonth} صفقة متوقع إغلاقها قبل نهاية الشهر.`)}</p>
        </section>

        <section className={card + " lg:col-span-2 space-y-3"}>
          <h2 className="text-sm font-black text-white">{t("Where your buyers come from", "من أين يأتي المشترون")}</h2>
          {o.sources.length === 0 ? <p className="text-xs text-white/40">{t("Set a source on each lead to see which channel brings real money.", "حدد مصدر كل عميل لتعرف أي قناة تجلب المال.")}</p> : (() => {
            const total = o.sources.reduce((n, x) => n + x.leads, 0) || 1;
            return (
              <div className="flex items-center gap-4">
                <div className="w-32 h-32 shrink-0" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart><Pie data={o.sources} dataKey="leads" nameKey="source" innerRadius={38} outerRadius={60} paddingAngle={2} stroke="none">
                      {o.sources.map((x, i) => <Cell key={x.source} fill={PALETTE[i % PALETTE.length]} />)}
                    </Pie></PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="flex-1 min-w-0 space-y-1.5">
                  {o.sources.map((x, i) => (
                    <li key={x.source} className="flex items-center gap-2 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                      <span className="text-white/80 truncate flex-1">{srcLabel(x.source, isAr)}</span>
                      <span className="text-white font-bold">{x.leads}</span>
                      <span className="text-white/40 w-10 text-end">{Math.round((x.leads / total) * 100)}%</span>
                    </li>
                  ))}
                  <li className="text-[11px] text-white/45 pt-1">{t("Won from these:", "تم الفوز منها:")} <b className="text-emerald-400">{money(o.sources.reduce((n, x) => n + Number(x.wonValue), 0))}</b></li>
                </ul>
              </div>
            );
          })()}
        </section>

        <section className={card + " lg:col-span-2 space-y-3"}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-white flex items-center gap-2"><CalendarClock className="w-4 h-4 text-amber-400" />{t("Follow-ups to do", "متابعات مطلوبة")}</h2>
            <button className="text-[11px] font-bold text-cyan-400 cursor-pointer" onClick={() => go("crm-followups")}>{t("View all", "عرض الكل")}</button>
          </div>
          {!open.data ? <Loading /> : open.data.length === 0 ? <p className="text-xs text-emerald-400">{t("Nothing scheduled. Plan the next call for each open deal.", "لا شيء مجدول. خطط للمكالمة التالية لكل صفقة.")}</p> : open.data.map((a) => {
            const late = !!a.due_at && Date.parse(a.due_at) < Date.now();
            return (
              <button key={a.id} onClick={() => go("crm-followups")} className="w-full text-start p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 cursor-pointer">
                <p className="text-xs font-bold text-white truncate">{a.title}</p>
                <p className="text-[11px] text-white/50 truncate">{[a.customer?.name, a.deal?.title].filter(Boolean).join(" · ") || "—"}</p>
                <p className={`text-[11px] font-bold ${late ? "text-rose-400" : "text-amber-400"}`}>{late ? t("Overdue · ", "متأخرة · ") : ""}{relDay(a.due_at, isAr)}</p>
              </button>
            );
          })}
        </section>

        <section className={card + " lg:col-span-3 space-y-3"}>
          <h2 className="text-sm font-black text-white">{t("Biggest open deals", "أكبر الصفقات المفتوحة")}</h2>
          {o.topDeals.length === 0 ? <p className="text-xs text-white/40">{t("No open deals.", "لا توجد صفقات مفتوحة.")}</p> : o.topDeals.map((d) => (
            <button key={d.id} onClick={() => go("crm-deals")} className="w-full flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 text-xs text-start cursor-pointer">
              <span className="min-w-0"><b className="text-white block truncate">{d.title}</b><span className="text-white/40">{d.customer_name ?? "—"} · {d.probability}% · {d.expected_close ? fmtDate(d.expected_close, isAr) : t("no close date", "بدون تاريخ")}</span></span>
              <span className="flex items-center gap-2 shrink-0"><span className="font-black text-white">{money(d.value, d.currency_code)}</span><StageBadge s={d.stage} /></span>
            </button>
          ))}
        </section>

        <section className={card + " lg:col-span-3 space-y-3"}>
          <h2 className="text-sm font-black text-white flex items-center gap-2"><UserPlus className="w-4 h-4 text-cyan-400" />{t("Lead funnel", "مسار العملاء المحتملين")}</h2>
          {funnel.map((f) => (
            <div key={f.k} className="space-y-1">
              <div className="flex justify-between text-[11px]"><span className="text-white/70">{f.k}</span><span className="font-bold text-white">{f.v}</span></div>
              <div className="h-2 rounded-full bg-white/5"><div className="h-2 rounded-full bg-cyan-500/70" style={{ width: `${(f.v / maxFunnel) * 100}%` }} /></div>
            </div>
          ))}
          <p className="text-[11px] text-white/40">{t(`${o.leads.convertedThisMonth} qualified this month · ${o.leads.unqualified} marked not a fit.`, `${o.leads.convertedThisMonth} تم تأهيلهم هذا الشهر · ${o.leads.unqualified} غير مناسبين.`)}</p>
        </section>

        <section className={card + " lg:col-span-2 space-y-3"}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-white">{t("Recent activity", "آخر النشاطات")}</h2>
            <button className="text-[11px] font-bold text-cyan-400 cursor-pointer" onClick={() => go("crm-activities")}>{t("All", "الكل")}</button>
          </div>
          {!done.data ? <Loading /> : done.data.length === 0 ? <p className="text-xs text-white/40">{t("Log calls and WhatsApp chats so the whole team sees the history.", "سجّل المكالمات والمحادثات ليرى الفريق السجل كاملًا.")}</p> : done.data.map((a) => {
            const I = KIND[a.kind]?.icon ?? CalendarClock;
            return (
              <div key={a.id} className="flex items-start gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-white/5 flex items-center justify-center shrink-0"><I className="w-3.5 h-3.5 text-cyan-400" /></span>
                <div className="min-w-0"><p className="text-xs text-white truncate">{a.title}</p><p className="text-[10px] text-white/45 truncate">{a.customer?.name ?? "—"} · {relDay(a.done_at ?? a.created_at, isAr)}</p></div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};
