import React, { useEffect, useState } from "react";
import { Activity, BellOff, Bot, Check, ChevronDown, Database, RefreshCw, RotateCcw, Send, Server, TimerReset } from "lucide-react";
import { apiRequest, raqimoApi } from "../../lib/api";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useApp } from "../../context/AppContext";
import { Badge, btnGhost, card, Empty, ErrorBox, Loading, tile } from "../../os/hr/ui";
import { testResult } from "../../components/tabs/NotificationsTab";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import type { NavSectionId } from "../../os/types/shared";
import { fmtTime } from "../../os/hr/ui";

type Status = "open" | "resolved" | "muted";
interface Incident {
  id: string; source: string; level: "error" | "warn"; title: string; detail: string | null; request_id: string | null; version: string | null;
  status: Status; count: number; plain?: { en: string; ar: string; todoEn: string; todoAr: string; route?: NavSectionId } | null; first_seen: string; last_seen: string;
}
interface Overview {
  version: string; at: string; ai: { up: boolean; ms: number } | null; push: { configured: boolean };
  database: Record<string, number | string | null> | null; incidents: Incident[];
}
const SOURCE: Record<string, [string, string]> = {
  api: ["API", "الخادم"], ai_agent: ["AI agent", "المساعد الذكي"], database: ["Database", "قاعدة البيانات"], jobs: ["Scheduled jobs", "المهام المجدولة"],
  notifications: ["Notifications", "الإشعارات"], channels: ["Customer channels", "قنوات العملاء"], web: ["Website", "الموقع"],
};
const REFRESH_MS = 30_000;

/** Raqimo's own control room. The server answers "not found" to every account that is not the platform owner. */
export const SystemHealthPage: React.FC = () => {
  const { language } = useApp();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Status>("open");
  const [openId, setOpenId] = useState<string | null>(null);
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const { setActiveSection } = useWorkspace();

  const load = async () => {
    const r = await apiRequest<Overview>("/ops/overview");
    if (r.success && r.data) { setData(r.data); setError(null); } else setError(r.error || t("Could not load.", "تعذّر التحميل."));
  };
  useEffect(() => {
    void load();
    const id = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = async () => { setReading(true); await load(); setReading(false); };
  const mark = async (i: Incident, status: Status) => {
    const r = await apiRequest<Incident>(`/ops/incidents/${i.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    if (r.success) setData((d) => d && { ...d, incidents: d.incidents.map((x) => (x.id === i.id ? { ...x, status } : x)) });
    else setError(r.error || t("Not saved. Try again.", "لم يُحفظ. حاول مرة أخرى."));
  };
  const sendTest = async () => {
    setBusy(true);
    const r = await raqimoApi.sendTestNotification();
    setTest(r.success && r.data ? testResult(r.data, isAr) : { ok: false, text: r.error || t("The test was not sent.", "لم تُرسل التجربة.") });
    setBusy(false);
  };
  const time = (iso: string) => new Date(iso).toLocaleString(isAr ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });

  if (!data) return error ? <ErrorBox message={error} onRetry={() => void load()} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />;
  const db = data.database; const n = (k: string) => Number(db?.[k] ?? 0);
  const waiting = n("jobs_stuck") + n("jobs_failed") + n("runs_failed") + n("cron_failed") + n("schedule_calls_failed");
  const signals: Array<{ icon: React.ReactNode; name: string; ok: boolean | null; value: string; hint: string }> = [
    { icon: <Server />, name: t("API", "الخادم"), ok: true, value: t("Answering", "يعمل"), hint: t(`Version ${data.version}`, `الإصدار ${data.version}`) },
    { icon: <Bot />, name: t("AI agent", "المساعد الذكي"), ok: data.ai ? data.ai.up : null, value: !data.ai ? t("Not connected", "غير متصل") : data.ai.up ? t("Answering", "يعمل") : t("No answer", "لا يرد"), hint: data.ai ? `${data.ai.ms} ms` : "" },
    { icon: <Database />, name: t("Database", "قاعدة البيانات"), ok: db ? n("connections") < n("max_connections") * 0.8 && !n("blocked") : false, value: db ? t(`${n("connections")} of ${n("max_connections")} connections`, `${n("connections")} من ${n("max_connections")} اتصال`) : t("Check failed", "فشل الفحص"), hint: db ? `${n("size_mb")} MB` : "" },
    { icon: <TimerReset />, name: t("Jobs and workflows", "المهام ومسارات العمل"), ok: db ? waiting === 0 : null, value: waiting ? t(`${waiting} need a look`, `${waiting} تحتاج مراجعة`) : t("On time", "في موعدها"), hint: t(`${n("push_sent")} pushes sent today`, `${n("push_sent")} إشعار أُرسل اليوم`) },
  ];
  const list = data.incidents.filter((i) => i.status === filter);
  const tabs: Array<[Status, string]> = [["open", t("Open", "مفتوحة")], ["resolved", t("Solved", "محلولة")], ["muted", t("Muted", "مكتومة")]];
  return (
    <div className="space-y-5 pb-12">
      <PageHeader breadcrumb={t("Only you", "لك وحدك")} title={t("System health", "حالة النظام")} icon={<Activity />}
        subtitle={t("What broke in Raqimo, where, and how often. You get a notification for each new problem.", "ما الذي تعطل في رقيمو، وأين، وكم مرة. يصلك إشعار بكل مشكلة جديدة.")}
        actions={<>
          <button type="button" className="rqx-chip" disabled={reading} onClick={() => void refresh()}><RefreshCw className={`w-3.5 h-3.5 ${reading ? "animate-spin" : ""}`} aria-hidden="true" />{reading ? t("Checking…", "جارٍ الفحص…") : t("Refresh", "تحديث")}</button>
          <button type="button" className="rqx-chip" onClick={() => void sendTest()} disabled={busy}><Send className="w-3.5 h-3.5" aria-hidden="true" />{busy ? t("Sending…", "جارٍ الإرسال…") : t("Send me a test", "أرسل لي تجربة")}</button>
        </>} />
      <p role="status" className="text-xs text-white/60">{t(`Checked at ${fmtTime(data.at, false)}. Checks again every 30 seconds.`, `آخر فحص ${fmtTime(data.at, true)}. يعيد الفحص كل 30 ثانية.`)}</p>
      {error && <ErrorBox message={error} onRetry={() => void load()} retryLabel={t("Retry", "إعادة المحاولة")} />}
      {test && <p role="status" className={`rounded-2xl border p-3 text-xs font-semibold ${test.ok ? "border-emerald-500/30 bg-emerald-500/10 text-white/85" : "border-amber-500/30 bg-amber-500/10 text-amber-400"}`}>{test.text}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {signals.map((s) => (
          <div key={s.name} className={`${card} space-y-2`}>
            <div className="flex items-center justify-between gap-2 text-white/70 text-xs font-semibold">
              <span className="flex items-center gap-2 [&_svg]:w-4 [&_svg]:h-4">{s.icon}{s.name}</span>
              <Badge tone={s.ok === null ? "grey" : s.ok ? "green" : "rose"}>{s.ok === null ? t("Unknown", "غير معروف") : s.ok ? t("Good", "جيد") : t("Problem", "مشكلة")}</Badge>
            </div>
            <p className="text-base font-bold text-white">{s.value}</p>
            <p className="text-xs text-white/60"><bdi>{s.hint}</bdi></p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("Problems", "المشاكل")}>
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={filter === id} onClick={() => setFilter(id)} className={`rqx-chip ${filter === id ? "is-on" : ""}`}>
            {label} ({data.incidents.filter((i) => i.status === id).length})
          </button>
        ))}
      </div>

      {!list.length ? (
        <Empty icon={<Check />} title={filter === "open" ? t("Nothing is broken", "لا يوجد عطل") : t("Nothing here", "لا شيء هنا")}
          hint={filter === "open" ? t("A new problem appears here and on your phone.", "أي مشكلة جديدة تظهر هنا وعلى هاتفك.") : undefined} />
      ) : (
        <ul className="space-y-2">
          {list.map((i) => (
            <li key={i.id} className={card}>
              <button type="button" className="w-full text-start flex items-start justify-between gap-3 cursor-pointer" aria-expanded={openId === i.id} onClick={() => setOpenId(openId === i.id ? null : i.id)}>
                <span className="min-w-0 space-y-1.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={i.level === "error" ? "rose" : "amber"}>{SOURCE[i.source]?.[isAr ? 1 : 0] ?? i.source}</Badge>
                    <span className="text-xs text-white/60">{i.count === 1 ? t(`Once · ${time(i.last_seen)}`, `مرة واحدة · ${time(i.last_seen)}`) : t(`${i.count} times · last ${time(i.last_seen)}`, `${i.count} مرات · آخرها ${time(i.last_seen)}`)}</span>
                  </span>
                  {i.plain ? <><span className="block text-sm font-semibold text-white">{isAr ? i.plain.ar : i.plain.en}</span><span className="block text-xs text-white/70">{isAr ? i.plain.todoAr : i.plain.todoEn}</span></>
                    : <span className="block text-sm font-semibold text-white break-words text-left" dir="ltr">{i.title}</span>}
                </span>
                <ChevronDown className={`w-4 h-4 shrink-0 text-white/60 transition-transform ${openId === i.id ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              {openId === i.id && (
                <div className="mt-3 space-y-3">
                  {i.plain && <p dir="ltr" className="break-words text-left text-xs text-white/60">{i.title}</p>}
                  {i.detail && <pre dir="ltr" tabIndex={0} className={`${tile} text-xs text-white/80 whitespace-pre-wrap break-words max-h-60 overflow-auto`}>{i.detail}</pre>}
                  <p className="text-xs text-white/60">
                    {t(`First seen ${time(i.first_seen)}`, `أول مرة ${time(i.first_seen)}`)}{i.version ? ` · ${t("version", "الإصدار")} ${i.version}` : ""}
                    {i.request_id && <> · <span dir="ltr">{i.request_id}</span></>}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {i.plain?.route && <button type="button" className={btnGhost} onClick={() => setActiveSection(i.plain!.route!)}>{t("Open the page to fix it", "افتح الصفحة لإصلاحه")}</button>}
                    {i.status !== "resolved" && <button type="button" className={btnGhost} onClick={() => void mark(i, "resolved")}><Check className="w-3.5 h-3.5" aria-hidden="true" />{t("Solved", "تم الحل")}</button>}
                    {i.status === "open" && <button type="button" className={btnGhost} onClick={() => void mark(i, "muted")}><BellOff className="w-3.5 h-3.5" aria-hidden="true" />{t("Mute", "كتم")}</button>}
                    {i.status !== "open" && <button type="button" className={btnGhost} onClick={() => void mark(i, "open")}><RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />{t("Open again", "إعادة فتح")}</button>}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
