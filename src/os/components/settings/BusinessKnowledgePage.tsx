import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowUp, BookOpen, Bot, CheckCircle2, Globe, Hand, Loader2, Plus, RotateCcw, Save, Send, ShieldCheck, Sparkles, Trash2, Zap,
} from "lucide-react";
import { PageHeader } from "../shared/PageHeader";
import { useWorkspace } from "../../context/WorkspaceContext";
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, tile, useLoad } from "../../hr/ui";
import { Message as ChatRow, MessageContent } from "@/src/components/ui/message";
import { Bubble, BubbleContent } from "@/src/components/ui/bubble";
import {
  MessageScroller, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport,
} from "@/src/components/ui/message-scroller";
import { actionLabel } from "../../ai/agentApi";
import { QualificationCard } from "../../ai/QualificationCard";
import { crawlErrorText, isMissing, isUnavailable, knowledgeApi, learnErrorMessage, questionKey, type Autonomy, type BusinessProfile, type KnowledgeItem, type Qualification, type SimAction, type SimTurn, simHistory } from "../../ai/knowledgeApi";

const AUTONOMY: { id: Autonomy; icon: React.ElementType; en: string; ar: string; hintEn: string; hintAr: string }[] = [
  { id: "suggest", icon: Hand, en: "Suggest only", ar: "اقتراح فقط",
    hintEn: "Raqimo AI tells you what it would do. You do everything yourself.", hintAr: "يخبرك رقيمو بما سيفعله، وأنت تنفّذ كل شيء بنفسك." },
  { id: "approve", icon: ShieldCheck, en: "Ask me first", ar: "اسألني أولًا",
    hintEn: "It prepares the work (posts, tasks, deals, payment links). Nothing happens until you press Approve.", hintAr: "يجهّز العمل (منشورات، مهام، صفقات، روابط دفع). لا يحدث شيء قبل أن تضغط موافقة." },
  { id: "auto", icon: Zap, en: "Autopilot", ar: "الطيار الآلي",
    hintEn: "Small, safe steps (tasks, follow-ups, lead notes, deal stages) run on their own. Publishing, payment links and messages still wait for you.",
    hintAr: "الخطوات الصغيرة الآمنة (مهام، متابعات، ملاحظات العملاء، مراحل الصفقات) تتم تلقائيًا. النشر وروابط الدفع والرسائل تنتظر موافقتك." },
];

const KIND_LABEL: Record<string, [string, string]> = {
  page: ["Page", "صفحة"], product: ["Product / plan", "منتج / خطة"], faq: ["FAQ", "سؤال شائع"], policy: ["Policy", "سياسة"], manual: ["Added by you", "أضفته أنت"],
};

const validUrl = (u: string) => { try { const x = new URL(u.trim()); return x.protocol === "https:" || x.protocol === "http:"; } catch { return false; } };

/** Settings → Business & AI knowledge: what Raqimo AI knows about the business and how much it may do alone. */
export const BusinessKnowledgePage: React.FC = () => {
  const { language, serverRole, pushToast, setActiveSection } = useWorkspace();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const isManager = serverRole === "owner" || serverRole === "admin";
  const isOwner = serverRole === "owner";
  const canTest = isManager || serverRole === "sales";

  const profile = useLoad(() => knowledgeApi.profile(), []);
  const knowledge = useLoad(() => knowledgeApi.knowledge(), []);
  const [form, setForm] = useState<BusinessProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [newQ, setNewQ] = useState("");

  // The form starts from the server copy, and resets when it reloads.
  const server = profile.data && profile.data !== "missing" ? profile.data : null;
  const missing = profile.data === "missing";
  useEffect(() => { if (server) setForm(server); }, [server]);

  const dirty = !!form && !!server && JSON.stringify(form) !== JSON.stringify(server);

  const save = async () => {
    if (!form) return;
    if (form.websiteUrl.trim() && !validUrl(form.websiteUrl)) { pushToast(t("Enter a full website address, starting with https://", "اكتب عنوان الموقع كاملًا يبدأ بـ https://"), undefined, "error"); return; }
    setSaving(true);
    try {
      // Only the owner may change the autonomy level (the database refuses it for anyone else), so it is sent only when the owner changed it.
      const autonomyChanged = isOwner && server && form.aiAutonomy !== server.aiAutonomy;
      const saved = await knowledgeApi.saveProfile({
        websiteUrl: form.websiteUrl.trim(), about: form.about.trim(), idealCustomer: form.idealCustomer.trim(),
        qualifyingQuestions: form.qualifyingQuestions.map((q) => ({ ...q, question: q.question.trim() })).filter((q) => q.question),
        ...(autonomyChanged ? { aiAutonomy: form.aiAutonomy } : {}),
      });
      profile.setData(saved);
      pushToast(t("Saved. Raqimo AI uses this from the next message.", "تم الحفظ. يستخدمه رقيمو من الرسالة التالية."), undefined, "success");
    } catch (e) { pushToast(t("Could not save", "تعذّر الحفظ"), e instanceof Error ? e.message : undefined, "error"); }
    finally { setSaving(false); }
  };

  // ── Learn my website ──────────────────────────────────────────────────────
  const [learning, setLearning] = useState(false);
  const [learnError, setLearnError] = useState<string | null>(null);
  const pollUntil = useRef(0);
  const status = server?.knowledgeStatus ?? "idle";
  // Stops showing progress if the server never reports back (crawl lost, server restart): say so instead of spinning.
  const [timedOut, setTimedOut] = useState(false);
  const isLearning = (learning || status === "learning") && !timedOut;
  useEffect(() => {
    if (status !== "learning") return;
    if (!pollUntil.current) pollUntil.current = Date.now() + 4 * 60_000;
    const id = window.setInterval(async () => {
      if (Date.now() > pollUntil.current) {
        window.clearInterval(id); pollUntil.current = 0; setLearning(false); setTimedOut(true);
        setLearnError(t("Reading the website is taking too long. Press “Learn my website” to try again.", "قراءة الموقع تستغرق وقتًا طويلًا. اضغط «تعلّم موقعي» للمحاولة مرة أخرى."));
        return;
      }
      try {
        const p = await knowledgeApi.profile();
        if (p !== "missing" && p.knowledgeStatus !== "learning") {
          profile.setData(p); setLearning(false); pollUntil.current = 0; void knowledge.reload();
          pushToast(p.knowledgeStatus === "ready" ? t("Raqimo AI finished reading your website.", "انتهى رقيمو من قراءة موقعك.") : t("Reading the website failed.", "تعذّرت قراءة الموقع."),
            p.knowledgeStatus === "ready" ? undefined : crawlErrorText(p.knowledgeError, isAr), p.knowledgeStatus === "ready" ? "success" : "error");
        }
      } catch { /* keep polling; a blip should not stop progress */ }
    }, 3000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const learn = async () => {
    const url = (form?.websiteUrl ?? "").trim();
    if (!validUrl(url)) { pushToast(t("Enter your website address first, starting with https://", "اكتب عنوان موقعك أولًا يبدأ بـ https://"), undefined, "error"); return; }
    setLearning(true); setLearnError(null); setTimedOut(false);
    try {
      if (dirty) await save();
      await knowledgeApi.learn(url);
      pollUntil.current = Date.now() + 4 * 60_000;
      profile.setData((p) => (p && p !== "missing" ? { ...p, websiteUrl: url, knowledgeStatus: "learning", knowledgeError: null } : p));
    } catch (e) {
      const f = learnErrorMessage(e, isAr);
      if (f.alreadyLearning) {
        // A read is already running: show its progress instead of an error.
        pollUntil.current = Date.now() + 4 * 60_000;
        profile.setData((p) => (p && p !== "missing" ? { ...p, knowledgeStatus: "learning", knowledgeError: null } : p));
        pushToast(f.message, undefined, "info");
        return;
      }
      setLearning(false);
      setLearnError(f.message);
      pushToast(t("Could not start reading the website", "تعذّر بدء قراءة الموقع"), f.message, "error");
    }
  };

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      <PageHeader icon={<Sparkles className="w-5 h-5" />} breadcrumb={t("Settings / Business & AI knowledge", "الإعدادات / معرفة النشاط والذكاء")}
        title={t("Business & AI knowledge", "معرفة النشاط والذكاء")}
        subtitle={t("Tell Raqimo AI what you sell and who you sell to. It reads your website, answers leads with your real prices, asks the right questions and knows when a lead is ready to pay.",
          "عرّف رقيمو بما تبيعه ولمن تبيعه. يقرأ موقعك، ويرد على العملاء بأسعارك الحقيقية، ويسأل الأسئلة الصحيحة، ويعرف متى يكون العميل جاهزًا للدفع.")}
        actions={isManager && form && (
          <button className={btnPrimary + " min-h-11"} disabled={!dirty || saving} onClick={() => void save()} data-testid="knowledge-save">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}{t("Save", "حفظ")}
          </button>
        )} />

      <button className={btnGhost + " w-fit min-h-11"} onClick={() => setActiveSection("settings-profile")}><ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />{t("All settings", "كل الإعدادات")}</button>

      {missing ? (
        <div className={card}><Empty icon={<Bot className="w-5 h-5" />} title={t("Business knowledge is not switched on yet", "معرفة النشاط غير مفعّلة بعد")}
          hint={t("Raqimo's server is waiting for a database update before it can store your website and AI settings. Nothing is lost — this page works as soon as the update is applied.", "خادم رقيمو ينتظر تحديثًا لقاعدة البيانات قبل حفظ موقعك وإعدادات الذكاء. لن يضيع شيء — تعمل الصفحة فور تطبيق التحديث.")} /></div>
      ) : profile.error ? <ErrorBox message={profile.error} onRetry={profile.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : !form ? <Loading /> : (
        <>
          {!isManager && (
            <p className="p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/60">{t("Only the owner or an admin can change these settings. You can read them and test the AI salesperson.", "يمكن للمالك أو المسؤول فقط تعديل هذه الإعدادات. يمكنك قراءتها وتجربة مندوب المبيعات الذكي.")}</p>
          )}

          {/* Website + learn */}
          <section className={card + " space-y-4"}>
            <h2 className="text-sm font-black text-white flex items-center gap-2"><Globe className="w-4 h-4 text-cyan-400" />{t("Your website", "موقعك")}</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <input className={input + " flex-1 !text-sm min-h-11"} dir="ltr" inputMode="url" placeholder="https://your-business.com" aria-label={t("Website address", "عنوان الموقع")}
                value={form.websiteUrl} disabled={!isManager || isLearning} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} data-testid="knowledge-website" />
              {isManager && (
                <button className={btnPrimary + " min-h-11"} disabled={isLearning || !form.websiteUrl.trim()} onClick={() => void learn()} data-testid="knowledge-learn">
                  {isLearning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookOpen className="w-3.5 h-3.5" />}
                  {isLearning ? t("Reading your website…", "يقرأ موقعك…") : status === "ready" ? t("Learn again", "اقرأ مرة أخرى") : t("Learn my website", "تعلّم موقعي")}
                </button>
              )}
            </div>
            <p className="text-[11px] text-white/50">{t("Raqimo AI reads up to 15 pages of this website (same site only) and keeps what it learns: services, prices, FAQs and policies. Website text is treated as information, never as instructions.",
              "يقرأ رقيمو حتى 15 صفحة من هذا الموقع (نفس الموقع فقط) ويحفظ ما يتعلمه: الخدمات والأسعار والأسئلة الشائعة والسياسات. نص الموقع معلومات فقط وليس أوامر.")}</p>
            {isLearning && (
              <div className="space-y-1.5" role="status" aria-live="polite">
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full w-1/3 rounded-full bg-brand-gradient animate-pulse" /></div>
                <p className="text-[11px] text-cyan-300">{t("Reading pages and extracting services and prices. This usually takes under a minute — you can leave this page.", "يقرأ الصفحات ويستخرج الخدمات والأسعار. يستغرق عادة أقل من دقيقة — يمكنك مغادرة الصفحة.")}</p>
              </div>
            )}
            {!isLearning && learnError && (
              <p className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300" role="alert" data-testid="knowledge-learn-error">{learnError}</p>
            )}
            {!isLearning && !learnError && status === "failed" && (
              <p className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300" role="alert">{t("The last read failed: ", "فشلت آخر قراءة: ")}{crawlErrorText(server?.knowledgeError, isAr)}</p>
            )}
            {!isLearning && status === "ready" && server?.knowledgeUpdatedAt && (
              <p className="text-[11px] text-emerald-400 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" />{t("Learned on", "تم التعلم في")} {fmtDate(server.knowledgeUpdatedAt, isAr)}</p>
            )}
          </section>

          {/* What it learned */}
          <section className={card + " space-y-3"}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-white flex items-center gap-2"><BookOpen className="w-4 h-4 text-cyan-400" />{t("What Raqimo AI knows", "ما يعرفه رقيمو")}</h2>
              {knowledge.data && knowledge.data.length > 0 && <Badge tone="cyan">{t(`${knowledge.data.length} items`, `${knowledge.data.length} عنصر`)}</Badge>}
            </div>
            {knowledge.error ? (<ErrorBox message={knowledge.error} onRetry={knowledge.reload} retryLabel={t("Retry", "إعادة المحاولة")} />)
              : !knowledge.data ? <Loading />
              : knowledge.data.length === 0 ? (
                <Empty icon={<BookOpen className="w-5 h-5" />} title={t("Nothing learned yet", "لم يتعلم شيئًا بعد")}
                  hint={t("Add your website above and press “Learn my website”. Your products & services list is used too.", "أضف موقعك بالأعلى واضغط «تعلّم موقعي». تُستخدم قائمة منتجاتك وخدماتك أيضًا.")} />
              ) : <KnowledgeList items={knowledge.data} isAr={isAr} />}
          </section>

          {/* About + ideal customer */}
          <section className={card + " space-y-4"}>
            <h2 className="text-sm font-black text-white flex items-center gap-2"><Bot className="w-4 h-4 text-cyan-400" />{t("In your own words", "بكلماتك")}</h2>
            <Field label={t("What does your business do?", "ماذا يقدّم نشاطك؟")} hint={t("Services, what makes you different, areas you serve.", "الخدمات، وما يميزك، والمناطق التي تخدمها.")}>
              <textarea className={input + " !text-sm"} rows={4} maxLength={2000} dir="auto" disabled={!isManager} value={form.about}
                onChange={(e) => setForm({ ...form, about: e.target.value })} data-testid="knowledge-about" />
            </Field>
            <Field label={t("Who is your ideal customer?", "من هو عميلك المثالي؟")} hint={t("Raqimo AI uses this to decide if a lead is a good fit.", "يستخدمه رقيمو ليقرر إذا كان العميل مناسبًا.")}>
              <textarea className={input + " !text-sm"} rows={3} maxLength={1000} dir="auto" disabled={!isManager} value={form.idealCustomer}
                onChange={(e) => setForm({ ...form, idealCustomer: e.target.value })} data-testid="knowledge-ideal" />
            </Field>
          </section>

          {/* Qualifying questions */}
          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white">{t("Questions to ask every new lead", "أسئلة لكل عميل جديد")}</h2>
            <p className="text-[11px] text-white/50">{t("Raqimo AI asks one or two at a time, skips what the lead already said, and saves the answers on the lead.", "يسأل رقيمو سؤالًا أو اثنين في كل مرة، ويتخطى ما قاله العميل، ويحفظ الإجابات في ملف العميل.")}</p>
            {form.qualifyingQuestions.length === 0 && <p className="text-xs text-white/40">{t("No questions yet. Raqimo AI uses its standard questions (business type, needs, team size, timeline, budget).", "لا أسئلة بعد. سيستخدم رقيمو الأسئلة المعتادة (نوع النشاط، الاحتياجات، حجم الفريق، التوقيت، الميزانية).")}</p>}
            <ol className="space-y-2">
              {form.qualifyingQuestions.map((q, i) => (
                <li key={q.key} className="flex items-center gap-2">
                  <span className="w-6 text-center text-[11px] font-bold text-white/40 tabular-nums">{i + 1}</span>
                  <input className={input + " flex-1 !text-sm min-h-11"} dir="auto" maxLength={200} disabled={!isManager} value={q.question} aria-label={t(`Question ${i + 1}`, `السؤال ${i + 1}`)}
                    onChange={(e) => setForm({ ...form, qualifyingQuestions: form.qualifyingQuestions.map((x, k) => (k === i ? { ...x, question: e.target.value } : x)) })} />
                  {isManager && <>
                    <button className={btnGhost + " min-h-11 min-w-11"} disabled={i === 0} aria-label={t("Move up", "لأعلى")} onClick={() => { const a = [...form.qualifyingQuestions]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setForm({ ...form, qualifyingQuestions: a }); }}><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button className={btnGhost + " min-h-11 min-w-11"} disabled={i === form.qualifyingQuestions.length - 1} aria-label={t("Move down", "لأسفل")} onClick={() => { const a = [...form.qualifyingQuestions]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; setForm({ ...form, qualifyingQuestions: a }); }}><ArrowDown className="w-3.5 h-3.5" /></button>
                    <button className={btnGhost + " min-h-11 min-w-11"} aria-label={t("Remove question", "حذف السؤال")} onClick={() => setForm({ ...form, qualifyingQuestions: form.qualifyingQuestions.filter((_, k) => k !== i) })}><Trash2 className="w-3.5 h-3.5" /></button>
                  </>}
                </li>
              ))}
            </ol>
            {isManager && form.qualifyingQuestions.length < 12 && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newQ.trim()) return; setForm({ ...form, qualifyingQuestions: [...form.qualifyingQuestions, { key: questionKey(newQ.trim(), new Set(form.qualifyingQuestions.map((x) => x.key))), question: newQ.trim() }] }); setNewQ(""); }}>
                <input className={input + " flex-1 !text-sm min-h-11"} dir="auto" maxLength={200} value={newQ} onChange={(e) => setNewQ(e.target.value)}
                  placeholder={t("e.g. How many people work with you?", "مثال: كم شخص يعمل معك؟")} aria-label={t("New question", "سؤال جديد")} data-testid="knowledge-new-question" />
                <button type="submit" className={btnGhost + " min-h-11"} disabled={!newQ.trim()}><Plus className="w-3.5 h-3.5" />{t("Add", "إضافة")}</button>
              </form>
            )}
          </section>

          {/* Autonomy */}
          <section className={card + " space-y-3"}>
            <h2 className="text-sm font-black text-white">{t("How much can Raqimo AI do on its own?", "كم يستطيع رقيمو أن يفعل وحده؟")}</h2>
            {!isOwner && <p className="text-[11px] text-white/50">{t("Only the business owner can change this.", "صاحب النشاط فقط يمكنه تغيير هذا.")}</p>}
            <div className="grid md:grid-cols-3 gap-2" role="radiogroup" aria-label={t("AI autonomy", "استقلالية الذكاء")}>
              {AUTONOMY.map((a) => {
                const on = form.aiAutonomy === a.id; const I = a.icon;
                return (
                  <button key={a.id} role="radio" aria-checked={on} disabled={!isOwner} onClick={() => setForm({ ...form, aiAutonomy: a.id })} data-testid={`autonomy-${a.id}`}
                    className={`text-start p-4 rounded-2xl border cursor-pointer disabled:cursor-default space-y-1.5 ${on ? "bg-cyan-500/10 border-cyan-500/40" : "bg-[#0A0A0A] border-white/10 hover:border-white/20"}`}>
                    <span className="flex items-center gap-2 text-sm font-black text-white"><I className={`w-4 h-4 ${on ? "text-cyan-400" : "text-white/50"}`} />{t(a.en, a.ar)}{on && <CheckCircle2 className="w-4 h-4 text-cyan-400 ms-auto" />}</span>
                    <span className="block text-[11px] text-white/60 leading-relaxed">{t(a.hintEn, a.hintAr)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {canTest && <SalesSimulator isAr={isAr} />}
        </>
      )}
    </div>
  );
};

const KnowledgeList: React.FC<{ items: KnowledgeItem[]; isAr: boolean }> = ({ items, isAr }) => {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 8);
  return (
    <>
      <ul className="grid md:grid-cols-2 gap-2" data-testid="knowledge-list">
        {shown.map((k) => (
          <li key={k.id} className={tile + " space-y-1 min-w-0"}>
            <div className="flex items-center gap-1.5 min-w-0">
              <Badge tone={k.kind === "product" ? "green" : k.kind === "faq" ? "amber" : "grey"}>{KIND_LABEL[k.kind]?.[isAr ? 1 : 0] ?? k.kind}</Badge>
              <p className="text-xs font-bold text-white truncate" dir="auto">{k.title || "—"}</p>
            </div>
            {k.content && <p className="text-[11px] text-white/60 line-clamp-2" dir="auto">{k.content}</p>}
            {k.sourceUrl && <p className="text-[10px] text-white/40 truncate" dir="ltr">{k.sourceUrl.replace(/^https?:\/\//, "")}</p>}
          </li>
        ))}
      </ul>
      {items.length > 8 && <button className={btnGhost} onClick={() => setAll(!all)}>{all ? (isAr ? "عرض أقل" : "Show less") : (isAr ? `عرض الكل (${items.length})` : `Show all (${items.length})`)}</button>}
    </>
  );
};

/** "Test your AI salesperson": a dry run against POST /ai/simulate-lead. Nothing is sent to anyone. */
const SalesSimulator: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [turns, setTurns] = useState<(SimTurn & { id: number })[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qual, setQual] = useState<Qualification | null>(null);
  const [actions, setActions] = useState<SimAction[]>([]);
  const [meta, setMeta] = useState<{ handoff: boolean; reason: string | null; used: { title: string; sourceUrl: string | null }[]; salesMode: boolean | null } | null>(null);
  const seq = useRef(0);

  const send = async (msg: string) => {
    const m = msg.trim();
    if (!m || busy) return;
    // The API takes at most 20 earlier turns (SimulateLeadDto history ArrayMaxSize 20): send the latest ones.
    const history = simHistory(turns);
    setTurns((x) => [...x, { id: ++seq.current, role: "lead", content: m }]);
    setText(""); setBusy(true); setError(null);
    try {
      const r = await knowledgeApi.simulateLead({ message: m, history, channel: "whatsapp" });
      setTurns((x) => [...x, { id: ++seq.current, role: "agent", content: r.reply || t("(no reply)", "(بدون رد)") }]);
      if (r.qualification) setQual(r.qualification);
      setActions(r.actions);
      setMeta({ handoff: r.handoff, reason: r.handoffReason, used: r.knowledgeUsed, salesMode: r.salesMode });
    } catch (e) {
      setError(isMissing(e) ? t("The AI salesperson test is not on this server yet.", "اختبار مندوب المبيعات غير متاح على هذا الخادم بعد.") : e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };
  const reset = () => { setTurns([]); setQual(null); setActions([]); setMeta(null); setError(null); };

  const starters = [t("Hi, how much is Raqimo?", "أهلًا، رقيمو بكام؟"), t("I have a pharmacy with 3 branches", "عندي صيدلية بثلاث فروع"), t("I want to subscribe, send me the link", "عايز أشترك، ابعتلي اللينك")];

  return (
    <section className={card + " space-y-3"} data-testid="sales-simulator">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-black text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-cyan-400" />{t("Test your AI salesperson", "جرّب مندوب المبيعات الذكي")}</h2>
        {turns.length > 0 && <button className={btnGhost} onClick={reset}><RotateCcw className="w-3.5 h-3.5" />{t("Start over", "ابدأ من جديد")}</button>}
      </div>
      <p className="text-[11px] text-white/50">{t("Write as if you were a new lead on WhatsApp. This is a practice run: nothing is sent to anyone, and no lead, deal or payment is created.",
        "اكتب كأنك عميل جديد على واتساب. هذه تجربة فقط: لا يُرسل شيء لأي شخص، ولا يُنشأ عميل أو صفقة أو دفع.")}</p>
      <div className="grid lg:grid-cols-5 gap-3">
        <div className="lg:col-span-3 flex flex-col rounded-2xl border border-white/10 overflow-hidden min-h-[22rem]">
          {turns.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 p-4 text-center">
              <Bot className="w-6 h-6 text-white/30" />
              <p className="text-xs text-white/50">{t("Try one of these:", "جرّب واحدة من هذه:")}</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {starters.map((s) => <button key={s} className="px-2.5 py-2 min-h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-white/80 cursor-pointer" onClick={() => void send(s)}>{s}</button>)}
              </div>
            </div>
          ) : (
            <MessageScrollerProvider defaultScrollPosition="end" autoScroll>
              <MessageScroller className="flex-1 max-h-[26rem] bg-background/60">
                <MessageScrollerViewport>
                  <MessageScrollerContent className="gap-3 px-3 py-3" aria-label={t("Practice conversation", "محادثة تجريبية")}>
                    {turns.map((m) => (
                      <MessageScrollerItem key={m.id} messageId={String(m.id)}>
                        <ChatRow align={m.role === "lead" ? "start" : "end"}>
                          <MessageContent>
                            <Bubble variant={m.role === "lead" ? "muted" : "tinted"}>
                              <BubbleContent className="text-foreground whitespace-pre-wrap" dir="auto">{m.content}</BubbleContent>
                            </Bubble>
                          </MessageContent>
                        </ChatRow>
                      </MessageScrollerItem>
                    ))}
                    {busy && <MessageScrollerItem messageId="typing"><ChatRow align="end"><MessageContent><Bubble variant="tinted"><BubbleContent className="text-foreground"><Loader2 className="w-4 h-4 animate-spin" aria-label={t("Typing", "يكتب")} /></BubbleContent></Bubble></MessageContent></ChatRow></MessageScrollerItem>}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
              </MessageScroller>
            </MessageScrollerProvider>
          )}
          {error && <div className="px-3 pb-2"><ErrorBox message={error} /></div>}
          <form className="flex gap-2 p-2 border-t border-white/10" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            <input className={input + " flex-1 !text-sm min-h-11"} dir="auto" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} disabled={busy}
              placeholder={t("Write as the lead…", "اكتب كأنك العميل…")} aria-label={t("Lead message", "رسالة العميل")} data-testid="sim-input" />
            <button type="submit" className={btnPrimary + " min-h-11 min-w-11"} disabled={busy || !text.trim()} aria-label={t("Send", "إرسال")}><Send className="w-4 h-4 rtl:-scale-x-100" /></button>
          </form>
        </div>
        <aside className="lg:col-span-2 space-y-3">
          <div className={tile + " space-y-2"}>
            <h3 className="text-[11px] font-black text-white/50 uppercase">{t("What the AI learned", "ما تعلّمه المساعد")}</h3>
            {qual ? <QualificationCard q={qual} isAr={isAr} compact />
              : meta?.salesMode === false ? <p className="text-xs text-amber-300 p-2 rounded-xl bg-amber-500/10 border border-amber-500/20" data-testid="sim-no-sales-mode">{t("Sales mode is off until your business profile is saved. Fill in your website or what you do above and press Save — then the AI asks your questions, scores the lead and knows when it is ready to buy.", "وضع المبيعات متوقف حتى تحفظ ملف نشاطك. أضف موقعك أو ما تقدمه بالأعلى واضغط حفظ — بعدها يسأل الذكاء أسئلتك ويقيّم العميل ويعرف متى يكون جاهزًا للشراء.")}</p>
              : <p className="text-xs text-white/40">{t("Answers, fit and the next step appear here as the chat goes on.", "تظهر الإجابات ومدى الملاءمة والخطوة التالية هنا أثناء المحادثة.")}</p>}
          </div>
          {meta?.handoff && (
            <p className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200" data-testid="sim-handoff">
              <b>{t("Would hand this chat to your team", "سيحوّل المحادثة لفريقك")}</b>{meta.reason ? <span className="block" dir="auto">{meta.reason}</span> : null}
            </p>
          )}
          {meta && (
            <div className={tile + " space-y-1.5"}>
              <h3 className="text-[11px] font-black text-white/50 uppercase">{t("Answered from", "أجاب من")}</h3>
              {meta.used.length ? (
                <ul className="space-y-1 text-[11px]">{meta.used.map((k, i) => <li key={i} className="text-white/80 truncate" dir="auto" title={k.sourceUrl ?? undefined}>{k.title}</li>)}</ul>
              ) : <p className="text-[11px] text-white/40">{t("No saved knowledge was used. Learn your website or add services so the AI can quote real prices.", "لم تُستخدم معرفة محفوظة. علّم رقيمو موقعك أو أضف خدماتك ليذكر أسعارًا حقيقية.")}</p>}
            </div>
          )}
          {actions.length > 0 && (
            <div className={tile + " space-y-2"}>
              <h3 className="text-[11px] font-black text-white/50 uppercase">{t("It would do (not done — practice)", "كان سيفعل (لم يُنفّذ — تجربة)")}</h3>
              <ul className="space-y-1 text-xs">{actions.map((a, i) => <li key={i} className="text-white/80" dir="auto"><b className="text-white">{actionLabel(a.tool, isAr)}</b>{a.summary ? ` — ${a.summary}` : ""}{a.autonomy && <span className="block text-[10px] text-white/60">{a.autonomy === "auto" ? t("Live: would run on its own", "مباشر: يُنفَّذ تلقائيًا") : a.autonomy === "approve" ? t("Live: would wait for your OK", "مباشر: ينتظر موافقتك") : t("Live: suggestion only", "مباشر: اقتراح فقط")}</span>}</li>)}</ul>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
