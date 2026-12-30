import React from "react";
import { Building2, Compass, LogOut, Mail, RefreshCw } from "lucide-react";
import { site } from "../../../site.config";
import { btnGhost, btnPrimary } from "../../hr/ui";

/** An address inside the app that leads nowhere: say so, instead of quietly opening Home. */
export const PageNotFound: React.FC<{ isAr: boolean; onHome: () => void }> = ({ isAr, onHome }) => (
  <section className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl rq-panel border border-white/5 p-8 text-center" role="status">
    <Compass className="size-8 text-cyan-400" aria-hidden="true" />
    <h1 className="text-lg font-black text-white">{isAr ? "الصفحة غير موجودة" : "Page not found"}</h1>
    <p className="text-sm text-white/70">{isAr ? "هذا الرابط لا يفتح أي صفحة في رقيمو. بياناتك كما هي." : "This address does not open any page in Raqimo. Your data is safe."}</p>
    <button type="button" className={`${btnPrimary} min-h-11`} onClick={onHome}>{isAr ? "الذهاب للرئيسية" : "Go to Home"}</button>
  </section>
);

/** Signed in, but there is no business to open. One screen with the reason and a way out, never endless loading. */
export const BusinessSetupProblem: React.FC<{ reason: string; busy: boolean; isAr: boolean; onRetry: () => void; onSignOut: () => void }> = ({ reason, busy, isAr, onRetry, onSignOut }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const guest = reason === "not_a_member";
  return (
    <main className="rq-app grid min-h-screen place-items-center p-4">
      <section className="w-full max-w-md space-y-4 rounded-3xl rq-panel border border-white/10 p-7 text-center" role="alert" aria-busy={busy}>
        <Building2 className="mx-auto size-8 text-amber-400" aria-hidden="true" />
        <h1 className="text-lg font-black text-white">{guest ? t("You are not in a business yet", "لم تنضم إلى نشاط بعد") : t("We could not set up your business", "تعذّر تجهيز نشاطك")}</h1>
        <p className="text-sm leading-6 text-white/70">{guest
          ? t("Ask the owner to add you to the team again, then try again.", "اطلب من المالك إضافتك للفريق مرة أخرى، ثم أعد المحاولة.")
          : t("Your account is fine. Try again, and write to us if it happens again.", "حسابك سليم. أعد المحاولة، وراسلنا إن تكرر الأمر.")}</p>
        {!guest && <p className="break-words rounded-2xl rq-inset border border-white/5 p-3 text-xs text-white/70"><b className="text-white">{t("Reason", "السبب")}: </b><bdi>{reason === "unreachable" ? t("Raqimo did not answer.", "لم يرد رقيمو.") : reason}</bdi></p>}
        <button type="button" className={`${btnPrimary} min-h-11 w-full`} disabled={busy} onClick={onRetry}><RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />{busy ? t("Trying…", "جارٍ المحاولة…") : t("Try again", "أعد المحاولة")}</button>
        <div className="flex flex-wrap justify-center gap-2">
          <a className={`${btnGhost} min-h-11`} href={`mailto:${site.supportEmail}`}><Mail className="size-4" aria-hidden="true" />{t("Write to support", "راسل الدعم")}</a>
          <button type="button" className={`${btnGhost} min-h-11`} onClick={onSignOut}><LogOut className="size-4" aria-hidden="true" />{t("Sign out", "تسجيل الخروج")}</button>
        </div>
      </section>
    </main>
  );
};
