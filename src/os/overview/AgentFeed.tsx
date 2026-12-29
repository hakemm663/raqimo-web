import React, { useState } from "react";
import { ArrowRight, Boxes, CalendarClock, CheckCircle2, FileText, Handshake, History, ListChecks, PackageCheck, Sparkles, UserPlus, Users } from "lucide-react";
import { tidyText } from "../../utils/tidyText";
import { arDigits } from "../../utils/digits";
import { ErrorBox, useLoad } from "../hr/ui";
import { isForbidden, isMissing, knowledgeApi, type AttentionItem } from "../ai/knowledgeApi";
import { sectionForHref } from "../../components/ai/agent/sectionForHref";
import type { NavSectionId } from "../types/shared";
import { Panel } from "./widgets";

type T = (en: string, ar: string) => string;
type Go = (s: NavSectionId) => void;

/** "2 hours ago" today, a date after that. */
const when = (iso: string | null, isAr: boolean) => {
  if (!iso) return "";
  const hours = (Date.now() - Date.parse(iso)) / 36e5, f = new Intl.RelativeTimeFormat(isAr ? "ar-EG" : "en", { numeric: "auto" });
  if (hours < 1) return f.format(-Math.max(1, Math.round(hours * 60)), "minute");
  if (hours < 24) return f.format(-Math.round(hours), "hour");
  if (hours < 24 * 7) return f.format(-Math.round(hours / 24), "day");
  return new Date(iso).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short" });
};

/** What each kind of card looks like and what its one button says. */
const KIND: [RegExp, React.ElementType, string, string][] = [
  [/invoice/, FileText, "Collect", "حصّل"], [/deals_to_bill/, FileText, "Bill it", "أصدر فاتورة"], [/deal/, Handshake, "Review", "راجع"],
  [/order/, PackageCheck, "Prepare", "جهّز"], [/stock/, Boxes, "Restock", "أعد الطلب"], [/lead/, UserPlus, "Contact", "تواصل"],
  [/follow/, CalendarClock, "Follow up", "تابع"], [/leave/, Users, "Decide", "قرّر"], [/task|onboarding/, ListChecks, "Open", "افتح"],
];
const TONE = { urgent: "rqx-negative", warn: "rqx-warning", info: "rqx-info" } as const;

/** Loads a feed; a 404 (not on this server yet) or a role that may not read it hides the card. */
function useFeed<X>(fn: () => Promise<X[]>, enabled = true) {
  return useLoad<X[] | "missing">(async () => {
    try { return await fn(); } catch (e) { if (isMissing(e) || isForbidden(e)) return "missing"; throw e; }
  }, [], enabled);
}

/**
 * The one to-do list: money, orders, stock, leads, tasks and leave, most urgent first.
 * The server builds it, so web and mobile show the same list; one problem is one row.
 */
export const DoNext: React.FC<{ t: T; isAr: boolean; money: (n: number, cur?: string) => string; go: Go; className?: string }> = ({ t, isAr, money, go, className }) => {
  const feed = useFeed(() => knowledgeApi.attention());
  const [all, setAll] = useState(false);
  if (feed.data === "missing") return null;
  const items = feed.data ?? [], shown = all ? items : items.slice(0, 5);
  return (
    <Panel icon={ListChecks} title={t("Do next", "ابدأ بهذا")} className={className} aside={items.length ? t(`${items.length} waiting`, `${items.length} في الانتظار`) : undefined}>
      {feed.error ? <ErrorBox message={feed.error} onRetry={feed.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
        : !feed.data ? <div className="space-y-2" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-2xl rq-inset border animate-pulse" />)}</div>
        : !items.length ? <p className="py-8 text-center text-sm rqx-positive flex items-center justify-center gap-2"><CheckCircle2 className="size-4" aria-hidden="true" />{t("All clear. Nothing is waiting for you.", "كل شيء تمام. لا شيء ينتظرك.")}</p>
        : <ul className="space-y-2">{shown.map((a) => <Item key={a.id} a={a} {...{ t, isAr, money, go }} />)}</ul>}
      {items.length > 5 && <button className="min-h-9 text-xs font-bold text-cyan-400 cursor-pointer" onClick={() => setAll(!all)}>{all ? t("Show less", "عرض أقل") : t(`Show ${items.length - 5} more`, `عرض ${items.length - 5} أخرى`)}</button>}
    </Panel>
  );
};

const Item: React.FC<{ a: AttentionItem; t: T; isAr: boolean; money: (n: number, cur?: string) => string; go: Go }> = ({ a, t, isAr, money, go }) => {
  const [, I, en, ar] = KIND.find(([re]) => re.test(a.kind)) ?? [null, ListChecks, "Open", "افتح"];
  const to = a.href ? sectionForHref(a.href) : null;
  const inner = <>
    <span className={`rqx-chip-icon shrink-0 ${TONE[a.severity]}`} aria-hidden="true"><I /></span>
    <span className="min-w-0 flex-1">
      <b className="block text-sm font-semibold rqx-strong" dir="auto">{tidyText((isAr && a.titleAr) || a.title, isAr)}</b>
      <span className="block text-xs rqx-muted line-clamp-2" dir="auto">{tidyText(isAr ? a.bodyAr || a.body : a.body, isAr)}</span>
    </span>
    {!!a.amount && <b className="hidden sm:block text-sm tabular-nums rqx-strong shrink-0">{money(a.amount, a.currency ?? undefined)}</b>}
    {to && <span className="inline-flex items-center gap-1 text-xs font-bold text-cyan-400 shrink-0">{t(en, ar)}<ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" /></span>}
  </>;
  const cls = "w-full flex items-center gap-3 p-3 rounded-2xl rq-inset border text-start";
  return <li>{to ? <button className={`${cls} cursor-pointer`} onClick={() => go(to)}>{inner}</button> : <div className={cls}>{inner}</div>}</li>;
};

/** What already happened (deal won → project → tasks assigned → people notified). Real rows only. */
export const Happened: React.FC<{ t: T; isAr: boolean; go: Go; className?: string }> = ({ t, isAr, go, className }) => {
  const history = useFeed(() => knowledgeApi.history(30));
  const [all, setAll] = useState(false);
  if (history.data === "missing") return null;
  const rows = history.data ?? [], shown = all ? rows : rows.slice(0, 6);
  return (
    <Panel icon={History} title={t("Latest activity", "آخر النشاط")} className={className}>
      {history.error ? <ErrorBox message={history.error} onRetry={history.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
        : !history.data ? <div className="h-40 rounded-2xl rq-inset border animate-pulse" aria-hidden="true" />
        : !rows.length ? <p className="py-6 text-center text-sm rqx-muted">{t("Payments, won deals and finished tasks will show here.", "ستظهر هنا المدفوعات والصفقات المكسوبة والمهام المنجزة.")}</p>
        : <ol className="space-y-1">{shown.map((h) => {
          const to = h.href ? sectionForHref(h.href) : null;
          return (
            <li key={h.id}><button type="button" disabled={!to} onClick={() => to && go(to)} className="w-full flex items-start gap-3 py-2 text-start cursor-pointer disabled:cursor-default">
              <span className="mt-1.5 size-2 rounded-full bg-cyan-400 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-[13px] rqx-strong" dir="auto">{tidyText((isAr && h.titleAr) || h.title, isAr)}
                {h.actor && <span className="block text-xs rqx-muted">{h.actor}{h.type.startsWith("ai") && <Sparkles className="inline size-3 ms-1 text-cyan-400" aria-label="AI" />}</span>}</span>
              <time className="text-xs rqx-muted shrink-0" dateTime={h.createdAt ?? undefined}>{isAr ? arDigits(when(h.createdAt, true)) : when(h.createdAt, false)}</time>
            </button></li>);
        })}</ol>}
      {rows.length > 6 && <button className="min-h-9 text-xs font-bold text-cyan-400 cursor-pointer" onClick={() => setAll(!all)}>{all ? t("Show less", "عرض أقل") : t(`Show all ${rows.length}`, `عرض الكل (${rows.length})`)}</button>}
    </Panel>
  );
};

/** Both cards side by side (Notifications page). */
export const AgentFeed: React.FC<{ t: T; isAr: boolean; go: Go; money?: (n: number, cur?: string) => string }> = ({ t, isAr, go, money }) => (
  <div className="grid lg:grid-cols-2 gap-4" data-testid="agent-feed">
    <DoNext {...{ t, isAr, go }} money={money ?? ((n, c) => tidyText(`${n} ${c ?? "EGP"}`, isAr))} />
    <Happened {...{ t, isAr, go }} />
  </div>
);
