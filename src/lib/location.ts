/**
 * Where the device is, and why it will not say.
 *
 * Two switches must be on: the website's (browser) and the browser's (macOS, Windows,
 * iOS, Android). Browsers report both as "denied", so we compare with the Permissions
 * API: a site that is allowed but still refused is blocked by the device.
 */
export type Fix = { lat: number; lng: number; accuracyM: number };
export type LocationFailure = "site_blocked" | "device_blocked" | "blocked" | "timeout" | "unavailable" | "unsupported";
export type SitePermission = "granted" | "denied" | "prompt" | "unknown";
export type Os = "mac" | "windows" | "ios" | "android" | "other";
export type Browser = "safari" | "chrome" | "edge" | "firefox" | "other";
export type Platform = { os: Os; browser: Browser; installed: boolean };

export function detectPlatform(ua: string, opts: { touchPoints?: number; installed?: boolean } = {}): Platform {
  const os: Os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (opts.touchPoints ?? 0) > 1) ? "ios"
    : /Android/.test(ua) ? "android" : /Macintosh/.test(ua) ? "mac" : /Windows/.test(ua) ? "windows" : "other";
  const browser: Browser = /Edg(e|A|iOS)?\//.test(ua) ? "edge" : /Firefox\/|FxiOS/.test(ua) ? "firefox"
    : /Chrome\/|CriOS/.test(ua) ? "chrome" : /Safari\//.test(ua) || os === "ios" ? "safari" : "other";
  return { os, browser, installed: !!opts.installed };
}
export function currentPlatform(): Platform {
  const nav = navigator as Navigator & { standalone?: boolean };
  return detectPlatform(nav.userAgent, {
    touchPoints: nav.maxTouchPoints,
    installed: nav.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches,
  });
}

export async function geoPermission(): Promise<PermissionStatus | null> {
  try { return await navigator.permissions.query({ name: "geolocation" }); } catch { return null; }
}

/** What a refusal means, given the site's own permission. */
export function explainFailure(code: number, site: SitePermission, os: Os): LocationFailure {
  if (code === 1) return site === "denied" ? "site_blocked" : site === "granted" ? "device_blocked" : "blocked";
  if (code === 3) return "timeout";
  return os === "mac" || os === "windows" ? "device_blocked" : "unavailable";
}

export class LocationError extends Error {
  constructor(readonly reason: LocationFailure) { super(reason); }
}

const once = (highAccuracy: boolean, timeout: number) => new Promise<Fix>((resolve, reject) => {
  navigator.geolocation.getCurrentPosition(
    (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracyM: Math.round(p.coords.accuracy) }),
    reject, { enableHighAccuracy: highAccuracy, timeout, maximumAge: 15_000 });
});

/** Asks the browser, which shows its own prompt the first time. GPS first, then Wi-Fi for laptops. */
export async function locate(): Promise<Fix> {
  if (!navigator.geolocation) throw new LocationError("unsupported");
  try {
    return await once(true, 12_000).catch((e: GeolocationPositionError) => { if (e.code === 1) throw e; return once(false, 15_000); });
  } catch (e) {
    const site = (await geoPermission())?.state ?? "unknown";
    throw new LocationError(explainFailure((e as GeolocationPositionError).code, site, currentPlatform().os));
  }
}

export function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}
export function distanceText(m: number, isAr: boolean): string {
  const f = (n: number, d = 0) => n.toLocaleString(isAr ? "ar-EG" : "en-US", { maximumFractionDigits: d });
  return m < 1000 ? `${f(Math.round(m))} ${isAr ? "م" : "m"}` : `${f(m / 1000, m < 100_000 ? 1 : 0)} ${isAr ? "كم" : "km"}`;
}

type Step = [en: string, ar: string];
const NAME: Record<Browser, string> = { safari: "Safari", chrome: "Google Chrome", edge: "Microsoft Edge", firefox: "Firefox", other: "your browser" };

/** Turn the site's permission back on; a browser never asks twice after a "no". */
export function siteSteps({ os, browser, installed }: Platform, host: string): Step[] {
  if (os === "ios") return [
    ["Tap the page button at the left of the address bar.", "اضغط زر الصفحة يسار شريط العنوان."],
    ["Open Website Settings, then Location.", "افتح إعدادات موقع الويب ثم الموقع."],
    ["Choose Allow.", "اختر سماح."],
  ];
  if (os === "mac" && browser === "safari") return [
    [`In the menu bar, open Safari → Settings for ${host}.`, `من شريط القوائم افتح Safari ← إعدادات ${host}.`],
    ["Set Location to Allow.", "اجعل الموقع: سماح."],
  ];
  if (os === "android") return [
    [installed ? "Hold the Raqimo icon, then App info → Permissions." : "Tap the icon at the left of the address bar, then Permissions.", installed ? "اضغط مطولًا على أيقونة رقيمو ثم معلومات التطبيق ← الأذونات." : "اضغط الأيقونة يسار شريط العنوان ثم الأذونات."],
    ["Turn Location on.", "فعّل الموقع."],
  ];
  if (browser === "firefox") return [
    ["Click the crossed-out location icon in the address bar.", "اضغط أيقونة الموقع المشطوبة في شريط العنوان."],
    ["Remove the block, then try again and choose Allow.", "أزل الحظر ثم حاول مرة أخرى واختر سماح."],
  ];
  return [
    [installed ? "Click the location icon at the top right of this window." : "Click the icon at the left of the address bar.", installed ? "اضغط أيقونة الموقع أعلى يمين هذه النافذة." : "اضغط الأيقونة يسار شريط العنوان."],
    ["Turn Location on.", "فعّل الموقع."],
  ];
}

/** Turn location on for the browser itself, with a link where the system allows one. */
export function deviceSteps({ os, browser }: Platform): { steps: Step[]; settingsUrl?: string } {
  const app = NAME[browser];
  if (os === "mac") return { settingsUrl: "x-apple.systempreferences:com.apple.preference.security?Privacy_LocationServices", steps: [
    ["Open System Settings → Privacy & Security → Location Services.", "افتح إعدادات النظام ← الخصوصية والأمن ← خدمات الموقع."],
    [`Turn Location Services on, then turn on ${app}.`, `فعّل خدمات الموقع ثم فعّل ${app}.`],
    [`If it still fails, quit ${app} and open it again.`, `إذا استمرت المشكلة أغلق ${app} وافتحه من جديد.`],
  ] };
  if (os === "windows") return { settingsUrl: "ms-settings:privacy-location", steps: [
    ["Open Settings → Privacy & security → Location.", "افتح الإعدادات ← الخصوصية والأمان ← الموقع."],
    ["Turn on Location services and “Let desktop apps access your location”.", "فعّل خدمات الموقع و«السماح لتطبيقات سطح المكتب بالوصول إلى موقعك»."],
  ] };
  if (os === "ios") return { steps: [
    ["Open Settings → Privacy & Security → Location Services and turn it on.", "افتح الإعدادات ← الخصوصية والأمن ← خدمات الموقع وفعّلها."],
    [`Tap ${browser === "safari" ? "Safari Websites" : app} and choose While Using the App.`, `اضغط ${browser === "safari" ? "مواقع Safari" : app} واختر أثناء استخدام التطبيق.`],
  ] };
  if (os === "android") return { steps: [
    ["Swipe down from the top and turn Location on.", "اسحب من أعلى الشاشة وفعّل الموقع."],
    [`Open Settings → Apps → ${app} → Permissions → Location and allow it.`, `افتح الإعدادات ← التطبيقات ← ${app} ← الأذونات ← الموقع واسمح به.`],
  ] };
  return { steps: [["Turn on location for this browser in your device settings.", "فعّل الموقع لهذا المتصفح من إعدادات جهازك."]] };
}
