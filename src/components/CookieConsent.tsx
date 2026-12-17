import React, { useEffect, useState } from "react";
import { Cookie } from "lucide-react";
import { useApp } from "../context/AppContext";
import { CONSENT_COPY as C, Consent, readConsent, saveConsent } from "../lib/consent";

/** Current consent, live: re-renders when the banner (here or on the site) saves a choice. */
export function useConsent(): Consent | null {
  const [c, setC] = useState<Consent | null>(() => readConsent());
  useEffect(() => {
    const on = (e: Event) => setC((e as CustomEvent<Consent>).detail);
    window.addEventListener("raqimo:consent", on);
    return () => window.removeEventListener("raqimo:consent", on);
  }, []);
  return c;
}

/** First-visit cookie & storage notice. Shown until the visitor chooses; the choice is remembered. */
export const CookieConsent: React.FC = () => {
  const { language } = useApp();
  const consent = useConsent();
  const [open, setOpen] = useState(false);
  if (consent) return null;
  const isAr = language === "ar";
  const t = (b: { en: string; ar: string }) => (isAr ? b.ar : b.en);
  const privacyHref = isAr ? "/ar/privacy" : "/en/privacy";

  return (
    <div role="dialog" aria-modal="false" aria-labelledby="rq-consent-title" dir={isAr ? "rtl" : "ltr"}
      className="fixed z-[200] bottom-4 inset-x-4 sm:inset-x-auto sm:end-4 sm:max-w-md p-5 rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl space-y-3">
      <h2 id="rq-consent-title" className="text-sm font-black text-white flex items-center gap-2"><Cookie className="w-4 h-4 text-cyan-400" />{t(C.title)}</h2>
      <p className="text-xs text-white/70 leading-relaxed">{t(C.body)}</p>
      {open && (
        <ul className="space-y-2">
          {C.groups.map((g) => (
            <li key={g.id} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{t(g.name)}</span>
                <span className={`text-[10px] font-bold ${g.id === "analytics" ? "text-amber-400" : "text-emerald-400"}`}>{g.id === "analytics" ? t(C.optional) : t(C.always)}</span>
              </div>
              <p className="text-[11px] text-white/60 mt-1">{t(g.what)}</p>
            </li>
          ))}
          <li className="text-[11px] text-white/55">{t(C.thirdParty)} <a className="text-cyan-400 underline" href={privacyHref}>{t(C.privacy)}</a></li>
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => saveConsent(true)} className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold cursor-pointer">{t(C.accept)}</button>
        <button onClick={() => saveConsent(false)} className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs font-bold cursor-pointer">{t(C.reject)}</button>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="px-3 py-2 text-xs font-bold text-cyan-400 cursor-pointer">{t(C.details)}</button>
      </div>
    </div>
  );
};
