import React, { useMemo, useState } from "react";
import { BarChart3, CalendarClock, Check, ExternalLink, Image as ImageIcon, Megaphone, Plus, Send, Trash2 } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Badge, btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, useLoad } from "../hr/ui";
import { srcLabel, Stat, useCrm } from "../crm/shared";
import { BrandIcon } from "./brands";
import { Channel, Post, socialApi } from "./socialApi";
import { MetaSetupCard, useMetaReturnToast } from "./SocialChannelsPage";

const STATUS_TONE: Record<Post["status"], "grey" | "cyan" | "amber" | "green" | "rose"> = { draft: "grey", scheduled: "cyan", publishing: "amber", published: "green", partly_failed: "amber", failed: "rose" };

const Composer: React.FC<{ channels: Channel[]; onClose: () => void; onSaved: () => void }> = ({ channels, onClose, onSaved }) => {
  const { t, fail, pushToast } = useCrm();
  const pubs = channels.filter((c) => c.platform !== "whatsapp" && c.status === "active");
  const [f, setF] = useState({ caption: "", mediaUrl: "", linkUrl: "", when: "", ids: pubs.map((c) => c.id) });
  const [busy, setBusy] = useState(false);
  const needsImage = pubs.some((c) => f.ids.includes(c.id) && c.platform === "instagram") && !f.mediaUrl.trim();
  const save = async (mode: "now" | "schedule" | "draft") => {
    if (!f.caption.trim() && !f.mediaUrl.trim()) return pushToast(t("Write something or add an image.", "اكتب نصًا أو أضف صورة."), "error");
    if (mode !== "draft" && !f.ids.length) return pushToast(t("Pick where to post.", "اختر مكان النشر."), "error");
    if (needsImage && mode !== "draft") return pushToast(t("Instagram needs an image.", "إنستجرام يحتاج صورة."), "error");
    if (mode === "schedule" && (!f.when || Date.parse(f.when) < Date.now() + 5 * 60_000)) return pushToast(t("Pick a time at least 5 minutes from now.", "اختر وقتًا بعد 5 دقائق على الأقل."), "error");
    setBusy(true);
    try {
      const p = await socialApi.createPost({ caption: f.caption.trim() || undefined, mediaUrl: f.mediaUrl.trim() || null, linkUrl: f.linkUrl.trim() || null,
        channelIds: f.ids, scheduledAt: mode === "schedule" ? new Date(f.when).toISOString() : null });
      if (mode === "now") {
        const r = await socialApi.publish(p.id);
        pushToast(r.status === "published" ? t("Published.", "تم النشر.") : t("Some channels failed — see the post.", "فشل النشر في بعض القنوات."), r.status === "published" ? "success" : "warning");
      } else pushToast(mode === "schedule" ? t("Scheduled.", "تمت الجدولة.") : t("Saved as draft.", "تم الحفظ كمسودة."), "success");
      onSaved();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("New post", "منشور جديد")} onClose={onClose} wide>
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
        <Field label={t("Schedule for", "جدولة في")}><input className={input} type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></Field>
      </div>
      {f.mediaUrl.startsWith("https://") && <img src={f.mediaUrl} alt="" className="max-h-48 rounded-2xl border border-white/10 object-cover" />}
      <div className="flex flex-wrap justify-end gap-2">
        <button className={btnGhost} disabled={busy} onClick={() => save("draft")}>{t("Save draft", "حفظ كمسودة")}</button>
        <button className={btnGhost} disabled={busy || !f.when} onClick={() => save("schedule")}><CalendarClock className="w-3.5 h-3.5" />{t("Schedule", "جدولة")}</button>
        <button className={btnPrimary} disabled={busy} onClick={() => save("now")}><Send className="w-3.5 h-3.5" />{t("Publish now", "انشر الآن")}</button>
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
  useMetaReturnToast();
  const chById = useMemo(() => new Map((st.data?.channels ?? []).map((c) => [c.id, c])), [st.data]);
  const publish = async (p: Post) => { try { await socialApi.publish(p.id); void posts.reload(); } catch (e) { fail(e); } };
  const remove = async (p: Post) => { try { await socialApi.removePost(p.id); void posts.reload(); } catch (e) { fail(e); } };

  return (
    <div className="space-y-5 pb-12 max-w-6xl mx-auto">
      <PageHeader icon={<Megaphone className="w-5 h-5" />} breadcrumb={t("Sales & Social / Publishing & Ads", "المبيعات / النشر والإعلانات")}
        title={t("Publishing & Ads", "النشر والإعلانات")}
        subtitle={t("Post to your Facebook Page and Instagram, schedule ahead, and see which ads bring leads and money.", "انشر على صفحة فيسبوك وإنستجرام، جدول مسبقًا، واعرف أي إعلان يجلب عملاء وأموالًا.")}
        actions={canWrite && pubChannels.length > 0 && tab === "posts" && <button className={btnPrimary} onClick={() => setComposing(true)}><Plus className="w-3.5 h-3.5" />{t("New post", "منشور جديد")}</button>} />
      <div className="flex gap-1.5">
        {([["posts", t("Posts", "المنشورات")], ["ads", t("Ads & results", "الإعلانات والنتائج")]] as const).filter(([k]) => k === "posts" || finance).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${tab === k ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>{l}</button>
        ))}
      </div>

      {st.error ? <ErrorBox message={st.error} onRetry={st.reload} /> : !st.data ? <Loading /> : tab === "posts" ? (
        pubChannels.length === 0 ? <MetaSetupCard status={st.data} onConnect={async () => { try { window.location.href = (await socialApi.connectUrl()).url; } catch (e) { fail(e); } }} /> : (
          <div className={card}>
            {posts.error ? <ErrorBox message={posts.error} onRetry={posts.reload} /> : !posts.data ? <Loading /> : posts.data.length === 0 ? (
              <Empty icon={<Megaphone className="w-5 h-5" />} title={t("No posts yet", "لا توجد منشورات")} hint={t("Write once, post to Facebook and Instagram together.", "اكتب مرة وانشر على فيسبوك وإنستجرام معًا.")}
                action={canWrite && <button className={btnPrimary} onClick={() => setComposing(true)}><Plus className="w-3.5 h-3.5" />{t("New post", "منشور جديد")}</button>} />
            ) : (
              <ul className="space-y-2">{posts.data.map((p) => (
                <li key={p.id} className="flex gap-3 p-3 rounded-2xl bg-[#0A0A0A] border border-white/5">
                  {p.media_url ? <img src={p.media_url} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" /> : <div className="w-16 h-16 rounded-xl bg-white/5 flex items-center justify-center shrink-0"><ImageIcon className="w-5 h-5 text-white/30" /></div>}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-white line-clamp-2 whitespace-pre-wrap" dir="auto">{p.caption || "—"}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-white/50">
                      <Badge tone={STATUS_TONE[p.status]}>{p.status.replace("_", " ")}</Badge>
                      {p.scheduled_at && p.status === "scheduled" && <span>{t("for", "في")} {new Date(p.scheduled_at).toLocaleString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" })}</span>}
                      {p.published_at && <span>{fmtDate(p.published_at, isAr)}</span>}
                      {p.channel_ids.map((id) => { const c = chById.get(id); const r = p.results.find((x) => x.channelId === id); return c ? (
                        <span key={id} className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md ${r?.status === "failed" ? "bg-rose-500/10 text-rose-300" : "bg-white/5"}`} title={r?.error}>
                          <BrandIcon brand={c.platform === "messenger" ? "facebook" : "instagram"} size={11} />
                          {r?.url ? <a href={r.url} target="_blank" rel="noreferrer" className="underline flex items-center gap-0.5">{t("view", "عرض")}<ExternalLink className="w-2.5 h-2.5" /></a> : r?.status === "failed" ? t("failed", "فشل") : c.name}
                        </span>
                      ) : null; })}
                    </div>
                  </div>
                  {canWrite && ["draft", "scheduled", "failed"].includes(p.status) && <div className="flex flex-col gap-1.5 shrink-0">
                    <button className={btnPrimary} onClick={() => publish(p)}><Send className="w-3.5 h-3.5" /></button>
                    <button className={btnDanger} onClick={() => remove(p)}><Trash2 className="w-3.5 h-3.5" /></button>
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
                    <div key={a.source} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-1">
                      <p className="text-[11px] text-white/60 flex items-center gap-1.5"><BrandIcon brand={a.source.startsWith("instagram") ? "instagram" : a.source === "whatsapp" ? "whatsapp" : "facebook"} size={12} />{srcLabel(a.source, isAr) === a.source ? a.source.replace("_", " ") : srcLabel(a.source, isAr)}</p>
                      <p className="text-lg font-black text-white">{a.leads} <span className="text-[10px] font-normal text-white/40">{t("leads", "عملاء")}</span></p>
                      <p className="text-[10px] text-white/50">{a.qualified} {t("qualified", "مؤهلون")} · <span className="text-emerald-400">{money(a.wonValue)}</span></p>
                    </div>
                  ))}
                </div>
              </section>
              <section className={card + " space-y-3"}>
                <h2 className="text-sm font-black text-white flex items-center gap-2"><BarChart3 className="w-4 h-4 text-cyan-400" />{t("Ad campaigns (Meta Ads)", "الحملات الإعلانية (Meta)")}</h2>
                {!ads.data.connected ? <p className="text-xs text-white/50">{t("Connect Meta in Channels to see ad spend and results here.", "اربط Meta من القنوات لرؤية الإنفاق والنتائج.")}</p>
                  : ads.data.adsPermission === false ? <p className="text-xs text-amber-300">{t("Reconnect Meta and allow “ads_read” to see campaigns.", "أعد الربط واسمح بـ ads_read.")}</p>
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
    </div>
  );
};
