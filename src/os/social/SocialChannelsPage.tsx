import React, { useEffect, useState } from "react";
import { Bot, Check, CheckCircle2, Clock, Copy, Link2, PlugZap, Power, ShieldCheck } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { btnDanger, btnGhost, btnPrimary, card, ErrorBox, Field, input, Loading, Modal, useLoad } from "../hr/ui";
import { useCrm } from "../crm/shared";
import { BrandIcon, Brand } from "./brands";
import { AiMode, Channel, socialApi, SocialStatus } from "./socialApi";

export const PLATFORM_LABEL: Record<string, string> = { whatsapp: "WhatsApp", messenger: "Messenger", instagram: "Instagram" };
export const AI_MODE: Record<AiMode, { en: string; ar: string; hintEn: string; hintAr: string }> = {
  off: { en: "Off", ar: "متوقف", hintEn: "Your team answers everything.", hintAr: "فريقك يرد على كل الرسائل." },
  suggest: { en: "Suggest", ar: "اقتراح", hintEn: "AI drafts a reply; a person approves it.", hintAr: "يكتب الذكاء الاصطناعي ردًا ويوافق عليه شخص." },
  auto: { en: "Auto-reply", ar: "رد تلقائي", hintEn: "AI answers when sure; complaints and unknown prices go to your team.", hintAr: "يرد تلقائيًا عند التأكد؛ الشكاوى والأسعار غير المعروفة تذهب لفريقك." },
};

/** Shown wherever Meta is not linked yet: what it unlocks + what is missing. */
export const MetaSetupCard: React.FC<{ status: SocialStatus | null; onConnect?: () => void }> = ({ status, onConnect }) => {
  const { t, role } = useCrm();
  const manager = role === "owner" || role === "admin";
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (v: string) => { void navigator.clipboard?.writeText(v); setCopied(v); setTimeout(() => setCopied(null), 1500); };
  const ready = !!status?.configured;
  return (
    <section className={card + " space-y-5"}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex -space-x-2 rtl:space-x-reverse">
          {(["whatsapp", "messenger", "instagram", "facebook"] as Brand[]).map((b) => (
            <span key={b} className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center ring-4 ring-[#0F0F0F]"><BrandIcon brand={b} size={22} /></span>
          ))}
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-black text-white">{t("All your customer chats in one inbox", "كل محادثات عملائك في صندوق واحد")}</h2>
          <p className="text-xs text-white/50">{t("WhatsApp, Messenger and Instagram DMs, Facebook & Instagram posts and Lead Ads — answered by your team and Raqimo AI.", "واتساب وماسنجر ورسائل إنستجرام، ومنشورات فيسبوك وإنستجرام وإعلانات العملاء — يرد عليها فريقك ومساعد رقيمو الذكي.")}</p>
        </div>
      </div>
      <ul className="grid sm:grid-cols-2 gap-2 text-xs text-white/70">
        {[
          t("Every new chat becomes a lead in CRM automatically", "كل محادثة جديدة تصبح عميلًا محتملًا تلقائيًا"),
          t("AI replies with your real prices only — never invents", "الرد الذكي بأسعارك الحقيقية فقط — بدون اختلاق"),
          t("Lead Ads forms land in Leads within seconds", "نماذج الإعلانات تصل للعملاء المحتملين خلال ثوانٍ"),
          t("See what WhatsApp and AI cost you each month", "اعرف تكلفة واتساب والذكاء الاصطناعي شهريًا"),
        ].map((x) => <li key={x} className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />{x}</li>)}
      </ul>
      {ready ? (
        manager ? <button className={btnPrimary} onClick={onConnect}><BrandIcon brand="meta" size={16} mono />{t("Connect with Meta", "الربط مع Meta")}</button>
          : <p className="text-xs text-white/50">{t("Ask the business owner to connect Meta.", "اطلب من صاحب العمل ربط Meta.")}</p>
      ) : (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2">
          <p className="text-xs font-bold text-amber-300 flex items-center gap-2"><Clock className="w-4 h-4" />{t("Waiting for the Meta app link on the server", "بانتظار ربط تطبيق Meta على الخادم")}</p>
          <p className="text-[11px] text-amber-200/80">{t("Everything is built. Once the Raqimo team adds the Meta app keys, the Connect button appears here.", "كل شيء جاهز. عند إضافة مفاتيح تطبيق Meta يظهر زر الربط هنا.")}</p>
          {manager && status?.missing?.length ? <p className="text-[11px] text-white/50" dir="ltr">{t("Missing on the server:", "ناقص على الخادم:")} {status.missing.join(", ")}</p> : null}
        </div>
      )}
      {manager && status?.webhookUrl && (
        <div className="grid sm:grid-cols-2 gap-2">
          {[[t("Webhook URL (Meta → Webhooks)", "رابط Webhook"), status.webhookUrl], [t("OAuth redirect URL", "رابط إعادة التوجيه"), status.callbackUrl ?? ""]].map(([k, v]) => (
            <button key={k} onClick={() => copy(v)} className="text-start p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 cursor-pointer">
              <p className="text-[10px] text-white/40">{k}</p>
              <p className="text-[11px] text-white/80 truncate flex items-center gap-1.5" dir="ltr">{copied === v ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}{v}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

const ChannelSettings: React.FC<{ ch: Channel; onClose: () => void; onSaved: () => void }> = ({ ch, onClose, onSaved }) => {
  const { t, isAr, fail, pushToast } = useCrm();
  const [mode, setMode] = useState<AiMode>(ch.ai_mode);
  const [instr, setInstr] = useState(ch.ai_instructions ?? "");
  const save = async () => {
    try { await socialApi.updateChannel(ch.id, { aiMode: mode, aiInstructions: instr.trim() || null }); pushToast(t("Saved.", "تم الحفظ."), "success"); onSaved(); }
    catch (e) { fail(e); }
  };
  return (
    <Modal title={`${PLATFORM_LABEL[ch.platform]} · ${ch.name}`} onClose={onClose}>
      <p className="text-[11px] font-bold text-white/60">{t("Raqimo AI on this channel", "مساعد رقيمو على هذه القناة")}</p>
      <div className="grid gap-2">
        {(Object.keys(AI_MODE) as AiMode[]).map((m) => (
          <button key={m} onClick={() => setMode(m)} className={`text-start p-3 rounded-2xl border cursor-pointer ${mode === m ? "bg-cyan-500/10 border-cyan-500/40" : "bg-[#0A0A0A] border-white/5"}`}>
            <p className="text-xs font-bold text-white">{isAr ? AI_MODE[m].ar : AI_MODE[m].en}</p>
            <p className="text-[11px] text-white/50">{isAr ? AI_MODE[m].hintAr : AI_MODE[m].hintEn}</p>
          </button>
        ))}
      </div>
      <Field label={t("Instructions for the AI", "تعليمات للمساعد")} hint={t("Opening hours, delivery areas, tone, what to never promise. Prices come from your Products.", "مواعيد العمل، مناطق التوصيل، الأسلوب، وما لا يُوعد به. الأسعار من صفحة المنتجات.")}>
        <textarea className={input} rows={4} value={instr} onChange={(e) => setInstr(e.target.value)} maxLength={2000} />
      </Field>
      <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button><button className={btnPrimary} onClick={save}><Check className="w-3.5 h-3.5" />{t("Save", "حفظ")}</button></div>
    </Modal>
  );
};

export function useMetaReturnToast() {
  const { t, pushToast } = useCrm();
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const m = p.get("meta");
    if (!m) return;
    const added = p.get("added");
    const msg: Record<string, [string, "success" | "error" | "warning"]> = {
      connected: [t(`Meta connected — ${added ?? 0} channel(s) added.`, `تم ربط Meta — أضيفت ${added ?? 0} قناة.`) + (p.get("inuse") ? t(" Some were already linked to another business.", " بعضها مرتبط بعمل آخر.") : ""), "success"],
      cancelled: [t("Meta connection was cancelled.", "تم إلغاء الربط."), "warning"],
      expired: [t("The connection link expired. Try again.", "انتهت صلاحية الرابط. حاول مجددًا."), "error"],
      forbidden: [t("Only the owner or an admin can connect Meta.", "فقط المالك أو المدير يمكنه الربط."), "error"],
      failed: [t("Meta didn't finish the connection. Try again.", "لم يكتمل الربط. حاول مجددًا."), "error"],
      not_configured: [t("Meta isn't set up on the server yet.", "Meta غير مُعد على الخادم بعد."), "error"],
    };
    const reason = p.get("reason") ?? "";
    if (m === "connected" && Number(added ?? 0) === 0) {
      msg.connected = [t("You signed in to Meta, but no Page, Instagram account or WhatsApp number was shared with Raqimo. Connect again and tick them in the Meta window.",
        "تم تسجيل الدخول في Meta لكن لم تتم مشاركة أي صفحة أو حساب إنستجرام أو رقم واتساب. اربط مرة أخرى واختَرها في نافذة Meta."), "warning"];
    }
    if (m === "failed" && reason) {
      msg.failed = [reason === "token_key"
        ? t("Server setting SOCIAL_TOKEN_KEY is missing or not 64 hex characters. Fix it in the backend env, redeploy, then connect again.", "إعداد SOCIAL_TOKEN_KEY ناقص أو غير صحيح (64 حرف hex). صحّحه في إعدادات الخادم ثم أعد الربط.")
        : reason.startsWith("meta_")
          ? t(`Meta refused the connection (code ${reason.slice(5)}). Check the Valid OAuth Redirect URI and that your Meta app is Live or you are a tester, then try again.`, `رفضت Meta الربط (رمز ${reason.slice(5)}). تأكد من رابط إعادة التوجيه وأن التطبيق Live أو أنك مُختبِر ثم حاول مجددًا.`)
          : t("Saving the connection failed. Try again in a minute.", "تعذّر حفظ الربط. حاول بعد دقيقة."), "error"];
    }
    const [text, v] = msg[m.split("&")[0]] ?? msg.failed;
    pushToast(text, v);
    p.delete("meta"); p.delete("added"); p.delete("inuse"); p.delete("reason");
    window.history.replaceState(null, "", window.location.pathname + (p.toString() ? `?${p}` : "") + window.location.hash);
  }, [pushToast, t]);
}

export const SocialChannelsPage: React.FC = () => {
  const { t, isAr, role, fail } = useCrm();
  const manager = role === "owner" || role === "admin";
  const st = useLoad(() => socialApi.status(), []);
  const [editing, setEditing] = useState<Channel | null>(null);
  const [disc, setDisc] = useState<Channel | null>(null);
  useMetaReturnToast();
  const connect = async () => { try { const { url } = await socialApi.connectUrl(); window.location.href = url; } catch (e) { fail(e); } };
  const s = st.data;
  const active = (s?.channels ?? []).filter((c) => c.status === "active");
  return (
    <div className="space-y-5 pb-12 max-w-6xl mx-auto">
      <PageHeader icon={<PlugZap className="w-5 h-5" />} breadcrumb={t("Sales & Social / Channels", "المبيعات / القنوات")}
        title={t("Channels & AI", "القنوات والذكاء الاصطناعي")}
        subtitle={t("Connect WhatsApp, Messenger and Instagram, and choose how Raqimo AI answers on each.", "اربط واتساب وماسنجر وإنستجرام، واختر كيف يرد مساعد رقيمو على كل قناة.")}
        actions={manager && s?.configured && active.length > 0 && <button className={btnGhost} onClick={connect}><Link2 className="w-3.5 h-3.5" />{t("Add / refresh channels", "إضافة / تحديث القنوات")}</button>} />
      {st.error ? <ErrorBox message={st.error} onRetry={st.reload} /> : !s ? <Loading /> : (
        <>
          {active.length === 0 && <MetaSetupCard status={s} onConnect={connect} />}
          {s.account && (
            <div className="p-3 rounded-2xl bg-[#0F0F0F] border border-white/5 text-xs text-white/60 flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />{t("Connected by", "تم الربط بواسطة")} <b className="text-white">{s.account.meta_user_name}</b>
              · {s.account.scopes.length} {t("permissions", "صلاحيات")} · {s.account.ad_accounts.length} {t("ad accounts", "حسابات إعلانية")}
            </div>
          )}
          {active.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {active.map((c) => (
                <div key={c.id} className={card + " space-y-3"}>
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center"><BrandIcon brand={c.platform} size={22} /></span>
                    <div className="min-w-0"><p className="text-sm font-black text-white truncate">{c.name}</p><p className="text-[11px] text-white/50 truncate" dir="ltr">{c.handle ?? PLATFORM_LABEL[c.platform]}</p></div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-white/70"><Bot className="w-3.5 h-3.5 text-cyan-400" />{isAr ? AI_MODE[c.ai_mode].ar : AI_MODE[c.ai_mode].en}</span>
                    {!s.aiAgent && c.ai_mode !== "off" && <span className="text-[10px] text-amber-400">{t("AI agent not deployed yet", "المساعد غير منشور بعد")}</span>}
                  </div>
                  {manager && <div className="flex gap-2">
                    <button className={btnGhost + " flex-1"} onClick={() => setEditing(c)}><Bot className="w-3.5 h-3.5" />{t("AI settings", "إعدادات الذكاء")}</button>
                    <button className={btnDanger} aria-label={t("Disconnect", "فصل")} onClick={() => setDisc(c)}><Power className="w-3.5 h-3.5" /></button>
                  </div>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {editing && <ChannelSettings ch={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void st.reload(); }} />}
      {disc && (
        <Modal title={t("Disconnect", "فصل") + ` · ${disc.name}`} onClose={() => setDisc(null)}>
          <p className="text-xs text-white/60">{t("New messages from this channel stop arriving in Raqimo. Past chats stay. You can reconnect anytime.", "ستتوقف الرسائل الجديدة من هذه القناة. تبقى المحادثات السابقة، ويمكنك الربط مجددًا.")}</p>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setDisc(null)}>{t("Cancel", "إلغاء")}</button>
            <button className={btnDanger} onClick={async () => { try { await socialApi.disconnect(disc.id); setDisc(null); void st.reload(); } catch (e) { fail(e); } }}>{t("Disconnect", "فصل")}</button></div>
        </Modal>
      )}
    </div>
  );
};
