import React, { useState } from "react";
import { Lock, LogOut } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useApp } from "../../context/AppContext";
import { authMessage } from "../../lib/authMessages";
import { isPasswordValid } from "../../lib/passwordPolicy";
import { PasswordChecklist } from "./PasswordChecklist";

/**
 * Shown after an employee signs in with the temporary password their employer's
 * welcome e-mail contained: they must choose their own password before using Raqimo.
 */
export const FirstPasswordScreen: React.FC = () => {
  const { language, signOut } = useApp();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordValid(pw)) return setErr(t("The password must meet every rule below.", "يجب أن تحقق كلمة المرور كل الشروط أدناه."));
    if (pw !== pw2) return setErr(t("The passwords don't match.", "كلمتا المرور غير متطابقتين."));
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.updateUser({ password: pw, data: { must_change_password: false } });
    setBusy(false);
    if (error) return setErr(authMessage(error, isAr, ["Could not save your password. Please try again.", "تعذّر حفظ كلمة المرور. حاول مرة أخرى."]));
    await supabase.auth.refreshSession();
    window.location.reload();
  };

  const field = "w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-cyan-500/60";
  return (
    <div dir={isAr ? "rtl" : "ltr"} className="min-h-screen rq-canvas rq-auth flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm p-7 rounded-3xl rq-panel border border-white/10 space-y-4">
        <div className="text-center space-y-2">
          <img src="/raqimo-logo-192.webp" alt="Raqimo" className="w-12 h-12 rounded-xl mx-auto" />
          <h1 className="text-lg font-black text-white">{t("Choose your password", "اختر كلمة مرورك")}</h1>
          <p className="text-xs text-white/60">{t("You signed in with a temporary password. Set your own to continue.", "سجّلت الدخول بكلمة مرور مؤقتة. عيّن كلمة مرورك للمتابعة.")}</p>
        </div>
        <input type="password" autoComplete="new-password" autoFocus aria-label={t("New password", "كلمة المرور الجديدة")} className={field} placeholder={t("New password", "كلمة المرور الجديدة")} value={pw} onChange={(e) => setPw(e.target.value)} />
        <PasswordChecklist password={pw} isAr={isAr} />
        <input type="password" autoComplete="new-password" aria-label={t("Repeat password", "أعد كتابة كلمة المرور")} className={field} placeholder={t("Repeat password", "أعد كتابة كلمة المرور")} value={pw2} onChange={(e) => setPw2(e.target.value)} />
        {err && <p role="alert" className="text-sm text-rose-400">{err}</p>}
        <button type="submit" disabled={busy} className="w-full py-3 rounded-2xl bg-brand-gradient text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
          <Lock className="w-4 h-4" />{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save and continue", "حفظ ومتابعة")}
        </button>
        <button type="button" onClick={() => void signOut()} className="w-full text-xs text-white/50 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer">
          <LogOut className="w-3.5 h-3.5" />{t("Sign out", "تسجيل الخروج")}
        </button>
      </form>
    </div>
  );
};
