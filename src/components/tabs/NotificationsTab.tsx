import React, { useEffect, useState } from "react";
import { PageHeader } from "../v2/ui";
import { tidyText } from "../../utils/tidyText";
import { useApp } from "../../context/AppContext";
import { Bell, AlertCircle, Eye, DollarSign, Calendar, CheckCheck, BellRing, Sparkles, Loader2, ChevronRight, BadgePercent, Rocket, Send } from "lucide-react";
import { InboxNotification } from "../../types";
import { useNotificationTarget, timeAgo } from "../notifications/useNotificationTarget";
import { useOptionalWorkspace } from "../../os/context/WorkspaceContext";
import { AgentFeed } from "../../os/overview/AgentFeed";
import { DiscountDecision, usePendingDiscounts } from "../../os/ai/DiscountApprovals";
import { raqimoApi } from "../../lib/api";
import { onboardingDealId, StartOnboardingButton } from "../../features/lifecycle/onboarding";

type Filter = "all" | "unread" | "payments" | "views" | "overdue";

type PushState = "idle" | "asking" | "on" | "blocked" | "failed" | "unsupported";
const PUSH_HELP: Partial<Record<PushState, { en: string; ar: string }>> = {
  blocked: {
    en: "This browser blocks Raqimo's notifications. Click the icon next to the address, allow notifications, then reload the page.",
    ar: "هذا المتصفح يمنع إشعارات رقيمو. اضغط على الأيقونة بجانب العنوان، واسمح بالإشعارات، ثم أعد تحميل الصفحة.",
  },
  failed: {
    en: "Notifications are allowed, but this browser could not be connected. You will still see everything here while Raqimo is open.",
    ar: "الإشعارات مسموحة، لكن تعذّر ربط هذا المتصفح. ستظل ترى كل شيء هنا ما دام رقيمو مفتوحًا.",
  },
  unsupported: {
    en: "This browser cannot show notifications here. On iPhone: tap Share, then Add to Home Screen, and open Raqimo from there.",
    ar: "هذا المتصفح لا يعرض الإشعارات هنا. على الآيفون: اضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية، وافتح رقيمو من هناك.",
  },
};
const PLATFORM: Record<string, { en: string; ar: string }> = {
  android: { en: "Android phone", ar: "هاتف أندرويد" }, ios: { en: "iPhone", ar: "آيفون" }, web: { en: "browser", ar: "متصفح" },
};

/** What the server says about each device, in one plain line. "Sent" is what we know; "shown" only the person can see. */
export function testResult(r: { configured: boolean; devices: Array<{ platform: string; result: string }> }, isAr: boolean): { ok: boolean; text: string } {
  if (!r.configured) return { ok: false, text: isAr ? "الإشعارات غير مفعّلة على الخادم." : "Push is not set up on the server." };
  if (!r.devices.length) return { ok: false, text: isAr ? "لا يوجد جهاز مرتبط. افتح التطبيق على هاتفك واسمح بالإشعارات." : "No device is connected. Open the app on your phone and allow notifications." };
  const names = (result: string) => r.devices.filter((d) => d.result === result).map((d) => PLATFORM[d.platform]?.[isAr ? "ar" : "en"] ?? d.platform).join(isAr ? "، " : ", ");
  const sent = names("sent"), removed = names("removed"), failed = names("failed");
  return {
    ok: !!sent && !failed,
    text: [
      sent && (isAr ? `أُرسلت إلى: ${sent}. إن لم تظهر، راجع إعدادات الإشعارات على الجهاز.` : `Sent to: ${sent}. If it does not show, check the notification settings of that device.`),
      failed && (isAr ? `فشلت على: ${failed}.` : `Failed on: ${failed}.`),
      removed && (isAr ? `أجهزة قديمة أُزيلت: ${removed}.` : `Old devices removed: ${removed}.`),
    ].filter(Boolean).join(" "),
  };
}

const ICONS: Record<string, React.ReactNode> = {
  payment_received: <DollarSign className="w-5 h-5 text-cyan-400" aria-hidden="true" />,
  invoice_viewed: <Eye className="w-5 h-5 text-cyan-400" aria-hidden="true" />,
  overdue_alert: <AlertCircle className="w-5 h-5 text-amber-400" aria-hidden="true" />,
  overdue_digest: <AlertCircle className="w-5 h-5 text-amber-400" aria-hidden="true" />,
  installment_due: <Calendar className="w-5 h-5 text-sky-400" aria-hidden="true" />,
  subscription_activated: <Sparkles className="w-5 h-5 text-cyan-400" aria-hidden="true" />,
};

/**
 * The owner's notification inbox — every row is a real event the backend
 * recorded (a customer opened an invoice, a payment was recorded, an invoice
 * went overdue, …). Live via Realtime; the same items arrive as push on mobile.
 */
export const NotificationsTab: React.FC = () => {
  const { notifications, notificationsLoaded, unreadNotificationsCount, markAllNotificationsAsRead, language, enableWebPush } = useApp();
  const isAr = language === "ar";
  const openTarget = useNotificationTarget();
  const [filter, setFilter] = useState<Filter>("all");
  const [push, setPush] = useState<PushState>(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission === "granted" ? "asking" : Notification.permission === "denied" ? "blocked" : "idle");
  // "Allowed" is not "working": it is on only when this browser is registered with the server.
  useEffect(() => { if (typeof Notification !== "undefined" && Notification.permission === "granted") void turnOnPush(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [test, setTest] = useState<{ busy: boolean; ok?: boolean; text?: string }>({ busy: false });

  const match = (n: InboxNotification) =>
    filter === "unread" ? !n.read_at
    : filter === "payments" ? n.type === "payment_received"
    : filter === "views" ? n.type === "invoice_viewed"
    : filter === "overdue" ? ["overdue_alert", "overdue_digest", "installment_due"].includes(n.type)
    : true;
  const list = notifications.filter(match);

  const chips: { key: Filter; en: string; ar: string }[] = [
    { key: "all", en: "All", ar: "الكل" },
    { key: "unread", en: `Unread${unreadNotificationsCount ? ` (${unreadNotificationsCount})` : ""}`, ar: `غير مقروء${unreadNotificationsCount ? ` (${unreadNotificationsCount})` : ""}` },
    { key: "payments", en: "Payments", ar: "المدفوعات" },
    { key: "views", en: "Invoice opened", ar: "فتح الفاتورة" },
    { key: "overdue", en: "Overdue", ar: "المتأخرات" },
  ];

  const turnOnPush = async () => {
    setPush("asking");
    const r = await enableWebPush();
    setPush(r.success ? "on" : typeof Notification !== "undefined" && Notification.permission === "denied" ? "blocked" : "failed");
  };

  const sendTest = async () => {
    setTest({ busy: true });
    const r = await raqimoApi.sendTestNotification();
    setTest({ busy: false, ...(r.success && r.data ? testResult(r.data, isAr) : { ok: false, text: r.error || t("The test was not sent. Try again.", "لم تُرسل التجربة. حاول مرة أخرى.") }) });
  };

  const ws = useOptionalWorkspace();
  const manager = !!ws && (ws.serverRole === "owner" || ws.serverRole === "admin");
  const isDiscount = (n: InboxNotification) => n.data?.kind === "discount_approval" && typeof n.data?.toolCallId === "string";
  const hasDiscount = manager && notifications.some(isDiscount);
  const pendingDiscounts = usePendingDiscounts(hasDiscount);
  const pendingIds = Array.isArray(pendingDiscounts.data) ? new Set(pendingDiscounts.data.map((d) => d.id)) : null;
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return (
    <div className="space-y-5 pb-12">
      <PageHeader breadcrumb={t("Settings", "الإعدادات")} title={t("Notifications", "الإشعارات")} icon={<Bell />}
        subtitle={t("When a customer opens an invoice, when a payment is recorded, and what's overdue.", "متى فتح عميلك فاتورة، ومتى سُجّلت دفعة، وما الذي تأخر.")}
        actions={<>
          <button onClick={sendTest} disabled={test.busy} className="rqx-chip">
            {test.busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Send className="w-3.5 h-3.5" aria-hidden="true" />}
            {t("Send a test", "أرسل تجربة")}
          </button>
          {push === "idle" || push === "asking" || push === "failed" ? (
            <button onClick={turnOnPush} disabled={push === "asking"}
              className="rqx-chip">
              {push === "asking" ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <BellRing className="w-3.5 h-3.5" aria-hidden="true" />}
              {push === "failed" ? t("Try browser alerts again", "أعد محاولة تنبيهات المتصفح") : t("Browser alerts", "تنبيهات المتصفح")}
            </button>
          ) : null}
          {unreadNotificationsCount > 0 && (
            <button onClick={markAllNotificationsAsRead}
              className="rqx-chip">
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> {isAr ? "تحديد الكل كمقروء" : "Mark all read"}
            </button>
          )}</>} />

      {(PUSH_HELP[push] || test.text) && (
        <div role="status" className="p-4 rounded-2xl border border-white/10 rq-panel space-y-1 text-xs text-white/70 leading-relaxed">
          {PUSH_HELP[push] && <p>{isAr ? PUSH_HELP[push]!.ar : PUSH_HELP[push]!.en}</p>}
          {test.text && <p className={test.ok ? "text-white font-semibold" : "text-amber-400 font-semibold"}>{test.text}</p>}
        </div>
      )}

      {ws && (ws.serverRole === "owner" || ws.serverRole === "admin") && (
        <AgentFeed t={(en, ar) => (isAr ? ar : en)} isAr={isAr} go={ws.setActiveSection} />
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={isAr ? "تصفية" : "Filter"}>
        {chips.map((c) => (
          <button key={c.key} role="tab" aria-selected={filter === c.key} onClick={() => setFilter(c.key)}
            className={`rqx-chip ${filter === c.key ? "is-on" : ""}`}>
            {isAr ? c.ar : c.en}
          </button>
        ))}
      </div>

      {!notificationsLoaded ? (
        <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-2xl bg-white/5 animate-pulse" />)}</div>
      ) : list.length === 0 ? (
        <div className="p-10 rounded-3xl rq-panel border border-white/5 text-center space-y-2">
          <Bell className="w-8 h-8 text-white/60 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-white">{filter === "all" ? (isAr ? "لا توجد إشعارات بعد" : "No notifications yet") : isAr ? "لا شيء هنا" : "Nothing here"}</p>
          {filter === "all" && (
            <p className="text-xs text-white/60 max-w-sm mx-auto">
              {isAr ? "شارك رابط فاتورة مع عميل وسنخبرك هنا عندما يفتحها." : "Share an invoice link with a customer and we'll tell you here when they open it."}
            </p>
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {list.map((n) => manager && onboardingDealId(n.data) ? (
            <li key={n.id} data-testid="onboarding-notification"
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${n.read_at ? "rq-panel border-white/5" : "rq-panel border-cyan-500/25"}`}>
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 flex items-center justify-center shrink-0"><Rocket className="w-5 h-5 text-cyan-400" aria-hidden="true" /></div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs truncate ${n.read_at ? "text-white/70 font-semibold" : "text-white font-bold"}`} dir="auto">{tidyText(isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar, isAr)}</p>
                    <span className="text-[10px] text-white/60 shrink-0">{timeAgo(n.created_at, isAr)}</span>
                  </div>
                  <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed" dir="auto">{tidyText(isAr ? n.body_ar || n.body_en : n.body_en || n.body_ar, isAr)}</p>
                </div>
                <StartOnboardingButton dealId={onboardingDealId(n.data)!} t={t} />
              </div>
            </li>
          ) : manager && isDiscount(n) ? (
            <li key={n.id} data-testid="discount-notification"
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${n.read_at ? "rq-panel border-white/5" : "rq-panel border-amber-500/25"}`}>
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center shrink-0"><BadgePercent className="w-5 h-5 text-amber-400" aria-hidden="true" /></div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs truncate ${n.read_at ? "text-white/70 font-semibold" : "text-white font-bold"}`}>{tidyText(isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar, isAr)}</p>
                    <span className="text-[10px] text-white/60 shrink-0">{timeAgo(n.created_at, isAr)}</span>
                  </div>
                  <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed" dir="auto">{tidyText(isAr ? n.body_ar || n.body_en : n.body_en || n.body_ar, isAr)}</p>
                </div>
                <DiscountDecision toolCallId={String(n.data!.toolCallId)} t={t}
                  pending={pendingDiscounts.data === "missing" ? true : pendingIds ? pendingIds.has(String(n.data!.toolCallId)) : null} />
              </div>
            </li>
          ) : (
            <li key={n.id}>
              <button onClick={() => openTarget(n)}
                className={`w-full text-start p-4 rounded-2xl border flex items-start gap-3.5 transition-colors ${n.read_at ? "rq-panel border-white/5 hover:border-white/10" : "rq-panel border-cyan-500/20 hover:border-cyan-500/40"}`}>
                <div className="w-10 h-10 rounded-2xl bg-white/5 flex items-center justify-center shrink-0">{ICONS[n.type] ?? <Bell className="w-5 h-5 text-white/60" aria-hidden="true" />}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs truncate ${n.read_at ? "text-white/70 font-semibold" : "text-white font-bold"}`}>{tidyText(isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar, isAr)}</p>
                    <span className="text-[10px] text-white/60 shrink-0">{timeAgo(n.created_at, isAr)}</span>
                  </div>
                  <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed">{tidyText(isAr ? n.body_ar || n.body_en : n.body_en || n.body_ar, isAr)}</p>
                </div>
                {!n.read_at && <span className="mt-1.5 w-2 h-2 rounded-full bg-cyan-400 shrink-0" aria-label={isAr ? "غير مقروء" : "Unread"} />}
                <ChevronRight className="w-4 h-4 text-white/60 shrink-0 mt-3 rtl:rotate-180" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
