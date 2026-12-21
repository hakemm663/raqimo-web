/**
 * Chat history — the caller's saved Raqimo AI conversations (GET /ai/conversations), grouped by
 * last activity like a desktop chat app's "Recents". Open, rename and delete (with a Raqimo confirm).
 * Everything here is server data; nothing is kept only in the browser.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, MessageSquarePlus, MoreHorizontal, Pencil, RotateCcw, Search, Trash2, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Skeleton } from "@/src/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/src/components/ui/dropdown-menu";
import { cn } from "@/src/lib/utils";
import { raqimoApi, type AiConversationSummary } from "../../../lib/api";
import { confirmDialog } from "../../ConfirmHost";
import type { T } from "./AgentTrace";

type Group = { label: string; items: AiConversationSummary[] };

function groupByDay(items: AiConversationSummary[], t: T): Group[] {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const today = start.getTime();
  const day = 86_400_000;
  const buckets: Group[] = [
    { label: t("Today", "اليوم"), items: [] },
    { label: t("Yesterday", "أمس"), items: [] },
    { label: t("Previous 7 days", "آخر 7 أيام"), items: [] },
    { label: t("Previous 30 days", "آخر 30 يومًا"), items: [] },
    { label: t("Older", "أقدم"), items: [] },
  ];
  for (const c of items) {
    const at = Date.parse(c.updatedAt || c.createdAt) || 0;
    const i = at >= today ? 0 : at >= today - day ? 1 : at >= today - 7 * day ? 2 : at >= today - 30 * day ? 3 : 4;
    buckets[i].items.push(c);
  }
  return buckets.filter((b) => b.items.length);
}

export const ChatHistory: React.FC<{
  activeId?: string;
  /** Changes whenever a run finishes or the chat switches, so the list refetches. */
  refreshKey: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDeleted: (id: string) => void;
  onClose?: () => void;
  t: T;
  className?: string;
}> = ({ activeId, refreshKey, onOpen, onNew, onDeleted, onClose, t, className }) => {
  const [items, setItems] = useState<AiConversationSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const editRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setFailed(false);
    const res = await raqimoApi.listAiConversations().catch(() => null);
    if (res?.success && res.data) setItems(res.data.conversations);
    else { setFailed(true); setItems((cur) => cur ?? []); }
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);
  useEffect(() => { if (editing) editRef.current?.select(); }, [editing]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (items ?? []).filter((c) => !term || c.title.toLowerCase().includes(term));
  }, [items, q]);
  const groups = useMemo(() => groupByDay(filtered, t), [filtered, t]);

  const rename = async (id: string) => {
    const title = draft.trim();
    setEditing(null);
    if (!title) return;
    const before = items;
    setItems((cur) => cur?.map((c) => (c.id === id ? { ...c, title } : c)) ?? cur);
    const res = await raqimoApi.renameAiConversation(id, title).catch(() => null);
    if (!res?.success) setItems(before);
  };

  const remove = async (c: AiConversationSummary) => {
    const ok = await confirmDialog({
      title: t("Delete this chat?", "حذف هذه المحادثة؟"),
      description: t(`“${c.title}” and its messages will be deleted. Anything you already confirmed (invoices, expenses…) stays saved.`,
                     `ستُحذف «${c.title}» ورسائلها. ما أكّدته من قبل (فواتير، مصروفات…) يبقى محفوظًا.`),
      confirmLabel: t("Delete", "حذف"),
      tone: "danger",
    });
    if (!ok) return;
    const before = items;
    setItems((cur) => cur?.filter((x) => x.id !== c.id) ?? cur);
    const res = await raqimoApi.deleteAiConversation(c.id).catch(() => null);
    if (!res?.success) { setItems(before); return; }
    onDeleted(c.id);
  };

  return (
    <nav aria-label={t("Chat history", "سجل المحادثات")} className={cn("flex min-h-0 flex-col gap-2", className)}>
      <div className="flex items-center gap-1 px-2 pt-3">
        <Button variant="ghost" className="h-10 flex-1 justify-start gap-2 rounded-xl px-3 font-medium" onClick={onNew}>
          <MessageSquarePlus />{t("New chat", "محادثة جديدة")}
        </Button>
        {onClose && (
          <Button variant="ghost" size="icon" className="size-10" onClick={onClose} aria-label={t("Close history", "إغلاق السجل")}><X /></Button>
        )}
      </div>
      <label className="mx-2 flex h-9 items-center gap-2 rounded-xl border border-border bg-background/40 px-3 text-sm text-muted-foreground focus-within:border-ring">
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">{t("Search chats", "ابحث في المحادثات")}</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} dir="auto" placeholder={t("Search chats", "ابحث في المحادثات")}
          data-slot="input-group-control" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" />
      </label>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {items === null ? (
          <div role="status" aria-label={t("Loading chats…", "جارٍ تحميل المحادثات…")} className="flex flex-col gap-2 px-1 pt-3">
            {[70, 55, 80, 60].map((w) => <Skeleton key={w} className="h-7 rounded-lg" style={{ width: `${w}%` }} />)}
          </div>
        ) : failed && !items.length ? (
          <div role="alert" className="flex flex-col items-start gap-2 px-2 pt-3 text-sm text-muted-foreground">
            {t("Couldn't load your chats.", "تعذّر تحميل محادثاتك.")}
            <Button variant="outline" size="sm" onClick={() => void load()}><RotateCcw data-icon="inline-start" />{t("Try again", "حاول مرة أخرى")}</Button>
          </div>
        ) : !groups.length ? (
          <p className="px-2 pt-3 text-sm text-muted-foreground">
            {q ? t("No chats match.", "لا توجد محادثات مطابقة.") : t("Your chats will show here.", "ستظهر محادثاتك هنا.")}
          </p>
        ) : (
          groups.map((g) => (
            <section key={g.label} className="pt-3 animate-in fade-in-0 duration-200">
              <h3 className="px-2 pb-1 text-[11px] font-medium text-muted-foreground">{g.label}</h3>
              <ul className="flex flex-col gap-0.5">
                {g.items.map((c) => {
                  const active = c.id === activeId;
                  if (editing === c.id) {
                    return (
                      <li key={c.id} className="flex items-center gap-1 rounded-lg bg-muted px-1">
                        <input ref={editRef} value={draft} maxLength={80} dir="auto" onChange={(e) => setDraft(e.target.value)}
                          aria-label={t("Chat name", "اسم المحادثة")} data-slot="input-group-control"
                          onKeyDown={(e) => { if (e.key === "Enter") void rename(c.id); if (e.key === "Escape") setEditing(null); }}
                          onBlur={() => void rename(c.id)}
                          className="h-9 min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground outline-none" />
                        <Button variant="ghost" size="icon-sm" onMouseDown={(e) => e.preventDefault()} onClick={() => void rename(c.id)} aria-label={t("Save name", "حفظ الاسم")}><Check /></Button>
                      </li>
                    );
                  }
                  return (
                    <li key={c.id} className={cn("group/row relative flex items-center rounded-lg transition-colors hover:bg-muted/70", active && "bg-muted")}>
                      <button type="button" onClick={() => onOpen(c.id)} aria-current={active ? "page" : undefined} title={c.title}
                        className="min-h-9 min-w-0 flex-1 rounded-lg px-2.5 py-2 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {/* Own direction (so the ellipsis lands at the end of the title), list alignment (match-parent). */}
                        <span dir="auto" className="block truncate [text-align:match-parent]">{c.title}</span>
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger render={
                          <Button variant="ghost" size="icon-sm" aria-label={t(`More for “${c.title}”`, `خيارات «${c.title}»`)}
                            className="me-1 shrink-0 opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100 data-[popup-open]:opacity-100 [@media(hover:none)]:opacity-100" />
                        }>
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem onClick={() => { setDraft(c.title); setEditing(c.id); }}><Pencil />{t("Rename", "إعادة تسمية")}</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onClick={() => void remove(c)}><Trash2 />{t("Delete", "حذف")}</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </nav>
  );
};
