/**
 * /connect/authorize — the page an AI app opens to ask for access (OAuth consent). It names the app, says where the answer
 * goes, lets the person choose the business and what is allowed, and sends them back. The server checks everything again.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Plug, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { Button } from "@/src/components/ui/button";
import { SelectField } from "@/src/components/ui/select-field";
import { Skeleton } from "@/src/components/ui/skeleton";
import { useApp } from "../../context/AppContext";
import { apiRequest, resolveBusinessId } from "../../lib/api";
import { navigate } from "../../lib/navigation";
import { rememberReturn, safeRedirect } from "../../lib/returnTo";
import { connectApi, type ConnectRequest, type Scope } from "../../os/connect/connectApi";
import { ScopePick } from "../../os/connect/ConnectApps";
import { BrandTile, isBrand, LOGO_TILE } from "../BrandIcon";
import { ConnectShell } from "./ConnectShell";

interface Biz { id: string; name?: string | null; name_ar?: string | null }

export const ConnectAuthorize: React.FC = () => {
  const { language, user, signOut } = useApp();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const search = window.location.search;
  const params = useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search]);
  const [req, setReq] = useState<ConnectRequest | null>(null);
  const [biz, setBiz] = useState<Biz[] | null>(null);
  const [pick, setPick] = useState("");
  const [scopes, setScopes] = useState<Scope[]>(["read"]);
  const [chats, setChats] = useState(false);
  const [bad, setBad] = useState<"request" | "network" | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const [gone, setGone] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let on = true;
    setBad(null); setReq(null);
    void (async () => {
      try {
        const [r, list, active] = await Promise.all([connectApi.request(search), apiRequest<Biz[] | { data?: Biz[] }>("/businesses"), resolveBusinessId()]);
        if (!on) return;
        if (!list.success) { setBad("network"); return; }
        const rows = Array.isArray(list.data) ? list.data : list.data?.data ?? [];
        setReq(r); setScopes(r.scopes); setBiz(rows); setPick(rows.find((b) => b.id === active)?.id ?? rows[0]?.id ?? "");
      } catch (e) { if (on) setBad(/^connect_/.test((e as { code?: string }).code ?? "") ? "request" : "network"); }
    })();
    return () => { on = false; };
  }, [search, tries]);

  const leave = (url: string) => {
    const to = safeRedirect(url);
    if (!to) { setError(true); setBusy(null); return; }
    setGone(true);
    window.location.assign(to);
  };
  const decide = async (d: "allow" | "deny") => {
    setBusy(d); setError(false);
    try { leave((await connectApi.decide(params, d, scopes, chats, pick || undefined)).redirectTo); } catch { setError(true); setBusy(null); }
  };

  if (bad) return (
    <ConnectShell>
      <div role="alert" className="space-y-4 text-center">
        <h1 className="text-xl font-bold">{bad === "request" ? t("This request is not valid", "هذا الطلب غير صالح") : t("Raqimo could not open this request", "تعذّر على رقيمو فتح هذا الطلب")}</h1>
        <p className="text-sm text-muted-foreground">{bad === "request" ? t("Nothing was shared. Go back to the app and press Connect again.", "لم تتم مشاركة أي شيء. ارجع إلى التطبيق واضغط Connect مرة أخرى.") : t("Check your internet connection and try again.", "تحقق من الإنترنت وحاول مرة أخرى.")}</p>
        <div className="flex flex-col gap-2">
          {bad === "network" && <Button variant="brand" className="min-h-11" onClick={() => setTries((n) => n + 1)}>{t("Try again", "حاول مرة أخرى")}</Button>}
          <Button variant="outline" className="min-h-11" onClick={() => navigate("/app", true)}>{t("Open Raqimo", "افتح رقيمو")}</Button>
        </div>
      </div>
    </ConnectShell>
  );
  if (!req || !biz) return <ConnectShell><div role="status" className="space-y-3"><span className="sr-only">{t("Loading…", "جارٍ التحميل…")}</span><Skeleton className="mx-auto h-6 w-3/4" /><Skeleton className="h-24 w-full rounded-2xl" /><Skeleton className="h-11 w-full rounded-full" /></div></ConnectShell>;

  const icon = isBrand(req.app) ? <BrandTile id={req.app} className="size-14 [&_svg]:size-7" /> : <span className={cn(LOGO_TILE, "size-14")}><Plug className="size-6" /></span>;
  if (gone) return (
    <ConnectShell icon={icon}>
      <div role="status" className="space-y-2 text-center"><h1 className="text-xl font-bold">{t(`Going back to ${req.name}`, `العودة إلى ${req.name}`)}</h1>
        <p className="text-sm text-muted-foreground">{t("You can close this page if it stays open.", "يمكنك إغلاق هذه الصفحة إن بقيت مفتوحة.")}</p></div>
    </ConnectShell>
  );
  if (!biz.length) return (
    <ConnectShell icon={icon}>
      <div className="space-y-4 text-center"><h1 className="text-xl font-bold">{t("Set up your business first", "جهّز نشاطك أولًا")}</h1>
        <p className="text-sm text-muted-foreground">{t("It takes a minute. Raqimo then brings you back here.", "يستغرق دقيقة، ثم يعيدك رقيمو إلى هنا.")}</p>
        <Button variant="brand" className="min-h-11 w-full" onClick={() => { rememberReturn(window.location.pathname + search); navigate("/app", true); }}>{t("Set up now", "ابدأ الآن")}</Button></div>
    </ConnectShell>
  );
  const nameOf = (b: Biz) => (isAr ? b.name_ar || b.name : b.name || b.name_ar) || t("My business", "نشاطي");
  const write = scopes.includes("write");
  const can = [t("See invoices, customers, expenses, products and reports you can see", "رؤية الفواتير والعملاء والمصروفات والمنتجات والتقارير التي تراها"), ...(write ? [t("Add records, change their details, and write drafts of invoices, offers and posts", "إضافة سجلات وتعديل تفاصيلها، وكتابة مسودات فواتير وعروض أسعار ومنشورات")] : []),
    ...(chats ? [write ? t("Read customer chats and comments, send replies, and hide comments", "قراءة محادثات العملاء والتعليقات وإرسال الردود وإخفاء التعليقات") : t("Read customer chats and comments", "قراءة محادثات العملاء والتعليقات")] : [])];
  const cannot = t("Move money, see your password, or open another business", "تحويل أموال أو رؤية كلمة مرورك أو فتح نشاط آخر");

  return (
    <ConnectShell icon={icon}>
      <div className="space-y-5">
        <div className="space-y-1.5 text-center">
          <h1 className="text-xl font-bold leading-snug"><bdi>{req.name}</bdi> {t("wants to use your Raqimo", "يريد استخدام رقيمو الخاص بك")}</h1>
          <p className="text-xs text-muted-foreground">{t("Signed in as", "الحساب:")} <bdi dir="ltr">{user?.email}</bdi> · <button type="button" className="min-h-11 underline underline-offset-4 sm:min-h-0" onClick={() => { rememberReturn(window.location.pathname + search); void signOut(); }}>{t("not you?", "ليس أنت؟")}</button></p>
        </div>
        <p className={`flex items-start gap-2 rounded-2xl border p-3 text-sm ${req.verified ? "border-emerald-500/30 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"}`}>
          {req.verified ? <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" /> : <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" />}
          <span>{req.verified ? t("The answer goes to", "ستُرسل الإجابة إلى") : t("Raqimo does not know this app. Continue only if you started this yourself. The answer goes to", "رقيمو لا يعرف هذا التطبيق. أكمل فقط إذا بدأت هذا بنفسك. ستُرسل الإجابة إلى")} <bdi dir="ltr" className="font-mono font-semibold">{req.returnsTo}</bdi></span>
        </p>
        {req.problem ? (
          <div className="space-y-3"><p role="alert" className="text-sm">{t("The app sent an incomplete request, so nothing can be shared.", "أرسل التطبيق طلبًا ناقصًا، فلا يمكن مشاركة شيء.")}</p>
            <Button variant="brand" className="min-h-11 w-full" onClick={() => leave(req.problem!)}>{t("Go back", "رجوع")}</Button></div>
        ) : (
          <>
            {biz.length > 1 ? (
              <label className="block space-y-1.5 text-sm"><span className="font-medium">{t("Business", "النشاط")}</span>
                <SelectField value={pick} onChange={(e) => setPick(e.target.value)} className="h-11 w-full">{biz.map((b) => <option key={b.id} value={b.id}>{nameOf(b)}</option>)}</SelectField></label>
            ) : <p className="text-sm"><span className="text-muted-foreground">{t("Business", "النشاط")}: </span><bdi className="font-semibold">{nameOf(biz[0])}</bdi></p>}
            {req.scopes.includes("write") && <ScopePick value={scopes} onChange={setScopes} t={t} name="consent-scope" />}
            {req.chats && (
              <label className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border p-3 ${chats ? "border-primary bg-primary/5" : "border-border"}`}>
                <input type="checkbox" checked={chats} onChange={(e) => setChats(e.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" data-testid="connect-chats" />
                <span className="text-sm"><span className="block font-medium text-foreground">{t("Customer chats and comments", "محادثات العملاء والتعليقات")}</span>
                  <span className="block text-xs text-muted-foreground">{write ? t("Reads what customers wrote and can send replies as your business.", "يقرأ ما كتبه العملاء ويمكنه إرسال ردود باسم نشاطك.") : t("Reads what customers wrote. Sends nothing.", "يقرأ ما كتبه العملاء. ولا يرسل شيئًا.")}</span></span>
              </label>
            )}
            <ul className="space-y-2 text-sm">
              {can.map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-label={t("Can", "يمكنه")} />{c}</li>)}
              <li className="flex gap-2 text-muted-foreground"><X className="mt-0.5 size-4 shrink-0" aria-label={t("Cannot", "لا يمكنه")} />{cannot}</li>
            </ul>
            {error && <p role="alert" className="text-sm text-destructive">{t("That did not work. Please try again.", "لم ينجح ذلك. حاول مرة أخرى.")}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="min-h-11" disabled={!!busy} onClick={() => void decide("deny")}>{busy === "deny" && <Loader2 className="animate-spin" />}{t("No", "لا")}</Button>
              <Button variant="brand" className="min-h-11" disabled={!!busy || !pick} onClick={() => void decide("allow")} data-testid="connect-allow">{busy === "allow" && <Loader2 className="animate-spin" />}{t("Allow", "سماح")}</Button>
            </div>
            <p className="text-center text-xs text-muted-foreground">{t("You can remove it any time in Raqimo › Integrations.", "يمكنك إزالته في أي وقت من رقيمو › التكاملات.")} <a className="underline underline-offset-4" href={`/${language}/privacy`} target="_blank" rel="noreferrer">{t("Privacy", "الخصوصية")}</a></p>
          </>
        )}
      </div>
    </ConnectShell>
  );
};
