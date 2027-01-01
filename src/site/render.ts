/**
 * Static HTML renderer for Raqimo's marketing & trust pages.
 * Pure functions: (page, lang) -> a complete, crawlable HTML document.
 * No client framework — full content ships in the HTML (SEO/AA requirement).
 * The tiny inline script only handles the theme toggle + mobile menu.
 */
import { site, has } from "../site.config";
import {
  Lang,
  PageKey,
  PAGES,
  Bi,
  nav,
  footer as f,
  links as L,
  home,
  faq,
  about,
  contact,
  help,
} from "./content";
import { connectPage, MCP_URL } from "./connect";
import { LOGOS } from "../lib/brandLogos";
import { legalPages, LegalPage } from "./legal";
import { CONSENT_COPY, CONSENT_JS } from "../lib/consent";
import { headerV2, homeV2, docsV2, docsMeta, searchDialog, SITE_SCRIPT, v2, introV2 } from "./v2";

const t = (b: Bi, lang: Lang) => b[lang];
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const other = (lang: Lang): Lang => (lang === "en" ? "ar" : "en");

/** Canonical path for a page in a language, e.g. /en, /ar/privacy. */
export function pagePath(page: PageKey, lang: Lang): string {
  const slug = PAGES[page];
  return slug ? `/${lang}/${slug}` : `/${lang}`;
}
const url = (page: PageKey, lang: Lang) => site.domain + pagePath(page, lang);

/** All (page, lang) combinations to prerender. */
export const ALL_PAGES = Object.keys(PAGES) as PageKey[];

// ── Icons (inline SVG, currentColor) ───────────────────────────────────────
const ICON: Record<string, string> = {
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 13h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 3v4M21 5h-4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};
const icon = (name: string, cls = "icon") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name] || ""}</svg>`;

const logo = () =>
  `<img src="/raqimo-mark.webp" alt="${esc(site.brandName)}" width="36" height="36" class="logo" decoding="async">`;

// ── Head ────────────────────────────────────────────────────────────────────
function head(page: PageKey, lang: Lang, title: string, desc: string): string {
  const canonical = url(page, lang);
  const altEn = url(page, "en");
  const altAr = url(page, "ar");
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: site.brandName,
    url: site.domain,
    logo: site.domain + "/raqimo_logo.png",
    email: site.supportEmail,
    telephone: site.supportPhone,
    ...(has(site.registeredAddress)
      ? { address: site.registeredAddress, legalName: site.legalEntityName }
      : {}),
  };
  const app = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: site.brandName,
    operatingSystem: "Web, iOS, Android",
    applicationCategory: "BusinessApplication",
    ...(site.pricing.published
      ? {
          offers: [
            { "@type": "Offer", price: String(site.pricing.starterMonthly), priceCurrency: site.pricing.currency },
            { "@type": "Offer", price: String(site.pricing.proMonthly), priceCurrency: site.pricing.currency },
            { "@type": "Offer", price: String(site.pricing.businessMonthly), priceCurrency: site.pricing.currency },
          ],
        }
      : {}),
  };
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((q) => ({ "@type": "Question", name: t(q.q, lang), acceptedAnswer: { "@type": "Answer", text: t(q.a, lang) } })),
  };
  const ld = page === "home" ? [org, app, faqLd] : page === "help" ? [org, faqLd] : [org];
  return `<!doctype html>
<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta name="facebook-domain-verification" content="9xanmgs5gswv1xsx5o8xju14rki5fz" />
<script>(function(){try{var h=location.hash||"",q=location.search||"";if(/(?:access_token|refresh_token|error_description|error_code)=/.test(h)||/[?&](?:code|error_description|error_code)=/.test(q)){location.replace("/auth/callback"+q+h);}else if(/[?&]meta=/.test(q)){location.replace("/app/social-channels"+q);}}catch(e){}})();</script>
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#050505" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#F4F6F8" media="(prefers-color-scheme: light)">
<meta name="color-scheme" content="dark light">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="en" href="${altEn}">
<link rel="alternate" hreflang="ar" href="${altAr}">
<link rel="alternate" hreflang="x-default" href="${altEn}">
<meta property="og:site_name" content="${esc(site.brandName)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site.domain}/raqimo-og.png">
<meta property="og:locale" content="${lang === "ar" ? "ar_EG" : "en_US"}">
<meta property="og:locale:alternate" content="${lang === "ar" ? "en_US" : "ar_EG"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${site.domain}/raqimo-og.png">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap"></noscript>
<link rel="stylesheet" href="/site.css">
${page === "home" ? '<link rel="preload" as="image" href="/media/raqimo-film-poster.webp" fetchpriority="high">' : ""}
<script>(function(){try{var t=localStorage.getItem("raqimo_theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("js-reveal");}catch(e){}})();</script>
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n")}
</head>`;
}

// ── Header & footer ──────────────────────────────────────────────────────────
function header(page: PageKey, lang: Lang): string {
  return headerV2(page, lang, logo(), site.brandName, site.brandNameAr);
}

function footer(page: PageKey, lang: Lang): string {
  const o = other(lang);
  const addr =
    lang === "ar" ? site.registeredAddressAr : site.registeredAddress;
  const col = (title: string, items: string) =>
    `<div class="fcol"><h2>${esc(title)}</h2><ul>${items}</ul></div>`;
  const li = (label: string, href: string) => `<li><a href="${href}">${esc(label)}</a></li>`;
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="fbrand">
      ${logo()}
      <p class="ftag">${esc(site.brandName)} — ${esc(t(f.tagline, lang))}</p>
      <p class="fnote">${esc(t(f.notFinancial, lang))}</p>
    </div>
    ${col(t(f.product, lang),
      li(t(L.features, lang), `${pagePath("home", lang)}#features`) +
      (site.pricing.published ? li(t(L.pricing, lang), `${pagePath("home", lang)}#pricing`) : "") +
      li(t(L.help, lang), pagePath("help", lang)) +
      li(lang === "ar" ? "Claude وChatGPT" : "Claude & ChatGPT", pagePath("connect", lang)) +
      li(t(f.webAppLogin, lang), "/auth"))}
    ${col(t(f.company, lang),
      li(t(L.about, lang), pagePath("about", lang)) +
      li(t(L.contact, lang), pagePath("contact", lang)) +
      li(t(L.security, lang), pagePath("security", lang)))}
    ${col(t(f.legal, lang),
      li(t(L.privacy, lang), pagePath("privacy", lang)) +
      li(t(L.terms, lang), pagePath("terms", lang)) +
      li(t(L.refunds, lang), pagePath("refunds", lang)) +
      li(t(L.deleteAccount, lang), pagePath("deleteAccount", lang)))}
    <div class="fcol fcontact">
      <h2>${esc(t(f.contact, lang))}</h2>
      <ul>
        <li><a href="mailto:${site.supportEmail}">${esc(site.supportEmail)}</a></li>
        <li><a href="tel:${site.supportPhone}">${esc(site.supportPhoneDisplay)}</a></li>
        <li>${esc(lang === "ar" ? site.legalEntityNameAr : site.legalEntityName)}</li>
        ${has(addr) ? `<li class="faddr">${esc(addr)}</li>` : ""}
      </ul>
    </div>
  </div>
  <div class="wrap footer-bottom">
    <a class="lang" href="${pagePath(page, o)}" hreflang="${o}">${esc(t(nav.switchLang, lang))}</a>
    <span>© ${new Date().getFullYear()} ${esc(site.legalEntityName)}. ${esc(t(f.rights, lang))}</span>
  </div>
</footer>
${SITE_SCRIPT}`;
}

/** First-visit cookie notice. Hidden until the inline script finds no saved choice (shared with the app). */
function consentBanner(lang: Lang): string {
  const C = CONSENT_COPY;
  const x = (b: { en: string; ar: string }) => esc(lang === "ar" ? b.ar : b.en);
  const groups = C.groups.map((g) =>
    `<li><b>${x(g.name)}</b> <span class="rq-consent-tag${g.id === "analytics" ? " opt" : ""}">${g.id === "analytics" ? x(C.optional) : x(C.always)}</span><br>${x(g.what)}</li>`).join("");
  return `<div class="rq-consent" data-consent role="dialog" aria-labelledby="rq-consent-title" hidden>
  <h2 id="rq-consent-title">${x(C.title)}</h2>
  <p>${x(C.body)}</p>
  <details><summary>${x(C.details)}</summary><ul>${groups}</ul><p>${x(C.thirdParty)} <a href="${pagePath("privacy", lang)}">${x(C.privacy)}</a></p></details>
  <div class="rq-consent-actions"><button type="button" class="btn btn-primary" data-consent-choice="all">${x(C.accept)}</button><button type="button" class="btn btn-ghost" data-consent-choice="essential">${x(C.reject)}</button></div>
</div>
<script>${CONSENT_JS}</script>`;
}

function shell(page: PageKey, lang: Lang, title: string, desc: string, body: string): string {
  return `${head(page, lang, title, desc)}
<body class="site" data-page="${page}">
${page === "home" ? introV2(lang) : ""}
${header(page, lang)}
<main id="main">
${body}
</main>
${searchDialog(lang)}
${footer(page, lang)}
${consentBanner(lang)}
</body>
</html>`;
}

// ── Page bodies ──────────────────────────────────────────────────────────────
function homeBody(lang: Lang): string {
  const c = home;
  const cap = c.capabilities
    .map(
      (x) => `<article class="card cap reveal">
      <span class="cap-ic">${icon(x.icon)}</span>
      <h3>${esc(t(x.t, lang))}</h3>
      <p>${esc(t(x.d, lang))}</p>
    </article>`
    )
    .join("\n");
  const steps = c.howSteps
    .map((s, i) => `<li class="reveal"><span class="step-n">${i + 1}</span><span>${esc(t(s, lang))}</span></li>`)
    .join("\n");
  const chips = c.aiExamples.map((e) => `<span class="chip">${esc(t(e, lang))}</span>`).join("\n");
  const pillars = c.pillars.map((p) => `<span class="pillar">${esc(t(p, lang))}</span>`).join('<span class="dot">·</span>');

  const pricing = site.pricing.published
    ? `<section id="pricing" class="section">
    <div class="wrap">
      <h2 class="sec-title">${esc(t(c.pricingTitle, lang))}</h2>
      <p class="sec-sub">${esc(t(c.pricingSub, lang))}</p>
      <div class="plans">
        ${c.plans
          .map(
            (p) => `<article class="card plan reveal${(p as any).popular ? " plan-pop" : ""}" tabindex="0">
          ${(p as any).popular ? `<span class="badge">${lang === "ar" ? "الأكثر شيوعًا" : "Most popular"}</span>` : ""}
          <h3>${esc(t(p.name, lang))}</h3>
          <p class="price"><b>${esc(t(p.price, lang))}</b> <span>${esc(t(p.per, lang))}</span></p>
          <p class="plan-blurb">${esc(t(p.blurb, lang))}</p>
          <ul class="ticks">${p.features.map((ft) => `<li>${icon("check", "tick")}<span>${esc(t(ft, lang))}</span></li>`).join("")}</ul>
          <a class="btn btn-primary block" href="/auth?mode=signup">${esc(t(c.ctaPrimary, lang))}</a>
        </article>`
          )
          .join("\n")}
      </div>
      <p class="pricing-note">${esc(t(c.pricingBillingNote, lang))}</p>
    </div>
  </section>`
    : "";

  const faqHtml = `<section id="faq" class="section v2-sec" aria-labelledby="faq-title">
  <div class="wrap faq">
    <h2 id="faq-title" class="v2-h2">${esc(t(help.title, lang))}</h2>
    <span class="v2-rule" aria-hidden="true"></span>
    ${faq.map((item) => `<details class="qa glass"><summary>${esc(t(item.q, lang))}</summary><p>${esc(t(item.a, lang))}</p></details>`).join("\n")}
  </div>
</section>`;
  void cap; void steps; void chips; void pillars;
  return homeV2(lang, pricing, faqHtml);
}

function proseBody(title: string, blocks: string): string {
  return `<section class="section"><div class="wrap prose"><h1>${esc(title)}</h1>${blocks}</div></section>`;
}

function aboutBody(lang: Lang): string {
  const paras = about.body.map((p) => `<p>${esc(t(p, lang))}</p>`).join("\n");
  return proseBody(t(about.title, lang), `${paras}<p class="madeby">${esc(t(about.madeBy, lang))}</p>`);
}

function contactBody(lang: Lang): string {
  const c = contact;
  const opts = c.form.topics.map((o) => `<option>${esc(t(o, lang))}</option>`).join("");
  return `<section class="section"><div class="wrap prose">
  <h1>${esc(t(c.title, lang))}</h1>
  <p>${esc(t(c.intro, lang))}</p>
  <div class="contact-methods">
    <a href="mailto:${site.supportEmail}"><b>${esc(t(c.emailLabel, lang))}:</b> ${esc(site.supportEmail)}</a>
    <a href="tel:${site.supportPhone}"><b>${esc(t(c.phoneLabel, lang))}:</b> ${esc(site.supportPhoneDisplay)}</a>
  </div>
  <form class="contact-form" data-contact-form novalidate>
    <label>${esc(t(c.form.name, lang))}<input name="name" required autocomplete="name"></label>
    <label>${esc(t(c.form.email, lang))}<input name="email" type="email" required autocomplete="email"></label>
    <label>${esc(t(c.form.topic, lang))}<select name="topic">${opts}</select></label>
    <label>${esc(t(c.form.message, lang))}<textarea name="message" rows="5" required></textarea></label>
    <label class="consent"><input type="checkbox" name="consent" required> <span>${esc(t(c.form.consent, lang))} <a href="${pagePath("privacy", lang)}">${esc(t(L.privacy, lang))}</a></span></label>
    <input type="text" name="company_website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn btn-primary" type="submit">${esc(t(c.form.submit, lang))}</button>
    <p class="form-msg" data-form-msg role="status" aria-live="polite"></p>
  </form>
</div></section>
<script>(function(){var fm=document.querySelector("[data-contact-form]");if(!fm)return;var msg=fm.querySelector("[data-form-msg]");var OK=${JSON.stringify(t(c.form.success, lang))},ERR=${JSON.stringify(t(c.form.error, lang))};
fm.addEventListener("submit",function(e){e.preventDefault();if(fm.company_website.value){return;}if(!fm.checkValidity()){msg.textContent=ERR;msg.className="form-msg err";return;}
var data={name:fm.name.value,email:fm.email.value,topic:fm.topic.value,message:fm.message.value,locale:${JSON.stringify(lang)}};
msg.textContent="…";msg.className="form-msg";
fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}).then(function(r){if(!r.ok)throw 0;msg.textContent=OK;msg.className="form-msg ok";fm.reset();}).catch(function(){msg.textContent=ERR;msg.className="form-msg err";});});})();</script>`;
}

function helpBody(lang: Lang): string {
  const qa = faq
    .map((i, n) => `<details class="qa glass" id="q${n}"><summary>${esc(t(i.q, lang))}</summary><p>${esc(t(i.a, lang))}</p></details>`)
    .join("\n");
  return `<section class="section"><div class="wrap prose faq">
  <h1>${esc(t(help.title, lang))}</h1>
  <p>${esc(t(help.intro, lang))}</p>
  ${qa}
  <p><a class="btn btn-ghost" href="${pagePath("contact", lang)}">${esc(t(L.contact, lang))}</a></p>
</div></section>`;
}

function connectBody(lang: Lang): string {
  const c = connectPage;
  const logoOf = (id: keyof typeof LOGOS) => { const l: { d: string; color?: string } = LOGOS[id]; return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="${l.color ?? "currentColor"}" style="vertical-align:-5px;margin-inline-end:10px"><path d="${l.d}"/></svg>`; };
  return `<section class="section"><div class="wrap prose">
  <h1>${esc(t(c.title, lang))}</h1>
  <p>${esc(t(c.intro, lang))}</p>
  <p><b>${esc(t(c.address, lang))}:</b> <code dir="ltr">${MCP_URL}</code></p>
  ${c.apps.map((a) => `<h2 id="${a.id}">${logoOf(a.id)}${a.name}</h2><ol>${a.steps.map((s) => `<li>${esc(t(s, lang))}</li>`).join("")}</ol>`).join("\n")}
  <h2>${esc(t(c.tryTitle, lang))}</h2><ul>${c.tries.map((s) => `<li>${esc(t(s, lang))}</li>`).join("")}</ul>
  ${c.sections.map((s) => `<h2>${esc(t(s.h, lang))}</h2><ul>${s.list.map((x) => `<li>${esc(t(x, lang))}</li>`).join("")}</ul>`).join("\n")}
  <p><a class="btn btn-primary" href="https://app.raqmio.com/app/conn-integrations">${lang === "ar" ? "افتح التكاملات" : "Open Integrations"}</a></p>
</div></section>`;
}

function legalBody(p: LegalPage, lang: Lang): string {
  const upd = t(p.updated, lang);
  const sections = p.sections
    .map((s) => {
      const body = (s.body || []).filter((b) => t(b, lang)).map((b) => `<p>${esc(t(b, lang))}</p>`).join("\n");
      const list = s.list ? `<ul>${s.list.map((li) => `<li>${esc(t(li, lang))}</li>`).join("")}</ul>` : "";
      if (!body && !list) return "";
      return `<h2>${esc(t(s.h, lang))}</h2>${body}${list}`;
    })
    .join("\n");
  return `<section class="section"><div class="wrap prose">
  <h1>${esc(t(p.title, lang))}</h1>
  ${upd ? `<p class="updated">${esc(upd)}</p>` : ""}
  ${sections}
</div></section>`;
}

// ── Entry ────────────────────────────────────────────────────────────────────
export function renderPage(page: PageKey, lang: Lang): string {
  let title = "", desc = "", body = "";
  switch (page) {
    case "home": title = t(v2.metaTitle, lang); desc = t(v2.metaDescription, lang); body = homeBody(lang); break;
    case "docs": title = t(docsMeta.title, lang); desc = t(docsMeta.desc, lang); body = docsV2(lang); break;
    case "connect": title = t(connectPage.metaTitle, lang); desc = t(connectPage.metaDescription, lang); body = connectBody(lang); break;
    case "about": title = t(about.metaTitle, lang); desc = t(about.metaDescription, lang); body = aboutBody(lang); break;
    case "contact": title = t(contact.metaTitle, lang); desc = t(contact.metaDescription, lang); body = contactBody(lang); break;
    case "help": title = t(help.metaTitle, lang); desc = t(help.metaDescription, lang); body = helpBody(lang); break;
    case "privacy": title = t(legalPages.privacy.metaTitle, lang); desc = t(legalPages.privacy.metaDescription, lang); body = legalBody(legalPages.privacy, lang); break;
    case "terms": title = t(legalPages.terms.metaTitle, lang); desc = t(legalPages.terms.metaDescription, lang); body = legalBody(legalPages.terms, lang); break;
    case "refunds": title = t(legalPages.refunds.metaTitle, lang); desc = t(legalPages.refunds.metaDescription, lang); body = legalBody(legalPages.refunds, lang); break;
    case "security": title = t(legalPages.security.metaTitle, lang); desc = t(legalPages.security.metaDescription, lang); body = legalBody(legalPages.security, lang); break;
    case "deleteAccount": title = t(legalPages.deleteAccount.metaTitle, lang); desc = t(legalPages.deleteAccount.metaDescription, lang); body = legalBody(legalPages.deleteAccount, lang); break;
  }
  return shell(page, lang, title, desc, body);
}

/** Bilingual 404. */
export function render404(): string {
  return `${head("home", "en", "404 — Page not found · Raqimo", "The page you are looking for was not found.")}
<body class="site" data-page="404">
<main id="main"><section class="section notfound"><div class="wrap">
  ${logo()}
  <h1>404</h1>
  <p>Page not found — الصفحة غير موجودة</p>
  <div class="hero-cta center">
    <a class="btn btn-primary" href="/en">Home</a>
    <a class="btn btn-ghost" href="/ar">الرئيسية</a>
    <a class="btn btn-ghost" href="/en/help">Help</a>
  </div>
</div></section></main>
</body></html>`;
}
