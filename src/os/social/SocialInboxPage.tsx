import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowLeft, Bot, Check, CheckCheck, Clock, FileText, Handshake, Inbox, Lock, MessageSquare, PauseCircle, PlayCircle,
  Search, Send, Sparkles, UserRound, X, Paperclip, SmilePlus, Trash2, Download,
} from "lucide-react";
import { useInboxLive } from "./live";
import { PageHeader } from "../components/shared/PageHeader";
import { btnGhost, btnPrimary, ErrorBox, Field, input, Loading, Modal, useLoad } from "../hr/ui";
import { DealForm, LeadStatusBadge, relDay, Select, useCrm, useMembers } from "../crm/shared";
import { ContactDrawer } from "../crm/ContactDrawer";
import { BrandIcon } from "./brands";
import { Conversation, Message, Platform, socialApi, Template } from "./socialApi";
import { QuickRepliesButton, QuickRepliesModal, QuickReplyMenu, useQuickReplies } from "./QuickReplies";
import { ConnectFirst, PLATFORM_LABEL, useMetaReturnToast } from "./SocialChannelsPage";

const time = (iso: string, isAr: boolean) => new Date(iso).toLocaleTimeString(isAr ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
const remaining = (iso: string | null) => {
  if (!iso) return null;
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600_000), m = Math.floor((ms % 3600_000) / 60_000);
  return h ? `${h}h ${m}m` : `${m}m`;
};

const Avatar: React.FC<{ c: Conversation; size?: number; url?: string | null }> = ({ c, size = 40, url }) => {
  const [broken, setBroken] = useState(false);
  const src = url ?? c.avatar_url ?? null;
  return (
  <span className="relative shrink-0" style={{ width: size, height: size }}>
    {src && !broken ? (
      <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="w-full h-full rounded-2xl object-cover bg-white/5" />
    ) : (
    <span className="w-full h-full rounded-2xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/20 text-white font-black text-sm flex items-center justify-center">
      {(c.display_name || c.customer?.name || "?").replace(/^[+@]/, "").slice(0, 1).toUpperCase()}
    </span>
    )}
    <span className="absolute -bottom-1 -end-1 w-5 h-5 rounded-lg bg-white flex items-center justify-center ring-2 ring-[#0F0F0F]"><BrandIcon brand={c.platform} size={12} /></span>
  </span>
  );
};

/** Reactions each network accepts from a business (Instagram: ❤️ only). */
const REACTIONS: Record<Platform, string[]> = {
  whatsapp: ["👍", "❤️", "😂", "😮", "😢", "🙏"], messenger: ["❤️", "😆", "😮", "😢", "😠", "👍"], instagram: ["❤️"],
};
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4,audio/mpeg,audio/ogg";

const Media: React.FC<{ m: Message }> = ({ m }) => {
  if (!m.media_url) return null;
  if (m.kind === "image" || m.kind === "sticker") return <a href={m.media_url} target="_blank" rel="noreferrer"><img src={m.media_url} alt="" referrerPolicy="no-referrer" className="max-h-64 rounded-xl mb-1 object-contain bg-black/20" /></a>;
  if (m.kind === "video") return <video src={m.media_url} controls className="max-h-64 rounded-xl mb-1" />;
  if (m.kind === "audio") return <audio src={m.media_url} controls className="mb-1 max-w-full" />;
  return <a href={m.media_url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-cyan-300 underline mb-1"><Download className="w-3.5 h-3.5" />{m.kind === "document" ? "PDF" : m.kind}</a>;
};

const Ticks: React.FC<{ s: Message["status"] }> = ({ s }) =>
  s === "read" ? <CheckCheck className="w-3.5 h-3.5 text-cyan-400" /> : s === "delivered" ? <CheckCheck className="w-3.5 h-3.5 text-white/50" />
    : s === "sent" ? <Check className="w-3.5 h-3.5 text-white/50" /> : s === "queued" ? <Clock className="w-3 h-3 text-white/40" />
    : s === "failed" ? <AlertTriangle className="w-3.5 h-3.5 text-rose-400" /> : null;

const TemplateModal: React.FC<{ conv: Conversation; onClose: () => void; onSent: () => void }> = ({ conv, onClose, onSent }) => {
  const { t, fail, pushToast } = useCrm();
  const list = useLoad(() => socialApi.templates(conv.id), [conv.id]);
  const [sel, setSel] = useState<Template | null>(null);
  const [params, setParams] = useState<string[]>([]);
  const send = async () => {
    if (!sel) return;
    try { await socialApi.sendTemplate(conv.id, { name: sel.name, language: sel.language, params }); pushToast(t("Template sent.", "تم إرسال القالب."), "success"); onSent(); }
    catch (e) { fail(e); }
  };
  return (
    <Modal title={t("Send an approved WhatsApp template", "إرسال قالب واتساب معتمد")} onClose={onClose} wide>
      <p className="text-[11px] text-white/50">{t("WhatsApp only allows templates after 24 hours of silence. Marketing templates cost more than utility ones.", "يسمح واتساب بالقوالب فقط بعد 24 ساعة. قوالب التسويق أغلى من قوالب الخدمة.")}</p>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : !list.data ? <Loading /> : list.data.length === 0 ? (
        <p className="text-xs text-white/50">{t("No approved templates yet. Create them in WhatsApp Manager.", "لا توجد قوالب معتمدة. أنشئها من WhatsApp Manager.")}</p>
      ) : (
        <div className="grid gap-2 max-h-64 overflow-y-auto">
          {list.data.map((tp) => (
            <button key={tp.name + tp.language} onClick={() => { setSel(tp); setParams(Array(tp.params).fill("")); }}
              className={`text-start p-3 rounded-2xl border cursor-pointer ${sel?.name === tp.name && sel.language === tp.language ? "bg-cyan-500/10 border-cyan-500/40" : "bg-[#0A0A0A] border-white/5"}`}>
              <p className="text-xs font-bold text-white flex items-center gap-2">{tp.name}<span className="text-[10px] text-white/40">{tp.language} · {tp.category}</span></p>
              <p className="text-[11px] text-white/60 whitespace-pre-wrap" dir="auto">{tp.body}</p>
            </button>
          ))}
        </div>
      )}
      {sel && params.map((v, i) => (
        <Field key={i} label={`{{${i + 1}}}`}><input className={input} value={v} onChange={(e) => setParams(params.map((x, j) => (j === i ? e.target.value : x)))} /></Field>
      ))}
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} disabled={!sel || params.some((p) => !p.trim())} onClick={send}><Send className="w-3.5 h-3.5" />{t("Send", "إرسال")}</button></div>
    </Modal>
  );
};

const Thread: React.FC<{ id: string; onBack: () => void; onChanged: () => void; aiAgent: boolean }> = ({ id, onBack, onChanged, aiAgent }) => {
  const { t, isAr, canWrite, fail, pushToast, money } = useCrm();
  const { members, nameOf } = useMembers();
  const th = useLoad(() => socialApi.conversation(id), [id]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const [modal, setModal] = useState<null | "template" | "contact" | "deal">(null);
  const end = useRef<HTMLDivElement>(null);
  const qr = useQuickReplies();
  const [qrOpen, setQrOpen] = useState(false);
  useEffect(() => { if (canWrite) socialApi.read(id).then(onChanged).catch(() => undefined); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Live: realtime pushes changes; a slow poll stays as a safety net.
  useInboxLive((e) => { if (e.table === "social_messages" && (!e.conversationId || e.conversationId === id)) void th.reload(); });
  useEffect(() => { const h = setInterval(() => void th.reload(), 30000); return () => clearInterval(h); }, [th.reload]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [picker, setPicker] = useState<string | null>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [th.data?.messages.length]);
  if (th.error) return <div className="p-4"><ErrorBox message={th.error} onRetry={th.reload} /></div>;
  if (!th.data) return <Loading />;
  const c = th.data;
  const msgs = c.messages.filter((m) => m.status !== "discarded");
  const sendFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { fail(new Error(t("Files up to 8 MB can be sent.", "يمكن إرسال ملفات حتى 8 ميجابايت."))); return; }
    setBusy(true);
    try { await socialApi.sendFile(c.id, file, text.trim() || undefined); setText(""); await th.reload(); onChanged(); } catch (e) { fail(e); } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const react = async (m: Message, emoji: string | null) => {
    setPicker(null);
    try { await socialApi.react(m.id, emoji); await th.reload(); } catch (e) { fail(e); }
  };
  const hide = async (m: Message) => {
    if (!window.confirm(t("Delete this message for you? It stays on the customer's phone — Meta does not allow unsending.", "حذف هذه الرسالة لديك؟ ستبقى على هاتف العميل — لا تسمح Meta بإلغاء الإرسال."))) return;
    try { await socialApi.hideMessage(m.id); await th.reload(); } catch (e) { fail(e); }
  };
  const waClosed = c.platform === "whatsapp" && !c.window_open;
  const humanOnly = c.platform !== "whatsapp" && !c.window_open && c.human_agent_until && Date.parse(c.human_agent_until) > Date.now();
  const closedAll = c.platform !== "whatsapp" && !c.window_open && !humanOnly;
  const send = async (body = text) => {
    if (!body.trim()) return;
    setBusy(true);
    try { await socialApi.send(c.id, body.trim()); setText(""); await th.reload(); onChanged(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const update = async (body: Parameters<typeof socialApi.updateConversation>[1]) => { try { await socialApi.updateConversation(c.id, body); await th.reload(); onChanged(); } catch (e) { fail(e); } };
  const draft = async () => { setBusy(true); try { const r = await socialApi.aiDraft(c.id); if (r.handoff) pushToast(t("The AI thinks a person should answer this one.", "يرى المساعد أن شخصًا يجب أن يرد."), "warning"); await th.reload(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const approve = async (m: Message, body?: string) => { setBusy(true); try { await socialApi.approve(m.id, body); setEdit(null); await th.reload(); onChanged(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const discard = async (m: Message) => { try { await socialApi.discard(m.id); await th.reload(); } catch (e) { fail(e); } };
  const ai = c.ai_summary;

  return (
    <div className="flex h-full min-h-0">
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
          <button className="lg:hidden p-1.5 rounded-lg bg-white/5 cursor-pointer" onClick={onBack} aria-label="Back"><ArrowLeft className="w-4 h-4 rtl:rotate-180" /></button>
          <Avatar c={c} size={36} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-white truncate">{c.display_name || c.customer?.name || t("Customer", "عميل")}</p>
            <p className="text-[11px] text-white/50 truncate">{PLATFORM_LABEL[c.platform]} · {c.channel?.name}{c.platform === "whatsapp" && <span dir="ltr"> · +{c.external_user_id}</span>}</p>
          </div>
          {canWrite && <div className="flex gap-1.5">
            <button className={btnGhost} title={c.ai_paused ? t("Resume AI", "تشغيل المساعد") : t("Pause AI for this chat", "إيقاف المساعد لهذه المحادثة")} onClick={() => update({ aiPaused: !c.ai_paused })}>
              {c.ai_paused ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}<Bot className="w-3.5 h-3.5" />
            </button>
            <button className={btnGhost} onClick={() => update({ status: c.status === "open" ? "closed" : "open" })}>{c.status === "open" ? t("Mark done", "إنهاء") : t("Reopen", "إعادة فتح")}</button>
          </div>}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-2 bg-[#080808]">
          {msgs.map((m) => {
            const mine = m.direction === "out";
            if (m.status === "pending_approval") return (
              <div key={m.id} className="ms-auto max-w-[85%] p-3 rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5 space-y-2">
                <p className="text-[10px] font-bold text-cyan-300 flex items-center gap-1"><Sparkles className="w-3 h-3" />{t("AI suggestion — not sent", "اقتراح المساعد — لم يُرسل")}{m.error && <span className="text-rose-300"> · {m.error}</span>}</p>
                {edit?.id === m.id ? <textarea className={input} rows={3} value={edit.text} onChange={(e) => setEdit({ id: m.id, text: e.target.value })} dir="auto" />
                  : <p className="text-sm text-white whitespace-pre-wrap" dir="auto">{m.body}</p>}
                {canWrite && <div className="flex flex-wrap gap-1.5">
                  <button className={btnPrimary} disabled={busy || waClosed || !!closedAll} onClick={() => approve(m, edit?.id === m.id ? edit.text : undefined)}><Send className="w-3.5 h-3.5" />{t("Send", "إرسال")}</button>
                  {edit?.id !== m.id && <button className={btnGhost} onClick={() => setEdit({ id: m.id, text: m.body ?? "" })}>{t("Edit", "تعديل")}</button>}
                  <button className={btnGhost} onClick={() => discard(m)}><X className="w-3.5 h-3.5" /></button>
                </div>}
              </div>
            );
            return (
              <div key={m.id} className={`group flex items-center gap-1 ${mine ? "justify-end" : "justify-start"}`}>
                {mine && canWrite && <button className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-lg text-white/40 hover:text-rose-400 cursor-pointer" aria-label={t("Delete for me", "حذف لدي")} onClick={() => hide(m)}><Trash2 className="w-3.5 h-3.5" /></button>}
                <div className={`relative max-w-[80%] px-3 py-2 rounded-2xl ${(m.reaction || m.customer_reaction) ? "mb-3" : ""} ${mine ? (m.author === "ai" ? "bg-cyan-600/30 border border-cyan-500/20" : "bg-emerald-600/25 border border-emerald-500/20") : "bg-[#141414] border border-white/5"}`}>
                  <Media m={m} />
                  {m.kind !== "text" && !m.media_url && <p className="text-[10px] text-white/50 mb-0.5">{m.kind === "template" ? <><FileText className="w-3 h-3 inline" /> {m.template_name}</> : `[${m.kind}]`}</p>}
                  {m.body && <p className="text-sm text-white whitespace-pre-wrap break-words" dir="auto">{m.body}</p>}
                  <p className="mt-1 text-[10px] text-white/40 flex items-center gap-1 justify-end">
                    {m.author === "ai" && <><Bot className="w-3 h-3" />AI ·</>}{m.author === "agent" && m.author_user_id && <>{nameOf(m.author_user_id)} ·</>}
                    {time(m.created_at, isAr)}{mine && <Ticks s={m.status} />}
                  </p>
                  {m.status === "failed" && m.error && <p className="text-[10px] text-rose-300">{m.error}</p>}
                  {(m.reaction || m.customer_reaction) && (
                    <span className={`absolute -bottom-3 ${mine ? "start-2" : "end-2"} px-1.5 py-0.5 rounded-full bg-[#1A1A1A] border border-white/10 text-xs leading-none`} title={t("Reactions", "التفاعلات")}>
                      {m.customer_reaction}{m.reaction}
                    </span>
                  )}
                </div>
                {!mine && canWrite && m.status === "received" && (
                  <div className="relative">
                    <button className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-lg text-white/40 hover:text-white cursor-pointer" aria-label={t("React", "تفاعل")} aria-expanded={picker === m.id} onClick={() => setPicker(picker === m.id ? null : m.id)}><SmilePlus className="w-3.5 h-3.5" /></button>
                    {picker === m.id && (
                      <div className="absolute z-10 bottom-full mb-1 start-0 flex gap-0.5 p-1 rounded-full bg-[#1A1A1A] border border-white/10 shadow-xl">
                        {REACTIONS[c.platform].map((em) => <button key={em} className={`w-7 h-7 rounded-full hover:bg-white/10 cursor-pointer ${m.reaction === em ? "bg-white/10" : ""}`} onClick={() => react(m, m.reaction === em ? null : em)}>{em}</button>)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={end} />
        </div>

        {canWrite && (
          <div className="p-3 border-t border-white/5 space-y-2">
            {c.window_open && remaining(c.window_closes_at) && <p className="text-[10px] text-white/40 flex items-center gap-1"><Clock className="w-3 h-3" />{t(`Reply window closes in ${remaining(c.window_closes_at)}`, `تنتهي نافذة الرد خلال ${remaining(c.window_closes_at)}`)}</p>}
            {waClosed ? (
              <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200">
                <span className="flex items-center gap-2"><Lock className="w-4 h-4 shrink-0" />{t("24h passed since their last message — WhatsApp allows templates only.", "مرت 24 ساعة على آخر رسالة — واتساب يسمح بالقوالب فقط.")}</span>
                <button className={btnPrimary} onClick={() => setModal("template")}><FileText className="w-3.5 h-3.5" />{t("Template", "قالب")}</button>
              </div>
            ) : closedAll ? (
              <p className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200">{t("More than 7 days passed. Meta allows a reply when the customer writes again.", "مرت أكثر من 7 أيام. يمكنك الرد عندما يكتب العميل مجددًا.")}</p>
            ) : (
              <div className="flex items-end gap-2">
                {aiAgent && <button className={btnGhost} disabled={busy} title={t("Suggest a reply with AI", "اقتراح رد بالذكاء الاصطناعي")} onClick={draft}><Sparkles className="w-4 h-4" /></button>}
                <QuickRepliesButton onClick={() => setQrOpen(true)} />
                <button className={btnGhost} disabled={busy} title={t("Send a photo or file (the text becomes its caption)", "إرسال صورة أو ملف (يصبح النص تعليقًا عليه)")} aria-label={t("Attach a file", "إرفاق ملف")} onClick={() => fileRef.current?.click()}><Paperclip className="w-4 h-4" /></button>
                <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => void sendFile(e.target.files?.[0])} />
                <div className="relative flex-1 flex">
                <QuickReplyMenu text={text} items={qr.data ?? []} onPick={setText} />
                <textarea className={`${input} flex-1 resize-none`} rows={2} value={text} onChange={(e) => setText(e.target.value)} dir="auto"
                  placeholder={humanOnly ? t("Reply as a human agent (allowed up to 7 days)…", "رد كموظف (مسموح حتى 7 أيام)…") : t("Type a reply, or / for saved replies… (Enter to send)", "اكتب ردًا أو / للردود المحفوظة… (Enter للإرسال)")}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !text.startsWith("/")) { e.preventDefault(); void send(); } }} />
                </div>
                <button className={btnPrimary} disabled={busy || !text.trim()} onClick={() => send()} aria-label={t("Send", "إرسال")}><Send className="w-4 h-4 rtl:-scale-x-100" /></button>
              </div>
            )}
          </div>
        )}
      </div>

      <aside className="hidden xl:block w-72 shrink-0 border-s border-white/5 p-4 space-y-4 overflow-y-auto">
        <section className="space-y-2">
          <h3 className="text-[11px] font-black text-white/50 uppercase">{t("Customer", "العميل")}</h3>
          {c.customer ? (
            <button className="w-full text-start p-3 rounded-2xl bg-[#0F0F0F] border border-white/5 cursor-pointer hover:border-white/15" onClick={() => setModal("contact")}>
              <p className="text-sm font-bold text-white">{c.customer.name}</p>
              <p className="text-[11px] text-white/50" dir="ltr">{c.customer.phone || c.customer.email || "—"}</p>
              <div className="mt-1"><LeadStatusBadge s={c.customer.lead_status as any} /></div>
            </button>
          ) : <p className="text-xs text-white/40">{t("Not linked to a contact.", "غير مرتبط بجهة اتصال.")}</p>}
          {canWrite && c.customer && <button className={btnGhost + " w-full"} onClick={() => setModal("deal")}><Handshake className="w-3.5 h-3.5" />{t("Open a deal", "فتح صفقة")}</button>}
        </section>
        {ai && (
          <section className="space-y-2">
            <h3 className="text-[11px] font-black text-white/50 uppercase flex items-center gap-1"><Sparkles className="w-3 h-3" />{t("AI read of this chat", "قراءة المساعد")}</h3>
            <div className="p-3 rounded-2xl bg-[#0F0F0F] border border-white/5 text-xs space-y-1">
              {ai.intent && <p><span className="text-white/40">{t("Intent", "النية")}:</span> <b className="text-white">{ai.intent}</b></p>}
              {ai.interest && <p><span className="text-white/40">{t("Interested in", "مهتم بـ")}:</span> <b className="text-white">{ai.interest}</b></p>}
              {ai.budget != null && <p><span className="text-white/40">{t("Budget", "الميزانية")}:</span> <b className="text-white">{money(ai.budget)}</b></p>}
              {ai.handoff && <p className="text-amber-300">{t("Handed to your team", "تم التحويل لفريقك")}{ai.reason ? `: ${ai.reason}` : ""}</p>}
              <p className="text-[10px] text-white/30">{t("Suggestions only — not saved to the contact.", "اقتراحات فقط — لا تُحفظ في جهة الاتصال.")}</p>
            </div>
          </section>
        )}
        {canWrite && (
          <section className="space-y-2">
            <h3 className="text-[11px] font-black text-white/50 uppercase">{t("Assigned to", "المسؤول")}</h3>
            <Select value={c.assigned_user_id ?? ""} onChange={(e) => update({ assignedUserId: e.target.value || null })}>
              <option value="">{t("Unassigned", "غير محدد")}</option>
              {members.filter((m) => ["owner", "admin", "sales"].includes(m.role)).map((m) => <option key={m.userId} value={m.userId}>{m.name || m.email}</option>)}
            </Select>
            <p className="text-[11px] text-white/40 flex items-center gap-1.5"><Bot className="w-3.5 h-3.5" />{c.ai_paused ? t("AI paused in this chat", "المساعد متوقف هنا") : t(`AI: ${c.channel?.ai_mode ?? "off"}`, `المساعد: ${c.channel?.ai_mode ?? "off"}`)}</p>
          </section>
        )}
      </aside>

      {qrOpen && <QuickRepliesModal items={qr.data ?? []} canWrite={canWrite} onClose={() => setQrOpen(false)} onPick={setText} onChanged={() => void qr.reload()} />}
      {modal === "template" && <TemplateModal conv={c} onClose={() => setModal(null)} onSent={() => { setModal(null); void th.reload(); onChanged(); }} />}
      {modal === "contact" && c.customer && <ContactDrawer id={c.customer.id} onClose={() => setModal(null)} onChanged={th.reload} />}
      {modal === "deal" && c.customer && <DealForm preset={{ customerId: c.customer.id }} onClose={() => setModal(null)} onSaved={() => { setModal(null); pushToast(t("Deal created.", "تم إنشاء الصفقة."), "success"); }} />}
    </div>
  );
};

export const SocialInboxPage: React.FC = () => {
  const { t, isAr } = useCrm();
  const st = useLoad(() => socialApi.status(), []);
  const [filter, setFilter] = useState<"open" | "unread" | "mine" | "none" | "closed">("open");
  const [platform, setPlatform] = useState<Platform | "">("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  useMetaReturnToast();
  const hasChannels = (st.data?.channels ?? []).some((c) => c.status === "active");
  const list = useLoad(() => socialApi.conversations({
    status: filter === "closed" ? "closed" : "open", unread: filter === "unread" || undefined,
    assigned: filter === "mine" ? "me" : filter === "none" ? "none" : undefined, platform: platform || undefined, search: q.trim() || undefined,
  }), [filter, platform, q], hasChannels);
  useInboxLive(() => { if (hasChannels) void list.reload(); });
  useEffect(() => { if (!hasChannels) return; const h = setInterval(() => void list.reload(), 60000); return () => clearInterval(h); }, [hasChannels, list.reload]);
  const rows = list.data?.data ?? [];
  // Contact photos from Meta (refreshed server-side at most daily).
  const [photos, setPhotos] = useState<Record<string, string | null>>({});
  const idsKey = rows.map((c) => c.id).join(",");
  useEffect(() => {
    if (!idsKey) return;
    socialApi.avatars(idsKey.split(",")).then((m) => setPhotos((p) => ({ ...p, ...m }))).catch(() => undefined);
  }, [idsKey]);
  const counts = useMemo(() => ({ unread: rows.reduce((a, c) => a + (c.unread_count > 0 ? 1 : 0), 0) }), [rows]);

  if (st.error) return <div className="max-w-6xl mx-auto"><ErrorBox message={st.error} onRetry={st.reload} /></div>;
  if (!st.data) return <Loading />;
  if (!hasChannels) return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      <PageHeader icon={<MessageSquare className="w-5 h-5" />} breadcrumb={t("Sales & Social / Inbox", "المبيعات / الرسائل")} title={t("Social Inbox", "صندوق الرسائل")}
        subtitle={t("WhatsApp, Messenger and Instagram conversations in one place.", "محادثات واتساب وماسنجر وإنستجرام في مكان واحد.")} />
      <ConnectFirst what="inbox" />
    </div>
  );

  return (
    <div className="pb-4 max-w-[1500px] mx-auto space-y-4">
      <PageHeader icon={<MessageSquare className="w-5 h-5" />} breadcrumb={t("Sales & Social / Inbox", "المبيعات / الرسائل")} title={t("Social Inbox", "صندوق الرسائل")}
        subtitle={t("Answer every chat fast. New chats become leads; Raqimo AI drafts or sends replies based on each channel's setting.", "رد على كل محادثة بسرعة. المحادثات الجديدة تصبح عملاء محتملين؛ ويقترح المساعد أو يرسل الردود حسب إعداد كل قناة.")} />
      <div className="rounded-3xl bg-[#0F0F0F] border border-white/5 overflow-hidden flex h-[calc(100vh-220px)] min-h-[520px]">
        <div className={`${sel ? "hidden lg:flex" : "flex"} w-full lg:w-[340px] shrink-0 flex-col border-e border-white/5`}>
          <div className="p-3 space-y-2 border-b border-white/5">
            <div className="relative"><Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-white/30" /><input className={`${input} ps-8`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search chats…", "ابحث في المحادثات…")} /></div>
            <div className="flex gap-1 overflow-x-auto">
              {([["open", t("Open", "مفتوحة")], ["unread", t("Unread", "غير مقروءة")], ["mine", t("Mine", "لي")], ["none", t("Unassigned", "بدون مسؤول")], ["closed", t("Done", "منتهية")]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${filter === k ? "bg-cyan-500/15 text-cyan-300" : "text-white/50 hover:text-white"}`}>{l}{k === "unread" && counts.unread ? ` · ${counts.unread}` : ""}</button>
              ))}
            </div>
            <div className="flex gap-1">
              <button onClick={() => setPlatform("")} className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${platform === "" ? "bg-white/10 text-white" : "text-white/40"}`}>{t("All", "الكل")}</button>
              {(["whatsapp", "messenger", "instagram"] as Platform[]).map((p) => (
                <button key={p} onClick={() => setPlatform(p)} aria-label={PLATFORM_LABEL[p]} className={`px-2 py-1 rounded-lg cursor-pointer ${platform === p ? "bg-white/10" : "opacity-60 hover:opacity-100"}`}><BrandIcon brand={p} size={16} /></button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {list.error ? <div className="p-3"><ErrorBox message={list.error} onRetry={list.reload} /></div> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
              <div className="p-6 text-center text-xs text-white/40"><Inbox className="w-6 h-6 mx-auto mb-2" />{t("No chats here.", "لا توجد محادثات.")}</div>
            ) : rows.map((c) => (
              <button key={c.id} onClick={() => setSel(c.id)} className={`w-full text-start flex gap-3 px-3 py-3 border-b border-white/[0.03] cursor-pointer ${sel === c.id ? "bg-white/[0.05]" : "hover:bg-white/[0.02]"}`}>
                <Avatar c={c} url={photos[c.id]} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className={`text-xs truncate ${c.unread_count ? "font-black text-white" : "font-bold text-white/80"}`}>{c.display_name || c.customer?.name || t("Customer", "عميل")}</span>
                    <span className="text-[10px] text-white/40 shrink-0">{c.last_message_at ? relDay(c.last_message_at, isAr) === (isAr ? "اليوم" : "Today") ? time(c.last_message_at, isAr) : relDay(c.last_message_at, isAr) : ""}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2 mt-0.5">
                    <span className={`text-[11px] truncate ${c.unread_count ? "text-white/80" : "text-white/40"}`} dir="auto">{c.last_message_preview}</span>
                    {c.unread_count > 0 && <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-[10px] font-black text-black flex items-center justify-center">{c.unread_count}</span>}
                  </span>
                  <span className="flex items-center gap-1.5 mt-1">
                    {c.ai_summary?.handoff && <span className="text-[9px] font-bold text-amber-300 flex items-center gap-0.5"><UserRound className="w-3 h-3" />{t("needs a person", "يحتاج شخصًا")}</span>}
                    {c.platform === "whatsapp" && !c.window_open && <span className="text-[9px] text-white/30 flex items-center gap-0.5"><Lock className="w-2.5 h-2.5" />{t("template only", "قالب فقط")}</span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className={`${sel ? "flex" : "hidden lg:flex"} flex-1 min-w-0 flex-col`}>
          {sel ? <Thread key={sel} id={sel} onBack={() => setSel(null)} onChanged={list.reload} aiAgent={st.data.aiAgent} /> : (
            <div className="flex-1 flex items-center justify-center text-center p-8">
              <div className="space-y-2"><div className="flex justify-center gap-2">{(["whatsapp", "messenger", "instagram"] as Platform[]).map((p) => <BrandIcon key={p} brand={p} size={22} />)}</div>
                <p className="text-sm font-bold text-white">{t("Pick a chat to reply", "اختر محادثة للرد")}</p>
                <p className="text-xs text-white/40 max-w-xs">{t("Reply within minutes — fast answers win more sales.", "رد خلال دقائق — الرد السريع يجلب مبيعات أكثر.")}</p></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

