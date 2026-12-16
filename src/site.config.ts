/**
 * Raqimo — single source of truth for public site facts.
 *
 * RULE (see the project brief): every sentence on the public site must be TRUE
 * of the product today. Any field left as an empty string here means the element
 * that depends on it is NOT rendered — no placeholders, no "TBD", no guesses.
 * Read from this config; never hard-code these values in a page.
 *
 * Values were verified from code/infra on 2026-09-22 and from the owner's
 * Gate-1 answers. See docs/landing/FEATURE_TRUTH_TABLE.md and OPEN_QUESTIONS.md.
 */

export interface SiteConfig {
  brandName: string;
  brandNameAr: string;
  taglineEn: string;
  taglineAr: string;
  domain: string;

  supportEmail: string;
  supportPhone: string; // E.164, used for tel: links
  supportPhoneDisplay: string; // human-formatted
  phoneIsWhatsApp: boolean;
  supportResponseTimeEn: string; // only a promise the owner can keep
  supportResponseTimeAr: string;
  securityContactEmail: string; // responsible disclosure

  // Legal identity — used on Privacy/Terms only. Empty → line omitted.
  legalEntityName: string;
  legalEntityNameAr: string;
  registeredAddress: string;
  registeredAddressAr: string;
  commercialRegistryNo: string;
  foundedYear: string;
  founderName: string;
  governingLaw: string;
  governingLawAr: string;

  // Infra — only verifiable values.
  dataHostingRegion: string;
  dataHostingRegionAr: string;

  // Store links — badges shown only if set.
  playStoreUrl: string;
  appStoreUrl: string;

  // Pricing (authoritative: raqimo-backend billing.service.ts). EGP / month.
  pricing: {
    published: boolean;
    currency: string;
    trialDays: number; // every new business starts on a full-feature trial
    starterMonthly: number;
    starterInvoiceLimit: number;
    proMonthly: number;
    businessMonthly: number;
    billingLive: boolean; // is online checkout live to users yet?
  };

  policyEffectiveDate: string; // set on the day policies go live (YYYY-MM-DD)
}

export const site: SiteConfig = {
  brandName: "Raqimo",
  brandNameAr: "رقيمو",
  taglineEn: "Your Business, Clearly.",
  taglineAr: "أعمالك، بوضوح.",
  domain: "https://raqmio.com",

  supportEmail: "raqimosupport@gmail.com",
  supportPhone: "+201024353182",
  supportPhoneDisplay: "+20 102 435 3182",
  phoneIsWhatsApp: false,
  // Assumption (owner said "senior option") — safe, keepable. Change if needed.
  supportResponseTimeEn: "within 2 business days",
  supportResponseTimeAr: "خلال يومَي عمل",
  securityContactEmail: "security@raqmio.com",

  legalEntityName: "Raqimo",
  legalEntityNameAr: "رقيمو",
  registeredAddress: "Building 236 W, El-Daght El-Aali, Haram, Giza Governorate 3510410, Egypt",
  registeredAddressAr: "عمارة 236 و، 236 و، الضغط العالي، الهرم، محافظة الجيزة 3510410",
  commercialRegistryNo: "", // not provided → omitted
  foundedYear: "", // omitted (avoid implying a track record)
  founderName: "", // owner: do not show personal identity
  governingLaw: "the Arab Republic of Egypt",
  governingLawAr: "جمهورية مصر العربية",

  dataHostingRegion: "European Union (Ireland · eu-west-1)",
  dataHostingRegionAr: "الاتحاد الأوروبي (أيرلندا · eu-west-1)",

  playStoreUrl: "", // omitted until provided
  appStoreUrl: "", // omitted until provided

  pricing: {
    published: true,
    currency: "EGP",
    // Mirrors PLANS in raqimo-backend billing.service.ts — change both together.
    trialDays: 7,
    starterMonthly: 799,
    starterInvoiceLimit: 50,
    proMonthly: 1199,
    businessMonthly: 2999,
    billingLive: true, // card checkout (Paymob) from Settings → Plan
  },

  policyEffectiveDate: "", // set in Phase 5 when the pages go live
};

/** True when a config value is present (non-empty). Use to gate rendering. */
export function has(value: string | undefined | null): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export default site;
