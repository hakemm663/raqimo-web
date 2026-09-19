import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, BellRing, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { raqimoApi } from "../lib/api";
import { supabase } from "../lib/supabase";
import { onForegroundMessage } from "../lib/firebase";

interface Notif {
  id: string; type: string;
  title_en: string; title_ar: string; body_en: string; body_ar: string;
  data: any; read_at: string | null; created_at: string;
}

/** Header notifications bell + dropdown, backed by GET /notifications and live via
 *  Supabase Realtime on the `notifications` table (RLS-scoped to the user). */
export const NotificationBell: React.FC = () => {
  const { language, user } = useApp();
  const isAr = language === "ar";
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [pushState, setPushState] = useState<"idle" | "asking" | "on" | "unavailable">("idle");
  const ref = useRef<HTMLDivElement>(null);
  const { enableWebPush } = useApp();

  const load = async () => {
    const res = await raqimoApi.listNotifications();
    if (!res.success || !res.data) return;
    // The shared request() unwraps a top-level `data` key, so res.data is the
    // notifications array; unread is derived from read_at.
    const arr: Notif[] = Array.isArray(res.data) ? (res.data as any) : (res.data as any).data || [];
    setItems(arr);
    setUnread(arr.filter((n) => !n.read_at).length);
  };

  // Reload whenever the panel opens (guarantees fresh data regardless of any
  // first-paint token race).
  useEffect(() => { if (open && user) load(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user) return;
    load();
    // The session token can lag the first render; retry once shortly after.
    const retry = setTimeout(load, 1500);
    if (typeof Notification !== "undefined") {
      setPushState(Notification.permission === "granted" ? "on" : Notification.permission === "denied" ? "unavailable" : "idle");
    }
    // Live: new notifications for this user
    const channel = supabase
      .channel(`notif-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => { setItems((prev) => [payload.new as Notif, ...prev]); setUnread((u) => u + 1); })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => load())
      .subscribe();
    // Foreground push → refresh
    let off = () => {};
    onForegroundMessage(() => load()).then((fn) => { off = fn; });
    return () => { clearTimeout(retry); supabase.removeChannel(channel); off(); };
  }, [user]);

  // Close on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const markAll = async () => {
    setUnread(0);
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
    await raqimoApi.markAllNotificationsRead();
  };
  const markOne = async (n: Notif) => {
    if (n.read_at) return;
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
    setUnread((u) => Math.max(0, u - 1));
    await raqimoApi.markNotificationRead(n.id);
  };
  const turnOnPush = async () => {
    setPushState("asking");
    const res = await enableWebPush();
    setPushState(res.success ? "on" : "unavailable");
  };

  const timeAgo = (iso: string) => {
    const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return isAr ? "الآن" : "now";
    const m = Math.floor(s / 60); if (m < 60) return isAr ? `${m} د` : `${m}m`;
    const h = Math.floor(m / 60); if (h < 24) return isAr ? `${h} س` : `${h}h`;
    return `${Math.floor(h / 24)}${isAr ? " ي" : "d"}`;
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`relative p-2.5 rounded-2xl border transition-all ${open ? "bg-brand/10 border-brand/30 text-brand-teal" : "bg-white/5 border-white/10 text-white/70 hover:text-white"}`}
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 rtl:-right-auto rtl:-left-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-[340px] max-w-[92vw] bg-[#0D0D0D] border border-white/10 rounded-3xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <span className="text-sm font-bold text-white font-mono">{isAr ? "الإشعارات" : "Notifications"}</span>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button onClick={markAll} className="text-[11px] text-brand-teal hover:underline font-mono flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5" />{isAr ? "قراءة الكل" : "Mark all"}
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-white/40 hover:text-white"><X className="w-4 h-4" /></button>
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
              <div className="px-4 py-10 text-center text-xs text-white/40 font-mono">{isAr ? "لا توجد إشعارات بعد" : "No notifications yet"}</div>
            ) : (
              items.map((n) => (
                <button key={n.id} onClick={() => markOne(n)}
                  className={`w-full text-left rtl:text-right px-4 py-3 border-b border-white/5 hover:bg-white/5 transition-colors flex gap-3 ${n.read_at ? "opacity-60" : ""}`}>
                  <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${n.read_at ? "bg-transparent" : "bg-brand-teal"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-white truncate">{isAr ? n.title_ar || n.title_en : n.title_en || n.title_ar}</p>
                      <span className="text-[10px] text-white/30 font-mono shrink-0">{timeAgo(n.created_at)}</span>
                    </div>
                    <p className="text-[11px] text-white/55 mt-0.5 leading-relaxed line-clamp-2">{isAr ? n.body_ar || n.body_en : n.body_en || n.body_ar}</p>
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
