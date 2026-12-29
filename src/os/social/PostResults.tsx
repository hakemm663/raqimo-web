import React, { useState } from "react";
import { Bookmark, Clapperboard, ExternalLink, Eye, Heart, ImageIcon, Lightbulb, MessageCircle, MousePointerClick, Radio, Send, UserPlus } from "lucide-react";
import { card, Empty, Modal } from "../hr/ui";
import { Stat, useCrm } from "../crm/shared";
import { BrandIcon } from "./brands";
import { Activity, lessons, PageActivity, PostNumbers, short, since, touches } from "./postActivity";
import { CommentList, MissingNotice } from "./PostComments";

const Pic: React.FC<{ p: PostNumbers; className: string }> = ({ p, className }) => {
  const [bad, setBad] = useState(false); const Icon = p.kind === "reel" ? Clapperboard : ImageIcon;
  return p.picture_url && !bad ? <img src={p.picture_url} alt="" loading="lazy" onError={() => setBad(true)} className={`${className} object-cover`} />
    : <span className={`${className} grid place-items-center bg-white/5 text-white/40`}><Icon className="size-5" aria-hidden="true" /></span>;
};

const PostSheet: React.FC<{ p: PostNumbers; ch?: PageActivity; activity: Activity; onClose: () => void }> = ({ p, ch, activity, onClose }) => {
  const { t, isAr } = useCrm();
  const rows = [
    [Eye, t("Views", "المشاهدات"), p.views], [Radio, t("People reached", "ناس وصلهم"), p.reach], [Heart, t("Likes", "الإعجابات"), p.likes], [MessageCircle, t("Comments", "التعليقات"), p.comments],
    [Send, t("Shares", "المشاركات"), p.shares], ...(ch?.platform === "instagram" ? [[Bookmark, t("Saves", "الحفظ"), p.saves], [UserPlus, t("New followers", "متابعين جدد"), p.follows]] : [[MousePointerClick, t("Clicks", "النقرات"), p.clicks]]),
  ] as [typeof Eye, string, number | null][];
  return (
    <Modal wide title={p.kind === "reel" ? t("Reel results", "نتائج الريل") : t("Post results", "نتائج المنشور")} onClose={onClose}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-2">
          <Pic p={p} className="aspect-square w-full rounded-2xl" />
          <p className="flex items-center gap-1.5 text-[11px] text-white/60">{ch && <><BrandIcon brand={ch.platform === "messenger" ? "facebook" : "instagram"} size={12} /><bdi>{ch.name}</bdi> · </>}{since(p.posted_at, isAr)}
            {p.permalink && <a href={p.permalink} target="_blank" rel="noreferrer" className="ms-auto inline-flex min-h-9 items-center gap-1 font-bold underline">{t("Open post", "افتح المنشور")}<ExternalLink className="size-3" /></a>}</p>
          {p.caption && <p className="line-clamp-4 whitespace-pre-wrap text-xs text-white/75" dir="auto">{p.caption}</p>}
        </div>
        <div className="min-w-0 space-y-4">
          <dl className="divide-y divide-white/5">{rows.map(([Icon, label, v]) => (
            <div key={label} className="flex items-center gap-2 py-2.5 text-sm"><Icon className="size-4 text-white/60" aria-hidden="true" /><dt className="text-white/80">{label}</dt><dd className="ms-auto font-black tabular-nums text-white" title={v === null ? t("Meta has not shared this", "Meta ماشاركتش الرقم ده") : undefined}>{short(v, isAr)}</dd></div>
          ))}</dl>
          <CommentList activity={activity} postId={p.external_id} channelId={p.channel_id} />
        </div>
      </div>
    </Modal>
  );
};

/** Followers, likes, comments and views of every Page and Instagram account, and each post like the apps show it. */
export const PostResults: React.FC<{ activity: Activity; busy: boolean; onConnect?: () => void }> = ({ activity: a, busy, onConnect }) => {
  const { t, isAr } = useCrm();
  const [sort, setSort] = useState<"new" | "best">("new"); const [open, setOpen] = useState<PostNumbers | null>(null);
  const by = new Map(a.channels.map((c) => [c.id, c])); const tips = lessons(a.posts, isAr);
  const posts = sort === "new" ? a.posts : [...a.posts].sort((x, y) => touches(y) - touches(x));
  if (!a.channels.length) return null;
  const hidden = t("Meta has not shared this", "Meta ماشاركتش الرقم ده");
  return (
    <div className={`space-y-4 transition-opacity motion-reduce:transition-none ${busy ? "opacity-60" : ""}`} aria-busy={busy}>
      <MissingNotice channels={a.channels} what="numbers" onConnect={onConnect} />
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{a.channels.map((c) => (
        <div key={c.id} className="flex items-center gap-3 rounded-2xl rq-panel border border-white/5 p-4">
          <BrandIcon brand={c.platform === "messenger" ? "facebook" : "instagram"} size={26} />
          <div className="min-w-0"><p className="truncate text-xs text-white/60" dir="auto">{c.name}</p>
            <p className="text-lg font-black text-white tabular-nums">{short(c.followers, isAr)} <span className="text-[11px] font-normal text-white/60">{t("followers", "متابع")}</span></p></div>
          {c.followersGained !== null && c.followersGained !== 0 && <span dir="ltr" className={`ms-auto text-sm font-black tabular-nums ${c.followersGained > 0 ? "text-emerald-400" : "text-rose-400"}`}>{c.followersGained > 0 ? "+" : ""}{short(c.followersGained, isAr)}</span>}
        </div>
      ))}</div>
      <section className={card + " space-y-3"}>
        <h2 className="text-sm font-black text-white">{t(`Posts from the last ${a.days} days`, `منشورات آخر ${a.days} يوم`)}</h2>
        {a.posts.length === 0 ? <Empty icon={<ImageIcon className="w-5 h-5" />} title={t(`Nothing was posted in the last ${a.days} days`, `ماتنشرش حاجة في آخر ${a.days} يوم`)} hint={t("Choose a longer period, or publish something new.", "اختار مدة أطول، أو انشر حاجة جديدة.")} /> : <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {([[t("Views", "المشاهدات"), a.totals.views], [t("People reached", "ناس وصلهم"), a.totals.reach], [t("Likes", "الإعجابات"), a.totals.likes], [t("Comments", "التعليقات"), a.totals.comments], [t("Shares", "المشاركات"), a.totals.shares], [t("Saves", "الحفظ"), a.totals.saves]] as const)
              .map(([l, v]) => <Stat key={l} label={l} value={short(v, isAr)} hint={v === null ? hidden : undefined} />)}
          </div>
          {tips.length > 0 && <ul className="space-y-1.5 rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-3">{tips.map((x) => <li key={x} className="flex gap-2 text-xs text-cyan-200"><Lightbulb className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /><span>{x}</span></li>)}</ul>}
          <div className="flex gap-1.5">{([["new", t("Newest", "الأحدث")], ["best", t("Best", "الأفضل")]] as const).map(([k, l]) => <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)} className={`rqx-chip ${sort === k ? "is-on" : ""}`}>{l}</button>)}</div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">{posts.map((p) => { const c = by.get(p.channel_id); return (
            <li key={p.id}><button onClick={() => setOpen(p)} className="block w-full cursor-pointer overflow-hidden rounded-2xl border border-white/5 rq-inset text-start focus-visible:outline-2 focus-visible:outline-cyan-400">
              <span className="relative block"><Pic p={p} className="aspect-square w-full" />
                {c && <span className="absolute start-2 top-2 grid size-6 place-items-center rounded-full bg-white"><BrandIcon brand={c.platform === "messenger" ? "facebook" : "instagram"} size={14} /></span>}
                {p.kind === "reel" && <span className="absolute end-2 top-2 rounded-full bg-black/70 p-1 text-[#fff]"><Clapperboard className="size-3.5" aria-label={t("Reel", "ريل")} /></span>}</span>
              <span className="block space-y-1.5 p-2.5">
                <span className="line-clamp-1 block text-[11px] text-white/75" dir="auto">{p.caption?.replace(/\s+/g, " ") || "—"}</span>
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold tabular-nums text-white">
                  {p.views !== null && <span className="inline-flex items-center gap-1"><Eye className="size-3 text-white/60" aria-label={t("Views", "المشاهدات")} />{short(p.views, isAr)}</span>}
                  <span className="inline-flex items-center gap-1"><Heart className="size-3 text-white/60" aria-label={t("Likes", "الإعجابات")} />{short(p.likes, isAr)}</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle className="size-3 text-white/60" aria-label={t("Comments", "التعليقات")} />{short(p.comments, isAr)}</span>
                  <span className="ms-auto font-normal text-white/60">{since(p.posted_at, isAr)}</span>
                </span></span>
            </button></li>); })}</ul>
        </>}
      </section>
      {open && <PostSheet p={open} ch={by.get(open.channel_id)} activity={a} onClose={() => setOpen(null)} />}
    </div>
  );
};
