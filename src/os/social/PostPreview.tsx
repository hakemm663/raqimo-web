import React, { useEffect, useRef, useState } from "react";
import { Bookmark, Ellipsis, Heart, Image as ImageIcon, MessageCircle, Pause, Play, Send, Share2, ThumbsUp, Volume2, VolumeX } from "lucide-react";
import { BrandIcon } from "./brands";
import type { Channel } from "./socialApi";
import type { PostFormat } from "./postMedia";

type T = (en: string, ar: string) => string;
// The two apps look the same whatever theme Raqimo is in, so their colours are written here and not taken from ours.
const WHITE = { color: "#fff" }, INK = { color: "#0f1419" }, SOFT = { color: "#5b6470" }, SHADOW = { textShadow: "0 1px 3px rgba(0,0,0,.55)" };

const Face: React.FC<{ c: Channel; ring?: boolean }> = ({ c, ring }) => {
  const [bad, setBad] = useState(false);
  return (
    <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full text-xs font-bold" style={{ background: "#1f6feb", ...WHITE, boxShadow: ring ? "0 0 0 2px #fff" : undefined }}>
      {c.picture_url && !bad ? <img src={c.picture_url} alt="" onError={() => setBad(true)} className="size-full object-cover" /> : c.name.trim().charAt(0).toUpperCase()}
    </span>
  );
};

/** The post as people will see it on their phone: feed post, Reel or Story, on Instagram or Facebook. */
export const PostPreview: React.FC<{ format: PostFormat; caption: string; link: string; media: string | null; video: boolean; cover: string | null; channels: Channel[]; t: T }> = ({ format, caption, link, media, video, cover, channels, t }) => {
  const [pick, setPick] = useState<string | null>(null);
  const c = channels.find((x) => x.id === pick) ?? channels[0];
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); setPlaying(false); }, [media]);
  if (!c) return null;
  const insta = c.platform === "instagram";
  const name = insta ? (c.handle ?? c.name).replace(/^@/, "") : c.name;
  const text = [caption.trim(), format !== "story" && link.trim()].filter(Boolean).join("\n\n");
  const toggle = () => { const v = ref.current; if (!v) return; if (v.paused) void v.play().catch(() => undefined); else v.pause(); };
  const still = media && !bad;
  const picture = (fit: string) => video && media
    ? <video ref={ref} key={media} src={media} poster={cover ?? undefined} muted={muted} loop playsInline preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className={`absolute inset-0 size-full ${fit}`} />
    : still ? <img src={media} alt="" onError={() => setBad(true)} className={`absolute inset-0 size-full ${fit}`} />
    : <span className="absolute inset-0 grid place-items-center" style={{ color: "rgba(255,255,255,.7)" }}><ImageIcon className="size-8" aria-hidden="true" /></span>;
  const round = "grid size-11 place-items-center rounded-full cursor-pointer";
  return (
    <figure className="mx-auto w-full max-w-64 space-y-2" data-testid="post-preview">
      {channels.length > 1 && (
        <div className="flex justify-center gap-1.5" role="group" aria-label={t("Preview on", "المعاينة على")}>
          {channels.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === c.id} aria-label={`${t("Preview on", "المعاينة على")} ${x.platform === "instagram" ? "Instagram" : "Facebook"} · ${x.name}`} onClick={() => setPick(x.id)}
              className={`grid size-11 place-items-center rounded-xl border cursor-pointer ${x.id === c.id ? "border-white/30 bg-white/10" : "border-white/10 opacity-60"}`}><BrandIcon brand={x.platform === "instagram" ? "instagram" : "facebook"} size={18} /></button>
          ))}
        </div>
      )}
      {format === "post" ? (
        <div className="overflow-hidden rounded-2xl border" style={{ background: "#fff", borderColor: "#dbe0e6", ...INK }} dir="ltr">
          <div className="flex items-center gap-2 p-2.5"><Face c={c} /><b className="min-w-0 flex-1 truncate text-xs">{name}</b><Ellipsis className="size-4" style={SOFT} aria-hidden="true" /></div>
          {!insta && text && <p className="line-clamp-4 whitespace-pre-wrap px-2.5 pb-2 text-xs" dir="auto">{text}</p>}
          {(media || insta) && <div className="relative aspect-[4/5]" style={{ background: "#20262e" }}>{picture("object-cover")}</div>}
          <div className="flex items-center gap-3 p-2.5" style={insta ? INK : SOFT} aria-hidden="true">
            {insta ? <><Heart className="size-5" /><MessageCircle className="size-5" /><Send className="size-5" /><Bookmark className="ms-auto size-5" /></> : <><ThumbsUp className="size-5" /><MessageCircle className="size-5" /><Share2 className="ms-auto size-5" /></>}
          </div>
          {insta && text && <p className="line-clamp-3 whitespace-pre-wrap px-2.5 pb-3 text-xs" dir="auto"><b>{name}</b> {text}</p>}
        </div>
      ) : (
        <div className="relative aspect-[9/16] overflow-hidden rounded-3xl border" style={{ background: "#0a0d12", borderColor: "#2a313b", ...WHITE }} dir="ltr">
          {picture(video ? "object-contain" : "object-cover")}
          {format === "story" ? (
            <div className="absolute inset-x-0 top-0 space-y-2 p-3" style={{ background: "linear-gradient(rgba(0,0,0,.55),transparent)" }}>
              <span className="block h-0.5 rounded-full" style={{ background: "rgba(255,255,255,.85)" }} />
              <span className="flex items-center gap-2 text-xs font-bold" style={SHADOW}><Face c={c} /><span className="truncate">{name}</span></span>
            </div>
          ) : (
            <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 p-3 pt-12" style={{ background: "linear-gradient(transparent,rgba(0,0,0,.72))", ...SHADOW }}>
              <span className="min-w-0 flex-1 space-y-1.5"><span className="flex items-center gap-2 text-xs font-bold"><Face c={c} ring /><span className="truncate">{name}</span></span>
                {text && <span className="line-clamp-2 block whitespace-pre-wrap text-[11px]" dir="auto">{text}</span>}</span>
              <span className="flex flex-col items-center gap-4 pb-1" aria-hidden="true">{insta ? <Heart className="size-6" /> : <ThumbsUp className="size-6" />}<MessageCircle className="size-6" /><Send className="size-6" /></span>
            </div>
          )}
          {video && media && <>
            <button type="button" onClick={toggle} aria-label={playing ? t("Pause", "إيقاف") : t("Play", "تشغيل")} className="absolute inset-0 m-auto size-16 rounded-full grid place-items-center cursor-pointer transition-opacity"
              style={{ background: "rgba(0,0,0,.5)", ...WHITE, opacity: playing ? 0 : 1 }} onFocus={(e) => { e.currentTarget.style.opacity = "1"; }} onBlur={(e) => { if (playing) e.currentTarget.style.opacity = "0"; }}>{playing ? <Pause className="size-7" /> : <Play className="size-7" />}</button>
            <button type="button" onClick={() => setMuted((m) => !m)} aria-pressed={!muted} aria-label={muted ? t("Turn sound on", "شغّل الصوت") : t("Turn sound off", "اقفل الصوت")} className={`${round} absolute end-2 ${format === "story" ? "top-14" : "top-2"}`} style={{ background: "rgba(0,0,0,.5)", ...WHITE }}>{muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}</button>
          </>}
        </div>
      )}
      <figcaption className="text-center text-[11px] text-white/60">{t("Preview. The app may cut it a little differently.", "معاينة. التطبيق ممكن يقصها بشكل مختلف شوية.")}</figcaption>
    </figure>
  );
};
