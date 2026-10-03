import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, BellRing, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { useNotificationTarget, timeAgo } from "./notifications/useNotificationTarget";

/** Header notifications bell + dropdown over the shared inbox in context
 *  (GET /notifications, live via Supabase Realtime). */
export const NotificationBell: React.FC = () => {
  const { language, user, notifications: items, unreadNotificationsCount: unread, markAllNotificationsAsRead, enableWebPush } = useApp();
  const isAr = language === "ar";
  const [open, setOpen] = useState(false);
  const [pushState, setPushState] = useState<"idle" | "asking" | "on" | "unavailable">("idle");
  const ref = useRef<HTMLDivElement>(null);
  const openTarget = useNotificationTarget();

  useEffect(() => {
    if (!user || typeof Notification === "undefined") return;
    setPushState(Notification.permission === "granted" ? "on" : Notification.permission === "denied" ? "unavailable" : "idle");
  }, [user]);

  // Close on outside click / Escape
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, []);

  const turnOnPush = async () => {
    setPushState("asking");
    const res = await enableWebPush();
    setPushState(res.success ? "on" : "unavailable");
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`relative p-2.5 rounded-2xl border transition-all ${open ? "bg-brand/10 border-brand/30 text-brand-teal" : "bg-white/5 border-white/10 text-white/70 hover:text-white"}`}
        aria-label={isAr ? "الإشعارات" : "Notifications"} aria-expanded={open}
      >
        <Bell className="w-4 h-4" />
        {unreadNotificationsCount > 0 && (
          <span className="absolute -top-1 -right-1 rtl:-right-auto rtl:-left-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
            {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-[340px] max-w-[92vw] bg-[#0D0D0D] border border-white/10 rounded-3xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <span className="text-sm font-bold text-white font-mono">{isAr ? "الإشعارات" : "Notifications"}</span>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button onClick={markAllNotificationsAsRead} className="text-[11px] text-brand-teal hover:underline font-mono flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5" />{isAr ? "قراءة الكل" : "Mark all"}
                </button>
              )}
              <button onClick={() => setOpen(false)} aria-label={isAr ? "إغلاق" : "Close"} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
          </div>

          {pushState !== "on" && pushState !== "unavailable" && (
            <button onClick={turnOnPush} disabled={pushState === "asking"}
              className="w-full flex items-center gap-2 px-4 py-2.5 bg-brand/10 hover:bg-brand/15 text-brand-teal text-[11px] font-mono border-b border-white/5 transition-colors">
              <BellRing className="w-3.5 h-3.5" />
              {pushState === "asking" ? (isAr ? "جارٍ التفعيل..." : "Enabling…") : (isAr ? "فعّل تنبيهات المتصفح" : "Turn on browser notifications")}
            </button>
          )}

          <div className="max-h-[380px] overflow-y-auto no-scrollbar">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-white/60 font-mono">{isAr ? "لا توجد إشعارات بعد" : "No notifications yet"}</div>
            ) : (
              items.map((n) => (
                <button key={n.id} onClick={() => { openTarget(n); setOpen(false); }}
                  className={`w-full text-left rtl:text-right px-4 py-3 border-b border-white/5 hover:bg-white/5 transition-colors flex gap-3 ${n.read_at ? "opacity-60" : ""}`}>
                  <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${n.read_at ? "bg-transparent" : "bg-brand-teal"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-white truncate">{isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar}</p>
                      <span className="text-[10px] text-white/60 font-mono shrink-0">{timeAgo(n.created_at, isAr)}</span>
                    </div>
                    <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed line-clamp-2">{isAr ? n.messageAr || n.message : n.message || n.messageAr}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
