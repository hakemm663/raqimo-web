import React, { useEffect, useState } from "react";
import { BellRing, Globe, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import { SelectField } from "@/src/components/ui/select-field";
import { apiRequest } from "../../lib/api";
import { Badge, btnGhost, btnPrimary, ErrorBox, input, Loading, Modal, tile } from "../../os/hr/ui";
import { deviceName, PAGES, seen, SYNCED, type Device, type DevicePage } from "./model";

const EVERY_MS = 15_000;

/**
 * The phone app beside the web. The platform owner sees his own devices and can act on them; for everybody else it
 * says what is coming, until the app is in the stores. The server refuses the devices to any other account.
 */
export const DevicesPanel: React.FC<{ owner: boolean; isAr: boolean; onClose: () => void }> = ({ owner, isAr, onClose }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return (
    <Modal title={t("Raqimo on your phone", "رقيمو على هاتفك")} onClose={onClose} wide={owner}>
      {owner ? <Mine isAr={isAr} t={t} /> : (
        <p className="text-sm leading-relaxed text-white/75">{t("The Raqimo app is coming to the App Store and Google Play. You will sign in with this same account and find the same invoices, messages and tasks.", "تطبيق رقيمو قادم إلى App Store وGoogle Play. ستدخل بنفس هذا الحساب وتجد نفس الفواتير والرسائل والمهام.")}</p>
      )}
    </Modal>
  );
};

const Mine: React.FC<{ isAr: boolean; t: (en: string, ar: string) => string }> = ({ isAr, t }) => {
  const [list, setList] = useState<Device[] | null>(null);
  const [ready, setReady] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [page, setPage] = useState<DevicePage>("home");
  const [said, setSaid] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);

  const load = async () => {
    const r = await apiRequest<{ configured: boolean; devices: Device[] }>("/ops/devices");
    if (r.success && Array.isArray(r.data?.devices)) { setList(r.data.devices); setReady(r.data.configured); setError(null); setAt(Date.now()); }
    else setError(r.error || t("Could not load your devices.", "تعذّر تحميل أجهزتك."));
  };
  useEffect(() => {
    void load();
    const i = setInterval(() => { if (!document.hidden) void load(); }, EVERY_MS);
    return () => clearInterval(i);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const open = async (d: Device) => {
    setBusy(d.id); setSaid(null);
    const r = await apiRequest<{ result: "sent" | "removed" | "failed" }>(`/ops/devices/${d.id}/open`, { method: "POST", body: JSON.stringify({ page }) });
    const result = r.success ? r.data?.result : null;
    setSaid({ id: d.id, ok: result === "sent", text: result === "sent" ? t(`Sent. Tap the message on the ${deviceName(d, false)} to open ${PAGES[page][0]}.`, `أُرسلت. اضغط الرسالة على ${deviceName(d, true)} لفتح ${PAGES[page][1]}.`)
      : result === "removed" ? t("This device does not accept messages any more. Open Raqimo on it once to connect it again.", "هذا الجهاز لم يعد يستقبل الرسائل. افتح رقيمو عليه مرة ليتصل من جديد.")
        : r.error || t("Not sent. Try again.", "لم تُرسل. حاول مرة أخرى.") });
    setBusy(null);
  };
  const forget = async (d: Device) => {
    setBusy(d.id);
    const r = await apiRequest(`/ops/devices/${d.id}`, { method: "DELETE" });
    if (r.success) setList((l) => l?.filter((x) => x.id !== d.id) ?? null); else setSaid({ id: d.id, ok: false, text: r.error || t("Not removed. Try again.", "لم يُحذف. حاول مرة أخرى.") });
    setAsking(null); setBusy(null);
  };

  if (!list) return error ? <ErrorBox message={error} onRetry={() => void load()} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />;
  const phones = list.filter((d) => d.platform !== "web").length;
  return (
    <div className="space-y-5">
      <p className="text-xs leading-relaxed text-white/65">{t("Only you see this. Customers get it when the app is in the stores.", "هذا يظهر لك وحدك. يصل للعملاء عند نشر التطبيق في المتاجر.")}</p>
      {!ready && <p role="alert" className="text-xs text-amber-400">{t("Notifications are not set up on the server.", "الإشعارات غير مفعّلة على الخادم.")}</p>}
      {error && <ErrorBox message={error} onRetry={() => void load()} retryLabel={t("Retry", "إعادة المحاولة")} />}

      <section className="space-y-3" aria-labelledby="dev-list">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 id="dev-list" className="text-sm font-bold text-white">{t("Your connected devices", "أجهزتك المتصلة")}</h4>
          <span className="flex items-center gap-1.5 text-[11px] text-white/60"><RefreshCw className="size-3" aria-hidden="true" />{at && t(`Checked ${seen(new Date(at).toISOString(), false)}`, `آخر فحص ${seen(new Date(at).toISOString(), true)}`)}</span>
        </div>
        {list.length > 0 && <label className="flex flex-wrap items-center gap-2 text-xs text-white/70">{t("Page to open on a device", "الصفحة التي تُفتح على الجهاز")}
          <SelectField className={`${input} min-h-11 !w-auto min-w-40`} value={page} onChange={(e) => setPage(e.target.value as DevicePage)}>{(Object.keys(PAGES) as DevicePage[]).map((k) => <option key={k} value={k}>{PAGES[k][isAr ? 1 : 0]}</option>)}</SelectField></label>}
        {!list.length && <p className={`${tile} text-xs text-white/70`}>{t("No device yet. Open the app on your phone, sign in with this account and allow notifications.", "لا يوجد جهاز بعد. افتح التطبيق على هاتفك وادخل بهذا الحساب واسمح بالإشعارات.")}</p>}
        <ul className="space-y-2">{list.map((d) => (
          <li key={d.id} className={`${tile} space-y-2`}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-500/10 text-cyan-400" aria-hidden="true">{d.platform === "web" ? <Globe className="size-5" /> : <Smartphone className="size-5" />}</span>
              <span className="min-w-40 flex-1"><b className="block text-xs text-white">{deviceName(d, isAr)}</b><span className="text-[11px] text-white/60">{t(`Last opened ${seen(d.lastSeenAt, false)}`, `آخر فتح ${seen(d.lastSeenAt, true)}`)}</span></span>
              <button type="button" className={`${btnPrimary} min-h-11 max-sm:flex-1`} disabled={busy !== null} onClick={() => void open(d)}><BellRing className="size-3.5" aria-hidden="true" />{busy === d.id ? t("Sending…", "جارٍ الإرسال…") : t(`Open ${PAGES[page][0]} on it`, `افتح ${PAGES[page][1]} عليه`)}</button>
              <button type="button" className={`${btnGhost} size-11 !p-0`} disabled={busy !== null} aria-label={t(`Remove ${deviceName(d, false)}`, `إزالة ${deviceName(d, true)}`)} onClick={() => setAsking(asking === d.id ? null : d.id)}><Trash2 className="size-4" aria-hidden="true" /></button>
            </div>
            {asking === d.id && <div className="flex flex-wrap items-center gap-2 text-xs text-white/70"><span className="flex-1">{t("Stop notifications on this device? It connects again when Raqimo is opened on it.", "إيقاف الإشعارات على هذا الجهاز؟ يتصل مرة أخرى عند فتح رقيمو عليه.")}</span>
              <button type="button" className={`${btnGhost} min-h-11`} onClick={() => setAsking(null)}>{t("Keep it", "إبقاء")}</button><button type="button" className="min-h-11 cursor-pointer rounded-xl bg-rose-500 px-4 text-xs font-bold text-white" onClick={() => void forget(d)}>{t("Remove", "إزالة")}</button></div>}
            {said?.id === d.id && <p role="status" className={`text-xs ${said.ok ? "text-emerald-400" : "text-amber-400"}`}>{said.text}</p>}
          </li>
        ))}</ul>
        {phones > 0 && !list.some((d) => d.platform === "ios") && <p className="text-xs text-white/60">{t("No iPhone is connected for notifications yet. Its data still syncs when you open the app.", "لا يوجد آيفون متصل للإشعارات بعد. بياناته تتزامن عند فتح التطبيق.")}</p>}
      </section>

      <section className="space-y-3" aria-labelledby="dev-sync">
        <h4 id="dev-sync" className="text-sm font-bold text-white">{t("What works together", "ما يعمل معًا")}</h4>
        <ul className="grid gap-2 sm:grid-cols-2">{SYNCED.map((s) => (
          <li key={s.name[0]} className={`${tile} text-xs`}><b className="block text-white">{t(...s.name)}</b><span className="mt-1 block text-white/65">{t(...s.what)}</span>
            <span className="mt-2 block"><Badge tone={s.now ? "green" : "grey"}>{s.now ? t("Works now", "يعمل الآن") : t("Phone only", "على الهاتف فقط")}</Badge></span></li>
        ))}</ul>
      </section>
    </div>
  );
};
