import React, { useState } from "react";
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarClock, FileText, Handshake, LayoutDashboard, Plus, Receipt, Sparkles, UserPlus, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "../components/shared/PageHeader";
import { useWorkspace } from "../context/WorkspaceContext";
import { raqimoApi, resolveBusinessId } from "../../lib/api";
import { btnGhost, btnPrimary, card, ErrorBox, fmtDate, Loading, useLoad } from "../hr/ui";
import { hrApi } from "../hr/hrApi";
import { crmApi } from "../crm/crmApi";
import { Stat, useCrm } from "../crm/shared";

type Period = "month" | "30d" | "quarter" | "ytd";
const unwrap = async <T,>(p: Promise<{ success: boolean; data?: T; error?: string }>) => {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not load.");
  return r.data as T;
};

const Change: React.FC<{ pct: number | null | undefined; inverse?: boolean }> = ({ pct, inverse }) => {
  if (pct == null) return <span className="text-white/30">—</span>;
  const good = inverse ? pct <= 0 : pct >= 0;
  const I = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex items-center gap-0.5 font-bold ${good ? "text-emerald-400" : "text-rose-400"}`}><I className="w-3 h-3" />{Math.abs(pct).toFixed(1)}%</span>;
};

/** The owner's morning view: money, what needs action, sales and team — all real data. */

/** The AI summary changes slowly; reuse it for 30 min (5 min if it fell back) instead of asking on every visit. */
let auditInflight: Promise<any> | null = null;
function cachedAudit(): Promise<any> {
  // One request at a time, then reuse the answer (the page mounts several times while the role loads).
  auditInflight ??= loadAudit().finally(() => { auditInflight = null; });
  return auditInflight;
}
async function loadAudit(): Promise<any> {
  const key = `raqimo:audit:${(await resolveBusinessId()) ?? "-"}`;
  try {
    const c = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (c && Date.now() < c.until) return c.data;
  } catch { /* storage unavailable */ }
  const data = await unwrap<any>(raqimoApi.getAiAudit());
  try { sessionStorage.setItem(key, JSON.stringify({ data, until: Date.now() + (data?.source === "ai" ? 30 : 5) * 60_000 })); } catch { /* ignore */ }
  return data;
}

export const BusinessOverviewPage: React.FC = () => {
  const { t, isAr, money, role } = useCrm();
  const { setActiveSection, openQuickCreate } = useWorkspace();
  const [period, setPeriod] = useState<Period>("month");
  const finance = role !== "sales" && role !== "staff" && role !== "courier";
  const manager = role === "owner" || role === "admin";
  const sales = role === "owner" || role === "admin" || role === "sales" || role === "accountant" || role === "viewer";
  const home = useLoad(() => unwrap<any>(raqimoApi.getHome({ period })), [period], finance);
  const overdue = useLoad(() => unwrap<any>(raqimoApi.listInvoices({ status: "overdue", limit: 5 })).then((d) => (Array.isArray(d) ? d : d?.data ?? [])), [], finance);
  const crm = useLoad(() => crmApi.overview(), [], sales);
  const hr = useLoad(() => hrApi.overview(), [], manager);
  const audit = useLoad(() => cachedAudit(), [], finance);
  const go = (s: string) => setActiveSection(s as Parameters<typeof setActiveSection>[0]);

  const h = home.data;
  const actions: { tone: "rose" | "amber" | "cyan"; icon: React.ElementType; text: string; cta: string; to: string }[] = [];
  if ((overdue.data ?? []).length > 0) actions.push({ tone: "rose", icon: FileText, text: t(`${overdue.data!.length}${overdue.data!.length >= 5 ? "+" : ""} invoice(s) are overdue — money you should already have`, `${overdue.data!.length} فاتورة متأخرة — أموال كان يجب تحصيلها`), cta: t("Collect", "حصّل"), to: "invoices" });
  if (crm.data?.followUps.overdue) actions.push({ tone: "rose", icon: CalendarClock, text: t(`${crm.data.followUps.overdue} sales follow-up(s) overdue`, `${crm.data.followUps.overdue} متابعة مبيعات متأخرة`), cta: t("Open", "افتح"), to: "crm-followups" });
  if (crm.data?.leads.uncontacted) actions.push({ tone: "amber", icon: UserPlus, text: t(`${crm.data.leads.uncontacted} new lead(s) waiting 2+ days for a reply`, `${crm.data.leads.uncontacted} عميل محتمل ينتظر الرد منذ يومين`), cta: t("Call", "اتصل"), to: "crm-leads" });
  if (hr.data?.pendingLeave) actions.push({ tone: "amber", icon: Users, text: t(`${hr.data.pendingLeave} leave request(s) need your decision`, `${hr.data.pendingLeave} طلب إجازة بانتظار قرارك`), cta: t("Review", "راجع"), to: "hr-approvals" });
  if (crm.data?.pipeline.overdueClose) actions.push({ tone: "amber", icon: Handshake, text: t(`${crm.data.pipeline.overdueClose} deal(s) passed their close date`, `${crm.data.pipeline.overdueClose} صفقة تجاوزت موعد الإغلاق`), cta: t("Update", "حدّث"), to: "crm-deals" });
  if (hr.data?.lateToday) actions.push({ tone: "cyan", icon: Users, text: t(`${hr.data.lateToday} employee(s) late today`, `${hr.data.lateToday} موظف متأخر اليوم`), cta: t("See", "عرض"), to: "hr-attendance" });

  const chart = (h?.trend ?? []).map((p: any) => ({ label: fmtDate(p.date, isAr).replace(/ \d{4}$/, ""), income: p.income, expenses: p.expenses }));
  const loadingAll = (finance && home.loading && !home.data) || (sales && crm.loading && !crm.data);

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader icon={<LayoutDashboard className="w-5 h-5" />} breadcrumb={t("Business Overview", "نظرة عامة على العمل")}
        title={t("Business Overview", "نظرة عامة على العمل")}
        subtitle={t("Your money, what needs you today, sales and team — live from your Raqimo data.", "أموالك، وما يحتاجك اليوم، والمبيعات والفريق — مباشرة من بيانات رقيمو.")}
        actions={<div className="flex gap-2">
          {finance && <button className={btnGhost} onClick={() => go("expenses")}><Receipt className="w-3.5 h-3.5" />{t("Add expense", "إضافة مصروف")}</button>}
          {finance && <button className={btnPrimary} onClick={() => go("invoices")}><Plus className="w-3.5 h-3.5" />{t("New invoice", "فاتورة جديدة")}</button>}
          {!finance && openQuickCreate && <button className={btnPrimary} onClick={() => openQuickCreate({ mode: "lead" })}><Plus className="w-3.5 h-3.5" />{t("Add lead", "إضافة عميل")}</button>}
        </div>} />

      {loadingAll ? <Loading /> : (
        <section className={card + " space-y-2"}>
          <h2 className="text-sm font-black text-white flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-400" />{t("Needs you today", "يحتاجك اليوم")}</h2>
          {actions.length === 0 && [home, overdue, crm, hr].some((x) => x.error) ? <p className="text-xs text-amber-400">{t("Some of your data didn't load, so this list may be incomplete.", "لم يتم تحميل بعض البيانات، لذا قد تكون القائمة ناقصة.")}</p> : actions.length === 0 ? <p className="text-xs text-emerald-400">{t("Nothing urgent. No overdue invoices, follow-ups or approvals.", "لا شيء عاجل. لا فواتير أو متابعات أو موافقات متأخرة.")}</p> : actions.map((a, i) => { const I = a.icon; return (
            <button key={i} onClick={() => go(a.to)} className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-xs text-start cursor-pointer ${a.tone === "rose" ? "bg-rose-500/10 border-rose-500/20 text-rose-200" : a.tone === "amber" ? "bg-amber-500/10 border-amber-500/20 text-amber-200" : "bg-cyan-500/10 border-cyan-500/20 text-cyan-200"}`}>
              <span className="flex items-center gap-2"><I className="w-4 h-4 shrink-0" />{a.text}</span><span className="font-bold flex items-center gap-1 shrink-0">{a.cta}<ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" /></span>
            </button>
          ); })}
        </section>
      )}

      {finance && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(["month", "30d", "quarter", "ytd"] as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${period === p ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>
                {{ month: t("This month", "هذا الشهر"), "30d": t("Last 30 days", "آخر 30 يومًا"), quarter: t("This quarter", "هذا الربع"), ytd: t("This year", "هذا العام") }[p]}
              </button>
            ))}
          </div>
          {home.error ? <ErrorBox message={home.error} onRetry={home.reload} /> : !h ? <Loading /> : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Stat label={t("Invoiced", "المفوتر")} value={money(h.invoiced, h.currency_code)} hint={<Change pct={h.invoiced_change_pct} />} />
                <Stat label={t("Collected", "المحصّل")} value={money(h.collected, h.currency_code)} hint={<Change pct={h.collected_change_pct} />} tone="green" />
                <Stat label={t("Expenses", "المصروفات")} value={money(h.expenses, h.currency_code)} hint={<Change pct={h.expenses_change_pct} inverse />} />
                <Stat label={t("Net cash (collected − spent)", "صافي النقد")} value={money(h.net_cash, h.currency_code)} hint={<Change pct={h.net_cash_change_pct} />} tone={h.net_cash < 0 ? "rose" : undefined} />
              </div>
              <div className="grid lg:grid-cols-3 gap-4">
                <section className={card + " lg:col-span-2 space-y-3"}>
                  <h2 className="text-sm font-black text-white">{t("Money in vs money out", "الداخل مقابل الخارج")}</h2>
                  {chart.every((c: any) => !c.income && !c.expenses) ? <p className="text-xs text-white/40 py-10 text-center">{t("No payments or expenses in this period yet.", "لا مدفوعات أو مصروفات في هذه الفترة.")}</p> : (
                    <div className="h-64" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chart}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="label" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} />
                          <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} width={60} />
                          <Tooltip contentStyle={{ background: "#0F0F0F", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }} formatter={(v: any) => money(Number(v), h.currency_code)} />
                          <Bar dataKey="income" name={t("Collected", "المحصّل")} fill="#10B981" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="expenses" name={t("Expenses", "المصروفات")} fill="#F43F5E" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>
                <section className={card + " space-y-3"}>
                  <h2 className="text-sm font-black text-white">{t("Owed to you", "مستحق لك")}</h2>
                  <p className="text-2xl font-black text-amber-400">{money(h.outstanding, h.currency_code)}</p>
                  <p className="text-[11px] text-white/50">{t(`${h.outstanding_invoice_count} open invoice(s) · collection rate ${h.collection_rate == null ? "—" : `${h.collection_rate.toFixed(0)}%`}`, `${h.outstanding_invoice_count} فاتورة مفتوحة · نسبة التحصيل ${h.collection_rate == null ? "—" : `${h.collection_rate.toFixed(0)}%`}`)}</p>
                  {(overdue.data ?? []).map((i: any) => (
                    <button key={i.id} onClick={() => go("invoices")} className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/5 border border-rose-500/15 text-[11px] text-start cursor-pointer">
                      <span className="min-w-0"><b className="text-white block truncate">{i.customer?.name ?? i.invoice_number}</b><span className="text-white/40">{i.invoice_number} · {t("due", "استحقاق")} {fmtDate(i.due_date, isAr)}</span></span>
                      <span className="font-black text-rose-300 shrink-0">{money(i.balance_due, i.currency)}</span>
                    </button>
                  ))}
                  <button className={btnGhost + " w-full"} onClick={() => go("invoices")}>{t("All invoices", "كل الفواتير")}</button>
                </section>
              </div>
            </>
          )}
        </>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        {sales && crm.data && (
          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white flex items-center gap-2"><Handshake className="w-4 h-4 text-cyan-400" />{t("Sales", "المبيعات")}</h2>
            <div className="grid grid-cols-2 gap-2">
              <Stat label={t("Won this month", "ربح الشهر")} value={money(crm.data.pipeline.wonValueThisMonth)} tone="green" />
              <Stat label={t("Open pipeline", "صفقات مفتوحة")} value={money(crm.data.pipeline.openValue)} hint={`${crm.data.pipeline.openCount}`} />
              <Stat label={t("Active leads", "عملاء محتملون")} value={crm.data.leads.open} />
              <Stat label={t("Follow-ups today", "متابعات اليوم")} value={crm.data.followUps.today} tone={crm.data.followUps.overdue ? "rose" : undefined} hint={crm.data.followUps.overdue ? t(`${crm.data.followUps.overdue} overdue`, `${crm.data.followUps.overdue} متأخرة`) : undefined} />
            </div>
            <button className={btnGhost + " w-full"} onClick={() => go("crm-overview")}>{t("Sales overview", "نظرة المبيعات")}</button>
          </section>
        )}
        {manager && hr.data && (
          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white flex items-center gap-2"><Users className="w-4 h-4 text-cyan-400" />{t("Team today", "الفريق اليوم")}</h2>
            <div className="grid grid-cols-2 gap-2">
              <Stat label={t("Present", "حاضر")} value={`${hr.data.presentToday}/${hr.data.activeEmployees}`} tone="green" />
              <Stat label={t("Late", "متأخر")} value={hr.data.lateToday} tone={hr.data.lateToday ? "amber" : undefined} />
              <Stat label={t("On leave", "في إجازة")} value={hr.data.onLeaveToday} />
              <Stat label={t("Pending leave", "إجازات معلقة")} value={hr.data.pendingLeave} tone={hr.data.pendingLeave ? "amber" : undefined} />
            </div>
            <button className={btnGhost + " w-full"} onClick={() => go("hr-overview")}>{t("Team & HRMS", "الفريق")}</button>
          </section>
        )}
        {finance && audit.data && (
          <section className={card + " space-y-2"}>
            <h2 className="text-sm font-black text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-cyan-400" />{isAr ? audit.data.headline.ar : audit.data.headline.en}</h2>
            <p className="text-xs text-white/60">{isAr ? audit.data.summary.ar : audit.data.summary.en}</p>
            {(audit.data.actions ?? []).slice(0, 3).map((a: any, i: number) => <p key={i} className="text-[11px] text-white/70">• {isAr ? a.ar : a.en}</p>)}
          </section>
        )}
      </div>
    </div>
  );
};
