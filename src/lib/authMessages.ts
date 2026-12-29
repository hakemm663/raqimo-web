/** Every sign-in / sign-up failure in words a person can act on, in both languages. Unknown ones get the caller's own text. */
type Bi = [en: string, ar: string];
const NETWORK: Bi = ["No connection to Raqimo. Check your internet and try again.", "لا يوجد اتصال برقيمو. تحقق من الإنترنت وحاول مرة أخرى."];
const WAIT: Bi = ["Too many tries. Wait a minute, then try again.", "محاولات كثيرة. انتظر دقيقة ثم حاول مرة أخرى."];
const EXISTS: Bi = ["This email already has an account. Sign in, or reset your password.", "هذا البريد له حساب بالفعل. سجّل الدخول أو استعد كلمة المرور."];
const EXPIRED: Bi = ["This code or link is wrong or has expired. Ask for a new one.", "الرمز أو الرابط غير صحيح أو انتهت صلاحيته. اطلب واحدًا جديدًا."];
const BAD_LOGIN: Bi = ["Wrong email or password.", "البريد أو كلمة المرور غير صحيحة."];
const UNCONFIRMED: Bi = ["Confirm your email first. We can send the message again.", "أكّد بريدك أولًا. يمكننا إرسال الرسالة مرة أخرى."];
const BAD_EMAIL: Bi = ["This email address does not look right.", "عنوان البريد غير صحيح."];

const BY_CODE: Record<string, Bi> = {
  invalid_credentials: BAD_LOGIN, email_not_confirmed: UNCONFIRMED,
  user_already_exists: EXISTS, email_exists: EXISTS,
  over_email_send_rate_limit: WAIT, over_request_rate_limit: WAIT, too_many_attempts: WAIT,
  otp_expired: EXPIRED, bad_code_verifier: EXPIRED, flow_state_expired: EXPIRED, flow_state_not_found: EXPIRED,
  email_address_invalid: BAD_EMAIL, validation_failed: BAD_EMAIL,
  weak_password: ["Choose a stronger password. It must meet every rule below.", "اختر كلمة مرور أقوى تحقق كل الشروط أدناه."],
  same_password: ["This is your old password. Choose a new one.", "هذه كلمة مرورك القديمة. اختر كلمة جديدة."],
  signup_disabled: ["New accounts are closed right now. Please contact us.", "التسجيل مغلق الآن. تواصل معنا من فضلك."],
  user_banned: ["This account is paused. Please contact us.", "هذا الحساب موقوف. تواصل معنا من فضلك."],
  access_denied: ["Sign-in was cancelled. Try again when you are ready.", "أُلغي تسجيل الدخول. حاول مرة أخرى متى شئت."],
};
/** Older servers send no code, only English text. */
const BY_TEXT: Array<[RegExp, Bi]> = [
  [/failed to fetch|network|load failed|fetch/i, NETWORK], [/invalid login/i, BAD_LOGIN], [/not confirmed/i, UNCONFIRMED],
  [/already (registered|exists|been registered)/i, EXISTS], [/rate limit|too many|security purposes/i, WAIT], [/expired|invalid.*(token|link|otp)|token.*invalid/i, EXPIRED],
];

export interface AuthFailure { code?: string; message?: string; name?: string; status?: number }

export function authMessage(error: AuthFailure | string | null | undefined, isAr: boolean, fallback: Bi): string {
  const e: AuthFailure = typeof error === "string" ? { message: error } : error ?? {};
  const hit = (e.name === "AuthRetryableFetchError" ? NETWORK : undefined) ?? BY_CODE[e.code ?? ""] ?? BY_TEXT.find(([re]) => re.test(e.message ?? ""))?.[1] ?? (e.status === 429 ? WAIT : undefined) ?? fallback;
  return hit[isAr ? 1 : 0];
}
export const isUnconfirmed = (e: AuthFailure | null | undefined) => e?.code === "email_not_confirmed" || /not confirmed/i.test(e?.message ?? "");

/** ٠١٢ and ۰۱۲ → 012: phone keyboards in Arabic type these. */
export const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

/** A phone number people can really be called on, or null. Empty is fine: it is optional. */
export function cleanPhone(raw: string): string | null {
  const s = latinDigits(raw).replace(/[\s().-]/g, "");
  return s === "" || /^\+?\d{7,15}$/.test(s) ? s : null;
}
