import { useEffect, useRef } from "react";
import { supabase } from "../../lib/supabase";
import { resolveBusinessId } from "../../lib/api";
import { chime } from "../notifications/alerts";

/**
 * Live Social Inbox: calls `onChange` when a chat or message of this business
 * changes (Supabase Realtime, RLS-scoped), and chimes on a new customer
 * message. The page re-reads through the API, so this carries no data itself.
 */
// supabase-js reuses a channel whose topic already exists (RealtimeClient.channel), so two hooks on one page
// (chat list + open thread) must not share a topic: the second `.on()` would hit an already-subscribed channel.
let seq = 0;
// Every subscriber hears the same INSERT: chime once per message.
const chimed = new Set<string>();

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
        .channel(`inbox-${b}-${++seq}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "social_messages", filter }, (p) => {
          const row = (p.new && Object.keys(p.new).length ? p.new : p.old) as any;
          if (p.eventType === "INSERT" && row?.direction === "in" && row.id && !chimed.has(row.id)) {
            chimed.add(row.id);
            if (chimed.size > 200) chimed.clear();
            chime();
          }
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
