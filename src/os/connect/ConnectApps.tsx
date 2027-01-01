/**
 * "Use Raqimo inside your AI app": Claude, ChatGPT, Cursor and VS Code, one popup each with the name, the address and the
 * way there, then the list of what is connected (what each one did, and Remove) and API keys for the owner and admins.
 * Steps follow https://claude.com/docs/connectors/custom/remote-mcp and https://developers.openai.com/plugins/deploy/connect-chatgpt.
 */
import React, { useEffect, useRef, useState } from "react";
import { Activity, Check, ChevronRight, ExternalLink, KeyRound, LifeBuoy, Link2, Loader2, Plus, Trash2 } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { Button } from "@/src/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { SelectField } from "@/src/components/ui/select-field";
import { Skeleton } from "@/src/components/ui/skeleton";
import { BrandIcon, BrandTile, isBrand, LOGO_TILE, type BrandId } from "../../components/BrandIcon";
import { confirmDialog } from "../../components/ConfirmHost";
import { RaqimoLogo } from "../../components/RaqimoLogo";
import { Badge, card, ErrorBox, fmtDate, fmtTime, useLoad } from "../hr/ui";
import { useCrm, useMembers } from "../crm/shared";
import { connectApi, sayError, type Connection, type ConnectInfo, type Scope } from "./connectApi";
import { CopyField, SectionTitle, type T } from "./parts";

type AppId = Extract<BrandId, "claude" | "chatgpt" | "cursor" | "vscode">;
interface AppGuide { id: AppId; name: string; en: string; ar: string; path: string[]; open?: string; note?: [string, string] }

const APPS: AppGuide[] = [
  { id: "claude", name: "Claude", en: "Ask Claude about your sales and expenses, prepare invoices and posts, and answer your customers.", ar: "اسأل Claude عن مبيعاتك ومصروفاتك، وجهّز الفواتير والمنشورات، ورُدّ على عملائك.",
    path: ["Claude", "Plugins", "Add", "Add custom connector"], open: "https://claude.ai/plugins",
    note: ["Works on Free, Pro and Max. On Team and Enterprise an owner adds it first.", "يعمل على Free وPro وMax. في Team وEnterprise يضيفه المالك أولًا."] },
  { id: "chatgpt", name: "ChatGPT", en: "Use your Raqimo data and actions inside a ChatGPT conversation.", ar: "استخدم بيانات رقيمو وأوامره داخل محادثة ChatGPT.",
    path: ["ChatGPT", "Plugins", "+", "Add custom MCP server"], open: "https://chatgpt.com/plugins",
    note: ["ChatGPT decides which plans may add their own server. Business, Enterprise and Edu can.", "يحدد ChatGPT الباقات التي يمكنها إضافة خادم خاص. متاح في Business وEnterprise وEdu."] },
  { id: "cursor", name: "Cursor", en: "Read and prepare Raqimo records while you work in Cursor.", ar: "اقرأ سجلات رقيمو وجهّزها أثناء عملك في Cursor.",
    path: ["Cursor", "Settings", "Tools & MCP", "New MCP server"] },
  { id: "vscode", name: "VS Code", en: "Use Raqimo from Copilot Chat's agent in VS Code.", ar: "استخدم رقيمو من وكيل Copilot Chat داخل VS Code.",
    path: ["VS Code", "Install"] },
];
const APP_NAME: Record<string, string> = { claude: "Claude", chatgpt: "ChatGPT", cursor: "Cursor", vscode: "VS Code" };

/** VS Code's documented install link, wrapped for websites: https://code.visualstudio.com/api/extension-guides/ai/mcp */
export const vscodeInstallUrl = (mcpUrl: string) =>
  `https://vscode.dev/redirect?url=${encodeURIComponent(`vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: "raqimo", type: "http", url: mcpUrl }))}`)}`;
export const cursorConfig = (mcpUrl: string) => JSON.stringify({ mcpServers: { raqimo: { url: mcpUrl } } }, null, 2);

const Path: React.FC<{ steps: string[]; brand: AppId }> = ({ steps, brand }) => (
  <ol dir="ltr" className="flex flex-wrap items-center gap-1.5 text-sm">
    {steps.map((s, i) => (
      <li key={s} className="flex items-center gap-1.5">
        {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden="true" />}
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1 font-medium text-foreground">{i === 0 && <BrandIcon id={brand} className="size-4" />}{s}</span>
      </li>
    ))}
  </ol>
);

const Step: React.FC<{ n: number; title: string; children?: React.ReactNode }> = ({ n, title, children }) => (
  <li className="flex gap-3">
    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-foreground" aria-hidden="true">{n}</span>
    <div className="min-w-0 flex-1 space-y-2.5"><p className="text-sm font-medium text-foreground">{title}</p>{children}</div>
  </li>
);

/** The popup: everything to copy, where to paste it, and a green tick here the moment the app is connected. */
const ConnectDialog: React.FC<{ app: AppGuide | null; info: ConnectInfo; known: Connection[]; onClose: () => void; onConnected: () => void; t: T; isAr: boolean }> = ({ app, info, known, onClose, onConnected, t, isAr }) => {
  const [done, setDone] = useState<Connection | null>(null);
  const before = useRef(new Set<string>());
  const told = useRef(onConnected);
  told.current = onConnected;
  const id = app?.id;
  useEffect(() => {
    if (!id) return;
    setDone(null);
    before.current = new Set(known.map((c) => c.id));
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      connectApi.connections().then((list) => {
        const fresh = list.find((c) => c.app === id && !before.current.has(c.id));
        if (fresh) { window.clearInterval(timer); setDone(fresh); told.current(); }
      }, () => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!app) return null;
  const allow = t("Press Connect there. A Raqimo page opens: choose what it may do and press Allow.", "اضغط Connect هناك. ستفتح صفحة من رقيمو: اختر المسموح به ثم اضغط «سماح».");
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent closeLabel={t("Close", "إغلاق")} data-testid={`connect-${app.id}`}>
        <DialogHeader>
          <div className="mb-2 flex items-center gap-2" aria-hidden="true">
            <span className={cn(LOGO_TILE, "size-12")}><RaqimoLogo className="size-8" title="" /></span>
            <Link2 className="size-4 text-muted-foreground" /><BrandTile id={app.id} className="size-12 [&_svg]:size-6" />
          </div>
          <DialogTitle>{t(`Connect Raqimo to ${app.name}`, `اربط رقيمو مع ${app.name}`)}</DialogTitle>
          <DialogDescription>{isAr ? app.ar : app.en}</DialogDescription>
        </DialogHeader>
        {done ? (
          <div role="status" className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <Check className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div className="space-y-1 text-sm text-foreground">
              <p className="font-semibold">{t(`${app.name} is connected`, `تم ربط ${app.name}`)}</p>
              <p className="text-muted-foreground">{t("Try asking there: “How much do my customers owe me in Raqimo?”", "جرّب أن تسأل هناك: «كم لي عند العملاء في رقيمو؟»")}</p>
            </div>
          </div>
        ) : app.id === "vscode" ? (
          <ol className="flex flex-col gap-5">
            <Step n={1} title={t("Press the button. VS Code opens and asks to install the Raqimo server.", "اضغط الزر. سيفتح VS Code ويطلب تثبيت خادم رقيمو.")} />
            <Step n={2} title={t("Start the server. A Raqimo page opens: choose what it may do and press Allow.", "شغّل الخادم. ستفتح صفحة من رقيمو: اختر المسموح به ثم اضغط «سماح».")} />
            <Step n={3} title={t("No button? Add this address yourself.", "الزر لا يعمل؟ أضف هذا العنوان بنفسك.")}><CopyField label="MCP URL" value={info.mcpUrl} t={t} /></Step>
          </ol>
        ) : app.id === "cursor" ? (
          <ol className="flex flex-col gap-5">
            <Step n={1} title={t("In Cursor, go to", "في Cursor اذهب إلى")}><Path steps={app.path} brand={app.id} /></Step>
            <Step n={2} title={t("Paste this in mcp.json and save", "الصق هذا في ملف mcp.json واحفظه")}><CopyField label="mcp.json" value={cursorConfig(info.mcpUrl)} t={t} code /></Step>
            <Step n={3} title={allow} />
          </ol>
        ) : (
          <ol className="flex flex-col gap-5">
            <Step n={1} title={t(`In ${app.name}, go to`, `في ${app.name} اذهب إلى`)}><Path steps={app.path} brand={app.id} /></Step>
            <Step n={2} title={t("Paste the name and the address", "الصق الاسم والعنوان")}>
              <CopyField label={t("Name", "الاسم")} value="Raqimo" t={t} /><CopyField label={t("MCP server URL", "عنوان خادم MCP")} value={info.mcpUrl} t={t} />
            </Step>
            <Step n={3} title={allow} />
          </ol>
        )}
        {app.note && !done && <p className="text-xs text-muted-foreground">{isAr ? app.note[1] : app.note[0]}</p>}
        {!done && <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" aria-hidden="true" />{t("Waiting for the connection. This turns green by itself.", "في انتظار الربط. ستظهر علامة خضراء تلقائيًا.")}</p>}
        <DialogFooter>
          <Button variant="ghost" className="min-h-11 sm:min-h-9" render={<a href={`/${isAr ? "ar" : "en"}/contact`} target="_blank" rel="noreferrer" />} nativeButton={false}><LifeBuoy data-icon="inline-start" />{t("Get help", "احصل على مساعدة")}</Button>
          {done ? <Button variant="brand" className="min-h-11 sm:min-h-9" onClick={onClose}>{t("Done", "تم")}</Button>
            : app.id === "vscode" ? <Button variant="brand" className="min-h-11 sm:min-h-9" render={<a href={vscodeInstallUrl(info.mcpUrl)} target="_blank" rel="noreferrer" />} nativeButton={false}>{t("Install in VS Code", "ثبّت في VS Code")}<ExternalLink data-icon="inline-end" /></Button>
              : app.open ? <Button variant="brand" className="min-h-11 sm:min-h-9" render={<a href={app.open} target="_blank" rel="noreferrer" />} nativeButton={false}>{t(`Open ${app.name}`, `افتح ${app.name}`)}<ExternalLink data-icon="inline-end" /></Button> : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const ScopePick: React.FC<{ value: Scope[]; onChange: (s: Scope[]) => void; t: T; name: string }> = ({ value, onChange, t, name }) => {
  const write = value.includes("write");
  const row = (on: boolean, next: Scope[], title: string, hint: string) => (
    <label className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border p-3 ${on ? "border-primary bg-primary/5" : "border-border"}`}>
      <input type="radio" name={name} checked={on} onChange={() => onChange(next)} className="mt-1 size-4 shrink-0 accent-primary" />
      <span className="text-sm"><span className="block font-medium text-foreground">{title}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
    </label>
  );
  return (
    <div role="radiogroup" aria-label={t("What it may do", "المسموح به")} className="grid gap-2">
      {row(!write, ["read"], t("Read only", "قراءة فقط"), t("Sees what you can see. Changes nothing.", "يرى ما تراه أنت. ولا يغيّر شيئًا."))}
      {row(write, ["read", "write"], t("Read and change", "قراءة وتعديل"), t("Also adds records and changes their details, such as a customer, a product or a draft invoice.", "ويضيف سجلات أيضًا ويعدل تفاصيلها، مثل عميل أو منتج أو مسودة فاتورة."))}
    </div>
  );
};
export { ScopePick };

const KeyDialog: React.FC<{ info: ConnectInfo; onClose: () => void; onMade: () => void; t: T; isAr: boolean }> = ({ info, onClose, onMade, t, isAr }) => {
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<Scope[]>(["read"]);
  const [days, setDays] = useState("90");
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const make = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { setKey((await connectApi.createKey({ name: name.trim(), scopes, expiresInDays: Number(days) || null })).key); onMade(); }
    catch (x) { setError(sayError(x, isAr)); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent closeLabel={t("Close", "إغلاق")}>
        <DialogHeader>
          <DialogTitle>{key ? t("Copy your key now", "انسخ المفتاح الآن") : t("New API key", "مفتاح API جديد")}</DialogTitle>
          <DialogDescription>{key ? t("Raqimo keeps only a fingerprint of it, so it is shown this one time.", "يحتفظ رقيمو ببصمة المفتاح فقط، لذلك يظهر هذه المرة فقط.")
            : t("For your own website, script or another system. It works with your rights in this business.", "لموقعك أو برنامجك أو نظام آخر. يعمل بصلاحياتك في هذا النشاط.")}</DialogDescription>
        </DialogHeader>
        {key ? (
          <div className="space-y-4">
            <CopyField label={t("API key", "مفتاح API")} value={key} t={t} />
            <CopyField label={t("Try it", "جرّبه")} value={`curl ${info.apiUrl}/customers \\\n  -H "Authorization: Bearer ${key.slice(0, 10)}…"`} t={t} code />
            <p className="text-xs text-muted-foreground">{t("Never put it in a web page or an app people download.", "لا تضعه أبدًا في صفحة ويب أو تطبيق يحمّله الناس.")}</p>
            <DialogFooter><Button variant="brand" className="min-h-11 sm:min-h-9" onClick={onClose}>{t("I saved it", "حفظته")}</Button></DialogFooter>
          </div>
        ) : (
          <form onSubmit={make} className="space-y-4">
            <label className="block space-y-1.5 text-sm"><span className="font-medium text-foreground">{t("Name", "الاسم")}</span>
              <Input className="h-11" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoFocus placeholder={t("My website", "موقعي")} /></label>
            <ScopePick value={scopes} onChange={setScopes} t={t} name="key-scope" />
            <label className="block space-y-1.5 text-sm"><span className="font-medium text-foreground">{t("Ends after", "ينتهي بعد")}</span>
              <SelectField value={days} onChange={(e) => setDays(e.target.value)} className="h-11 w-full">
                <option value="30">{t("30 days", "30 يومًا")}</option><option value="90">{t("90 days", "90 يومًا")}</option><option value="365">{t("1 year", "سنة")}</option><option value="0">{t("Never", "بدون نهاية")}</option>
              </SelectField></label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter><Button variant="brand" type="submit" className="min-h-11 sm:min-h-9" disabled={busy || name.trim().length < 1}>{busy && <Loader2 className="animate-spin" />}{t("Create key", "إنشاء المفتاح")}</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

const CallsDialog: React.FC<{ c: Connection; info: ConnectInfo; onClose: () => void; t: T; isAr: boolean }> = ({ c, info, onClose, t, isAr }) => {
  const { data, loading, error, reload } = useLoad(() => connectApi.calls(c.id), [c.id]);
  const title = (tool: string) => info.tools.find((x) => x.name === tool)?.title ?? tool;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent closeLabel={t("Close", "إغلاق")}>
        <DialogHeader><DialogTitle>{t("What it did", "ما الذي فعله")}</DialogTitle><DialogDescription>{c.name} · {t("last 50 requests", "آخر 50 طلبًا")}</DialogDescription></DialogHeader>
        {loading && !data ? <Skeleton className="h-24 w-full rounded-2xl" /> : error ? <ErrorBox message={error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} />
          : !data?.length ? <p className="py-6 text-center text-sm text-muted-foreground">{t("Nothing yet.", "لا شيء بعد.")}</p> : (
            <ul className="divide-y divide-border">
              {data.map((x, i) => (
                <li key={`${x.at}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-foreground" dir="auto">{title(x.tool)}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">{!x.ok ? <Badge tone="rose">{t("Failed", "فشل")}</Badge> : x.write ? <Badge tone="amber">{t("Added", "إضافة")}</Badge> : <Badge>{t("Read", "قراءة")}</Badge>}{fmtDate(x.at, isAr)} {fmtTime(x.at, isAr)}</span>
                </li>
              ))}
            </ul>
          )}
      </DialogContent>
    </Dialog>
  );
};

export const ConnectApps: React.FC = () => {
  const { t, isAr, role, userId, pushToast, fail } = useCrm();
  const isAdmin = role === "owner" || role === "admin";
  const { nameOf } = useMembers();
  const info = useLoad(() => connectApi.info(), []);
  const list = useLoad(() => connectApi.connections(), []);
  const [open, setOpen] = useState<AppGuide | null>(null);
  const [making, setMaking] = useState(false);
  const [calls, setCalls] = useState<Connection | null>(null);
  const items = list.data ?? [];
  const error = info.error || list.error;

  const remove = async (c: Connection) => {
    const yes = await confirmDialog({ tone: "danger", title: t(`Remove ${c.name}?`, `إزالة ${c.name}؟`), confirmLabel: t("Remove", "إزالة"),
      description: t("It stops working at once. What it already added to Raqimo stays.", "سيتوقف فورًا. وما أضافه إلى رقيمو سيبقى.") });
    if (!yes) return;
    try { await connectApi.remove(c.id); pushToast(t("Removed", "تمت الإزالة")); await list.reload(); } catch (e) { fail(new Error(sayError(e, isAr))); }
  };

  return (
    <section className="space-y-4" aria-label={t("AI apps", "تطبيقات الذكاء الاصطناعي")}>
      <SectionTitle title={t("Use Raqimo inside your AI app", "استخدم رقيمو داخل تطبيقك الذكي")}
        hint={t("Connect once with your own account there. It sees only this business, with your rights.", "اربط مرة واحدة بحسابك هناك. سيرى هذا النشاط فقط وبصلاحياتك.")} />
      {error ? <ErrorBox message={error} onRetry={() => { void info.reload(); void list.reload(); }} retryLabel={t("Retry", "إعادة المحاولة")} /> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {APPS.map((a) => {
            const on = items.some((c) => c.app === a.id);
            return (
              <div key={a.id} className={`${card} flex flex-col gap-3`}>
                <div className="flex items-start justify-between gap-2"><BrandTile id={a.id} />{on && <Badge tone="green">{t("Connected", "متصل")}</Badge>}</div>
                <div className="flex-1 space-y-1"><h3 className="text-sm font-bold text-foreground">{a.name}</h3><p className="text-xs text-muted-foreground">{isAr ? a.ar : a.en}</p></div>
                <Button variant={on ? "outline" : "brand"} className="min-h-11 w-full sm:min-h-9" disabled={!info.data || !list.data} onClick={() => setOpen(a)}>{on ? t("Connect again", "ربط مرة أخرى") : t(`Connect ${a.name}`, `اربط ${a.name}`)}</Button>
              </div>
            );
          })}
        </div>
      )}
      {!error && (
        <div className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">{t("Connected apps and API keys", "التطبيقات المتصلة ومفاتيح API")}</h3>
            {isAdmin && <Button variant="outline" className="min-h-11 sm:min-h-9" disabled={!info.data} onClick={() => setMaking(true)}><Plus data-icon="inline-start" />{t("New API key", "مفتاح API جديد")}</Button>}
          </div>
          {list.loading && !list.data ? <Skeleton className="h-14 w-full rounded-2xl" /> : !items.length ? (
            <p className="py-4 text-sm text-muted-foreground">{t("Nothing is connected yet.", "لا يوجد شيء متصل بعد.")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  {isBrand(c.app) ? <BrandTile id={c.app} className="size-10" /> : <span className={cn(LOGO_TILE, "size-10")}><KeyRound className="size-4" /></span>}
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm font-semibold text-foreground" dir="auto">{c.name}{c.kind === "app" && APP_NAME[c.app] && c.name !== APP_NAME[c.app] ? ` · ${APP_NAME[c.app]}` : ""}{c.hint && <span dir="ltr" className="ms-2 font-mono text-xs font-normal text-muted-foreground">{c.hint}</span>}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.scopes.includes("write") ? t("Read and change", "قراءة وتعديل") : t("Read only", "قراءة فقط")}{c.scopes.includes("chats") ? ` + ${t("chats", "المحادثات")}` : ""}{c.userId !== userId ? ` · ${nameOf(c.userId)}` : ""}
                      {" · "}{c.lastUsedAt ? t(`last used ${fmtDate(c.lastUsedAt, false)}`, `آخر استخدام ${fmtDate(c.lastUsedAt, true)}`) : t("not used yet", "لم يُستخدم بعد")}
                      {c.expiresAt ? ` · ${t(`ends ${fmtDate(c.expiresAt, false)}`, `ينتهي ${fmtDate(c.expiresAt, true)}`)}` : ""}
                    </p>
                  </div>
                  <Button variant="ghost" className="min-h-11 sm:min-h-9" onClick={() => setCalls(c)}><Activity data-icon="inline-start" />{t(`${c.calls} requests`, `${c.calls} طلب`)}</Button>
                  <Button variant="ghost" size="icon" className="size-11 text-destructive sm:size-9" onClick={() => void remove(c)} aria-label={t(`Remove ${c.name}`, `إزالة ${c.name}`)}><Trash2 /></Button>
                </li>
              ))}
            </ul>
          )}
          {isAdmin && info.data && <a href={info.data.docsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-foreground underline underline-offset-4 sm:min-h-0">{t("API reference for developers", "مرجع API للمطورين")}<ExternalLink className="size-3.5" /></a>}
        </div>
      )}
      {open && info.data && <ConnectDialog app={open} info={info.data} known={items} onClose={() => setOpen(null)} onConnected={() => void list.reload()} t={t} isAr={isAr} />}
      {making && info.data && <KeyDialog info={info.data} onClose={() => setMaking(false)} onMade={() => void list.reload()} t={t} isAr={isAr} />}
      {calls && info.data && <CallsDialog c={calls} info={info.data} onClose={() => setCalls(null)} t={t} isAr={isAr} />}
    </section>
  );
};
