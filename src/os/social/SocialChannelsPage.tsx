import React, { useEffect, useState } from "react";
import { Bot, Check, CheckCircle2, Clock, Info, Link2, MessageCircleQuestion, ShoppingBag, PlugZap, Power, RefreshCw, ShieldCheck } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Badge, btnDanger, btnGhost, btnPrimary, card, ErrorBox, Field, input, Loading, Modal, useLoad } from "../hr/ui";
import { useCrm } from "../crm/shared";
import { useWorkspace } from "../context/WorkspaceContext";
import { CatalogModal } from "./CatalogModal";
import { BrandIcon, Brand } from "./brands";
import { AiMode, Channel, socialApi, SocialStatus } from "./socialApi";
import { runWhatsAppSignup } from "./whatsappSignup";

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
  const ready = !!status?.configured;
  return (
    <section className={card + " space-y-5"}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex -space-x-2 rtl:space-x-reverse">
          {(["whatsapp", "messenger", "instagram", "facebook"] as Brand[]).map((b) => (
            <span key={b} className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center ring-4 ring-card"><BrandIcon brand={b} size={22} /></span>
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
        </div>
      )}
      {ready && manager && (
        <ol className="grid sm:grid-cols-3 gap-2">
          {[
            t("Sign in to Facebook in the Meta window", "سجّل الدخول إلى فيسبوك في نافذة Meta"),
            t("Choose your Page, Instagram account and WhatsApp number, then allow Raqimo", "اختر صفحتك وحساب إنستجرام ورقم واتساب، ثم اسمح لرقيمو"),
            t("Come back here — chats start arriving in your inbox", "ارجع هنا — تبدأ المحادثات في الوصول لصندوقك"),
          ].map((x, i) => (
            <li key={x} className="p-3 rounded-2xl rq-inset border border-white/5 text-[11px] text-white/70 flex gap-2">
              <span className="w-5 h-5 rounded-full bg-cyan-500/15 text-cyan-400 text-[10px] font-black flex items-center justify-center shrink-0">{i + 1}</span>{x}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

/** Inbox / Publishing before any channel is connected: one clear next step, not the full setup card. */
export const ConnectFirst: React.FC<{ what: "inbox" | "publishing" }> = ({ what }) => {
  const { t } = useCrm();
  const { setActiveSection } = useWorkspace();
  return (
    <section className={card + " flex flex-col items-center text-center gap-3 py-10"}>
      <div className="flex -space-x-2 rtl:space-x-reverse">
        {((what === "inbox" ? ["whatsapp", "messenger", "instagram"] : ["facebook", "instagram"]) as Brand[]).map((b) => (
          <span key={b} className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center ring-4 ring-card shadow"><BrandIcon brand={b} size={24} /></span>
        ))}
      </div>
      <h2 className="text-base font-black text-white">{what === "inbox" ? t("No channels connected yet", "لا توجد قنوات مربوطة بعد") : t("Connect your Facebook Page or Instagram to post", "اربط صفحة فيسبوك أو إنستجرام للنشر")}</h2>
      <p className="text-xs text-white/55 max-w-md">{what === "inbox"
        ? t("Connect WhatsApp, Messenger or Instagram once. Every chat then lands here, becomes a lead, and Raqimo AI can answer with your real prices.", "اربط واتساب أو ماسنجر أو إنستجرام مرة واحدة. كل محادثة تصل هنا وتصبح عميلًا محتملًا، ويمكن لرقيمو الرد بأسعارك الحقيقية.")
        : t("Write once, publish to your Page and Instagram now or on a schedule, and see which ads bring leads.", "اكتب مرة وانشر على صفحتك وإنستجرام الآن أو بموعد، واعرف أي إعلان يجلب عملاء.")}</p>
      <button className={btnPrimary} onClick={() => setActiveSection("social-channels")}><PlugZap className="w-3.5 h-3.5" />{t("Connect channels", "ربط القنوات")}</button>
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
          <button key={m} onClick={() => setMode(m)} className={`text-start p-3 rounded-2xl border cursor-pointer ${mode === m ? "bg-cyan-500/10 border-cyan-500/40" : "rq-inset border-white/5"}`}>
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

const STARTERS = 4;
/** Meta's own chat buttons: a new customer taps a question instead of typing, and Raqimo AI answers it. */
const StartersModal: React.FC<{ ch: Channel; onClose: () => void }> = ({ ch, onClose }) => {
  const { t, isAr, fail, pushToast } = useCrm();
  const now = useLoad(() => socialApi.starters(ch.id), [ch.id]);
  const [q, setQ] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const list = q ?? Array.from({ length: STARTERS }, (_, i) => now.data?.questions[i] ?? "");
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { const r = await socialApi.saveStarters(ch.id, list.map((x) => x.trim()).filter(Boolean)); pushToast(r.questions.length ? t("Saved on Meta. New customers see it when they open the chat.", "حُفظت على Meta. يراها العميل الجديد عند فتح المحادثة.") : t("Removed from Meta.", "أُزيلت من Meta."), "success"); onClose(); }
    catch (x) { fail(x); } finally { setBusy(false); }
  };
  return (
    <Modal title={`${t("First questions", "الأسئلة الأولى")} · ${ch.name}`} onClose={onClose}>
      <p className="text-xs text-white/65">{t("A new customer sees these when they open the chat, and taps one instead of typing. Raqimo AI answers it.", "يراها العميل الجديد عند فتح المحادثة ويضغط واحدة بدل الكتابة. ومساعد رقيمو يرد عليها.")}</p>
      {!now.data ? (now.error ? <ErrorBox message={now.error} onRetry={now.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : (
        <form className="space-y-3" onSubmit={save}>
          {list.map((x, i) => <Field key={i} label={t(`Question ${i + 1}`, `السؤال ${i + 1}`)}><input className={`${input} min-h-11`} dir="auto" maxLength={80} value={x} onChange={(e) => setQ(list.map((y, k) => (k === i ? e.target.value : y)))} /></Field>)}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={`${btnGhost} min-h-11 me-auto`} onClick={() => setQ([...now.data!.suggested[isAr ? "ar" : "en"]])}>{t("Use Raqimo's suggestions", "استخدم اقتراحات رقيمو")}</button>
            <button type="button" className={`${btnGhost} min-h-11`} onClick={onClose}>{t("Cancel", "إلغاء")}</button>
            <button type="submit" className={`${btnPrimary} min-h-11`} disabled={busy}><Check className="w-3.5 h-3.5" />{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save on Meta", "احفظ على Meta")}</button>
          </div>
        </form>)}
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

const PLATFORMS: { key: string; platform: Channel["platform"]; brand: Brand; en: string; ar: string; short: string; shortAr: string; doesEn: string; doesAr: string; needEn: string; needAr: string }[] = [
  { key: "whatsapp", platform: "whatsapp", brand: "whatsapp", en: "WhatsApp Business", ar: "واتساب للأعمال", short: "WhatsApp", shortAr: "واتساب",
    doesEn: "Chats from your business number, payment reminders and approved message templates.", doesAr: "محادثات رقم عملك، تذكيرات الدفع وقوالب الرسائل المعتمدة.",
    needEn: "Needs a WhatsApp Business account. In the Meta window, pick your business and the phone number to use.", needAr: "يحتاج حساب واتساب للأعمال. في نافذة Meta اختر نشاطك ورقم الهاتف." },
  { key: "messenger", platform: "messenger", brand: "messenger", en: "Facebook Messenger", ar: "ماسنجر فيسبوك", short: "Messenger", shortAr: "ماسنجر",
    doesEn: "Messages sent to your Facebook Page, answered from one inbox.", doesAr: "الرسائل المرسلة لصفحتك على فيسبوك، تُرد من صندوق واحد.",
    needEn: "Needs a Facebook Page you manage. Tick it in the Meta window.", needAr: "يحتاج صفحة فيسبوك تديرها. اخترها في نافذة Meta." },
  { key: "instagram", platform: "instagram", brand: "instagram", en: "Instagram", ar: "إنستجرام", short: "Instagram", shortAr: "إنستجرام",
    doesEn: "Instagram DMs in the same inbox, plus posting to your feed.", doesAr: "رسائل إنستجرام في نفس الصندوق، والنشر على حسابك.",
    needEn: "Needs an Instagram professional account linked to your Facebook Page, with “Allow access to messages” on in Instagram settings.", needAr: "يحتاج حساب إنستجرام احترافي مربوط بصفحة فيسبوك، مع تفعيل «السماح بالوصول للرسائل» في إعدادات إنستجرام." },
  { key: "facebook", platform: "messenger", brand: "facebook", en: "Facebook Page & Lead Ads", ar: "صفحة فيسبوك وإعلانات العملاء", short: "Facebook Page", shortAr: "صفحة فيسبوك",
    doesEn: "Lead Ads forms land in Leads within seconds, and you can publish posts.", doesAr: "نماذج إعلانات العملاء تصل للعملاء المحتملين خلال ثوانٍ، ويمكنك نشر المنشورات.",
    needEn: "Connect your Facebook Page and allow lead access in the Meta window.", needAr: "اربط صفحة فيسبوك واسمح بالوصول للعملاء في نافذة Meta." },
];

export const SocialChannelsPage: React.FC = () => {
  const { t, isAr, role, fail, pushToast } = useCrm();
  const manager = role === "owner" || role === "admin";
  const st = useLoad(() => socialApi.status(), []);
  const [editing, setEditing] = useState<Channel | null>(null);
  const [disc, setDisc] = useState<Channel | null>(null);
  const [asking, setAsking] = useState<Channel | null>(null);
  const [catalogOf, setCatalogOf] = useState<Channel | null>(null);
  // Read before useMetaReturnToast strips the query: a fresh connection
  // imports existing chats once (webhooks only carry messages sent from now on).
  const [justConnected] = useState(() => new URLSearchParams(window.location.search).get("meta") === "connected");
  useMetaReturnToast();
  const [syncing, setSyncing] = useState<string | null>(null);
  const syncChats = async (chs: Channel[], quiet = false) => {
    let convs = 0;
    for (const c of chs) {
      setSyncing(c.id);
      try { convs += (await socialApi.syncChannel(c.id)).conversations; } catch (e) { if (!quiet) fail(e); }
    }
    setSyncing(null);
    if (!quiet || convs) pushToast(t(`Imported ${convs} chat(s) into the inbox.`, `تم استيراد ${convs} محادثة إلى الصندوق.`), "success");
  };
  const autoSynced = React.useRef(false);
  useEffect(() => {
    if (!justConnected || autoSynced.current || !st.data) return;
    autoSynced.current = true;
    void syncChats(st.data.channels.filter((c) => c.status === "active" && c.platform !== "whatsapp"), true);
  }, [justConnected, st.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const connect = async () => { try { const { url } = await socialApi.connectUrl(); window.location.href = url; } catch (e) { fail(e); } };
  const [waBusy, setWaBusy] = useState(false);
  const connectWhatsApp = async () => {
    const es = st.data?.embeddedSignup;
    if (!es?.available || !es.appId || !es.configId) return void connect();
    setWaBusy(true);
    try {
      const r = await runWhatsAppSignup({ appId: es.appId, configId: es.configId, graphVersion: es.graphVersion });
      let pin: string | undefined;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const ch = await socialApi.whatsappSignup({ ...r, pin });
          pushToast(t(`WhatsApp ${ch.handle ?? ch.name} is connected.`, `تم ربط واتساب ${ch.handle ?? ch.name}.`), "success");
          break;
        } catch (e) {
          const msg = e instanceof Error ? e.message : "";
          if (attempt === 0 && /PIN/i.test(msg)) {
            const p = window.prompt(t("This number already has a 6-digit two-step verification PIN. Enter it to finish:", "لهذا الرقم رمز تحقق بخطوتين من 6 أرقام. أدخله لإكمال الربط:"));
            if (p && /^\d{6}$/.test(p.trim())) { pin = p.trim(); continue; }
          }
          throw e;
        }
      }
      await st.reload();
    } catch (e) { fail(e); } finally { setWaBusy(false); }
  };
  const s = st.data;
  const active = (s?.channels ?? []).filter((c) => c.status === "active");
  return (
    <div className="space-y-5 pb-12">
      <PageHeader icon={<PlugZap className="w-5 h-5" />} breadcrumb={t("Sales & Social / Channels", "المبيعات / القنوات")}
        title={t("Channels & AI", "القنوات والذكاء الاصطناعي")}
        subtitle={t("Connect WhatsApp, Messenger and Instagram, and choose how Raqimo AI answers on each.", "اربط واتساب وماسنجر وإنستجرام، واختر كيف يرد مساعد رقيمو على كل قناة.")}
        actions={manager && s?.configured && active.length > 0 && <button className={btnGhost} onClick={connect}><Link2 className="w-3.5 h-3.5" />{t("Add / refresh channels", "إضافة / تحديث القنوات")}</button>} />
      {st.error ? <ErrorBox message={st.error} onRetry={st.reload} /> : !s ? <Loading /> : (
        <>
          {(active.length === 0 || !s.configured) && <MetaSetupCard status={s} onConnect={connect} />}
          {s.account && (
            <div className="p-3 rounded-2xl rq-panel border border-white/5 text-xs text-white/60 flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />{t("Connected by", "تم الربط بواسطة")} <b className="text-white">{s.account.meta_user_name}</b>
              · {s.account.scopes.length} {t("permissions", "صلاحيات")} · {s.account.ad_accounts.length} {t("ad accounts", "حسابات إعلانية")}
            </div>
          )}
          <div className="grid md:grid-cols-2 gap-3">
            {PLATFORMS.map((p) => {
              const mine = (s.channels ?? []).filter((c) => c.platform === p.platform);
              const live = mine.filter((c) => c.status === "active");
              const broken = mine.filter((c) => c.status !== "active");
              return (
                <section key={p.key} className={card + " space-y-3"}>
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-sm"><BrandIcon brand={p.brand} size={24} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-black text-white">{t(p.en, p.ar)}</h3>
                        {live.length > 0 ? <Badge tone="green">{t("Connected", "مربوط")}</Badge> : broken.length > 0 ? <Badge tone="rose">{t("Needs attention", "يحتاج متابعة")}</Badge> : <Badge>{t("Not connected", "غير مربوط")}</Badge>}
                      </div>
                      <p className="text-[11px] text-white/55 mt-0.5">{t(p.doesEn, p.doesAr)}</p>
                    </div>
                  </div>
                  {p.key !== "facebook" && live.map((c) => (
                    <div key={c.id} className="p-3 rounded-2xl rq-inset border border-white/5 flex flex-wrap items-center gap-2">
                      <div className="min-w-40 flex-1">
                        <p className="text-xs font-bold text-white truncate">{c.name}</p>
                        <p className="text-[11px] text-white/50 truncate flex items-center gap-1"><Bot className="w-3 h-3 text-cyan-400" />{isAr ? AI_MODE[c.ai_mode].ar : AI_MODE[c.ai_mode].en}{c.handle ? <span dir="ltr"> · {c.handle}</span> : null}</p>
                        {!s.aiAgent && c.ai_mode !== "off" && <p className="text-[10px] text-amber-400">{t("Raqimo AI isn't connected on the server yet", "رقيمو الذكي غير متصل على الخادم بعد")}</p>}
                        {/* Meta's free "555 business phone number": 5 messages per rolling 24h until its display name is approved (WhatsApp error 131037). */}
                        {c.platform === "whatsapp" && /^\+?1[\s-]*555/.test(c.handle ?? "") && (
                          <p className="text-[10px] text-amber-400 mt-0.5">{t("Free Meta test number: it can send only 5 messages a day until Meta approves its name. Connect your business's own number to remove the limit.", "رقم Meta التجريبي المجاني: يرسل 5 رسائل فقط يوميًا حتى توافق Meta على الاسم. اربط رقم نشاطك الخاص لإزالة الحد.")}</p>
                        )}
                      </div>
                      {manager && <>
                        {c.platform !== "whatsapp" && <button className={btnGhost} disabled={syncing !== null} aria-label={t("Import chats", "استيراد المحادثات")} title={t("Import recent chats from Meta", "استيراد آخر المحادثات من Meta")} onClick={() => void syncChats([c])}><RefreshCw className={`w-3.5 h-3.5 ${syncing === c.id ? "animate-spin" : ""}`} /></button>}
                        {c.platform === "whatsapp" && <button className={btnGhost} onClick={() => setCatalogOf(c)}><ShoppingBag className="w-3.5 h-3.5" />{t("Catalogue", "الكتالوج")}</button>}
                        <button className={btnGhost} onClick={() => setAsking(c)}><MessageCircleQuestion className="w-3.5 h-3.5" />{t("First questions", "الأسئلة الأولى")}</button>
                        <button className={btnGhost} onClick={() => setEditing(c)}><Bot className="w-3.5 h-3.5" />{t("AI", "الذكاء")}</button>
                        <button className={btnDanger} aria-label={t("Disconnect", "فصل")} title={t("Disconnect", "فصل")} onClick={() => setDisc(c)}><Power className="w-3.5 h-3.5" /></button>
                      </>}
                    </div>
                  ))}
                  {p.key === "facebook" && live.length > 0 && (
                    <p className="text-[11px] text-white/60">{t(`Lead Ads and posts work through: ${live.map((c) => c.name).join(", ")}`, `إعلانات العملاء والمنشورات تعمل عبر: ${live.map((c) => c.name).join("، ")}`)}</p>
                  )}
                  {broken.map((c) => (
                    <p key={c.id} className="text-[11px] text-rose-400">{c.name}: {c.last_error ?? t("Disconnected — connect again to restore it.", "مفصول — اربط مجددًا لاستعادته.")}</p>
                  ))}
                  {live.length === 0 && (
                    <div className="flex items-start gap-2 text-[11px] text-white/55"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-cyan-400" />{t(p.needEn, p.needAr)}</div>
                  )}
                  {manager && s.configured && (live.length === 0 || p.key === "whatsapp") && (
                    <button className={btnGhost} disabled={p.key === "whatsapp" && waBusy} onClick={p.key === "whatsapp" ? connectWhatsApp : connect}>
                      <BrandIcon brand="meta" size={14} mono />{p.key === "whatsapp" && live.length > 0 ? t("Add another number", "إضافة رقم آخر") : t(`Connect ${p.short}`, `ربط ${p.shortAr}`)}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
      {editing && <ChannelSettings ch={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void st.reload(); }} />}
      {catalogOf && <CatalogModal ch={catalogOf} onClose={() => setCatalogOf(null)} />}
      {asking && <StartersModal ch={asking} onClose={() => setAsking(null)} />}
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
