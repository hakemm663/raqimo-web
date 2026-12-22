import React, { useState } from "react";
import { useApp } from "../../context/AppContext";
import { Bell, AlertCircle, Eye, DollarSign, Calendar, CheckCheck, BellRing, Sparkles, Loader2, ChevronRight, BadgePercent, Rocket } from "lucide-react";
import { InboxNotification } from "../../types";
import { useNotificationTarget, timeAgo } from "../notifications/useNotificationTarget";
import { useOptionalWorkspace } from "../../os/context/WorkspaceContext";
import { AgentFeed } from "../../os/overview/AgentFeed";
import { DiscountDecision, usePendingDiscounts } from "../../os/ai/DiscountApprovals";
import { onboardingDealId, StartOnboardingButton } from "../../features/lifecycle/onboarding";

type Filter = "all" | "unread" | "payments" | "views" | "overdue";

const ICONS: Record<string, React.ReactNode> = {
  payment_received: <DollarSign className="w-5 h-5 text-emerald-400" aria-hidden="true" />,
  invoice_viewed: <Eye className="w-5 h-5 text-cyan-400" aria-hidden="true" />,
  overdue_alert: <AlertCircle className="w-5 h-5 text-amber-400" aria-hidden="true" />,
  overdue_digest: <AlertCircle className="w-5 h-5 text-amber-400" aria-hidden="true" />,
  installment_due: <Calendar className="w-5 h-5 text-sky-400" aria-hidden="true" />,
  subscription_activated: <Sparkles className="w-5 h-5 text-emerald-400" aria-hidden="true" />,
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
  const [push, setPush] = useState<"idle" | "asking" | "on" | "off">(
    typeof Notification === "undefined" ? "off" : Notification.permission === "granted" ? "on" : Notification.permission === "denied" ? "off" : "idle",
  );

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
    setPush(r.success ? "on" : "off");
  };

  const ws = useOptionalWorkspace();
  const manager = !!ws && (ws.serverRole === "owner" || ws.serverRole === "admin");
  const isDiscount = (n: InboxNotification) => n.data?.kind === "discount_approval" && typeof n.data?.toolCallId === "string";
  const hasDiscount = manager && notifications.some(isDiscount);
  const pendingDiscounts = usePendingDiscounts(hasDiscount);
  const pendingIds = Array.isArray(pendingDiscounts.data) ? new Set(pendingDiscounts.data.map((d) => d.id)) : null;
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return (
    <div className="space-y-5 max-w-3xl pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">{isAr ? "الإشعارات" : "Notifications"}</h2>
          <p className="text-[11px] text-white/60">
            {isAr ? "متى فتح عميلك فاتورة، ومتى سُجّلت دفعة، وما الذي تأخر." : "When a customer opens an invoice, when a payment is recorded, and what's overdue."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {push === "idle" || push === "asking" ? (
            <button onClick={turnOnPush} disabled={push === "asking"}
              className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 disabled:opacity-50">
              {push === "asking" ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <BellRing className="w-3.5 h-3.5" aria-hidden="true" />}
              {isAr ? "تنبيهات المتصفح" : "Browser alerts"}
            </button>
          ) : null}
          {unreadNotificationsCount > 0 && (
            <button onClick={markAllNotificationsAsRead}
              className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-xs font-bold">
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> {isAr ? "تحديد الكل كمقروء" : "Mark all read"}
            </button>
          )}
        </div>
      </div>

      {ws && (ws.serverRole === "owner" || ws.serverRole === "admin") && (
        <AgentFeed t={(en, ar) => (isAr ? ar : en)} isAr={isAr} go={ws.setActiveSection} />
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={isAr ? "تصفية" : "Filter"}>
        {chips.map((c) => (
          <button key={c.key} role="tab" aria-selected={filter === c.key} onClick={() => setFilter(c.key)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${filter === c.key ? "bg-emerald-500 text-black border-emerald-500" : "bg-white/5 text-white/60 border-white/10 hover:text-white"}`}>
            {isAr ? c.ar : c.en}
          </button>
        ))}
      </div>

      {!notificationsLoaded ? (
        <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-2xl bg-white/5 animate-pulse" />)}</div>
      ) : list.length === 0 ? (
        <div className="p-10 rounded-3xl bg-[#0F0F0F] border border-white/5 text-center space-y-2">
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
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${n.read_at ? "bg-[#0B0B0B] border-white/5" : "bg-[#101010] border-cyan-500/25"}`}>
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 flex items-center justify-center shrink-0"><Rocket className="w-5 h-5 text-cyan-400" aria-hidden="true" /></div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs truncate ${n.read_at ? "text-white/70 font-semibold" : "text-white font-bold"}`} dir="auto">{isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar}</p>
                    <span className="text-[10px] text-white/60 shrink-0">{timeAgo(n.created_at, isAr)}</span>
                  </div>
                  <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed" dir="auto">{isAr ? n.body_ar || n.body_en : n.body_en || n.body_ar}</p>
                </div>
                <StartOnboardingButton dealId={onboardingDealId(n.data)!} t={t} />
              </div>
            </li>
          ) : manager && isDiscount(n) ? (
            <li key={n.id} data-testid="discount-notification"
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${n.read_at ? "bg-[#0B0B0B] border-white/5" : "bg-[#101010] border-amber-500/25"}`}>
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center shrink-0"><BadgePercent className="w-5 h-5 text-amber-400" aria-hidden="true" /></div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs truncate ${n.read_at ? "text-white/70 font-semibold" : "text-white font-bold"}`}>{isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar}</p>
                    <span className="text-[10px] text-white/60 shrink-0">{timeAgo(n.created_at, isAr)}</span>
                  </div>
                  <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed" dir="auto">{isAr ? n.body_ar || n.body_en : n.body_en || n.body_ar}</p>
                </div>
                <DiscountDecision toolCallId={String(n.data!.toolCallId)} t={t}
                  pending={pendingDiscounts.data === "missing" ? true : pendingIds ? pendingIds.has(String(n.data!.toolCallId)) : null} />
              </div>
            </li>
          ) : (
            <li key={n.id}>
              <button onClick={() => openTarget(n)}
                className={`w-full text-start p-4 rounded-2xl border flex items-start gap-3.5 transition-colors ${n.read_at ? "bg-[#0B0B0B] border-white/5 hover:border-white/10" : "bg-[#101010] border-emerald-500/20 hover:border-emerald-500/40"}`}>
                <div className="w-10 h-10 rounded-2xl bg-white/5 flex items-center justify-center shrink-0">{ICONS[n.type] ?? <Bell className="w-5 h-5 text-white/60" aria-hidden="true" />}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs truncate ${n.read_at ? "text-white/70 font-semibold" : "text-white font-bold"}`}>{isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar}</p>
                    <span className="text-[10px] text-white/60 shrink-0">{timeAgo(n.created_at, isAr)}</span>
                  </div>
                  <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed">{isAr ? n.body_ar || n.body_en : n.body_en || n.body_ar}</p>
                </div>
                {!n.read_at && <span className="mt-1.5 w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-label={isAr ? "غير مقروء" : "Unread"} />}
                <ChevronRight className="w-4 h-4 text-white/60 shrink-0 mt-3 rtl:rotate-180" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
