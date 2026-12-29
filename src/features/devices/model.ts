export interface Device { id: string; platform: "android" | "ios" | "web" | string; connectedAt: string; lastSeenAt: string }
export type DevicePage = "home" | "invoices" | "social" | "tasks" | "orders" | "expenses" | "leads";
/** The pages a message can open on the phone (the server accepts only these). */
export const PAGES: Record<DevicePage, [string, string]> = {
  home: ["Home", "الرئيسية"], invoices: ["Invoices", "الفواتير"], social: ["Messages", "الرسائل"], tasks: ["Tasks", "المهام"],
  orders: ["Orders", "الطلبات"], expenses: ["Expenses", "المصروفات"], leads: ["Leads", "العملاء المحتملون"],
};
/** What the web and the phone share today. Both read the same account, so nothing is copied between them. */
export const SYNCED: { name: [string, string]; what: [string, string]; now: boolean }[] = [
  { name: ["Invoices and payments", "الفواتير والمدفوعات"], what: ["Make it on one, see it on the other.", "اعملها على جهاز وشاهدها على الآخر."], now: true },
  { name: ["Customer messages", "رسائل العملاء"], what: ["Answer WhatsApp, Messenger and Instagram from either.", "رد على واتساب وماسنجر وإنستجرام من أي منهما."], now: true },
  { name: ["Orders, stock and tasks", "الطلبات والمخزون والمهام"], what: ["The team works on phones, you follow here.", "الفريق يعمل على الهواتف وأنت تتابع هنا."], now: true },
  { name: ["Notifications", "الإشعارات"], what: ["One event reaches every connected device.", "الحدث الواحد يصل لكل الأجهزة المتصلة."], now: true },
  { name: ["Attendance by place", "الحضور بالموقع"], what: ["Clock in on the phone, hours show here.", "تسجيل الحضور من الهاتف والساعات تظهر هنا."], now: true },
  { name: ["Courier trips", "رحلات المندوب"], what: ["The courier shares the way from the phone.", "المندوب يشارك طريقه من الهاتف."], now: false },
];
export const deviceName = (d: Pick<Device, "platform">, isAr: boolean) =>
  (({ android: ["Android phone", "هاتف أندرويد"], ios: ["iPhone", "آيفون"], web: ["Web browser", "متصفح"] }) as Record<string, [string, string]>)[d.platform]?.[isAr ? 1 : 0] ?? d.platform;
/** "just now", "5 min ago", "3 h ago", then the date. */
export function seen(iso: string, isAr: boolean, now = Date.now()): string {
  const m = Math.floor((now - Date.parse(iso)) / 60_000);
  if (m < 1) return isAr ? "الآن" : "just now";
  if (m < 60) return isAr ? `منذ ${m} د` : `${m} min ago`;
  if (m < 1440) return isAr ? `منذ ${Math.floor(m / 60)} س` : `${Math.floor(m / 60)} h ago`;
  return new Date(iso).toLocaleString(isAr ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
}
