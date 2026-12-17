/**
 * Cookie & storage consent — shared by the static marketing site (render.ts
 * inlines CONSENT_JS) and the React app (CookieConsent.tsx).
 *
 * The choice is saved twice so it is asked only once: in localStorage and in a
 * first-party cookie scoped to .raqmio.com, so raqmio.com and app.raqmio.com
 * agree. Essential storage (sign-in, chosen business, language/theme you pick)
 * is always on; the only optional category is anonymous analytics.
 */

export const CONSENT_KEY = "raqimo_cookie_consent";
export const CONSENT_VERSION = 1;
export interface Consent { v: number; analytics: boolean; at: string }

type Bi = { en: string; ar: string };
export const CONSENT_COPY = {
  title: { en: "Cookies & storage on Raqimo", ar: "ملفات تعريف الارتباط والتخزين في رقيمو" } as Bi,
  body: {
    en: "We use essential storage to keep you signed in and remember your settings. With your OK we also measure anonymous page views and speed to improve Raqimo. No ads, no cross-site tracking.",
    ar: "نستخدم تخزينًا أساسيًا لإبقائك مسجلًا للدخول وتذكّر إعداداتك. وبموافقتك نقيس أيضًا زيارات الصفحات وسرعتها بشكل مجهول لتحسين رقيمو. بدون إعلانات أو تتبّع بين المواقع.",
  } as Bi,
  accept: { en: "Accept all", ar: "قبول الكل" } as Bi,
  reject: { en: "Essential only", ar: "الأساسية فقط" } as Bi,
  details: { en: "What we use", ar: "ما الذي نستخدمه" } as Bi,
  privacy: { en: "Privacy Policy", ar: "سياسة الخصوصية" } as Bi,
  always: { en: "Always on", ar: "مفعّل دائمًا" } as Bi,
  optional: { en: "Optional", ar: "اختياري" } as Bi,
  groups: [
    {
      id: "essential",
      name: { en: "Essential", ar: "أساسية" },
      what: {
        en: "Your sign-in session (Supabase Auth), the business you selected, and security checks. Raqimo cannot work without these.",
        ar: "جلسة تسجيل الدخول (Supabase Auth)، والنشاط التجاري الذي اخترته، وفحوص الأمان. لا يعمل رقيمو بدونها.",
      },
    },
    {
      id: "preferences",
      name: { en: "Your settings", ar: "إعداداتك" },
      what: {
        en: "Language, light/dark theme, sidebar layout and this consent choice — stored only in your browser.",
        ar: "اللغة، والوضع الفاتح/الداكن، وتخطيط القائمة الجانبية، واختيارك هذا — تُحفظ في متصفحك فقط.",
      },
    },
    {
      id: "analytics",
      name: { en: "Analytics", ar: "التحليلات" },
      what: {
        en: "Vercel Web Analytics and Speed Insights: anonymous page views and load times. No cookies, no personal profile.",
        ar: "تحليلات Vercel وقياس السرعة: زيارات الصفحات وأزمنة التحميل بشكل مجهول. بدون ملفات تعريف ارتباط أو ملف شخصي.",
      },
    },
  ] as { id: "essential" | "preferences" | "analytics"; name: Bi; what: Bi }[],
  thirdParty: {
    en: "Meta's SDK loads only when you connect WhatsApp, and Paymob only on its own checkout page.",
    ar: "تُحمَّل أداة Meta فقط عند ربط واتساب، وPaymob فقط في صفحة الدفع الخاصة بها.",
  } as Bi,
};

function cookieDomain(host: string): string {
  return /(^|\.)raqmio\.com$/.test(host) ? "; domain=.raqmio.com" : "";
}

export function readConsent(): Consent | null {
  try {
    const m = document.cookie.match(/(?:^|; )raqimo_consent=([^;]+)/);
    if (m) {
      const [v, a, at] = decodeURIComponent(m[1]).split("|");
      if (Number(v) === CONSENT_VERSION) return { v: CONSENT_VERSION, analytics: a === "1", at: at || "" };
    }
    const raw = localStorage.getItem(CONSENT_KEY);
    if (raw) {
      const c = JSON.parse(raw) as Consent;
      if (c && c.v === CONSENT_VERSION) return c;
    }
  } catch { /* storage blocked: ask again */ }
  return null;
}

export function saveConsent(analytics: boolean): Consent {
  const c: Consent = { v: CONSENT_VERSION, analytics, at: new Date().toISOString() };
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify(c)); } catch { /* ignore */ }
  try {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `raqimo_consent=${encodeURIComponent(`${c.v}|${analytics ? 1 : 0}|${c.at}`)}; max-age=31536000; path=/; SameSite=Lax${secure}${cookieDomain(location.hostname)}`;
  } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent("raqimo:consent", { detail: c }));
  return c;
}

/** The same read/save logic as plain ES5 for the static site's inline script. */
export const CONSENT_JS = `(function(){var K=${JSON.stringify(CONSENT_KEY)},V=${CONSENT_VERSION};
function has(){try{var m=document.cookie.match(/(?:^|; )raqimo_consent=([^;]+)/);if(m&&Number(decodeURIComponent(m[1]).split("|")[0])===V)return true;var r=localStorage.getItem(K);if(r&&JSON.parse(r).v===V)return true;}catch(e){}return false;}
function save(a){var at=new Date().toISOString();try{localStorage.setItem(K,JSON.stringify({v:V,analytics:a,at:at}));}catch(e){}
try{document.cookie="raqimo_consent="+encodeURIComponent(V+"|"+(a?1:0)+"|"+at)+"; max-age=31536000; path=/; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"")+(/(^|\\.)raqmio\\.com$/.test(location.hostname)?"; domain=.raqmio.com":"");}catch(e){}}
var b=document.querySelector("[data-consent]");if(!b)return;if(has())return;b.hidden=false;
b.addEventListener("click",function(e){var t=e.target.closest("[data-consent-choice]");if(!t)return;save(t.getAttribute("data-consent-choice")==="all");b.hidden=true;});})();`;
