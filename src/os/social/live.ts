import { useEffect, useRef } from "react";
import { supabase } from "../../lib/supabase";
import { resolveBusinessId } from "../../lib/api";
import { chime } from "../notifications/alerts";

/**
 * Live Social Inbox: calls `onChange` when a chat or message of this business
 * changes (Supabase Realtime, RLS-scoped), and chimes on a new customer
 * message. The page re-reads through the API, so this carries no data itself.
 */
export function useInboxLive(onChange: (e: { table: string; conversationId: string | null }) => void) {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let live = true;
    void resolveBusinessId().then((b) => {
      if (!live || !b) return;
      const filter = `business_id=eq.${b}`;
      channel = supabase
        .channel(`inbox-${b}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "social_messages", filter }, (p) => {
          const row = (p.new && Object.keys(p.new).length ? p.new : p.old) as any;
          if (p.eventType === "INSERT" && row?.direction === "in") chime();
          cb.current({ table: "social_messages", conversationId: row?.conversation_id ?? null });
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "social_conversations", filter }, (p) => {
          const row = (p.new && Object.keys(p.new).length ? p.new : p.old) as any;
          cb.current({ table: "social_conversations", conversationId: row?.id ?? null });
        })
        .subscribe();
    });
    return () => { live = false; if (channel) void supabase.removeChannel(channel); };
  }, []);
}
