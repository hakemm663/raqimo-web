import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ExternalLink, House, Loader2, MapPin, MapPinOff, Route, ShieldCheck } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/src/components/ui/alert-dialog";
import { currentPlatform, deviceSteps, distanceText, geoPermission, locate, LocationError, siteSteps, type Fix, type LocationFailure } from "../../lib/location";

type Reason = "check_in" | "company";
type Stage =
  | { is: "ask" } | { is: "locating" }
  | { is: "blocked"; why: LocationFailure }
  | { is: "far"; meters: number; allowedM: number; accuracyM: number; onRemote?: () => void };

/**
 * Raqimo's own card around the browser's location prompt.
 *
 * `ask()` resolves with the position, or null when the person closes the card.
 * Allowed already: no card at all. First time: the card says why, then the system
 * prompt opens. Blocked: the steps for this device, and it carries on by itself
 * once location is turned on. `tooFar()` shows the distance to the workplace.
 */
export function useLocationCard(isAr: boolean) {
  const [stage, setStage] = useState<Stage | null>(null);
  const [reason, setReason] = useState<Reason>("check_in");
  const done = useRef<((fix: Fix | null) => void) | null>(null);
  const running = useRef(false);

  const finish = useCallback((fix: Fix | null) => { setStage(null); done.current?.(fix); done.current = null; }, []);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setStage({ is: "locating" });
    try { const fix = await locate(); if (done.current) finish(fix); }
    catch (e) { if (done.current) setStage({ is: "blocked", why: e instanceof LocationError ? e.reason : "unavailable" }); }
    finally { running.current = false; }
  }, [finish]);

  const ask = useCallback((why: Reason) => new Promise<Fix | null>((resolve) => {
    done.current?.(null);
    done.current = resolve;
    setReason(why);
    void geoPermission().then((p) => {
      if (p?.state === "granted") void run();
      else setStage(p?.state === "denied" ? { is: "blocked", why: "site_blocked" } : { is: "ask" });
    });
  }), [run]);

  const tooFar = useCallback((meters: number, allowedM: number, accuracyM: number, onRemote?: () => void) => setStage({ is: "far", meters, allowedM, accuracyM, onRemote }), []);

  // Carry on by itself: the permission changed, or the person came back from the settings.
  const blocked = stage?.is === "blocked" ? stage.why : null;
  useEffect(() => {
    if (!blocked || blocked === "unsupported") return;
    let status: PermissionStatus | null = null;
    let left = false;
    const changed = () => { if (status?.state === "granted") void run(); };
    const away = () => { left = true; };
    const back = () => { if (left && status?.state !== "denied") { left = false; void run(); } };
    void geoPermission().then((p) => { status = p; p?.addEventListener("change", changed); });
    window.addEventListener("blur", away);
    window.addEventListener("focus", back);
    return () => { status?.removeEventListener("change", changed); window.removeEventListener("blur", away); window.removeEventListener("focus", back); };
  }, [blocked, run]);

  const card = <LocationCard isAr={isAr} stage={stage} reason={reason} onAllow={() => void run()} onClose={() => finish(null)} />;
  return { ask, tooFar, card };
}

const LocationCard: React.FC<{ isAr: boolean; stage: Stage | null; reason: Reason; onAllow: () => void; onClose: () => void }> = ({ isAr, stage, reason, onAllow, onClose }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  // Keep the last content while the card fades out.
  const last = useRef<Stage>({ is: "ask" });
  if (stage) last.current = stage;
  const s = last.current;
  const platform = currentPlatform();
  const why = s.is === "blocked" ? s.why : null;
  const site = why === "site_blocked" || why === "blocked" ? siteSteps(platform, window.location.hostname) : null;
  const device = why && why !== "site_blocked" && why !== "unsupported" ? deviceSteps(platform) : null;
  const Icon = s.is === "far" ? Route : s.is === "blocked" ? MapPinOff : MapPin;

  const title = s.is === "ask" ? t("Share your location with Raqimo", "شارك موقعك مع رقيمو")
    : s.is === "locating" ? t("Finding where you are", "جارٍ تحديد مكانك")
    : s.is === "far" ? t(`You are ${distanceText(s.meters, isAr)} from work`, `أنت على بُعد ${distanceText(s.meters, isAr)} من العمل`)
    : why === "device_blocked" ? t("Your device is hiding your location", "جهازك يخفي موقعك")
    : why === "timeout" || why === "unavailable" ? t("We couldn't find where you are", "لم نتمكن من تحديد مكانك")
    : why === "unsupported" ? t("This browser can't share a location", "هذا المتصفح لا يشارك الموقع")
    : t("Location is turned off for Raqimo", "الموقع مغلق لرقيمو");
  const body = s.is === "ask"
    ? reason === "check_in" ? t("Your workplace accepts check-ins only from its own area. Your browser will ask you next: choose Allow.", "مكان عملك يقبل الحضور من داخل نطاقه فقط. سيسألك المتصفح الآن: اختر سماح.")
      : t("We'll put the company pin where you are now. Your browser will ask you next: choose Allow.", "سنضع علامة الشركة في مكانك الحالي. سيسألك المتصفح الآن: اختر سماح.")
    : s.is === "locating" ? t("If your browser asks, choose Allow.", "إذا سألك المتصفح اختر سماح.")
    : s.is === "far" ? t(`Check-in works within ${distanceText(s.allowedM, isAr)} of your workplace. Try again when you arrive.`, `يعمل تسجيل الحضور في نطاق ${distanceText(s.allowedM, isAr)} من مكان العمل. حاول مرة أخرى عند وصولك.`)
    : why === "unsupported" ? t("Open Raqimo in Chrome, Safari, Edge or Firefox.", "افتح رقيمو في Chrome أو Safari أو Edge أو Firefox.")
    : why === "device_blocked" ? t("Raqimo is allowed, but the browser itself has no access to location.", "رقيمو مسموح له، لكن المتصفح نفسه لا يصل إلى الموقع.")
    : t("Turn it on and we'll carry on from here.", "فعّله وسنكمل من هنا.");

  const Steps = ({ items, heading }: { items: [string, string][]; heading?: string }) => (
    <div className="space-y-2">
      {heading && <p className="text-xs font-bold text-white">{heading}</p>}
      <ol className="space-y-2">
        {items.map(([en, ar], i) => (
          <li key={en} className="flex gap-3 text-[13px] leading-5 text-white/80">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-cyan-400/15 text-[11px] font-bold text-cyan-300">{(i + 1).toLocaleString(isAr ? "ar-EG" : "en-US")}</span>
            <span>{isAr ? ar : en}</span>
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <AlertDialog open={!!stage} onOpenChange={(open) => { if (!open) onClose(); }}>
      <AlertDialogContent className="rq-loc-card gap-5 overflow-hidden rounded-3xl p-0 sm:max-w-md" dir={isAr ? "rtl" : "ltr"}>
        <div className={`rq-loc-head ${s.is === "locating" ? "is-live" : ""} ${s.is === "blocked" || s.is === "far" ? "is-warn" : ""}`} aria-hidden="true">
          <i /><i /><i />
          <span className="rq-loc-pin"><Icon className="size-7" /></span>
        </div>
        <div className="space-y-5 px-6 pb-6">
          <div className="space-y-1.5 text-center" aria-live="polite">
            <AlertDialogTitle className="text-lg font-bold text-white">{title}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-white/70">{body}</AlertDialogDescription>
          </div>
          {s.is === "ask" && (
            <p className="flex items-start gap-2.5 rounded-2xl bg-white/5 p-3 text-xs leading-5 text-white/70">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              {reason === "check_in" ? t("Checking in saves your location once. It doesn't follow you afterwards.", "تسجيل الحضور يحفظ موقعك مرة واحدة، ولا يتابعك بعد ذلك.")
                : t("Nothing is saved until you press Save.", "لن يُحفظ شيء حتى تضغط حفظ.")}
            </p>
          )}
          {s.is === "far" && s.accuracyM > Math.max(s.allowedM, 200) && (
            <p className="rounded-2xl bg-amber-400/10 p-3 text-xs leading-5 text-amber-200">
              {t(`This device only knows your place to within ${distanceText(s.accuracyM, isAr)}. If you are at work, check in from your phone.`, `هذا الجهاز يعرف مكانك بدقة ${distanceText(s.accuracyM, isAr)} فقط. إذا كنت في العمل سجّل حضورك من هاتفك.`)}
            </p>
          )}
          {s.is === "far" && !s.onRemote && <p className="text-center text-xs leading-5 text-white/60">{t("Working from home? Ask your manager to set you to hybrid or remote.", "تعمل من المنزل؟ اطلب من مديرك ضبطك على هجين أو عن بُعد.")}</p>}
          {device && <Steps items={device.steps} heading={site ? t("First, on your device", "أولًا، على جهازك") : undefined} />}
          {site && <Steps items={site} heading={device ? t("Then, for Raqimo", "ثم، لرقيمو") : undefined} />}
          <div className="flex flex-col gap-2">
            {s.is === "ask" && <button type="button" onClick={onAllow} className="rq-loc-btn"><Check className="size-4" />{t("Allow location", "السماح بالموقع")}</button>}
            {s.is === "locating" && <button type="button" disabled className="rq-loc-btn"><Loader2 className="size-4 animate-spin" />{t("Locating…", "جارٍ التحديد…")}</button>}
            {device?.settingsUrl && <a href={device.settingsUrl} className="rq-loc-btn"><ExternalLink className="size-4" />{t("Open location settings", "فتح إعدادات الموقع")}</a>}
            {(s.is === "blocked" && why !== "unsupported") && <button type="button" onClick={onAllow} className={device?.settingsUrl ? "rq-loc-btn is-quiet" : "rq-loc-btn"}>{t("Try again", "حاول مرة أخرى")}</button>}
            {s.is === "far" && s.onRemote && <button type="button" onClick={() => { const go = s.onRemote; onClose(); go?.(); }} className="rq-loc-btn"><House className="size-4" />{t("Check in as remote", "تسجيل الحضور عن بُعد")}</button>}
            <button type="button" onClick={onClose} className="rq-loc-btn is-quiet">{s.is === "far" || why === "unsupported" ? t("Got it", "فهمت") : t("Not now", "ليس الآن")}</button>
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
};
