import { DateTimeField } from "@/src/components/ui/date-field";
import { SelectField } from "@/src/components/ui/select-field";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, CalendarClock, Check, ExternalLink, Globe, Image as ImageIcon, Megaphone, Pencil, Plus, Send, Sparkles, Trash2, Upload, UserRound } from "lucide-react";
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
import { ConnectFirst, useMetaReturnToast } from "./SocialChannelsPage";

const STATUS_TONE: Record<Post["status"], "grey" | "cyan" | "amber" | "green" | "rose"> = { draft: "grey", scheduled: "cyan", publishing: "amber", published: "green", partly_failed: "amber", failed: "rose" };

const STATUS_WORD: Record<Post["status"], [string, string]> = { draft: ["Draft", "مسودة"], scheduled: ["Scheduled", "مجدول"], publishing: ["Publishing", "جارٍ النشر"], published: ["Published", "منشور"], partly_failed: ["Partly published", "نُشر جزئيًا"], failed: ["Not published", "لم يُنشر"] };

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

const Composer: React.FC<{ channels: Channel[]; initial?: Post | null; onClose: () => void; onSaved: () => void }> = ({ channels, initial, onClose, onSaved }) => {
  const { t, fail, pushToast, money, role } = useCrm();
  // Publishing and scheduling go out to the public page: owner/admin only (sales save drafts for approval).
  const canPublish = role === "owner" || role === "admin";
  const pubs = channels.filter((c) => c.platform !== "whatsapp" && c.status === "active");
  const [f, setF] = useState({
    caption: initial?.caption ?? "", mediaUrl: initial?.media_url ?? "", linkUrl: initial?.link_url ?? "", when: toLocalInput(initial?.scheduled_at ?? null),
    ids: initial?.channel_ids?.length ? initial.channel_ids.filter((id) => pubs.some((c) => c.id === id)) : pubs.map((c) => c.id),
  });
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
    try { const url = await socialApi.uploadPostImage(file); setF((x) => ({ ...x, mediaUrl: url })); } catch (e) { fail(e); } finally { setUploading(false); }
  };
  const needsImage = pubs.some((c) => f.ids.includes(c.id) && c.platform === "instagram") && !f.mediaUrl.trim();
  const save = async (mode: "now" | "schedule" | "draft") => {
    if (!f.caption.trim() && !f.mediaUrl.trim()) return pushToast(t("Write something or add an image.", "اكتب نصًا أو أضف صورة."), "error");
    if (mode !== "draft" && !f.ids.length) return pushToast(t("Pick where to post.", "اختر مكان النشر."), "error");
    if (needsImage && mode !== "draft") return pushToast(t("Instagram needs an image.", "إنستجرام يحتاج صورة."), "error");
    if (mode === "schedule" && (!f.when || Date.parse(f.when) < Date.now() + 5 * 60_000)) return pushToast(t("Pick a time at least 5 minutes from now.", "اختر وقتًا بعد 5 دقائق على الأقل."), "error");
    setBusy(true);
    try {
      const body = { caption: f.caption.trim() || undefined, mediaUrl: f.mediaUrl.trim() || null, linkUrl: f.linkUrl.trim() || null,
        channelIds: f.ids, scheduledAt: mode === "schedule" ? new Date(f.when).toISOString() : null };
      const p = initial ? await socialApi.updatePost(initial.id, body) : await socialApi.createPost(body);
      if (mode === "now") {
        const r = await socialApi.publish(p.id);
        pushToast(r.status === "published" ? t("Published.", "تم النشر.") : t("Some channels failed — see the post.", "فشل النشر في بعض القنوات."), r.status === "published" ? "success" : "warning");
      } else pushToast(mode === "schedule" ? t("Scheduled.", "تمت الجدولة.") : t("Saved as draft.", "تم الحفظ كمسودة."), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? t("Review post", "مراجعة المنشور") : t("New post", "منشور جديد")} onClose={onClose} wide>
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
      <div className="flex flex-wrap gap-2">
        {pubs.map((c) => { const on = f.ids.includes(c.id); return (
          <button key={c.id} onClick={() => setF({ ...f, ids: on ? f.ids.filter((x) => x !== c.id) : [...f.ids, c.id] })}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${on ? "bg-white/10 border-white/30 text-white" : "border-white/10 text-white/40"}`}>
            <BrandIcon brand={c.platform === "messenger" ? "facebook" : "instagram"} size={16} />{c.name}{on && <Check className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
        ); })}
      </div>
      <Field label={t("Caption", "النص")}><textarea className={input} rows={5} maxLength={2200} value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} dir="auto" /></Field>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Image URL (https)", "رابط الصورة (https)")} hint={needsImage ? t("Required for Instagram.", "مطلوب لإنستجرام.") : undefined}><input className={input} dir="ltr" value={f.mediaUrl} onChange={(e) => setF({ ...f, mediaUrl: e.target.value })} placeholder="https://…" /></Field>
        <Field label={t("Link (optional)", "رابط (اختياري)")}><input className={input} dir="ltr" value={f.linkUrl} onChange={(e) => setF({ ...f, linkUrl: e.target.value })} placeholder="https://…" /></Field>
        {canPublish && <Field label={t("Schedule for", "جدولة في")}><DateTimeField className={input} value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></Field>}
      </div>
      {canPublish && <>
        <input ref={picker} type="file" accept="image/*" className="hidden" data-testid="post-image-file" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className={btnGhost + " w-full min-h-11"} disabled={uploading} onClick={() => picker.current?.click()}><Upload className="w-3.5 h-3.5" />{uploading ? t("Uploading…", "جارٍ الرفع…") : f.mediaUrl ? t("Upload another picture", "ارفع صورة أخرى") : t("Upload a picture", "ارفع صورة")}</button>
      </>}
      {canPublish && drawn && !f.mediaUrl.trim() && <button type="button" className={btnGhost + " w-full min-h-11"} disabled={uploading} onClick={() => void makePicture()} data-testid="make-picture"><ImageIcon className="w-3.5 h-3.5" />{t("Make the picture", "اعمل الصورة")}</button>}
      {!f.mediaUrl.trim() && <CreativePrompts image={initial?.creative?.image_prompt} video={initial?.creative?.video_prompt} t={t} />}
      {f.mediaUrl.startsWith("https://") && <img src={f.mediaUrl} alt="" className="max-h-48 rounded-2xl border border-white/10 object-cover" />}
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
  const [tab, setTab] = useState<"posts" | "ads">("posts");
  const [days, setDays] = useState(30);
  const st = useLoad(() => socialApi.status(), []);
  const pubChannels = (st.data?.channels ?? []).filter((c) => c.status === "active" && c.platform !== "whatsapp");
  const posts = useLoad(() => socialApi.posts(), [], pubChannels.length > 0);
  const ads = useLoad(() => socialApi.ads(days), [days], finance && tab === "ads");
  const [composing, setComposing] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);
  const aiDrafts = (posts.data ?? []).filter((p) => p.status === "draft" && isAiPost(p)).length;
  useMetaReturnToast();
  const chById = useMemo(() => new Map((st.data?.channels ?? []).map((c) => [c.id, c])), [st.data]);
  const publish = async (p: Post) => { try { await socialApi.publish(p.id); void posts.reload(); } catch (e) { fail(e); } };
  const reconnect = async () => { try { window.location.href = (await socialApi.connectUrl()).url; } catch (e) { fail(e); } };
  const remove = async (p: Post) => { try { await socialApi.removePost(p.id); void posts.reload(); } catch (e) { fail(e); } };

  return (
    <div className="space-y-5 pb-12">
      <PageHeader icon={<Megaphone className="w-5 h-5" />} breadcrumb={t("Sales & Social / Publishing & Ads", "المبيعات / النشر والإعلانات")}
        title={t("Publishing & Ads", "النشر والإعلانات")}
        subtitle={t("Post to your Facebook Page and Instagram, schedule ahead, and see which ads bring leads and money.", "انشر على صفحة فيسبوك وإنستجرام، جدول مسبقًا، واعرف أي إعلان يجلب عملاء وأموالًا.")}
        actions={canWrite && pubChannels.length > 0 && tab === "posts" && <button className={btnPrimary} onClick={() => setComposing(true)}><Plus className="w-3.5 h-3.5" />{t("New post", "منشور جديد")}</button>} />
      <div className="flex gap-1.5">
        {([["posts", t("Posts", "المنشورات")], ["ads", t("Ads & results", "الإعلانات والنتائج")]] as const).filter(([k]) => k === "posts" || finance).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rqx-chip ${tab === k ? "is-on" : ""}`}>{l}</button>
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
                  {p.media_url ? <img src={p.media_url} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" /> : <div className="w-16 h-16 rounded-xl bg-white/5 flex items-center justify-center shrink-0"><ImageIcon className="w-5 h-5 text-white/30" /></div>}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-white line-clamp-2" dir="auto">{p.caption?.replace(/\s*\n+\s*/g, " · ") || "—"}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-white/50">
                      <Badge tone={STATUS_TONE[p.status]}>{t(...STATUS_WORD[p.status])}</Badge>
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
                  {canWrite && ["draft", "scheduled", "failed"].includes(p.status) && <div className="ms-auto flex gap-1.5 shrink-0">
                    {(role === "owner" || role === "admin") && <button className={btnPrimary + " min-h-11 min-w-11"} onClick={() => publish(p)} aria-label={t("Publish now", "انشر الآن")} title={t("Publish now", "انشر الآن")}><Send className="w-3.5 h-3.5" /></button>}
                    {p.status !== "failed" && <button className={btnGhost + " min-h-11 min-w-11"} onClick={() => setEditing(p)} aria-label={t("Review & schedule", "مراجعة وجدولة")} title={t("Review & schedule", "مراجعة وجدولة")}><Pencil className="w-3.5 h-3.5" /></button>}
                    <button className={btnDanger + " min-h-11 min-w-11"} onClick={() => remove(p)} aria-label={t("Delete", "حذف")} title={t("Delete", "حذف")}><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>}
                </li>
              ))}</ul>
            )}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex gap-1.5">{[7, 30, 90].map((d) => <button key={d} onClick={() => setDays(d)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${days === d ? "bg-white/10 border-white/30 text-white" : "border-white/10 text-white/50"}`}>{t(`Last ${d} days`, `آخر ${d} يوم`)}</button>)}</div>
          {ads.error ? <ErrorBox message={ads.error} onRetry={ads.reload} /> : !ads.data ? <Loading /> : (
            <>
              <section className={card + " space-y-3"}>
                <h2 className="text-sm font-black text-white">{t("What each channel brought you (Raqimo data)", "ما جلبته كل قناة (بيانات رقيمو)")}</h2>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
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
      {editing && <Composer channels={st.data?.channels ?? []} initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void posts.reload(); }} />}
    </div>
  );
};
