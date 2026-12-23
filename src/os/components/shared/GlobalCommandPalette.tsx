import { taskLabel } from "../../utils/taskMetrics";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, Plus, UserPlus, Handshake, CheckSquare, ArrowRight, MessageSquare, Sparkles } from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { useVerticalNav } from "../../../features/verticals/useVerticalNav";
import { SECTION_BY_ID } from "../../../features/verticals/sections";
import { searchRecords, type SearchHit } from "../../../features/search/recordSearch";
import { requestInboxOpen } from "../../../features/whatsapp/inboxRoute";

interface PaletteItem {
  id: string;
  groupEn: string;
  groupAr: string;
  labelEn: string;
  labelAr: string;
  meta?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export const GlobalCommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveSection,
    openQuickCreate,
    openEntity,
    setSelectedTaskId,
    setAssistantOpen,
    formatMoney,
    data,
    language,
    serverModules,
  } = useWorkspace();

  const isAr = language === "ar";
  const { groups: navGroups } = useVerticalNav();
  const navSections = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  // Server search for real records (debounced; role-scoped by the API).
  const [found, setFound] = useState<{ q: string; hits: SearchHit[] } | null>(null);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const q = query.trim();
    if (!commandPaletteOpen || q.length < 2) { setFound(null); setSearching(false); return; }
    const mods = serverModules ?? [];
    let live = true;
    setSearching(true);
    const h = window.setTimeout(() => {
      void searchRecords(q, { crm: mods.includes("crm"), inbox: mods.includes("crm") }).then((hits) => {
        if (live) { setFound({ q, hits }); setSearching(false); }
      });
    }, 250);
    return () => { live = false; window.clearTimeout(h); };
  }, [query, commandPaletteOpen, serverModules]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setHighlightIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const baseActions: PaletteItem[] = [
      {
        id: "cmd_ai_assistant",
        groupEn: "Quick Actions",
        groupAr: "إجراءات سريعة",
        labelEn: "Open Floating AI Assistant",
        labelAr: "فتح المساعد الذكي العائم",
        icon: <Sparkles className="w-4 h-4 text-cyan-400" />,
        onSelect: () => setAssistantOpen(true),
      },
      {
        id: "cmd_new_task",
        groupEn: "Quick Actions",
        groupAr: "إجراءات سريعة",
        labelEn: "Create Task",
        labelAr: "إنشاء مهمة جديدة",
        icon: <Plus className="w-4 h-4 text-cyan-400" />,
        onSelect: () => openQuickCreate({ mode: "task" }),
      },
      {
        id: "cmd_new_lead",
        groupEn: "Quick Actions",
        groupAr: "إجراءات سريعة",
        labelEn: "Create Lead",
        labelAr: "إضافة عميل محتمل",
        icon: <UserPlus className="w-4 h-4 text-emerald-400" />,
        onSelect: () => openQuickCreate({ mode: "lead" }),
      },
      {
        id: "cmd_new_deal",
        groupEn: "Quick Actions",
        groupAr: "إجراءات سريعة",
        labelEn: "Create Deal",
        labelAr: "إنشاء صفقة جديدة",
        icon: <Handshake className="w-4 h-4 text-emerald-400" />,
        onSelect: () => openQuickCreate({ mode: "deal" }),
      },
    ];

    // Same pages, labels and visibility as the sidebar (business type + role).
    const docs = SECTION_BY_ID.get("docs");
    const navRoutes = [...navSections, ...(docs ? [docs] : [])].map((r) => {
      const Icon = r.icon;
      return { id: r.id, en: r.en, ar: r.ar, icon: <Icon className="w-4 h-4 text-cyan-400" /> };
    });

    const navItems: PaletteItem[] = navRoutes.map((r) => ({
      id: `nav_${r.id}`,
      groupEn: "Navigation",
      groupAr: "التنقل",
      labelEn: r.en,
      labelAr: r.ar,
      icon: r.icon,
      onSelect: () => setActiveSection(r.id),
    }));

    const taskItems: PaletteItem[] = data.tasks
      .filter((t) => !t.parentTaskId)
      .slice(0, 10)
      .map((t) => ({
        id: `task_${t.id}`,
        groupEn: "Tasks & Projects",
        groupAr: "المهام والمشاريع",
        labelEn: t.title,
        labelAr: t.title,
        meta: `${taskLabel(t.status, isAr)} · ${taskLabel(t.priority, isAr)}`,
        icon: <CheckSquare className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          setActiveSection("tasks-my");
          setSelectedTaskId(t.id);
        },
      }));

    // Leads, deals and chats come from the server search below (G16), never the stale local copy.
    const all = [...baseActions, ...navItems, ...taskItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 14);
    const local = all
      .filter(
        (item) =>
          item.labelEn.toLowerCase().includes(q) ||
          item.labelAr.toLowerCase().includes(q) ||
          (item.meta && item.meta.toLowerCase().includes(q))
      )
      .slice(0, 12);
    const remote: PaletteItem[] = (found?.q === query.trim() ? found.hits : []).map((h) => ({
      id: `srv_${h.kind}_${h.id}`,
      groupEn: h.kind === "chat" ? "Social Inbox" : "CRM Records",
      groupAr: h.kind === "chat" ? "صندوق الرسائل" : "سجلات CRM",
      labelEn: h.label, labelAr: h.label, meta: h.meta,
      icon: h.kind === "chat" ? <MessageSquare className="w-4 h-4 text-emerald-400" /> : h.kind === "deal" ? <Handshake className="w-4 h-4 text-emerald-400" /> : <UserPlus className="w-4 h-4 text-cyan-400" />,
      onSelect: () => {
        if (h.kind === "chat") requestInboxOpen({ conversationId: h.id });
        setActiveSection(h.section);
      },
    }));
    return [...local, ...remote].slice(0, 24);
  }, [
    data,
    formatMoney,
    openEntity,
    openQuickCreate,
    query,
    found,
    navSections,
    setActiveSection,
    setAssistantOpen,
    setSelectedTaskId,
  ]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query]);

  if (!commandPaletteOpen) return null;

  const handleSelect = (item: PaletteItem) => {
    setCommandPaletteOpen(false);
    item.onSelect();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setCommandPaletteOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && items[highlightIndex]) {
      e.preventDefault();
      handleSelect(items[highlightIndex]);
    }
  };

  return (
    <div
      className="rq-scrim fixed inset-0 z-[95] flex items-start justify-center pt-[10vh] p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "لوحة الأوامر والبحث الشامل" : "Command Palette"}
      onClick={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl overflow-hidden"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? "ابحث في الطلبات، الموظفين، المحادثات، المهام، أو الصفحات..."
                : "Search orders, employees, chats, tasks, CRM, or jump to a module..."
            }
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/50 focus:outline-none"
          />
          <button
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Close command palette"
            className="p-1 rounded-lg text-white/50 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1" aria-busy={searching || undefined}>
          {searching && <p className="px-3 py-1.5 text-[11px] text-white/60" role="status">{isAr ? "يبحث في سجلاتك…" : "Searching your records…"}</p>}
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-white/60">
              {searching ? null : isAr ? "لا توجد نتائج مطابقة." : "No matching commands or records."}
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === highlightIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setHighlightIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-start transition-colors cursor-pointer ${
                    active ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {isAr ? item.labelAr : item.labelEn}
                      </div>
                      <div className="text-[10px] text-white/50 truncate">
                        {isAr ? item.groupAr : item.groupEn}
                        {item.meta ? ` · ${item.meta}` : ""}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-white/40 shrink-0 rtl:rotate-180" />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-white/10 flex items-center justify-between text-[10px] text-white/50 font-mono">
          <span>{isAr ? "↑↓ للتنقل · Enter للاختيار" : "↑↓ navigate · Enter select"}</span>
          <span>ESC {isAr ? "للإغلاق" : "close"}</span>
        </div>
      </div>
    </div>
  );
};
