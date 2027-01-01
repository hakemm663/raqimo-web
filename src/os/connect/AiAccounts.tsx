/**
 * "Use your own AI inside Raqimo": the business's Claude or OpenAI API key. Its models then appear next to Raqimo's own in
 * the chat, and one can do the automatic work (customer replies, checks). The key goes straight to the server, is kept
 * encrypted there and is never sent back. Chat plans (Claude Pro, ChatGPT Plus) cannot be used this way: their makers only
 * allow them in their own apps, so the page says so before asking for a key.
 */
import React, { useState } from "react";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { Progress } from "@/src/components/ui/progress";
import { SelectField } from "@/src/components/ui/select-field";
import { Skeleton } from "@/src/components/ui/skeleton";
import { BrandTile, type BrandId } from "../../components/BrandIcon";
import { confirmDialog } from "../../components/ConfirmHost";
import { Badge, card, ErrorBox, useLoad } from "../hr/ui";
import { useCrm } from "../crm/shared";
import { connectApi, sayError, sayReason, type AiAccount, type AiProvider } from "./connectApi";
import { SectionTitle, type T } from "./parts";
import { refreshLinkedModels } from "../../lib/ai/linkedModels";

const PROVIDERS: { id: AiProvider; brand: BrandId; name: string; company: string; keys: string; plan: string; en: string; ar: string }[] = [
  { id: "anthropic", brand: "claude", name: "Claude", company: "Anthropic", keys: "https://platform.claude.com/settings/keys", plan: "Claude Pro / Max",
    en: "Fable, Opus, Sonnet and Haiku in the Raqimo chat.", ar: "Fable وOpus وSonnet وHaiku داخل محادثة رقيمو." },
  { id: "openai", brand: "chatgpt", name: "OpenAI", company: "OpenAI", keys: "https://platform.openai.com/api-keys", plan: "ChatGPT Plus / Pro",
    en: "The GPT models in the Raqimo chat.", ar: "نماذج GPT داخل محادثة رقيمو." },
];
const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const LinkDialog: React.FC<{ p: (typeof PROVIDERS)[number]; again: boolean; onClose: () => void; onDone: () => void; t: T; isAr: boolean }> = ({ p, again, onClose, onDone, t, isAr }) => {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await connectApi.linkAi(p.id, key.trim()); setKey(""); onDone(); } catch (x) { setError(sayError(x, isAr)); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent closeLabel={t("Close", "إغلاق")}>
        <DialogHeader>
          <BrandTile id={p.brand} className="mb-2 size-12 [&_svg]:size-6" />
          <DialogTitle>{again ? t(`New key for ${p.name}`, `مفتاح جديد لـ ${p.name}`) : t(`Link your ${p.name} account`, `اربط حساب ${p.name}`)}</DialogTitle>
          <DialogDescription>{t(`You need an API key from ${p.company}. You pay ${p.company} for what you use; Raqimo adds nothing.`, `تحتاج مفتاح API من ${p.company}. تدفع لـ ${p.company} مقابل استخدامك، ولا يضيف رقيمو شيئًا.`)}</DialogDescription>
        </DialogHeader>
        <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-foreground">
          {t(`A ${p.plan} plan does not work here: ${p.company} allows it only in its own app. To use that plan, connect Raqimo to ${p.id === "anthropic" ? "Claude" : "ChatGPT"} in the section above.`,
            `باقة ${p.plan} لا تعمل هنا: تسمح بها ${p.company} في تطبيقها فقط. لاستخدام هذه الباقة، اربط رقيمو مع ${p.id === "anthropic" ? "Claude" : "ChatGPT"} من القسم أعلاه.`)}
        </p>
        <form onSubmit={save} className="space-y-4" autoComplete="off">
          <label className="block space-y-1.5 text-sm">
            <span className="flex items-center justify-between gap-2 font-medium text-foreground">{t("API key", "مفتاح API")}
              <a href={p.keys} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-xs font-medium underline underline-offset-4 sm:min-h-0">{t("Get a key", "احصل على مفتاح")}<ExternalLink className="size-3.5" /></a></span>
            <Input type="password" dir="ltr" className="h-11 font-mono" value={key} onChange={(e) => setKey(e.target.value)} required autoComplete="off" spellCheck={false} data-1p-ignore placeholder={p.id === "anthropic" ? "sk-ant-…" : "sk-…"} />
          </label>
          <p className="text-xs text-muted-foreground">{t(`The key is kept encrypted and never shown again. When you choose a ${p.name} model, your question and the business data needed for the answer go to ${p.company}.`, `يُحفظ المفتاح مشفّرًا ولا يظهر مرة أخرى. عند اختيار نموذج ${p.name} يُرسل سؤالك وبيانات النشاط اللازمة للإجابة إلى ${p.company}.`)}</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button variant="brand" type="submit" className="min-h-11 sm:min-h-9" disabled={busy || key.trim().length < 20}>{busy && <Loader2 className="animate-spin" />}{busy ? t("Checking the key…", "جارٍ فحص المفتاح…") : t("Check and link", "افحص واربط")}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const ManageDialog: React.FC<{ p: (typeof PROVIDERS)[number]; a: AiAccount; onClose: () => void; onChange: () => void; onNewKey: () => void; t: T; isAr: boolean }> = ({ p, a, onClose, onChange, onNewKey, t, isAr }) => {
  const [limit, setLimit] = useState(a.monthlyLimitUsd == null ? "" : String(a.monthlyLimitUsd));
  const [team, setTeam] = useState(a.teamUse);
  const [work, setWork] = useState(a.workModel ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await connectApi.setAi(p.id, { monthlyLimitUsd: limit.trim() ? Number(limit) : null, teamUse: team, workModel: work || null }); onChange(); onClose(); }
    catch (x) { setError(sayError(x, isAr)); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirmDialog({ tone: "danger", title: t(`Unlink ${p.name}?`, `إلغاء ربط ${p.name}؟`), confirmLabel: t("Unlink", "إلغاء الربط"),
      description: t("The key is deleted from Raqimo. Chats stay, and Raqimo's own model answers from now on.", "سيُحذف المفتاح من رقيمو. المحادثات ستبقى وسيجيب نموذج رقيمو من الآن.") }))) return;
    try { await connectApi.removeAi(p.id); onChange(); onClose(); } catch (x) { setError(sayError(x, isAr)); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent closeLabel={t("Close", "إغلاق")}>
        <DialogHeader><DialogTitle>{t(`${p.name} settings`, `إعدادات ${p.name}`)}</DialogTitle>
          <DialogDescription>{t("Key", "المفتاح")} <span dir="ltr" className="font-mono">{a.hint ?? "…"}</span></DialogDescription></DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <label className="block space-y-1.5 text-sm"><span className="font-medium text-foreground">{t("Monthly limit in US dollars", "الحد الشهري بالدولار")}</span>
            <Input type="number" inputMode="decimal" min={1} max={100000} step="1" dir="ltr" className="h-11" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={t("No limit", "بدون حد")} />
            <span className="block text-xs text-muted-foreground">{t("When it is reached, Raqimo's own model answers until the next month.", "عند الوصول إليه يجيب نموذج رقيمو حتى الشهر التالي.")}</span></label>
          <label className="block space-y-1.5 text-sm"><span className="font-medium text-foreground">{t("Automatic work", "العمل التلقائي")}</span>
            <SelectField className="h-11 w-full" value={work} onChange={(e) => setWork(e.target.value)}>
              <option value="">{t("Raqimo's own model", "نموذج رقيمو")}</option>
              {a.models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </SelectField>
            <span className="block text-xs text-muted-foreground">{t("Who answers customers and comments and does the daily checks. It uses this account's money.", "من يرد على العملاء والتعليقات ويقوم بالفحص اليومي. يُحسب على هذا الحساب.")}</span></label>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm"><Checkbox checked={team} onCheckedChange={(v) => setTeam(v === true)} className="mt-0.5" />
            <span><span className="block font-medium text-foreground">{t("My team may choose these models", "يمكن لفريقي اختيار هذه النماذج")}</span><span className="block text-xs text-muted-foreground">{t("Off: only the owner and admins.", "عند الإيقاف: المالك والمسؤولون فقط.")}</span></span></label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="sm:justify-between">
            <span className="flex flex-wrap gap-2"><Button type="button" variant="destructive" className="min-h-11 sm:min-h-9" onClick={() => void remove()}><Trash2 data-icon="inline-start" />{t("Unlink", "إلغاء الربط")}</Button>
              <Button type="button" variant="ghost" className="min-h-11 sm:min-h-9" onClick={onNewKey}>{t("Change key", "تغيير المفتاح")}</Button></span>
            <Button variant="brand" type="submit" className="min-h-11 sm:min-h-9" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{t("Save", "حفظ")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export const AiAccountsSection: React.FC = () => {
  const { t, isAr, pushToast } = useCrm();
  const { data, loading, error, reload } = useLoad(() => connectApi.aiAccounts(), []);
  const [linking, setLinking] = useState<AiProvider | null>(null);
  const [managing, setManaging] = useState<AiProvider | null>(null);
  const changed = () => { void reload(); refreshLinkedModels(); };
  const lp = PROVIDERS.find((p) => p.id === linking);
  const mp = PROVIDERS.find((p) => p.id === managing);
  const ma = data?.accounts.find((a) => a.provider === managing);
  return (
    <section className="space-y-4" aria-label={t("Your own AI", "ذكاؤك الخاص")}>
      <SectionTitle title={t("Use your own AI inside Raqimo", "استخدم ذكاءك الخاص داخل رقيمو")}
        hint={t("Link a Claude or OpenAI API key and choose its models in the Raqimo chat and for automatic work.", "اربط مفتاح API من Claude أو OpenAI واختر نماذجه في محادثة رقيمو وللعمل التلقائي.")} />
      {error ? <ErrorBox message={error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : loading && !data ? <Skeleton className="h-36 w-full rounded-3xl" /> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PROVIDERS.map((p) => {
            const a = data?.accounts.find((x) => x.provider === p.id);
            const spent = a?.spentUsd ?? 0;
            return (
              <div key={p.id} className={`${card} flex flex-col gap-4`}>
                <div className="flex items-start gap-3"><BrandTile id={p.brand} />
                  <div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-foreground">{p.name}</h3><p className="text-xs text-muted-foreground">{isAr ? p.ar : p.en}</p></div>
                  {a && (a.status === "error" ? <Badge tone="amber">{t("Needs attention", "يحتاج مراجعة")}</Badge> : <Badge tone="green">{t("Linked", "مربوط")}</Badge>)}</div>
                {a?.status === "error" && <p role="status" className="text-sm text-amber-800 dark:text-amber-300">{sayReason(a.lastError, isAr)}</p>}
                {a && <ul className="flex flex-wrap gap-1.5">{a.models.map((m) => <li key={m.id} className="rounded-xl bg-muted px-2.5 py-1 text-xs font-medium text-foreground">{m.name}{a.workModel === m.id && ` · ${t("automatic work", "العمل التلقائي")}`}</li>)}</ul>}
                {a && data?.canManage && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">{t("Used this month", "المستخدم هذا الشهر")}</span>
                      <span dir="ltr" className="font-medium tabular-nums text-foreground">{usd(spent)}{a.monthlyLimitUsd != null && ` / ${usd(a.monthlyLimitUsd)}`}</span></div>
                    {a.monthlyLimitUsd != null && <Progress value={Math.min(100, (spent / Math.max(a.monthlyLimitUsd, 0.01)) * 100)} aria-label={t("Used this month", "المستخدم هذا الشهر")} />}
                    <p className="text-xs text-muted-foreground">{t(`Counted by Raqimo from ${p.company}'s prices. The bill at ${p.company} is the exact one.`, `يحسبه رقيمو من أسعار ${p.company}. الفاتورة لدى ${p.company} هي الدقيقة.`)}</p>
                  </div>
                )}
                {data?.canManage ? (
                  <Button variant={a ? "outline" : "brand"} aria-label={a ? t(`${p.name} settings`, `إعدادات ${p.name}`) : undefined} className="mt-auto min-h-11 self-start sm:min-h-9" onClick={() => (a ? setManaging(p.id) : setLinking(p.id))}>{a ? t("Settings", "الإعدادات") : t(`Link ${p.name}`, `اربط ${p.name}`)}</Button>
                ) : !a && <p className="text-xs text-muted-foreground">{t("The owner or an admin can link it.", "يمكن للمالك أو المسؤول ربطه.")}</p>}
              </div>
            );
          })}
        </div>
      )}
      {lp && <LinkDialog p={lp} again={!!data?.accounts.some((a) => a.provider === lp.id)} onClose={() => setLinking(null)} t={t} isAr={isAr}
        onDone={() => { setLinking(null); changed(); pushToast(t(`${lp.name} is linked. Choose its models in the chat.`, `تم ربط ${lp.name}. اختر نماذجه في المحادثة.`)); }} />}
      {mp && ma && <ManageDialog p={mp} a={ma} onClose={() => setManaging(null)} onChange={changed} onNewKey={() => { setManaging(null); setLinking(mp.id); }} t={t} isAr={isAr} />}
    </section>
  );
};
