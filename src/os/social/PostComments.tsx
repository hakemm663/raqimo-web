import React, { useEffect, useState } from "react";
import { Bot, Check, ExternalLink, Eye, EyeOff, Loader2, MessageCircle, Send, Sparkles } from "lucide-react";
import { btnGhost, btnPrimary, card, Empty, ErrorBox, input, Loading, useLoad } from "../hr/ui";
import { useCrm } from "../crm/shared";
import { BrandIcon } from "./brands";
import { Activity, PageActivity, PostComment, since, waitReason } from "./postActivity";
import { socialApi } from "./socialApi";

const MODES = {
  off: ["Off", "متوقف", "Your team answers.", "فريقك بيرد."],
  suggest: ["Suggest", "اقتراح", "Raqimo writes, you send.", "رقيمو يكتب وإنت تبعت."],
  auto: ["Automatic", "تلقائي", "Raqimo answers in public by itself. Complaints, and anything it is not sure of, wait for you.", "رقيمو بيرد لوحده قدام الناس. الشكاوى وأي حاجة مش متأكد منها بتستناك."],
} as const;
const brand = (p: string) => (p === "messenger" ? "facebook" : "instagram") as "facebook" | "instagram";

/** One line for everything Meta did not allow yet, instead of empty numbers nobody understands. */
export const MissingNotice: React.FC<{ channels: PageActivity[]; what: "comments" | "numbers"; onConnect?: () => void }> = ({ channels, what, onConnect }) => {
  const { t } = useCrm();
  const need = what === "comments" ? ["pages_read_user_content", "pages_manage_engagement", "instagram_manage_comments"] : ["read_insights", "instagram_manage_insights"];
  const hit = channels.filter((c) => c.missing.some((m) => need.includes(m)) || c.problem);
  if (!hit.length) return null;
  const list = (x: PageActivity[]) => x.map((c) => c.name).join(t(", ", "، ")); const names = list(hit);
  // Nothing can be read there yet, so nothing there may be called live.
  const closed = hit.filter((c) => c.problem === "permission_missing");
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-3">
      <p className="min-w-52 flex-1 text-xs text-amber-300">{what === "comments"
        ? t(`Meta has not allowed Raqimo to read and answer comments on ${names} yet. Connect Meta again and allow comments.`, `Meta لسه ماسمحتش لرقيمو يقرا ويرد على تعليقات ${names}. اربط Meta تاني واسمح بالتعليقات.`)
        : closed.length ? t(`Meta has not allowed Raqimo to read the posts of ${list(closed)} yet, so their likes and views are missing here. Connect Meta again and allow everything it asks for.`, `Meta لسه ماسمحتش لرقيمو يقرا منشورات ${list(closed)}، عشان كده الإعجابات والمشاهدات بتاعتها مش ظاهرة هنا. اربط Meta تاني واسمح بكل اللي بيطلبه.`)
        : t(`Likes and followers are live. For views and reach on ${names}, connect Meta again and allow insights.`, `الإعجابات والمتابعين شغالين. عشان المشاهدات والوصول على ${names}، اربط Meta تاني واسمح بالإحصاءات.`)}</p>
      {onConnect && <button className={btnPrimary + " min-h-11"} onClick={onConnect}><BrandIcon brand="meta" size={14} mono />{t("Connect Meta again", "إعادة ربط Meta")}</button>}
    </div>
  );
};

const ModePicker: React.FC<{ ch: PageActivity; canEdit: boolean; onSaved: () => void }> = ({ ch, canEdit, onSaved }) => {
  const { t, isAr, fail } = useCrm();
  const [mode, setMode] = useState(ch.comment_mode);
  useEffect(() => setMode(ch.comment_mode), [ch.comment_mode]);
  const pick = async (m: keyof typeof MODES) => {
    if (m === mode) return; const old = mode; setMode(m);
    try { await socialApi.updateChannel(ch.id, { commentMode: m }); onSaved(); } catch (e) { setMode(old); fail(e); }
  };
  return (
    <div className="min-w-0 space-y-2 rounded-2xl rq-inset border border-white/5 p-3">
      <p className="flex items-center gap-2 text-xs font-bold text-white"><BrandIcon brand={brand(ch.platform)} size={14} /><span className="truncate" dir="auto">{ch.name}</span></p>
      <div role="radiogroup" aria-label={t(`Answers to comments on ${ch.name}`, `الرد على تعليقات ${ch.name}`)} className="grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1">
        {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => (
          <button key={m} role="radio" aria-checked={mode === m} disabled={!canEdit} onClick={() => void pick(m)}
            className={`min-h-10 cursor-pointer rounded-lg px-1 text-[11px] font-bold disabled:cursor-default ${mode === m ? "bg-cyan-500/20 text-cyan-200" : "text-white/60"}`}>{MODES[m][isAr ? 1 : 0]}</button>
        ))}
      </div>
      <p className="text-[11px] text-white/60">{MODES[mode][isAr ? 3 : 2]}</p>
    </div>
  );
};

const CommentRow: React.FC<{ c: PostComment; ch?: PageActivity; canWrite: boolean; onChange: (c: PostComment) => void; showPost: boolean }> = ({ c, ch, canWrite, onChange, showPost }) => {
  const { t, isAr, fail, pushToast } = useCrm();
  const [text, setText] = useState(c.status === "draft" ? c.reply_body ?? "" : "");
  const [open, setOpen] = useState(c.status === "draft");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (c.status === "draft") { setText(c.reply_body ?? ""); setOpen(true); } }, [c.status, c.reply_body]);
  const run = async (what: string, fn: () => Promise<PostComment>, done?: string) => {
    setBusy(what);
    try { onChange(await fn()); if (done) pushToast(done, "success"); } catch (e) { fail(e); } finally { setBusy(null); }
  };
  const reply = () => run("reply", () => socialApi.replyComment(c.id, text.trim()), t("Your answer is under the comment.", "ردك ظهر تحت التعليق."));
  const name = c.author_name ?? t("Someone", "شخص ما");
  const why = c.status === "draft" || c.status === "new" ? waitReason(c.note, isAr) : null;
  const small = "inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-1.5 text-[11px] font-bold text-white/60 hover:text-white disabled:opacity-50";
  return (
    <li className={`rounded-2xl p-3 ${c.status === "replied" || c.status === "done" ? "" : "rq-inset border border-white/5"}`}>
      <div className="flex gap-3">
      <span className="relative size-10 shrink-0"><span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-sky-600 to-emerald-700 text-sm font-black text-[#fff]">{name.replace("@", "").charAt(0).toUpperCase()}</span>
        {ch && <span className="absolute -bottom-1 -end-1 grid size-5 place-items-center rounded-full bg-white"><BrandIcon brand={brand(ch.platform)} size={12} /></span>}</span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className={`text-[13px] leading-relaxed text-white/85 ${c.hidden ? "opacity-60" : ""}`}><bdi className="font-bold text-white">{name}</bdi> <span dir="auto" className="whitespace-pre-wrap break-words">{c.body || t("(a picture or sticker)", "(صورة أو ملصق)")}</span> <span className="whitespace-nowrap text-[11px] text-white/50">{since(c.commented_at, isAr)}{c.hidden && ` · ${t("hidden", "مخفي")}`}</span></p>
        {c.status === "replied" && c.reply_body && (
          <div className="flex gap-2 border-s-2 border-white/10 ps-3 pt-1">
            <p className="min-w-0 text-[13px] leading-relaxed text-white/75"><bdi className="font-bold text-white">{ch?.name ?? t("You", "أنت")}</bdi> <span dir="auto" className="whitespace-pre-wrap break-words">{c.reply_body}</span>{" "}
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-white/50">{c.reply_author === "ai" && <><Bot className="size-3 text-cyan-400" aria-hidden="true" />{t("Raqimo AI", "رقيمو")} · </>}{c.replied_at && since(c.replied_at, isAr)}</span></p>
          </div>
        )}
        {c.status === "working" && <p role="status" className="inline-flex items-center gap-1 text-[11px] text-white/60"><Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />{t("Raqimo is answering", "رقيمو بيرد")}</p>}
        {why && <p className="text-[11px] text-amber-300" dir="auto">{why}</p>}
      </div>
      {showPost && c.post?.picture_url && <img src={c.post.picture_url} alt={c.post.caption?.slice(0, 80) ?? ""} loading="lazy" className="size-12 shrink-0 rounded-lg object-cover" />}
      </div>
      <div className="sm:ps-[3.25rem]">
        {canWrite && c.status !== "replied" && c.status !== "working" && open && (
          <div className="space-y-2 pt-2">
            {c.status === "draft" && c.reply_author === "ai" && <p className="flex items-center gap-1 text-[11px] font-bold text-cyan-300"><Sparkles className="size-3" aria-hidden="true" />{t("Raqimo wrote this. Nothing is sent yet.", "رقيمو كتب ده. لسه مااتبعتش.")}</p>}
            <textarea className={`${input} min-h-20 [field-sizing:content]`} rows={3} maxLength={2200} dir="auto" value={text} onChange={(e) => setText(e.target.value)} placeholder={t(`Answer ${name}…`, `رد على ${name}…`)} aria-label={t(`Answer ${name}`, `رد على ${name}`)} />
            <div className="flex flex-wrap gap-1.5">
              <button className={btnPrimary + " min-h-11"} disabled={!!busy || !text.trim()} onClick={() => void reply()}>{busy === "reply" ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" /> : <Send className="size-3.5 rtl:-scale-x-100" />}{t("Answer in public", "رد قدام الناس")}</button>
              <button className={btnGhost + " min-h-11"} disabled={!!busy} onClick={() => void run("ai", () => socialApi.suggestComment(c.id))}>{busy === "ai" ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" /> : <Sparkles className="size-3.5" />}{text.trim() ? t("Write another", "اكتب غيره") : t("Write it for me", "اكتبه لي")}</button>
            </div>
          </div>
        )}
        <div className="-ms-1.5 flex flex-wrap items-center gap-x-1 pt-1">
          {canWrite && c.status !== "replied" && c.status !== "working" && !open && <button className={small} onClick={() => setOpen(true)}><MessageCircle className="size-3.5" />{t("Reply", "رد")}</button>}
          {canWrite && (c.status === "new" || c.status === "draft") && <button className={small} disabled={!!busy} onClick={() => void run("done", () => socialApi.commentStatus(c.id, "done"))}><Check className="size-3.5" />{t("No answer needed", "مش محتاج رد")}</button>}
          {canWrite && <button className={small} disabled={!!busy} onClick={() => void run("hide", () => socialApi.hideComment(c.id, !c.hidden))}>{c.hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}{c.hidden ? t("Show", "إظهار") : t("Hide", "إخفاء")}</button>}
          {c.post?.permalink && <a className={small} href={c.post.permalink} target="_blank" rel="noreferrer"><ExternalLink className="size-3.5" />{t("Open post", "افتح المنشور")}</a>}
        </div>
      </div>
    </li>
  );
};

/** Comments from every Page and Instagram account in one list. With `postId`, only that post's. */
export const CommentList: React.FC<{ activity: Activity; postId?: string; channelId?: string; onCount?: (n: number) => void }> = ({ activity, postId, channelId, onCount }) => {
  const { t, canWrite } = useCrm();
  const [show, setShow] = useState<"waiting" | "answered" | "all">(postId ? "all" : "waiting");
  const [older, setOlder] = useState<PostComment[]>([]); const [more, setMore] = useState<boolean | null>(null); const [busy, setBusy] = useState(false);
  const list = useLoad(() => socialApi.comments({ status: show, postId, channelId }), [show, postId, channelId]);
  const [edited, setEdited] = useState<Record<string, PostComment>>({});
  useEffect(() => { setOlder([]); setMore(null); setEdited({}); }, [show, postId, channelId]);
  useEffect(() => { if (list.data) onCount?.(list.data.waiting); }, [list.data, onCount]);
  const again = list.reload;
  useEffect(() => { const i = setInterval(() => { if (!document.hidden) void again(); }, 20_000); return () => clearInterval(i); }, [again]);
  const by = new Map(activity.channels.map((c) => [c.id, c]));
  const rows = [...(list.data?.comments ?? []), ...older].map((c) => (edited[c.id] ? { ...edited[c.id], post: c.post } : c));
  const hasMore = more ?? list.data?.more ?? false;
  const next = async () => { setBusy(true); try { const r = await socialApi.comments({ status: show, postId, channelId, before: rows[rows.length - 1].commented_at }); setOlder((o) => [...o, ...r.comments]); setMore(r.more); } catch { setMore(true); } finally { setBusy(false); } };
  const blocked = activity.channels.length > 0 && activity.channels.every((c) => c.missing.some((m) => m === "pages_read_user_content" || m === "instagram_manage_comments"));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">{([["waiting", t("Waiting", "في الانتظار")], ["answered", t("Answered", "تم الرد")], ["all", t("All", "الكل")]] as const).map(([k, l]) => (
        <button key={k} aria-pressed={show === k} onClick={() => setShow(k)} className={`rqx-chip ${show === k ? "is-on" : ""}`}>{l}{k === "waiting" && !!list.data?.waiting && !postId && <span className="ms-1.5 tabular-nums">{list.data.waiting}</span>}</button>
      ))}</div>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : !list.data || (list.loading && !rows.length) ? <Loading /> : rows.length === 0 ? (
        <Empty icon={<MessageCircle className="w-5 h-5" />} title={blocked ? t("Comments are not connected yet", "التعليقات لسه مش مربوطة") : show === "waiting" ? t("No comment is waiting", "مفيش تعليق مستني") : t("No comments yet", "لا توجد تعليقات بعد")}
          hint={blocked ? t("Allow comments in Meta and they appear here with your posts.", "اسمح بالتعليقات من Meta وهتظهر هنا مع منشوراتك.") : t("New comments from Facebook and Instagram appear here by themselves.", "التعليقات الجديدة من فيسبوك وإنستجرام بتظهر هنا لوحدها.")} />
      ) : (
        <ul className={`space-y-2 ${list.loading ? "opacity-60" : ""}`} aria-busy={list.loading}>{rows.map((c) => <CommentRow key={c.id} c={c} ch={by.get(c.channel_id)} canWrite={canWrite} showPost={!postId} onChange={(n) => { setEdited((e) => ({ ...e, [n.id]: n })); void again(); }} />)}</ul>
      )}
      {hasMore && rows.length > 0 && <button className={btnGhost + " min-h-11"} disabled={busy} onClick={() => void next()}>{t("Older comments", "تعليقات أقدم")}</button>}
    </div>
  );
};

export const CommentsTab: React.FC<{ activity: Activity; reload: () => void; onConnect?: () => void; onCount: (n: number) => void }> = ({ activity, reload, onConnect, onCount }) => {
  const { t, role } = useCrm();
  return (
    <div className="space-y-4">
      <MissingNotice channels={activity.channels} what="comments" onConnect={onConnect} />
      <section className={card + " space-y-3"}>
        <h2 className="flex items-center gap-2 text-sm font-black text-white"><Bot className="size-4 text-cyan-400" aria-hidden="true" />{t("Who answers comments", "مين بيرد على التعليقات")}</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{activity.channels.map((c) => <ModePicker key={c.id} ch={c} canEdit={role === "owner" || role === "admin"} onSaved={reload} />)}</div>
      </section>
      <section className={card}><CommentList activity={activity} onCount={onCount} /></section>
    </div>
  );
};
