/** Shopify (the store's own app reads products, customers and orders into Raqimo) and Google Sheets (a copy Raqimo keeps in the person's Drive). */
import React, { useState } from "react";
import { ExternalLink, Loader2, RefreshCw, Unlink } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { Skeleton } from "@/src/components/ui/skeleton";
import { BrandTile } from "../../components/BrandIcon";
import { confirmDialog } from "../../components/ConfirmHost";
import { Badge, card, ErrorBox, fmtDate, fmtTime, useLoad } from "../hr/ui";
import { useCrm } from "../crm/shared";
import { connectApi, sayError, sayReason, type StoreAccount, type StoreResult } from "./connectApi";
import { CopyField, SectionTitle, type T } from "./parts";

const SCOPES = "read_products,read_customers,read_orders";
const CLOSED: Record<string, [string, string]> = { products: ["products", "المنتجات"], customers: ["customers", "العملاء"], orders: ["orders", "الطلبات"] };

const ShopifyDialog: React.FC<{ onClose: () => void; onLinked: (name: string) => void; t: T; isAr: boolean }> = ({ onClose, onLinked, t, isAr }) => {
  const [f, setF] = useState({ shop: "", clientId: "", clientSecret: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { const r = await connectApi.linkShopify({ shop: f.shop.trim(), clientId: f.clientId.trim(), clientSecret: f.clientSecret.trim() }); setF({ shop: "", clientId: "", clientSecret: "" }); onLinked(r.name); }
    catch (x) { setError(sayError(x, isAr)); } finally { setBusy(false); }
  };
  const steps: [string, string][] = [
    ["Open the Shopify Dev Dashboard with the store's own account and create an app.", "افتح Shopify Dev Dashboard بحساب المتجر نفسه وأنشئ تطبيقًا."],
    ["Give it these permissions, release it and install it on your store.", "أعطه هذه الصلاحيات، ثم أصدره وثبّته على متجرك."],
    ["Copy the client ID and secret from the app's settings into the boxes below.", "انسخ المعرّف (Client ID) والسر (Secret) من إعدادات التطبيق إلى الخانات بالأسفل."],
  ];
  const field = (k: keyof typeof f, label: string, placeholder: string, secret?: boolean) => (
    <label className="block space-y-1.5 text-sm"><span className="font-medium text-foreground">{label}</span>
      <Input dir="ltr" type={secret ? "password" : "text"} className="h-11" value={f[k]} onChange={(e) => setF((o) => ({ ...o, [k]: e.target.value }))} required autoComplete="off" spellCheck={false} data-1p-ignore placeholder={placeholder} /></label>
  );
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent closeLabel={t("Close", "إغلاق")}>
        <DialogHeader><BrandTile id="shopify" className="mb-2 size-12 [&_svg]:size-6" /><DialogTitle>{t("Connect your Shopify store", "اربط متجر Shopify")}</DialogTitle>
          <DialogDescription>{t("Raqimo only reads. It never changes anything in your store.", "رقيمو يقرأ فقط ولا يغيّر شيئًا في متجرك.")}</DialogDescription></DialogHeader>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm text-foreground"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold" aria-hidden="true">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-2"><p>{s[isAr ? 1 : 0]}</p>
                {i === 0 && <a className="inline-flex min-h-11 items-center gap-1 text-xs font-medium underline underline-offset-4 sm:min-h-0" href="https://dev.shopify.com/dashboard" target="_blank" rel="noreferrer">Shopify Dev Dashboard<ExternalLink className="size-3.5" /></a>}
                {i === 1 && <CopyField label={t("Permissions", "الصلاحيات")} value={SCOPES} t={t} />}</div></li>
          ))}
        </ol>
        <form onSubmit={save} className="space-y-4" autoComplete="off">
          {field("shop", t("Store address", "عنوان المتجر"), "my-store.myshopify.com")}
          {field("clientId", t("Client ID", "المعرّف (Client ID)"), "")}
          {field("clientSecret", t("Client secret", "السر (Client secret)"), "", true)}
          <p className="text-xs text-muted-foreground">{t("Shopify gives orders of the last 60 days. Customer names and phones come only if the app has Shopify's customer data access.", "يعطي Shopify طلبات آخر 60 يومًا. أسماء العملاء وأرقامهم تصل فقط إذا حصل التطبيق على إذن بيانات العملاء من Shopify.")}</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button variant="brand" type="submit" className="min-h-11 sm:min-h-9" disabled={busy || !f.shop.trim() || !f.clientId.trim() || !f.clientSecret.trim()}>{busy && <Loader2 className="animate-spin" />}{t("Connect store", "اربط المتجر")}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/** What the last run really brought, never more. */
function resultText(p: StoreAccount["provider"], r: StoreResult | null, t: T): string | null {
  if (!r) return null;
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  const base = t(`${n(r.products)} products · ${n(r.customers)} customers · ${n(r.orders)} orders`, `${n(r.products)} منتج · ${n(r.customers)} عميل · ${n(r.orders)} طلب`);
  if (p === "google") return null;
  return n(r.updated) ? `${base} · ${t(`${n(r.updated)} updated`, `${n(r.updated)} تم تحديثه`)}` : base;
}

export const StoresSection: React.FC = () => {
  const { t, isAr, role, pushToast } = useCrm();
  const isAdmin = role === "owner" || role === "admin";
  const { data, loading, error, reload } = useLoad(() => connectApi.stores(), [], isAdmin);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  if (!isAdmin) return null;
  const say = (e: unknown) => pushToast(sayError(e, isAr), "error");
  const sync = async (p: "shopify" | "google") => {
    setBusy(p);
    try { await connectApi.syncStore(p); pushToast(t("Up to date", "تم التحديث")); } catch (e) { say(e); } finally { setBusy(null); await reload(); }
  };
  const google = async () => {
    setBusy("google");
    try {
      const { url } = await connectApi.startGoogle();
      if (!/^https:\/\/accounts\.google\.com\//.test(url)) throw new Error("bad address");
      window.location.assign(url);
    } catch (e) { say(e); setBusy(null); }
  };
  const remove = async (a: StoreAccount) => {
    const shop = a.provider === "shopify";
    if (!(await confirmDialog({ tone: "danger", title: shop ? t("Disconnect Shopify?", "فصل Shopify؟") : t("Disconnect Google Sheets?", "فصل Google Sheets؟"), confirmLabel: t("Disconnect", "فصل"),
      description: shop ? t("The keys are deleted. What was imported stays in Raqimo.", "تُحذف المفاتيح. وما تم استيراده يبقى في رقيمو.") : t("Raqimo stops updating the sheet. The file stays in your Drive.", "يتوقف رقيمو عن تحديث الملف. والملف يبقى في Drive.") }))) return;
    try { await connectApi.removeStore(a.provider); pushToast(t("Disconnected", "تم الفصل")); await reload(); } catch (e) { say(e); }
  };
  const row = (p: StoreAccount["provider"]) => data?.items.find((x) => x.provider === p);
  const cards = [
    { p: "shopify" as const, brand: "shopify" as const, name: "Shopify", hint: t("Brings products, customers and orders into Raqimo and keeps them up to date.", "يجلب المنتجات والعملاء والطلبات إلى رقيمو ويبقيها محدّثة."), add: () => setAdding(true), ready: true },
    { p: "google" as const, brand: "google_sheets" as const, name: "Google Sheets", hint: t("One sheet in your Drive with your invoices, customers and expenses. Raqimo sees only that file.", "ملف واحد في Drive به فواتيرك وعملاؤك ومصروفاتك. ولا يرى رقيمو غير هذا الملف."), add: () => void google(), ready: !!data?.googleReady },
  ];
  return (
    <section className="space-y-4" aria-label={t("Stores and files", "المتاجر والملفات")}>
      <SectionTitle title={t("Stores and files", "المتاجر والملفات")} hint={t("Bring your store in, and take your numbers out.", "أدخل بيانات متجرك، وأخرج أرقامك.")} />
      {error ? <ErrorBox message={error} onRetry={reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : loading && !data ? <Skeleton className="h-36 w-full rounded-3xl" /> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {cards.map((c) => {
            const a = row(c.p);
            const r = resultText(c.p, a?.lastResult ?? null, t);
            const closed = a?.lastResult?.closed ?? [];
            return (
              <div key={c.p} className={`${card} flex flex-col gap-4`}>
                <div className="flex items-start gap-3"><BrandTile id={c.brand} />
                  <div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-foreground">{c.name}</h3><p className="text-xs text-muted-foreground">{c.hint}</p></div>
                  {a ? (a.status === "error" ? <Badge tone="amber">{t("Needs attention", "يحتاج مراجعة")}</Badge> : <Badge tone="green">{t("Connected", "متصل")}</Badge>) : !c.ready && <Badge>{t("Coming soon", "قريبًا")}</Badge>}</div>
                {a && (
                  <div className="space-y-1 text-sm text-foreground">
                    <p className="truncate font-medium" dir="auto">{a.label}</p>
                    {r && <p className="text-xs text-muted-foreground">{t("Last run: ", "آخر مرة: ")}{r}</p>}
                    {a.lastSyncAt && <p className="text-xs text-muted-foreground">{fmtDate(a.lastSyncAt, isAr)} {fmtTime(a.lastSyncAt, isAr)}</p>}
                    {a.more && <p className="text-xs text-muted-foreground">{t("There is more. Raqimo brings the rest by itself.", "يوجد المزيد. سيجلبه رقيمو تلقائيًا.")}</p>}
                    {closed.length > 0 && <p className="text-xs text-amber-800 dark:text-amber-300">{t(`Shopify keeps this closed for your app: ${closed.map((x) => CLOSED[x]?.[0] ?? x).join(", ")}.`, `يمنع Shopify تطبيقك من قراءة: ${closed.map((x) => CLOSED[x]?.[1] ?? x).join("، ")}.`)}</p>}
                    {a.lastError && <p className="text-xs text-amber-800 dark:text-amber-300">{sayReason(a.lastError, isAr)}</p>}
                  </div>
                )}
                <div className="mt-auto flex flex-wrap gap-2">
                  {!a ? c.ready && <Button variant="brand" className="min-h-11 sm:min-h-9" disabled={busy === c.p} onClick={c.add}>{busy === c.p && <Loader2 className="animate-spin" />}{t(`Connect ${c.name}`, `اربط ${c.name}`)}</Button> : (
                    <>
                      {a.status === "error" ? <Button variant="brand" className="min-h-11 sm:min-h-9" disabled={busy === c.p} onClick={c.add}>{t("Connect again", "ربط مرة أخرى")}</Button>
                        : <Button variant="outline" className="min-h-11 sm:min-h-9" disabled={busy === c.p} onClick={() => void sync(c.p)}><RefreshCw data-icon="inline-start" className={busy === c.p ? "animate-spin" : ""} />{t("Update now", "حدّث الآن")}</Button>}
                      {typeof a.lastResult?.url === "string" && /^https:\/\/docs\.google\.com\//.test(a.lastResult.url) && <Button variant="outline" className="min-h-11 sm:min-h-9" nativeButton={false} render={<a href={a.lastResult.url} target="_blank" rel="noreferrer" />}>{t("Open the sheet", "افتح الملف")}<ExternalLink data-icon="inline-end" /></Button>}
                      <Button variant="ghost" className="min-h-11 text-destructive sm:min-h-9" onClick={() => void remove(a)}><Unlink data-icon="inline-start" />{t("Disconnect", "فصل")}</Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {adding && <ShopifyDialog onClose={() => setAdding(false)} t={t} isAr={isAr} onLinked={(name) => { setAdding(false); pushToast(t(`${name} is connected. Bringing its data in…`, `تم ربط ${name}. جارٍ جلب البيانات…`)); void sync("shopify"); }} />}
    </section>
  );
};
