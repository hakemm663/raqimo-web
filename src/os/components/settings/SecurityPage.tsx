import React, { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Link2, Lock, LogOut, MonitorSmartphone, ShieldCheck, Unlink, Users } from "lucide-react";
import { useApp } from "../../../context/AppContext";
import { supabase } from "../../../lib/supabase";
import { PASSWORD_RULES } from "../../../lib/passwordPolicy";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { Badge, btnGhost, btnPrimary, card, Field, input, ROLE_LABEL, fmtDate, fmtTime } from "../../hr/ui";
import { canSee } from "../../../features/verticals/nav";
import { SECTION_BY_ID } from "../../../features/verticals/sections";

/**
 * Settings › Security & Access (F-08): only what Supabase Auth and the API
 * really support — change password, sign-in methods (email, Google), signing
 * out other devices, and who you are in this business. No 2FA or session
 * list is shown because the app does not enforce or expose them yet.
 */
export const SecurityPage: React.FC = () => {
  const { language, user, googleAuthEnabled, isGoogleLinked, linkGoogle, unlinkGoogle } = useApp();
  const { serverRole, serverModules, businessType, setActiveSection } = useWorkspace();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);

  const email = user?.email ?? "";
  const hasPassword = !!user?.identities?.some((i) => i.provider === "email");

  // ── Password ──────────────────────────────────────────────────────────────
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwDone, setPwDone] = useState(false);
  const rulesOk = PASSWORD_RULES.every((r) => r.test(next));

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwDone(false);
    if (hasPassword && !current) return setPwError(t("Enter your current password.", "أدخل كلمة المرور الحالية."));
    if (!rulesOk) return setPwError(t("The new password doesn't meet every rule below.", "كلمة المرور الجديدة لا تستوفي كل الشروط أدناه."));
    if (next !== repeat) return setPwError(t("The new passwords don't match.", "كلمتا المرور الجديدتان غير متطابقتين."));
    if (hasPassword && next === current) return setPwError(t("Choose a password different from the current one.", "اختر كلمة مرور مختلفة عن الحالية."));
    setPwBusy(true);
    // Prove it's really you before changing it (same account, so the app keeps its data).
    if (hasPassword) {
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error) {
        setPwBusy(false);
        return setPwError(t("Your current password isn't right.", "كلمة المرور الحالية غير صحيحة."));
      }
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setPwBusy(false);
    if (error) {
      const m = error.message.toLowerCase();
      return setPwError(
        m.includes("reauth") ? t("For your safety, sign out and sign in again, then change your password.", "لأمانك، سجّل الخروج ثم الدخول مجددًا، ثم غيّر كلمة المرور.")
        : m.includes("different") ? t("Choose a password different from the current one.", "اختر كلمة مرور مختلفة عن الحالية.")
        : t("Your password wasn't changed. Please try again.", "لم تتغير كلمة المرور. حاول مرة أخرى."),
      );
    }
    setCurrent(""); setNext(""); setRepeat("");
    setPwDone(true);
  };

  // ── Google ───────────────────────────────────────────────────────────────
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const toggleGoogle = async () => {
    setGoogleBusy(true);
    setGoogleError(null);
    const { error } = isGoogleLinked ? await unlinkGoogle() : await linkGoogle();
    if (error) setGoogleError((typeof error === "string" ? error : (error as { message?: string }).message) || t("Couldn't update Google sign-in.", "تعذّر تحديث الدخول عبر Google."));
    setGoogleBusy(false);
  };

  // ── Other devices ────────────────────────────────────────────────────────
  const [confirmOthers, setConfirmOthers] = useState(false);
  const [othersState, setOthersState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const signOutOthers = async () => {
    setConfirmOthers(false);
    setOthersState("busy");
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setOthersState(error ? "error" : "done");
  };

  // ── Access ───────────────────────────────────────────────────────────────
  const role = serverRole ? ROLE_LABEL[serverRole] : undefined;
  const rolesDef = SECTION_BY_ID.get("hr-roles");
  const canManageRoles = !!rolesDef && canSee(rolesDef, { role: serverRole, modules: serverModules, businessType });

  const h3 = "text-sm font-bold text-white flex items-center gap-2";
  return (
    <div className="space-y-6 pb-12 max-w-5xl">
      <PageHeader
        icon={<Lock className="w-5 h-5" />}
        breadcrumb={t("Settings", "الإعدادات")}
        title={t("Security & Access", "الأمان والصلاحيات")}
        subtitle={t("Your password, how you sign in, your other devices and your role in this business.", "كلمة مرورك وطرق دخولك وأجهزتك الأخرى ودورك في هذا النشاط.")}
      />

      {/* Password */}
      <section className={`${card} space-y-4`} aria-labelledby="sec-password">
        <h3 id="sec-password" className={h3}><KeyRound className="w-4 h-4 text-cyan-400" aria-hidden />{hasPassword ? t("Change password", "تغيير كلمة المرور") : t("Add a password", "إضافة كلمة مرور")}</h3>
        {!hasPassword && <p className="text-xs text-white/60">{t("You sign in with Google. Add a password to also sign in with your email.", "تدخل عبر Google. أضف كلمة مرور لتدخل ببريدك أيضًا.")}</p>}
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={changePassword} noValidate>
          {hasPassword && (
            <div className="sm:col-span-2">
              <Field label={t("Current password", "كلمة المرور الحالية")}>
                <input type="password" autoComplete="current-password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} />
              </Field>
            </div>
          )}
          <Field label={t("New password", "كلمة المرور الجديدة")}>
            <input type="password" autoComplete="new-password" className={input} value={next} onChange={(e) => setNext(e.target.value)} aria-describedby="sec-pw-rules" />
          </Field>
          <Field label={t("Repeat new password", "أعد كتابة كلمة المرور الجديدة")}>
            <input type="password" autoComplete="new-password" className={input} value={repeat} onChange={(e) => setRepeat(e.target.value)} />
          </Field>
          <ul id="sec-pw-rules" className="sm:col-span-2 grid grid-cols-1 gap-1 sm:grid-cols-2 text-[11px]">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(next);
              return (
                <li key={r.id} className={`flex items-center gap-1.5 ${ok ? "text-emerald-400" : "text-white/55"}`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${ok ? "" : "opacity-40"}`} aria-hidden />
                  <span>{isAr ? r.labelAr : r.label}</span>
                  <span className="sr-only">{ok ? t("(done)", "(مستوفى)") : t("(missing)", "(غير مستوفى)")}</span>
                </li>
              );
            })}
          </ul>
          {pwError && <p role="alert" className="sm:col-span-2 flex items-center gap-2 text-xs text-rose-400"><AlertCircle className="w-4 h-4 shrink-0" aria-hidden />{pwError}</p>}
          {pwDone && <p role="status" className="sm:col-span-2 flex items-center gap-2 text-xs text-emerald-400"><CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden />{t("Password changed. Use it next time you sign in.", "تم تغيير كلمة المرور. استخدمها في المرة القادمة.")}</p>}
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimary} disabled={pwBusy}>
              <KeyRound className="w-3.5 h-3.5" aria-hidden />{pwBusy ? t("Saving…", "جارٍ الحفظ…") : hasPassword ? t("Change password", "تغيير كلمة المرور") : t("Add password", "إضافة كلمة المرور")}
            </button>
          </div>
        </form>
      </section>

      {/* Sign-in methods */}
      <section className={`${card} space-y-3`} aria-labelledby="sec-methods">
        <h3 id="sec-methods" className={h3}><ShieldCheck className="w-4 h-4 text-cyan-400" aria-hidden />{t("Sign-in methods", "طرق تسجيل الدخول")}</h3>
        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/5 border border-white/10">
          <div className="min-w-0">
            <p className="text-xs font-bold text-white">{t("Email & password", "البريد وكلمة المرور")}</p>
            <p className="text-[11px] text-white/60 truncate"><bdi dir="ltr">{email}</bdi></p>
          </div>
          {hasPassword ? <Badge tone="green">{t("On", "مفعّل")}</Badge> : <Badge tone="grey">{t("No password yet", "بدون كلمة مرور")}</Badge>}
        </div>
        {googleAuthEnabled && (
          <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/google_icon.png" alt="" className="w-6 h-6 shrink-0" draggable={false} />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">Google</p>
                <p className="text-[11px] text-white/60">{isGoogleLinked ? t("Connected — you can sign in with Google", "مربوط — يمكنك الدخول عبر Google") : t("Not connected", "غير مربوط")}</p>
              </div>
            </div>
            <button type="button" onClick={toggleGoogle} disabled={googleBusy || (isGoogleLinked && !hasPassword)} className={isGoogleLinked ? btnGhost : btnPrimary}
              title={isGoogleLinked && !hasPassword ? t("Add a password first, or you couldn't sign in.", "أضف كلمة مرور أولًا وإلا لن تتمكن من الدخول.") : undefined}>
              {isGoogleLinked ? <Unlink className="w-3.5 h-3.5" aria-hidden /> : <Link2 className="w-3.5 h-3.5" aria-hidden />}
              {isGoogleLinked ? t("Unlink", "إلغاء الربط") : t("Connect Google", "ربط Google")}
            </button>
          </div>
        )}
        {googleError && <p role="alert" className="flex items-center gap-2 text-xs text-rose-400"><AlertCircle className="w-4 h-4 shrink-0" aria-hidden />{googleError}</p>}
      </section>

      {/* Devices */}
      <section className={`${card} space-y-3`} aria-labelledby="sec-devices">
        <h3 id="sec-devices" className={h3}><MonitorSmartphone className="w-4 h-4 text-cyan-400" aria-hidden />{t("Your devices", "أجهزتك")}</h3>
        {user?.last_sign_in_at && (
          <p className="text-xs text-white/60">{t("Last sign-in on this account:", "آخر تسجيل دخول لهذا الحساب:")} <bdi>{fmtDate(user.last_sign_in_at, isAr)} {fmtTime(user.last_sign_in_at, isAr)}</bdi></p>
        )}
        <p className="text-xs text-white/60">{t("Lost a phone or used a shared computer? Sign out everywhere except here. The Raqimo app and other browsers will ask to sign in again.", "فقدت هاتفًا أو استخدمت جهازًا مشتركًا؟ سجّل الخروج من كل مكان عدا هنا. سيطلب تطبيق رقيمو والمتصفحات الأخرى تسجيل الدخول مجددًا.")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setConfirmOthers(true)} disabled={othersState === "busy"} className={btnGhost}>
            <LogOut className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden />{othersState === "busy" ? t("Signing out…", "جارٍ تسجيل الخروج…") : t("Sign out of other devices", "تسجيل الخروج من الأجهزة الأخرى")}
          </button>
          {othersState === "done" && <span role="status" className="text-xs text-emerald-400">{t("Done — only this device is signed in now.", "تم — هذا الجهاز وحده مسجّل الآن.")}</span>}
          {othersState === "error" && <span role="alert" className="text-xs text-rose-400">{t("That didn't work. Please try again.", "لم ينجح ذلك. حاول مرة أخرى.")}</span>}
        </div>
      </section>

      {/* Access */}
      <section className={`${card} space-y-3`} aria-labelledby="sec-access">
        <h3 id="sec-access" className={h3}><Users className="w-4 h-4 text-cyan-400" aria-hidden />{t("Your access", "صلاحياتك")}</h3>
        <p className="text-xs text-white/60">
          {t("Your role in this business:", "دورك في هذا النشاط:")} <span className="font-bold text-white">{role ? (isAr ? role.ar : role.en) : "…"}</span>
        </p>
        {canManageRoles ? (
          <button type="button" onClick={() => setActiveSection("hr-roles")} className={btnGhost}>
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden />{t("Manage team roles & permissions", "إدارة أدوار الفريق وصلاحياته")}
          </button>
        ) : (
          <p className="text-[11px] text-white/50">{t("The business owner or an admin decides what each role can open.", "يحدد مالك النشاط أو المسؤول ما يمكن لكل دور فتحه.")}</p>
        )}
      </section>

      <ConfirmDialog
        isOpen={confirmOthers}
        title={t("Sign out of other devices?", "تسجيل الخروج من الأجهزة الأخرى؟")}
        message={t("You stay signed in here. Everywhere else will need your password again.", "ستبقى مسجّلًا هنا. ستحتاج الأجهزة الأخرى كلمة المرور مجددًا.")}
        confirmLabel={t("Sign out others", "تسجيل خروج الآخرين")}
        cancelLabel={t("Cancel", "إلغاء")}
        onConfirm={() => void signOutOthers()}
        onCancel={() => setConfirmOthers(false)}
      />
    </div>
  );
};
