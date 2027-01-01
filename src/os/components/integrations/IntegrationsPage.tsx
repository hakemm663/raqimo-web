import { SelectField } from "@/src/components/ui/select-field";
import React, { useEffect, useMemo, useState } from "react";
import { Plug, Terminal, Webhook, RefreshCw, CheckCircle2, AlertTriangle, Play, Copy, ShieldCheck, Clock, Save, Code2, Lock, CreditCard, Landmark, Mail, Smartphone, Sparkles } from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import type { NavSectionId } from "../../types/shared";
import { PageHeader } from "../shared/PageHeader";
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, input, Loading, tile, useLoad, fmtDate, fmtTime } from "../../hr/ui";
import { useCrm } from "../../crm/shared";
import { crmApi, Member } from "../../crm/crmApi";
import { socialApi } from "../../social/socialApi";
import { rawApiGet } from "../../../lib/api";
import { AssignmentRule, IntegrationItem, IntegrationState, integrationsApi, RuleInput, WebhookHealth } from "./integrationsApi";

import { BrandTile, isBrand, LOGO_TILE } from "../../../components/BrandIcon";
import { BRAND, BrandIcon as ChannelIcon, type Brand } from "../../social/brands";
import { ConnectApps } from "../../connect/ConnectApps";
import { AiAccountsSection } from "../../connect/AiAccounts";
import { StoresSection } from "../../connect/Stores";
import { SectionTitle } from "../../connect/parts";

type SubView = "catalog" | "rest" | "webhooks" | "sync";
type T = (en: string, ar: string) => string;

const NAMES: Record<string, { en: string; ar: string; dEn: string; dAr: string }> = {
  messenger: { en: "Facebook Messenger", ar: "فيسبوك ماسنجر", dEn: "Page chats in the Social Inbox, AI replies, Lead Ads.", dAr: "محادثات الصفحة في صندوق الرسائل وردود الذكاء الاصطناعي ونماذج العملاء المحتملين." },
  instagram: { en: "Instagram", ar: "إنستغرام", dEn: "Instagram DMs in the Social Inbox and post publishing.", dAr: "رسائل إنستغرام في صندوق الرسائل ونشر المنشورات." },
  whatsapp: { en: "WhatsApp Business", ar: "واتساب للأعمال", dEn: "WhatsApp Cloud API chats, templates and receipts.", dAr: "محادثات واتساب السحابية والقوالب والإيصالات." },
  ai_agent: { en: "Raqimo AI agent", ar: "وكيل رقيمو الذكي", dEn: "Answers questions from your real data and replies to chats.", dAr: "يجيب من بياناتك الحقيقية ويرد على المحادثات." },
  paymob: { en: "Paymob", ar: "باي موب", dEn: "Card payments for your Raqimo subscription.", dAr: "الدفع بالبطاقة لاشتراك رقيمو." },
  eta: { en: "ETA e-invoicing", ar: "الفاتورة الإلكترونية (ETA)", dEn: "Submit invoices to the Egyptian Tax Authority.", dAr: "إرسال الفواتير إلى مصلحة الضرائب المصرية." },
  email: { en: "Email delivery", ar: "إرسال البريد", dEn: "Invoices, receipts and reminders by email.", dAr: "الفواتير والإيصالات والتذكيرات بالبريد." },
  push: { en: "Mobile push", ar: "إشعارات الجوال", dEn: "Push notifications to the Raqimo mobile app.", dAr: "إشعارات تطبيق رقيمو على الجوال." },
};

/** These have their own sections above the list. */
const OWN_SECTION = new Set(["claude", "chatgpt", "cursor", "vscode", "shopify", "google_sheets"]);
const SERVICE_ICON: Record<string, React.ReactNode> = {
  ai_agent: <Sparkles className="size-5" />, paymob: <CreditCard className="size-5" />, eta: <Landmark className="size-5" />, email: <Mail className="size-5" />, push: <Smartphone className="size-5" />,
};

/**
 * Cards with nothing for the business to set up on a Raqimo page, so no
 * "Set up" button that would land somewhere unrelated (F-09):
 * - ETA: the backend can build the ITIDA document but has no signing
 *   certificate or tenant set-up endpoint yet, so it is "Coming soon".
 * - Email and push are run by Raqimo itself, not by each business.
 */
const NO_SETUP: Record<string, { soon?: boolean; en: string; ar: string }> = {
  eta: { soon: true, en: "Submitting invoices to the Egyptian Tax Authority is coming to Raqimo. Nothing to set up yet.", ar: "إرسال الفواتير إلى مصلحة الضرائب قادم إلى رقيمو قريبًا. لا يوجد ما تُعدّه الآن." },
  email: { en: "Run by Raqimo for every business — nothing to set up.", ar: "يديره رقيمو لكل الأنشطة — لا يوجد ما تُعدّه." },
  push: { en: "Run by Raqimo for every business — nothing to set up.", ar: "يديره رقيمو لكل الأنشطة — لا يوجد ما تُعدّه." },
};

const stateBadge = (s: IntegrationState, t: T) =>
  s === "connected" ? <Badge tone="green">{t("Connected", "متصل")}</Badge>
  : s === "test_mode" ? <Badge tone="cyan">{t("Test mode", "وضع الاختبار")}</Badge>
  : s === "attention" ? <Badge tone="amber">{t("Needs attention", "يحتاج مراجعة")}</Badge>
  : <Badge tone="grey">{t("Not connected", "غير متصل")}</Badge>;

function copy(text: string, done: () => void) { void navigator.clipboard?.writeText(text).then(done); }

export const IntegrationsPage: React.FC<{ subView: SubView }> = ({ subView }) => {
  const { setActiveSection } = useWorkspace();
  const { t, role } = useCrm();
  const isAdmin = role === "owner" || role === "admin";
  const tabs = [
    { id: "conn-integrations", key: "catalog", en: "Integrations", ar: "التكاملات", icon: Plug, dev: false },
    { id: "conn-sync", key: "sync", en: "Sync rules", ar: "قواعد المزامنة", icon: RefreshCw, dev: false },
    // Developer area: technical tools for whoever wires Raqimo to Meta/Paymob or the API.
    { id: "conn-webhooks", key: "webhooks", en: "Webhooks", ar: "الويب هوك", icon: Webhook, dev: true },
    { id: "conn-rest", key: "rest", en: "REST API tester", ar: "اختبار REST", icon: Terminal, dev: true },
  ] as const;
  const current = tabs.find((x) => x.key === subView)!;
  const Icon = current.icon;
  const tabButton = (tab: (typeof tabs)[number]) => {
    const TabIcon = tab.icon;
    const on = subView === tab.key;
    return (
      <button key={tab.id} role="tab" aria-selected={on} onClick={() => setActiveSection(tab.id)} className={`rqx-chip ${on ? "is-on" : ""}`}>
        <TabIcon className="w-3.5 h-3.5" /><span>{t(tab.en, tab.ar)}</span>
      </button>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        icon={<Icon className="w-5 h-5" />}
        breadcrumb={t("Connections & Integrations", "التكاملات والربط")}
        title={t(current.en, current.ar)}
        subtitle={t("Live status from your Raqimo account — nothing on these pages is sample data.", "حالة حية من حسابك في رقيمو — لا توجد بيانات تجريبية في هذه الصفحات.")}
      />
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={t("Connections", "التكاملات والربط")}>
        {tabs.filter((tab) => !tab.dev).map(tabButton)}
        {isAdmin && (
          <>
            <span className="mx-1 hidden h-6 w-px bg-white/10 sm:block" aria-hidden="true" />
            <span className="flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-white/50">
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />{t("Developer", "للمطورين")}
            </span>
            {tabs.filter((tab) => tab.dev).map(tabButton)}
          </>
        )}
      </div>
      {current.dev && (role === null ? <Loading /> : !isAdmin ? (
        <div className={`${card} flex items-start gap-3`}>
          <Lock className="w-5 h-5 shrink-0 mt-0.5 text-white/50" aria-hidden="true" />
          <p className="text-sm text-white/70">{t("Developer tools are only for the business owner or an admin.", "أدوات المطورين متاحة لمالك النشاط أو المسؤول فقط.")}</p>
        </div>
      ) : (
        <>
          <div className={`${card} flex items-start gap-3 border-cyan-500/20`}>
            <Code2 className="w-5 h-5 shrink-0 mt-0.5 text-cyan-400" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-white">{t("Developer area", "منطقة المطورين")}</p>
              <p className="text-xs text-white/60">{t("Technical tools for whoever sets up Raqimo's connections or builds on its API. You don't need them to run your business.", "أدوات تقنية لمن يُعدّ ربط رقيمو أو يبني على واجهته البرمجية. لا تحتاجها لإدارة نشاطك.")}</p>
            </div>
          </div>
          {subView === "webhooks" && <Webhooks />}
          {subView === "rest" && <RestTester />}
        </>
      ))}
      {subView === "catalog" && <div className="space-y-10"><ConnectApps /><AiAccountsSection /><StoresSection /><Catalog /></div>}
      {subView === "sync" && <SyncRules />}
    </div>
  );
};

// ── Catalog ──────────────────────────────────────────────────────────────────
const Catalog: React.FC = () => {
  const { t, isAr } = useCrm();
  const { setActiveSection } = useWorkspace();
  const { data, loading, error, reload } = useLoad(() => integrationsApi.overview(), []);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} />;
  const items = (data?.items ?? []).filter((it) => !OWN_SECTION.has(it.id));
  return (
    <section className="space-y-4" aria-label={t("Channels and services", "القنوات والخدمات")}>
    <SectionTitle title={t("Channels and services", "القنوات والخدمات")} hint={t("Where customers reach you, and what Raqimo runs for you.", "حيث يصل إليك عملاؤك، وما يديره رقيمو لك.")} />
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((it: IntegrationItem) => {
        const n = NAMES[it.id] ?? { en: it.id, ar: it.id, dEn: "", dAr: "" };
        const noSetup = NO_SETUP[it.id];
        const soon = !!noSetup?.soon && it.state !== "connected";
        return (
          <div key={it.id} className={`${card} flex flex-col justify-between gap-3`}>
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                {it.id in BRAND ? <span className={LOGO_TILE}><ChannelIcon brand={it.id as Brand} size={24} /></span> : isBrand(it.id) ? <BrandTile id={it.id} /> : <span className={LOGO_TILE}>{SERVICE_ICON[it.id] ?? <Plug className="size-5" />}</span>}
                {soon ? <Badge tone="grey">{t("Coming soon", "قريبًا")}</Badge> : stateBadge(it.state, t)}
              </div>
              <h3 className="text-sm font-bold text-white">{isAr ? n.ar : n.en}</h3>
              <p className="text-xs text-white/60">{isAr ? n.dAr : n.dEn}</p>
              {it.detail && <p className="text-[11px] text-white/50 truncate" dir="auto">{it.detail}</p>}
            </div>
            {noSetup ? (
              <p className="text-[11px] text-white/55">{isAr ? noSetup.ar : noSetup.en}</p>
            ) : (
              <button onClick={() => setActiveSection(it.section as NavSectionId)} className={btnGhost}>
                {it.state === "not_connected" ? t("Set up", "إعداد") : t("Manage", "إدارة")}
              </button>
            )}
          </div>
        );
      })}
    </div>
    </section>
  );
};

// ── Webhooks ─────────────────────────────────────────────────────────────────
const EVENT_LABEL: Record<string, { en: string; ar: string }> = {
  "meta.message": { en: "Message received", ar: "رسالة واردة" },
  "meta.leadgen": { en: "Lead form submitted", ar: "نموذج عميل محتمل" },
  "meta.status_failed": { en: "Message failed", ar: "فشل إرسال رسالة" },
  "paymob.transaction": { en: "Payment callback", ar: "إشعار دفع" },
};

const Webhooks: React.FC = () => {
  const { t, isAr, role, fail, pushToast } = useCrm();
  const isAdmin = role === "owner" || role === "admin";
  const log = useLoad(() => integrationsApi.webhooks(), []);
  const health = useLoad(() => integrationsApi.webhookHealth(), [], isAdmin);
  const [fixing, setFixing] = useState(false);

  // New deliveries show up without a manual refresh.
  useEffect(() => { const id = window.setInterval(() => void log.reload(), 15000); return () => window.clearInterval(id); }, [log.reload]);

  const resubscribe = async () => {
    setFixing(true);
    try { health.setData(await integrationsApi.resubscribe()); pushToast(t("Pages re-subscribed.", "تم إعادة اشتراك الصفحات.")); }
    catch (e) { fail(e); } finally { setFixing(false); }
  };

  if (log.loading && !log.data) return <Loading />;
  if (log.error) return <ErrorBox message={log.error} onRetry={log.reload} retryLabel={t("Retry", "إعادة المحاولة")} />;
  const meta = log.data?.endpoints.find((e) => e.id === "meta");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {log.data?.endpoints.map((ep) => (
          <div key={ep.id} className={`${card} space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">{ep.id === "meta" ? "Meta (Messenger · Instagram · WhatsApp)" : "Paymob"}</h4>
              {ep.configured ? <Badge tone="green">{t("Verified", "موثّق")}</Badge> : <Badge tone="amber">{t("Not set up", "غير مُعد")}</Badge>}
            </div>
            {ep.url && (
              <div className="flex items-center gap-2">
                <code className="text-[11px] font-mono text-cyan-400 truncate flex-1" dir="ltr">{ep.url}</code>
                <button className={btnGhost} aria-label={t("Copy URL", "نسخ الرابط")} onClick={() => copy(ep.url!, () => pushToast(t("Copied", "تم النسخ")))}><Copy className="w-3.5 h-3.5" /></button>
              </div>
            )}
            <p className="text-[11px] text-white/50 flex items-center gap-1.5">
              <Clock className="w-3 h-3" />
              {ep.lastEventAt ? `${t("Last delivery", "آخر استلام")}: ${fmtDate(ep.lastEventAt, isAr)} ${fmtTime(ep.lastEventAt, isAr)}` : t("No deliveries received yet", "لم يصل أي حدث بعد")}
            </p>
          </div>
        ))}
      </div>

      {isAdmin && <MetaHealth health={health.data} loading={health.loading} error={health.error} fixing={fixing} onFix={resubscribe} onRetry={health.reload} webhookUrl={meta?.url ?? null} />}

      <div className={`${card} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-white">{t("Delivery log", "سجل الاستلام")}</h4>
          <button className={btnGhost} onClick={() => void log.reload()}><RefreshCw className={`w-3.5 h-3.5 ${log.loading || log.refreshing ? "animate-spin" : ""}`} />{t("Refresh", "تحديث")}</button>
        </div>
        {!log.data?.events.length ? (
          <Empty icon={<Webhook className="w-5 h-5" />} title={t("No webhook deliveries yet", "لا توجد أحداث بعد")}
            hint={t("Each message, lead or payment Meta or Paymob sends to Raqimo appears here within seconds.", "كل رسالة أو عميل محتمل أو دفعة ترسلها Meta أو Paymob تظهر هنا خلال ثوانٍ.")} />
        ) : (
          <ul className="space-y-2">
            {log.data.events.map((ev) => {
              const l = EVENT_LABEL[ev.kind];
              const bad = ev.kind === "meta.status_failed" || ev.data?.status === "failed";
              return (
                <li key={ev.id} className={`${tile} flex flex-wrap items-center justify-between gap-2 text-xs`}>
                  <div className="min-w-0">
                    <span className="font-bold text-white">{l ? (isAr ? l.ar : l.en) : ev.kind}</span>
                    <span className="text-white/50 ms-2" dir="auto">{[ev.data?.channel, ev.data?.platform, ev.data?.plan].filter(Boolean).join(" · ")}</span>
                    {ev.data?.error && <p className="text-[11px] text-rose-400 truncate max-w-xl" dir="auto">{String(ev.data.error)}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {bad ? <Badge tone="rose">{t("Failed", "فشل")}</Badge> : <Badge tone="green"><CheckCircle2 className="w-3 h-3 inline" /> 200</Badge>}
                    <span className="text-[11px] text-white/50">{fmtDate(ev.created_at, isAr)} {fmtTime(ev.created_at, isAr)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

const MetaHealth: React.FC<{ health: WebhookHealth | null; loading: boolean; error: string | null; fixing: boolean; onFix: () => void; onRetry: () => void; webhookUrl: string | null }> = ({ health, loading, error, fixing, onFix, onRetry, webhookUrl }) => {
  const { t } = useCrm();
  const anyMissing = health?.pages.some((p) => p.missing.length > 0);
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-cyan-400" />{t("Meta Page subscriptions", "اشتراكات صفحات Meta")}</h4>
        {health?.pages.length ? <button className={anyMissing ? btnPrimary : btnGhost} disabled={fixing} onClick={onFix}><RefreshCw className={`w-3.5 h-3.5 ${fixing ? "animate-spin" : ""}`} />{t("Re-subscribe pages", "إعادة اشتراك الصفحات")}</button> : null}
      </div>
      {loading && !health ? <Loading /> : error ? <ErrorBox message={error} onRetry={onRetry} retryLabel={t("Retry", "إعادة المحاولة")} /> : !health?.pages.length ? (
        <p className="text-xs text-white/60">{t("No Facebook Page or Instagram account is connected yet.", "لا توجد صفحة فيسبوك أو حساب إنستغرام متصل بعد.")}</p>
      ) : (
        <ul className="space-y-2">
          {health.pages.map((p) => (
            <li key={p.pageId} className={`${tile} space-y-1.5 text-xs`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white" dir="auto">{p.channels.join(" · ")}</span>
                {p.error ? <Badge tone="rose">{t("Check failed", "تعذر الفحص")}</Badge> : p.missing.length ? <Badge tone="amber">{t("Missing fields", "حقول ناقصة")}</Badge> : <Badge tone="green">{t("Subscribed", "مشترك")}</Badge>}
              </div>
              <div className="flex flex-wrap gap-1">
                {health.required.map((f) => (
                  <span key={f} className={`px-2 py-0.5 rounded text-[10px] font-mono ${p.fields.includes(f) ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300"}`}>{f}</span>
                ))}
              </div>
              {p.error && <p className="text-[11px] text-rose-400" dir="auto">{p.error}</p>}
            </li>
          ))}
        </ul>
      )}
      <div className="text-[11px] text-white/55 space-y-1 border-t border-white/5 pt-3">
        <p className="font-bold text-white/70 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5 text-amber-400" />{t("Messages still not arriving?", "الرسائل لا تصل بعد؟")}</p>
        <p>{t("Meta delivers only when the app's Webhooks product is set up too. In the Meta app → Webhooks, for both the Page and the Instagram objects, set the callback URL below with the verify token configured on the server (META_VERIFY_TOKEN), then subscribe: messages, messaging_postbacks (and leadgen for the Page).",
          "لا ترسل Meta الأحداث إلا إذا كان قسم Webhooks في تطبيق Meta مُعدًا أيضًا. في تطبيق Meta ← Webhooks، لكائن الصفحة وكائن إنستغرام، ضع رابط الاستدعاء أدناه مع رمز التحقق المضبوط على الخادم (META_VERIFY_TOKEN)، ثم اشترك في: messages و messaging_postbacks (و leadgen للصفحة).")}</p>
        {webhookUrl && <code className="block font-mono text-cyan-400" dir="ltr">{webhookUrl}</code>}
        <p>{t("While the Meta app is unpublished, only people with a role on the app (admins, developers, testers) can trigger webhooks.", "طالما تطبيق Meta غير منشور، لا تصل الأحداث إلا من أصحاب الأدوار في التطبيق (المسؤولين والمطورين والمختبرين).")}</p>
      </div>
    </div>
  );
};

// ── REST API tester ──────────────────────────────────────────────────────────
const PRESETS = ["/health", "/me", "/integrations/overview", "/social/status", "/social/conversations?limit=5", "/customers?limit=5", "/invoices?limit=5", "/products?limit=5"];

const RestTester: React.FC = () => {
  const { t, pushToast } = useCrm();
  const [path, setPath] = useState(PRESETS[2]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ status: number; ms: number; body: unknown } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const base = useMemo(() => (import.meta.env.VITE_API_URL as string | undefined) || "https://api.raqmio.com/api/v1", []);
  const curl = `curl -H "Authorization: Bearer <YOUR_TOKEN>" -H "X-Business-Id: <BUSINESS_ID>" "${base}${path}"`;

  const send = async () => {
    setBusy(true); setErr(null);
    try { setRes(await rawApiGet(path.trim())); } catch (e) { setRes(null); setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-3`}>
        <Field label={t("GET request (read-only, signed in as you)", "طلب GET (قراءة فقط، باسم حسابك)")}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <span className="px-3 py-2 rounded-xl bg-cyan-500/15 text-cyan-400 text-xs font-bold font-mono">GET</span>
            <input className={`${input} font-mono`} dir="ltr" value={path} onChange={(e) => setPath(e.target.value)} aria-label={t("API path", "مسار الواجهة")} />
            <button type="submit" className={btnPrimary} disabled={busy}><Play className="w-3.5 h-3.5" />{t("Send", "إرسال")}</button>
          </form>
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => <button key={p} onClick={() => setPath(p)} className={`px-2 py-1 rounded-lg text-[11px] font-mono cursor-pointer ${p === path ? "bg-cyan-500/15 text-cyan-400" : "bg-white/5 text-white/60 hover:text-white"}`}>{p}</button>)}
        </div>
        <div className="flex items-center gap-2">
          <code className="text-[11px] font-mono text-white/50 truncate flex-1" dir="ltr">{curl}</code>
          <button className={btnGhost} aria-label={t("Copy curl", "نسخ curl")} onClick={() => copy(curl, () => pushToast(t("Copied", "تم النسخ")))}><Copy className="w-3.5 h-3.5" /></button>
        </div>
      </div>
      {err && <ErrorBox message={err} />}
      {res && (
        <div className={`${card} space-y-2`}>
          <div className="flex items-center gap-2 text-xs">
            <Badge tone={res.status < 300 ? "green" : res.status < 500 ? "amber" : "rose"}>HTTP {res.status}</Badge>
            <span className="text-white/50">{res.ms} ms</span>
          </div>
          <pre className={`${tile} text-[11px] font-mono text-emerald-400 overflow-auto max-h-[28rem]`} dir="ltr">{typeof res.body === "string" ? res.body : JSON.stringify(res.body, null, 2)}</pre>
        </div>
      )}
    </div>
  );
};

// ── Sync rules ───────────────────────────────────────────────────────────────
const SyncRules: React.FC = () => {
  const { t, role, fail, pushToast } = useCrm();
  const { setActiveSection } = useWorkspace();
  const isAdmin = role === "owner" || role === "admin";
  const status = useLoad(() => socialApi.status(), []);
  const rules = useLoad(() => integrationsApi.rules(), []);
  const members = useLoad(() => crmApi.members(), []);
  const [syncing, setSyncing] = useState<string | null>(null);

  const importNow = async (id: string) => {
    setSyncing(id);
    try { const r = await socialApi.syncChannel(id); pushToast(t(`Imported ${r.conversations} chats, ${r.messages} new messages.`, `تم استيراد ${r.conversations} محادثة و ${r.messages} رسالة جديدة.`)); }
    catch (e) { fail(e); } finally { setSyncing(null); }
  };

  if ((status.loading && !status.data) || (rules.loading && !rules.data)) return <Loading />;
  if (status.error) return <ErrorBox message={status.error} onRetry={status.reload} retryLabel={t("Retry", "إعادة المحاولة")} />;
  const channels = status.data?.channels ?? [];
  const def = rules.data?.find((r) => r.channel_id === null) ?? null;

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-3`}>
        <h4 className="text-sm font-bold text-white">{t("Channel sync", "مزامنة القنوات")}</h4>
        <p className="text-xs text-white/60">{t("New messages arrive live through webhooks. Import pulls the latest 25 chats from Meta — use it after connecting or if something was missed.", "الرسائل الجديدة تصل مباشرة عبر الويب هوك. الاستيراد يجلب آخر 25 محادثة من Meta — استخدمه بعد الربط أو إذا فات شيء.")}</p>
        {!channels.length ? (
          <Empty title={t("No channels connected", "لا توجد قنوات متصلة")} action={<button className={btnPrimary} onClick={() => setActiveSection("social-channels")}>{t("Connect in Channels & AI", "اربط من القنوات والذكاء")}</button>} />
        ) : (
          <ul className="space-y-2">
            {channels.map((c) => (
              <li key={c.id} className={`${tile} flex flex-wrap items-center justify-between gap-2 text-xs`}>
                <div className="min-w-0">
                  <span className="font-bold text-white" dir="auto">{c.name}</span>
                  <span className="text-white/50 ms-2">{c.platform}</span>
                  <span className="ms-2">{c.status === "active" ? <Badge tone="green">{t("Live", "مباشر")}</Badge> : <Badge tone="amber">{c.status}</Badge>}</span>
                </div>
                {c.platform !== "whatsapp" && isAdmin && (
                  <button className={btnGhost} disabled={syncing === c.id} onClick={() => void importNow(c.id)}>
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing === c.id ? "animate-spin" : ""}`} />{t("Import chats", "استيراد المحادثات")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <RuleEditor rule={def} members={members.data ?? []} canEdit={isAdmin} onSaved={(r) => { rules.setData([...(rules.data ?? []).filter((x) => x.id !== r.id), r]); pushToast(t("Rule saved.", "تم حفظ القاعدة.")); }} onError={fail} />
    </div>
  );
};

const RuleEditor: React.FC<{ rule: AssignmentRule | null; members: Member[]; canEdit: boolean; onSaved: (r: AssignmentRule) => void; onError: (e: unknown) => void }> = ({ rule, members, canEdit, onSaved, onError }) => {
  const { t } = useCrm();
  const eligible = members.filter((m) => ["owner", "admin", "sales"].includes(m.role));
  const [form, setForm] = useState<RuleInput>(() => ({
    channelId: null, enabled: rule?.enabled ?? true, strategy: rule?.strategy ?? "round_robin", memberIds: rule?.member_ids ?? [],
    preferCustomerOwner: rule?.prefer_customer_owner ?? true, skipOnLeave: rule?.skip_on_leave ?? true, slaMinutes: rule?.sla_minutes ?? null,
  }));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof RuleInput>(k: K, v: RuleInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const toggleMember = (id: string) => set("memberIds", form.memberIds.includes(id) ? form.memberIds.filter((x) => x !== id) : [...form.memberIds, id]);

  const save = async () => {
    setSaving(true);
    try { onSaved(await integrationsApi.saveRule(form)); } catch (e) { onError(e); } finally { setSaving(false); }
  };

  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-white">{t("New chat assignment & reply time (all channels)", "توزيع المحادثات الجديدة ووقت الرد (كل القنوات)")}</h4>
        <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer">
          <input type="checkbox" checked={form.enabled} disabled={!canEdit} onChange={(e) => set("enabled", e.target.checked)} />{t("Active", "مفعّلة")}
        </label>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label={t("How to assign", "طريقة التوزيع")}>
          <SelectField className={input} value={form.strategy} disabled={!canEdit} onChange={(e) => set("strategy", e.target.value as RuleInput["strategy"])}>
            <option value="round_robin">{t("Round robin (take turns)", "بالتناوب")}</option>
            <option value="least_busy">{t("Least busy first", "الأقل انشغالًا أولًا")}</option>
            <option value="fixed">{t("Always the first person", "دائمًا أول شخص")}</option>
          </SelectField>
        </Field>
        <Field label={t("Alert if no reply within (minutes)", "تنبيه إذا لم يتم الرد خلال (دقيقة)")} hint={t("Empty = no reply-time alert. 5–1440.", "فارغ = بدون تنبيه. من 5 إلى 1440.")}>
          <input className={input} type="number" min={5} max={1440} disabled={!canEdit} value={form.slaMinutes ?? ""} onChange={(e) => set("slaMinutes", e.target.value ? Number(e.target.value) : null)} />
        </Field>
      </div>
      <Field label={t("Team members who receive chats", "أعضاء الفريق الذين يستلمون المحادثات")}>
        <div className="flex flex-wrap gap-1.5">
          {eligible.length ? eligible.map((m) => (
            <button key={m.userId} type="button" disabled={!canEdit} onClick={() => toggleMember(m.userId)}
              className={`rqx-chip ${form.memberIds.includes(m.userId) ? "is-on" : ""}`} dir="auto">
              {m.name || m.email || m.userId.slice(0, 8)}
            </button>
          )) : <span className="text-xs text-white/50">{t("Invite owners, admins or sales people in Team first.", "ادعُ مالكين أو مسؤولين أو مبيعات من صفحة الفريق أولًا.")}</span>}
        </div>
      </Field>
      <div className="flex flex-wrap gap-4 text-xs text-white/70">
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" disabled={!canEdit} checked={form.preferCustomerOwner} onChange={(e) => set("preferCustomerOwner", e.target.checked)} />{t("Send returning customers to their owner", "أرسل العملاء العائدين لمسؤولهم")}</label>
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" disabled={!canEdit} checked={form.skipOnLeave} onChange={(e) => set("skipOnLeave", e.target.checked)} />{t("Skip people on leave", "تخطَّ من في إجازة")}</label>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <button className={btnPrimary} disabled={saving || !form.memberIds.length} onClick={() => void save()}><Save className="w-3.5 h-3.5" />{t("Save rule", "حفظ القاعدة")}</button>
        </div>
      )}
    </div>
  );
};
