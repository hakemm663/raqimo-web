import { DateTimeField } from "@/src/components/ui/date-field";
import { SelectField } from "@/src/components/ui/select-field";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, CalendarClock, Check, CircleDashed, Clapperboard, ExternalLink, Loader2, Play, Globe, Image as ImageIcon, Megaphone, Pencil, Plus, Send, Sparkles, Trash2, Upload, UserRound, X } from "lucide-react";
import { raqimoApi } from "../../lib/api";
import { askRaqimo } from "../ai/agentApi";
import { PageHeader } from "../components/shared/PageHeader";
import { Badge, btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, useLoad } from "../hr/ui";
import { srcLabel, Stat, useCrm } from "../crm/shared";
import { BrandIcon } from "./brands";
import { CreativePrompts } from "./CreativePrompts";
import { addPicture, readCard, siteIn } from "./postCard";
import { useApp } from "../../context/AppContext";
import { Channel, Post, socialApi } from "./socialApi";
import { PostPreview } from "./PostPreview";
import { CommentsTab } from "./PostComments";
import { PostResults } from "./PostResults";
import { type PublishTab, TAB_EVENT, takeTab } from "./postActivity";
import { ShareStatus, StatusButton } from "./ShareStatus";
import { clock, frameAt, isVideoFile, isVideoUrl, openVideo, videoAdvice, videoProblem, videoType, type VideoInfo } from "./postMedia";
import { ConnectFirst, useMetaReturnToast } from "./SocialChannelsPage";

const STATUS_TONE: Record<Post["status"], "grey" | "cyan" | "amber" | "green" | "rose"> = { draft: "grey", scheduled: "cyan", publishing: "amber", published: "green", partly_failed: "amber", failed: "rose" };

const STATUS_WORD: Record<Post["status"], [string, string]> = { draft: ["Draft", "مسودة"], scheduled: ["Scheduled", "مجدول"], publishing: ["Publishing", "جارٍ النشر"], published: ["Published", "منشور"], partly_failed: ["Partly published", "نُشر جزئيًا"], failed: ["Not published", "لم يُنشر"] };

const FORMATS = [
  { key: "post", icon: ImageIcon, name: ["Post", "منشور"], hint: ["A picture or text in the feed", "صورة أو نص في الصفحة"] },
  { key: "reel", icon: Clapperboard, name: ["Reel", "ريل"], hint: ["A tall video, 3 to 90 seconds", "فيديو بالطول، من 3 لـ 90 ثانية"] },
  { key: "story", icon: CircleDashed, name: ["Story", "ستوري"], hint: ["Up to 60 seconds, gone after 24 hours", "لحد 60 ثانية، وبيختفي بعد 24 ساعة"] },
] as const satisfies readonly { key: Post["format"]; icon: unknown; name: readonly [string, string]; hint: readonly [string, string] }[];

/** Only the Meta apps have a brand mark; a lead from the website or a friend must not wear Facebook's. */
const SourceIcon: React.FC<{ source: string }> = ({ source }) => {
  const brand = source.startsWith("instagram") ? "instagram" : source.startsWith("whatsapp") ? "whatsapp" : source.startsWith("messenger") ? "messenger" : /^(facebook|meta)/.test(source) ? "facebook" : null;
  return brand ? <BrandIcon brand={brand} size={12} /> : source === "website" ? <Globe className="w-3 h-3" /> : <UserRound className="w-3 h-3" />;
};

const isAiPost = (p: Post) => p.source === "ai" || p.created_by_ai === true;

/** A local datetime-local value ("YYYY-MM-DDTHH:mm") for an ISO time. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso); const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

interface Service { id: string; name: string; price: number | null; description: string | null }

/** The business's own services/products, so a post is grounded in what it really sells. */
function useServices() {
  const [list, setList] = useState<Service[] | null>(null);
  useEffect(() => {
    let on = true;
    raqimoApi.listProducts({ limit: 100 }).then((r) => {
      if (!on) return;
      const rows: any[] = r.success ? (Array.isArray(r.data) ? r.data : r.data?.data ?? []) : [];
      setList(rows.filter((x) => x && x.id && x.name).map((x) => ({ id: String(x.id), name: String(x.name), price: x.price != null ? Number(x.price) : x.unit_price != null ? Number(x.unit_price) : null, description: x.description ? String(x.description) : null })));
    }).catch(() => on && setList([]));
    return () => { on = false; };
  }, []);
  return list;
}

/** A picture, or a quiet placeholder when the address is not one. */
const Thumb: React.FC<{ url: string | null; label: string; video?: boolean }> = ({ url, label, video }) => {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [url]);
  if (url && !bad) return (
    <span className="relative block size-16 shrink-0"><img src={url} alt="" onError={() => setBad(true)} className="size-full rounded-xl object-cover" />
      {video && <span className="absolute inset-0 m-auto grid size-7 place-items-center rounded-full" style={{ background: "rgba(0,0,0,.6)", color: "#fff" }}><Play className="size-3.5" aria-hidden="true" /></span>}</span>
  );
  return <div className="w-16 h-16 rounded-xl bg-white/5 flex flex-col items-center justify-center gap-1 shrink-0 text-center text-[10px] leading-tight text-white/60">{video ? <Clapperboard className="w-4 h-4" aria-hidden="true" /> : <ImageIcon className="w-4 h-4" aria-hidden="true" />}{url ? label : null}</div>;
};

/** Is there a picture at this address? For safety the site shows pictures only from trusted places, so an address that ends like a picture is "unseen", not wrong. */
function usePictureCheck(url: string): "none" | "checking" | "ok" | "unseen" | "bad" {
  const [s, setS] = useState<{ url: string; ok: boolean } | null>(null);
  const u = url.trim();
  useEffect(() => {
    if (!u) return;
    if (!/^https:\/\/\S+$/.test(u)) { setS({ url: u, ok: false }); return; }
    let on = true; const img = new Image();
    const i = setTimeout(() => { img.onload = () => on && setS({ url: u, ok: true }); img.onerror = () => on && setS({ url: u, ok: false }); img.src = u; }, 400);
    return () => { on = false; clearTimeout(i); };
  }, [u]);
  return !u ? "none" : s?.url !== u ? "checking" : s.ok ? "ok" : /^https:\/\/[^?#]+\.(jpe?g|png|webp)([?#]|$)/i.test(u) ? "unseen" : "bad";
}

const Composer: React.FC<{ channels: Channel[]; initial?: Post | null; onClose: () => void; onSaved: () => void }> = ({ channels, initial, onClose, onSaved }) => {
  const [toStatus, setToStatus] = useState(false);
  const { t, fail, pushToast, money, role } = useCrm();
  // Publishing and scheduling go out to the public page: owner/admin only (sales save drafts for approval).
  const canPublish = role === "owner" || role === "admin";
  const pubs = channels.filter((c) => c.platform !== "whatsapp" && c.status === "active");
  const [f, setF] = useState({
    caption: initial?.caption ?? "", mediaUrl: initial?.media_url ?? "", linkUrl: initial?.link_url ?? "", when: toLocalInput(initial?.scheduled_at ?? null),
    ids: initial?.channel_ids?.length ? initial.channel_ids.filter((id) => pubs.some((c) => c.id === id)) : pubs.map((c) => c.id),
  });
  const [format, setFormat] = useState<Post["format"]>(initial?.format ?? "post");
  const [cover, setCover] = useState<string | null>(initial?.cover_url ?? null);
  const services = useServices();
  const [serviceId, setServiceId] = useState("");
  const service = services?.find((x) => x.id === serviceId) ?? null;
  const insertService = () => {
    if (!service) return;
    const lines = [service.name, service.description, service.price != null ? `${t("Price", "السعر")}: ${money(service.price)}` : null].filter(Boolean).join("\n");
    setF((x) => ({ ...x, caption: x.caption.trim() ? `${x.caption.trim()}\n\n${lines}` : lines }));
  };
  const askAi = () => {
    // Raqimo AI writes it from the business's real services and prepares a post for approval.
    const what = service ? t(`my service "${service.name}"${service.price != null ? ` (${money(service.price)})` : ""}`, `خدمتي "${service.name}"${service.price != null ? ` (${money(service.price)})` : ""}`) : t("one of my services", "إحدى خدماتي");
    askRaqimo(t(`Write a Facebook and Instagram post about ${what}. Use only my real services, prices and website knowledge. Save it as a draft for my approval.`,
      `اكتب منشور فيسبوك وإنستجرام عن ${what}. استخدم خدماتي وأسعاري ومعلومات موقعي الحقيقية فقط. احفظه كمسودة لموافقتي.`));
    onClose();
  };
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { business } = useApp();
  const drawn = initial?.creative?.card ? readCard(initial.creative.card.headline, initial.creative.card.rows) : null;
  const makePicture = async () => {
    if (!drawn || !initial) return;
    setUploading(true);
    try { const url = await addPicture(initial, drawn, { name: business.businessName || "", logoUrl: business.logoUrl, site: siteIn(f.caption) }); setF((x) => ({ ...x, mediaUrl: url })); } catch (e) { fail(e); } finally { setUploading(false); }
  };
  const picker = useRef<HTMLInputElement>(null);
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try { const url = await socialApi.uploadPostImage(file); clearVideo(); setF((x) => ({ ...x, mediaUrl: url })); if (format === "reel") setFormat("post"); } catch (e) { fail(e); } finally { setUploading(false); }
  };
  // A chosen video plays from the computer while it uploads, so the owner can pick its cover meanwhile.
  const [clip, setClip] = useState<{ src: string; info: VideoInfo; player: HTMLVideoElement } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [frame, setFrame] = useState<{ at: number; src: string; blob: Blob } | null>(null);
  const running = useRef<AbortController | null>(null);
  const urls = useRef<string[]>([]);
  const local = (b: Blob) => { const u = URL.createObjectURL(b); urls.current.push(u); return u; };
  useEffect(() => () => { running.current?.abort(); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  function clearVideo() { running.current?.abort(); running.current = null; setClip(null); setFrame(null); setProgress(null); setCover(null); }
  const removeMedia = () => { clearVideo(); setF((x) => ({ ...x, mediaUrl: "" })); };
  const facebook = pubs.some((c) => f.ids.includes(c.id) && c.platform === "messenger");
  const uploadVideo = async (file: File) => {
    const type = videoType(file);
    if (!type) return pushToast(t("Use an MP4 or MOV video.", "استخدم فيديو MP4 أو MOV."), "error");
    const as = format === "story" ? "story" : "reel";
    const src = local(file);
    let player: HTMLVideoElement;
    try { player = await openVideo(src); } catch { return pushToast(t("This browser can't open the video. Save it as MP4 (H.264) and try again.", "المتصفح مش قادر يفتح الفيديو. احفظه MP4 (H.264) وجرّب تاني."), "error"); }
    const info = { seconds: player.duration, width: player.videoWidth, height: player.videoHeight, bytes: file.size };
    // Facebook's shape rule can still be solved by turning Facebook off, so only the rest stops the upload.
    const no = videoProblem(info, as, false, t);
    if (no) return pushToast(no, "error");
    clearVideo();
    const stop = new AbortController(); running.current = stop;
    setFormat(as); setClip({ src, info, player }); setProgress(0); setF((x) => ({ ...x, mediaUrl: "" }));
    frameAt(player, Math.min(1, info.seconds / 2)).then((blob) => { if (!stop.signal.aborted) setFrame({ at: Math.min(1, info.seconds / 2), src: local(blob), blob }); }).catch(() => undefined);
    try {
      const url = await socialApi.uploadPostVideo(file, type, (n) => { if (!stop.signal.aborted) setProgress(n); }, stop.signal);
      if (!stop.signal.aborted) setF((x) => ({ ...x, mediaUrl: url }));
    } catch (e) { if (!stop.signal.aborted) { clearVideo(); fail(e); } return; }
    if (running.current === stop) setProgress(null);
  };
  const seek = useRef(0);
  const pickFrame = (at: number) => {
    if (!clip) return;
    setFrame((x) => (x ? { ...x, at } : x));
    const n = ++seek.current;
    setTimeout(() => { if (n === seek.current) frameAt(clip.player, at).then((blob) => { if (n === seek.current) setFrame({ at, src: local(blob), blob }); }).catch(() => undefined); }, 120);
  };
  const video = !!clip || isVideoUrl(f.mediaUrl);
  const shape = clip ? videoProblem(clip.info, format, facebook, t) : null;
  const picture = usePictureCheck(video ? "" : f.mediaUrl);
  const [over, setOver] = useState(false);
  const drop = (files?: FileList | null) => { const x = [...(files ?? [])].find((y) => y.type.startsWith("image/") || isVideoFile(y)); if (x) void (isVideoFile(x) ? uploadVideo(x) : upload(x)); else if (files?.length) pushToast(t("This is not a picture or a video.", "الملف ده مش صورة ولا فيديو."), "error"); };
  // A copied picture (Cmd+V) lands here too, wherever the cursor is. Copied text still pastes as text.
  const dropRef = useRef(drop); dropRef.current = drop;
  useEffect(() => {
    if (!canPublish) return;
    const paste = (e: ClipboardEvent) => { if ([...(e.clipboardData?.files ?? [])].some((x) => x.type.startsWith("image/") || isVideoFile(x))) { e.preventDefault(); dropRef.current(e.clipboardData?.files); } };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [canPublish]);
  const needsImage = format === "post" && pubs.some((c) => f.ids.includes(c.id) && c.platform === "instagram") && !f.mediaUrl.trim();
  const save = async (mode: "now" | "schedule" | "draft") => {
    if (!f.caption.trim() && !f.mediaUrl.trim()) return pushToast(t("Write something or add an image.", "اكتب نصًا أو أضف صورة."), "error");
    if (mode !== "draft" && !f.ids.length) return pushToast(t("Pick where to post.", "اختر مكان النشر."), "error");
    if (mode !== "draft" && (picture === "checking" || picture === "bad")) return pushToast(picture === "checking" ? t("Still checking the picture. Try again in a second.", "ما زلنا نراجع الصورة. حاول بعد ثانية.") : t("The picture link does not open a picture. Upload the picture instead.", "رابط الصورة لا يفتح صورة. ارفع الصورة نفسها."), "error");
    if (progress !== null) return pushToast(t("The video is still uploading.", "الفيديو لسه بيترفع."), "error");
    if (mode !== "draft" && format === "reel" && !video) return pushToast(t("A Reel needs a video.", "الريل محتاج فيديو."), "error");
    if (mode !== "draft" && format === "story" && !f.mediaUrl.trim()) return pushToast(t("A Story needs a picture or a video.", "الستوري محتاج صورة أو فيديو."), "error");
    if (video && format === "post") return pushToast(t("A video goes out as a Reel or a Story.", "الفيديو بينزل ريل أو ستوري."), "error");
    if (mode !== "draft" && shape) return pushToast(shape, "error");
    if (needsImage && mode !== "draft") return pushToast(t("Instagram needs an image.", "إنستجرام يحتاج صورة."), "error");
    if (mode === "schedule" && (!f.when || Date.parse(f.when) < Date.now() + 5 * 60_000)) return pushToast(t("Pick a time at least 5 minutes from now.", "اختر وقتًا بعد 5 دقائق على الأقل."), "error");
    setBusy(true);
    try {
      const coverUrl = video ? (frame ? await socialApi.uploadPostImage(frame.blob) : cover) : null;
      const body = { caption: initial ? f.caption.trim() : f.caption.trim() || undefined, format, coverUrl, mediaUrl: f.mediaUrl.trim() || null, linkUrl: f.linkUrl.trim() || null,
        channelIds: f.ids, scheduledAt: mode === "schedule" ? new Date(f.when).toISOString() : null };
      const p = initial ? await socialApi.updatePost(initial.id, body) : await socialApi.createPost(body);
      if (mode === "now") {
        const r = await socialApi.publish(p.id);
        if (r.status === "publishing") pushToast(t("On its way. Facebook and Instagram need a minute or more; we'll tell you when it is out.", "في الطريق. فيسبوك وإنستجرام محتاجين دقيقة أو أكتر، وهنبلغك لما ينزل."), "success");
        else pushToast(r.status === "published" ? t("Published.", "تم النشر.") : t("Some channels failed — see the post.", "فشل النشر في بعض القنوات."), r.status === "published" ? "success" : "warning");
      } else pushToast(mode === "schedule" ? t("Scheduled.", "تمت الجدولة.") : t("Saved as draft.", "تم الحفظ كمسودة."), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t("Review post", "مراجعة المنشور") : t("New post", "منشور جديد")} onClose={onClose} wide="xl">
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-6 lg:space-y-0">
      <div className="min-w-0 space-y-4">
      {initial && isAiPost(initial) && (
        <p className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-200 flex items-start gap-2"><Sparkles className="w-4 h-4 shrink-0" />
          {t("Raqimo AI drafted this from your services. Check the text, then publish, schedule or keep it as a draft.", "كتب رقيمو هذا من خدماتك. راجع النص ثم انشر أو جدول أو احتفظ به كمسودة.")}</p>
      )}
      <div className="p-3 rounded-2xl rq-inset border border-white/10 space-y-2">
        <p className="text-[11px] font-bold text-white/60">{t("Write about one of your services", "اكتب عن إحدى خدماتك")}</p>
        {services === null ? <p className="text-[11px] text-white/40">{t("Loading your services…", "جارٍ تحميل خدماتك…")}</p>
          : services.length === 0 ? <p className="text-[11px] text-white/40">{t("Add your services in Products & Services so posts and the AI use your real prices.", "أضف خدماتك في المنتجات والخدمات لتستخدم المنشورات والمساعد أسعارك الحقيقية.")}</p>
          : (
            <div className="flex flex-col sm:flex-row gap-2">
              <SelectField className={input + " flex-1 min-h-11"} value={serviceId} onChange={(e) => setServiceId(e.target.value)} aria-label={t("Service", "الخدمة")}>
                <option value="">{t("Pick a service…", "اختر خدمة…")}</option>
                {services.map((x) => <option key={x.id} value={x.id}>{x.name}{x.price != null ? ` — ${money(x.price)}` : ""}</option>)}
              </SelectField>
              <button type="button" className={btnGhost + " min-h-11"} disabled={!service} onClick={insertService}><Plus className="w-3.5 h-3.5" />{t("Insert details", "أدرج التفاصيل")}</button>
            </div>
          )}
        <button type="button" className={btnGhost + " w-full min-h-11"} onClick={askAi} data-testid="post-ask-ai"><Sparkles className="w-3.5 h-3.5 text-cyan-400" />{t("Let Raqimo AI write it", "دع رقيمو يكتبه")}</button>
      </div>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("Kind of post", "نوع المنشور")}>
        {FORMATS.map(({ key, icon: Icon, name, hint }) => (
          <button key={key} type="button" role="radio" aria-checked={format === key} data-testid={`format-${key}`} onClick={() => setFormat(key)}
            className={`min-h-16 rounded-2xl border p-2.5 text-start cursor-pointer ${format === key ? "border-cyan-400 bg-cyan-500/15" : "border-white/10 bg-white/5 hover:bg-white/10"}`}>
            <span className="flex items-center gap-1.5 text-xs font-bold text-white"><Icon className="size-4 text-cyan-400" aria-hidden="true" />{t(name[0], name[1])}</span>
            <span className="mt-1 hidden text-[11px] leading-snug text-white/60 sm:block">{t(hint[0], hint[1])}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {pubs.map((c) => { const on = f.ids.includes(c.id); return (
          <button key={c.id} onClick={() => setF({ ...f, ids: on ? f.ids.filter((x) => x !== c.id) : [...f.ids, c.id] })}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${on ? "bg-white/10 border-white/30 text-white" : "border-white/10 text-white/40"}`}>
            <BrandIcon brand={c.platform === "messenger" ? "facebook" : "instagram"} size={16} />{c.name}{on && <Check className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
        ); })}
      </div>
      {format === "story" ? <p className="text-xs text-white/65">{t("A Story goes out without text. Put your words on the picture or the video.", "الستوري بينزل من غير نص. اكتب كلامك على الصورة أو الفيديو نفسه.")}</p> : <Field label={t("Caption", "النص")}><textarea className={input} rows={5} maxLength={2200} value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} dir="auto" /></Field>}
      {canPublish && <>
        <input ref={picker} type="file" accept={format === "reel" ? "video/mp4,video/quicktime" : format === "story" ? "image/*,video/mp4,video/quicktime" : "image/*"} className="hidden" data-testid="post-image-file" onChange={(e) => { drop(e.target.files); e.target.value = ""; }} />
        <button type="button" className={`w-full min-h-24 rounded-2xl border border-dashed p-4 text-xs font-bold flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${over ? "border-cyan-400 bg-cyan-500/15 text-white" : "border-cyan-500/50 bg-cyan-500/5 hover:bg-cyan-500/10 text-white/80"}`} disabled={uploading} onClick={() => picker.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); drop(e.dataTransfer.files); }}><Upload className="w-5 h-5 text-cyan-400" aria-hidden="true" />{uploading ? t("Uploading…", "جارٍ الرفع…") : format === "reel" ? (video ? t("Choose another video", "اختر فيديو آخر") : t("Upload a video", "ارفع فيديو")) : format === "story" ? (f.mediaUrl || video ? t("Choose another picture or video", "اختر صورة أو فيديو آخر") : t("Upload a picture or a video", "ارفع صورة أو فيديو")) : f.mediaUrl ? t("Upload another picture", "ارفع صورة أخرى") : t("Upload a picture", "ارفع صورة")}
          {!uploading && <span className="font-medium text-white/60">{t("Click to choose, drag it here, or copy it and press Ctrl or Cmd + V", "اضغط للاختيار، أو اسحبها هنا، أو انسخها واضغط Ctrl أو Cmd مع V")}</span>}</button>
        {format !== "post" && !video && <p className="text-[11px] text-white/60">{t("MP4 or MOV, up to 50 MB, tall 9:16.", "MP4 أو MOV، لحد 50 ميجا، بالطول 9:16.")}</p>}
      </>}
      {progress !== null && (
        <div className="space-y-1.5" role="status" data-testid="video-progress">
          <div className="flex items-center justify-between gap-2 text-xs text-white/80"><span>{progress < 1 ? t("Uploading the video…", "جارٍ رفع الفيديو…") : t("Almost done…", "خلاص تقريبًا…")} <b dir="ltr">{Math.round(progress * 100)}%</b></span>
            <button type="button" className="inline-flex min-h-11 items-center gap-1 px-2 font-bold text-white/80 cursor-pointer" onClick={removeMedia}><X className="size-3.5" aria-hidden="true" />{t("Stop", "إيقاف")}</button></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-brand-gradient transition-[width]" style={{ width: `${Math.max(2, progress * 100)}%` }} /></div>
        </div>
      )}
      {clip && (
        <div className="space-y-2 rounded-2xl rq-inset border border-white/10 p-3" data-testid="video-tools">
          <p className="text-xs text-white/70"><bdi dir="ltr">{clock(clip.info.seconds)} · {clip.info.width} × {clip.info.height} · {(clip.info.bytes / 1048576).toFixed(1)} MB</bdi></p>
          {shape ? <p role="alert" className="text-xs text-amber-200">{shape}</p> : videoAdvice(clip.info, t) && <p className="text-xs text-amber-200">{videoAdvice(clip.info, t)}</p>}
          {format === "reel" && frame && <label className="flex items-center gap-3 text-xs text-white/80"><img src={frame.src} alt="" className="h-20 w-12 shrink-0 rounded-lg object-cover" />
            <span className="min-w-0 flex-1 space-y-1"><span className="block font-bold">{t("Cover: move to pick the picture", "الغلاف: حرّك لاختيار الصورة")}</span>
              <input type="range" dir="ltr" min={0} max={clip.info.seconds} step={0.1} value={frame.at} onChange={(e) => pickFrame(Number(e.target.value))} aria-valuetext={clock(frame.at)} className="h-11 w-full accent-cyan-400 cursor-pointer" data-testid="cover-range" /></span></label>}
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        {!video && format !== "reel" && <Field label={t("Or a link to a picture", "أو رابط صورة")} hint={needsImage ? t("Required for Instagram.", "مطلوب لإنستجرام.") : undefined}><input className={input} dir="ltr" value={f.mediaUrl} onChange={(e) => setF({ ...f, mediaUrl: e.target.value })} placeholder="https://…" /></Field>}
        {format !== "story" && <Field label={t("Link (optional)", "رابط (اختياري)")}><input className={input} dir="ltr" value={f.linkUrl} onChange={(e) => setF({ ...f, linkUrl: e.target.value })} placeholder="https://…" /></Field>}
        {canPublish && <Field label={t("Schedule for", "جدولة في")}><DateTimeField className={input} value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></Field>}
      </div>
      {canPublish && drawn && !f.mediaUrl.trim() && !video && format === "post" && <button type="button" className={btnGhost + " w-full min-h-11"} disabled={uploading} onClick={() => void makePicture()} data-testid="make-picture"><ImageIcon className="w-3.5 h-3.5" />{t("Make the picture", "اعمل الصورة")}</button>}
      {!f.mediaUrl.trim() && !video && <CreativePrompts image={initial?.creative?.image_prompt} video={initial?.creative?.video_prompt} t={t} />}
      {picture === "bad" && <p role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">{t("This link opens a page, not a picture. Save the picture on your computer, then upload it here.", "هذا الرابط يفتح صفحة وليس صورة. احفظ الصورة على جهازك ثم ارفعها هنا.")}</p>}
      {picture === "unseen" && <p role="status" className="text-xs text-white/65">{t("Raqimo cannot show this picture here. To see it before you publish, upload it.", "لا يمكن لرقيمو عرض هذه الصورة هنا. لتراها قبل النشر، ارفعها.")}</p>}
      </div>
      <aside className={`space-y-3 lg:sticky lg:top-0 lg:self-start ${picture === "ok" || video ? "" : "hidden lg:block"}`}>
        <PostPreview format={format} caption={f.caption} link={f.linkUrl} media={clip?.src ?? (video || picture === "ok" ? f.mediaUrl : null)} video={video} cover={frame?.src ?? cover} channels={pubs.filter((c) => f.ids.includes(c.id))} t={t} />
        {canPublish && (picture === "ok" || video) && <button type="button" className={btnGhost + " mx-auto min-h-11"} onClick={removeMedia}><Trash2 className="w-3.5 h-3.5" />{video ? t("Remove the video", "احذف الفيديو") : t("Remove the picture", "احذف الصورة")}</button>}
        {f.mediaUrl.trim() && (picture === "ok" || video) && <div className="flex justify-center"><StatusButton label onClick={() => setToStatus(true)} /></div>}
        {toStatus && <ShareStatus url={f.mediaUrl.trim()} video={video} caption={format === "story" ? "" : f.caption} onClose={() => setToStatus(false)} />}
      </aside>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button className={btnGhost} disabled={busy} onClick={() => save("draft")}>{t("Save draft", "حفظ كمسودة")}</button>
        {canPublish ? <>
          <button className={btnGhost} disabled={busy || !f.when} onClick={() => save("schedule")}><CalendarClock className="w-3.5 h-3.5" />{t("Schedule", "جدولة")}</button>
          <button className={btnPrimary} disabled={busy} onClick={() => save("now")}><Send className="w-3.5 h-3.5" />{t("Publish now", "انشر الآن")}</button>
        </> : <p className="text-[11px] text-white/50 self-center">{t("The owner or an admin publishes drafts.", "المالك أو المسؤول ينشر المسودات.")}</p>}
      </div>
    </Modal>
  );
};

export const PublishingAdsPage: React.FC = () => {
  const { t, isAr, money, canWrite, role, fail } = useCrm();
  const finance = role === "owner" || role === "admin" || role === "accountant";
  const [tab, setTab] = useState<PublishTab>(() => takeTab() ?? "posts");
  useEffect(() => { const go = () => { const to = takeTab(); if (to) setTab(to); }; window.addEventListener(TAB_EVENT, go); return () => window.removeEventListener(TAB_EVENT, go); }, []);
  const [days, setDays] = useState(30);
  const [waiting, setWaiting] = useState(0);
  const st = useLoad(() => socialApi.status(), []);
  const pubChannels = (st.data?.channels ?? []).filter((c) => c.status === "active" && c.platform !== "whatsapp");
  const posts = useLoad(() => socialApi.posts(), [], pubChannels.length > 0);
  const ads = useLoad(() => socialApi.ads(days), [days], finance && tab === "results");
  const activity = useLoad(() => socialApi.activity(days), [days], pubChannels.length > 0 && tab !== "posts");
  // Read Meta now when somebody looks, then show what came in.
  const look = tab !== "posts" && pubChannels.length > 0; const freshen = activity.reload;
  useEffect(() => { if (!look) return; let on = true; socialApi.syncActivity().then((r) => { if (on && r.synced) void freshen(); }, () => undefined); return () => { on = false; }; }, [look, freshen]);
  const [composing, setComposing] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);
  const [toStatus, setToStatus] = useState<Post | null>(null);
  const aiDrafts = (posts.data ?? []).filter((p) => p.status === "draft" && isAiPost(p)).length;
  useMetaReturnToast();
  // A Reel takes Meta a minute or more: look again by itself until it is out.
  const going = (posts.data ?? []).some((p) => p.status === "publishing");
  const again = posts.reload;
  useEffect(() => { if (!going) return; const i = setInterval(() => { if (!document.hidden) void again(); }, 6000); return () => clearInterval(i); }, [going, again]);
  const chById = useMemo(() => new Map((st.data?.channels ?? []).map((c) => [c.id, c])), [st.data]);
  const publish = async (p: Post) => { try { await socialApi.publish(p.id); void posts.reload(); } catch (e) { fail(e); } };
  const admin = role === "owner" || role === "admin";
  const reconnect = async () => { try { window.location.href = (await socialApi.connectUrl()).url; } catch (e) { fail(e); } };
  const remove = async (p: Post) => { try { await socialApi.removePost(p.id); void posts.reload(); } catch (e) { fail(e); } };

  return (
    <div className="space-y-5 pb-12">
      <PageHeader icon={<Megaphone className="w-5 h-5" />} breadcrumb={t("Sales & Social / Publishing & Ads", "المبيعات / النشر والإعلانات")}
        title={t("Publishing & Ads", "النشر والإعلانات")}
        subtitle={t("Post to Facebook and Instagram, answer comments, and see what brings people and money.", "انشر على فيسبوك وإنستجرام، رد على التعليقات، واعرف إيه بيجيب ناس وفلوس.")}
        actions={canWrite && pubChannels.length > 0 && tab === "posts" && <button className={btnPrimary} onClick={() => setComposing(true)}><Plus className="w-3.5 h-3.5" />{t("New post", "منشور جديد")}</button>} />
      <div className="flex flex-wrap gap-1.5">
        {([["posts", t("Posts", "المنشورات")], ["comments", t("Comments", "التعليقات")], ["results", t("Results & ads", "النتائج والإعلانات")]] as const).filter(([k]) => k !== "comments" || role !== "accountant").map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`rqx-chip ${tab === k ? "is-on" : ""}`}>{l}{k === "comments" && waiting > 0 && <span className="ms-1.5 tabular-nums">{waiting}</span>}</button>
        ))}
      </div>

      {st.error ? <ErrorBox message={st.error} onRetry={st.reload} /> : !st.data ? <Loading /> : tab === "posts" ? (
        pubChannels.length === 0 ? <ConnectFirst what="publishing" /> : (
          <div className={card + " space-y-3"}>
            {aiDrafts > 0 && (
              <p className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-200 flex items-center gap-2" data-testid="ai-drafts-banner"><Sparkles className="w-4 h-4 shrink-0" />
                {t(`Raqimo AI drafted ${aiDrafts} post${aiDrafts === 1 ? "" : "s"} for you. Review, then publish or schedule.`, `كتب رقيمو ${aiDrafts} منشور لك. راجعها ثم انشر أو جدول.`)}</p>
            )}
            {posts.error ? <ErrorBox message={posts.error} onRetry={posts.reload} /> : !posts.data ? <Loading /> : posts.data.length === 0 ? (
              <Empty icon={<Megaphone className="w-5 h-5" />} title={t("No posts yet", "لا توجد منشورات")} hint={t("Write once, post to Facebook and Instagram together.", "اكتب مرة وانشر على فيسبوك وإنستجرام معًا.")}
                action={canWrite && <button className={btnPrimary} onClick={() => setComposing(true)}><Plus className="w-3.5 h-3.5" />{t("New post", "منشور جديد")}</button>} />
            ) : (
              <ul className="space-y-2">{posts.data.map((p) => (
                <li key={p.id} className="flex flex-wrap items-start gap-3 p-3 rounded-2xl rq-inset border border-white/5">
                  <Thumb url={isVideoUrl(p.media_url) ? p.cover_url ?? null : p.media_url} video={isVideoUrl(p.media_url)} label={t("No picture", "بلا صورة")} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-white line-clamp-2" dir="auto">{(p.format === "story" ? null : p.caption?.replace(/\s*\n+\s*/g, " · ")) || (p.format === "story" ? t("Story", "ستوري") : p.format === "reel" ? t("Reel", "ريل") : "—")}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-white/50">
                      <Badge tone={STATUS_TONE[p.status]}>{t(...STATUS_WORD[p.status])}</Badge>
                      {(p.format === "reel" || p.format === "story") && <Badge>{p.format === "reel" ? t("Reel", "ريل") : t("Story", "ستوري")}</Badge>}
                      {p.status === "publishing" && <span role="status" className="inline-flex items-center gap-1 text-white/70"><Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />{t("Facebook and Instagram are preparing it", "فيسبوك وإنستجرام بيجهزوه")}</span>}
                      {isAiPost(p) && <Badge tone="cyan"><span className="inline-flex items-center gap-1"><Sparkles className="w-3 h-3" />{t("Drafted by Raqimo AI", "كتبه رقيمو")}</span></Badge>}
                      {p.scheduled_at && p.status === "scheduled" && <span>{t("for", "في")} {new Date(p.scheduled_at).toLocaleString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" })}</span>}
                      {p.status === "draft" && p.creative?.publish_on && <span>{t("Suggested day:", "اليوم المقترح:")} {fmtDate(p.creative.publish_on, isAr)}</span>}
                      {p.published_at && <span>{fmtDate(p.published_at, isAr)}</span>}
                      {p.channel_ids.map((id) => { const c = chById.get(id); const r = p.results.find((x) => x.channelId === id); return c ? (
                        <span key={id} className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md ${r?.status === "failed" ? "bg-rose-500/10 text-rose-300" : "bg-white/5"}`} title={r?.error}>
                          <BrandIcon brand={c.platform === "messenger" ? "facebook" : "instagram"} size={11} />
                          {r?.url ? <a href={r.url} target="_blank" rel="noreferrer" className="underline flex items-center gap-0.5">{t("view", "عرض")}<ExternalLink className="w-2.5 h-2.5" /></a> : r?.status === "failed" ? t("failed", "فشل") : c.name}
                        </span>
                      ) : null; })}
                    </div>
                  </div>
                  <div className="ms-auto flex gap-1.5 shrink-0">
                  {p.media_url && <StatusButton onClick={() => setToStatus(p)} />}
                  {canWrite && ["draft", "scheduled", "failed"].includes(p.status) && <>
                    {(role === "owner" || role === "admin") && <button className={btnPrimary + " min-h-11 min-w-11"} onClick={() => publish(p)} aria-label={t("Publish now", "انشر الآن")} title={t("Publish now", "انشر الآن")}><Send className="w-3.5 h-3.5" /></button>}
                    {p.status !== "failed" && <button className={btnGhost + " min-h-11 min-w-11"} onClick={() => setEditing(p)} aria-label={t("Review & schedule", "مراجعة وجدولة")} title={t("Review & schedule", "مراجعة وجدولة")}><Pencil className="w-3.5 h-3.5" /></button>}
                    <button className={btnDanger + " min-h-11 min-w-11"} onClick={() => remove(p)} aria-label={t("Delete", "حذف")} title={t("Delete", "حذف")}><Trash2 className="w-3.5 h-3.5" /></button>
                  </>}
                  </div>
                </li>
              ))}</ul>
            )}
          </div>
        )
      ) : pubChannels.length === 0 && (tab === "comments" || !finance) ? <ConnectFirst what="publishing" /> : tab === "comments" ? (
        activity.error ? <ErrorBox message={activity.error} onRetry={activity.reload} /> : !activity.data ? <Loading /> : <CommentsTab activity={activity.data} reload={activity.reload} onConnect={admin ? reconnect : undefined} onCount={setWaiting} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">{[7, 30, 90].map((d) => <button key={d} aria-pressed={days === d} onClick={() => setDays(d)} className={`min-h-10 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${days === d ? "bg-white/10 border-white/30 text-white" : "border-white/10 text-white/50"}`}>{t(`Last ${d} days`, `آخر ${d} يوم`)}</button>)}</div>
          {pubChannels.length > 0 && (activity.error ? <ErrorBox message={activity.error} onRetry={activity.reload} /> : !activity.data ? <Loading /> : <PostResults activity={activity.data} busy={activity.loading} onConnect={admin ? reconnect : undefined} />)}
          {!finance ? null : ads.error ? <ErrorBox message={ads.error} onRetry={ads.reload} /> : !ads.data ? <Loading /> : (
            <>
              <section className={card + " space-y-3"}>
                <h2 className="text-sm font-black text-white">{t("What each channel brought you (Raqimo data)", "ما جلبته كل قناة (بيانات رقيمو)")}</h2>
                {ads.data.attribution.length === 0 && <p className="text-xs text-white/60" role="status">{t(`No new customers from any channel in the last ${days} days. Choose a longer period to see earlier ones.`, `مفيش عملاء جداد من أي قناة في آخر ${days} يوم. اختار مدة أطول تشوف اللي قبلهم.`)}</p>}
                <div className={`grid grid-cols-2 lg:grid-cols-5 gap-2 ${ads.loading ? "opacity-60" : ""}`} aria-busy={ads.loading}>
                  {ads.data.attribution.map((a) => (
                    <div key={a.source} className="p-3 rounded-2xl rq-inset border border-white/5 space-y-1">
                      <p className="text-[11px] text-white/60 flex items-center gap-1.5"><SourceIcon source={a.source} />{srcLabel(a.source, isAr)}</p>
                      <p className="text-lg font-black text-white">{a.leads} <span className="text-[10px] font-normal text-white/40">{t("leads", "عملاء")}</span></p>
                      <p className="text-[10px] text-white/50">{a.qualified} {t("qualified", "مؤهلون")} · <span className="text-emerald-400">{money(a.wonValue)}</span></p>
                    </div>
                  ))}
                </div>
              </section>
              <section className={card + " space-y-3"}>
                <h2 className="text-sm font-black text-white flex items-center gap-2"><BarChart3 className="w-4 h-4 text-cyan-400" />{t("Ad campaigns (Meta Ads)", "الحملات الإعلانية (Meta)")}</h2>
                {!ads.data.connected ? <p className="text-xs text-white/50">{t("Connect Meta in Channels to see ad spend and results here.", "اربط Meta من القنوات لرؤية الإنفاق والنتائج.")}</p>
                  : ads.data.adsPermission === false ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-xs text-amber-300 flex-1 min-w-52">{t("Raqimo can't see your ads yet. Connect Meta again and, when it asks, choose your ad account too.", "رقيمو لا يرى إعلاناتك بعد. أعد ربط Meta، وعندما يسألك اختر الحساب الإعلاني أيضًا.")}</p>
                      {(role === "owner" || role === "admin") && <button className={btnPrimary + " min-h-11"} onClick={reconnect}><BrandIcon brand="meta" size={14} mono />{t("Connect Meta again", "إعادة ربط Meta")}</button>}
                    </div>
                  )
                  : ads.data.campaigns.length === 0 ? <p className="text-xs text-white/50">{t("No campaign ran in this period.", "لا توجد حملات في هذه الفترة.")}</p> : (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                      <Stat label={t("Spent", "الإنفاق")} value={money(ads.data.campaigns.reduce((a, c) => a + c.spend, 0), ads.data.campaigns[0].currency)} />
                      <Stat label={t("Leads from forms", "عملاء من النماذج")} value={ads.data.campaigns.reduce((a, c) => a + c.leads, 0)} />
                      <Stat label={t("Chats started", "محادثات بدأت")} value={ads.data.campaigns.reduce((a, c) => a + c.conversations, 0)} />
                      <Stat label={t("Clicks", "النقرات")} value={ads.data.campaigns.reduce((a, c) => a + c.clicks, 0).toLocaleString()} />
                    </div>
                    <div className="overflow-x-auto"><table className="w-full text-xs">
                      <thead><tr className="text-white/40">{[t("Campaign", "الحملة"), t("Spent", "الإنفاق"), t("Reach", "الوصول"), t("Clicks", "النقرات"), t("Leads", "العملاء"), t("Cost / lead", "تكلفة العميل")].map((h) => <th key={h} className="py-2 px-2 text-start font-semibold">{h}</th>)}</tr></thead>
                      <tbody>{ads.data.campaigns.map((c) => (
                        <tr key={c.id} className="border-t border-white/5"><td className="py-2 px-2 text-white font-bold">{c.name}<p className="font-normal text-white/40">{c.account}</p></td>
                          <td className="px-2 text-white/80">{money(c.spend, c.currency)}</td><td className="px-2 text-white/60">{c.reach.toLocaleString()}</td><td className="px-2 text-white/60">{c.clicks.toLocaleString()}</td>
                          <td className="px-2 text-white/80">{c.leads + c.conversations}</td><td className="px-2 font-bold text-white">{c.costPerLead != null ? money(c.costPerLead, c.currency) : "—"}</td></tr>
                      ))}</tbody>
                    </table></div>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      )}
      {composing && <Composer channels={st.data?.channels ?? []} onClose={() => setComposing(false)} onSaved={() => { setComposing(false); void posts.reload(); }} />}
      {toStatus?.media_url && <ShareStatus url={toStatus.media_url} video={isVideoUrl(toStatus.media_url)} caption={toStatus.format === "story" ? "" : toStatus.caption ?? ""} onClose={() => setToStatus(null)} />}
      {editing && <Composer channels={st.data?.channels ?? []} initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void posts.reload(); }} />}
    </div>
  );
};
