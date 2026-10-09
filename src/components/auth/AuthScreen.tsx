import React, { useState } from "react";
import {
  Mail,
  Lock,
  Building2,
  User,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { navigate } from "../../lib/navigation";
import { isPasswordValid } from "../../lib/passwordPolicy";
import { RaqimoLogo } from "../RaqimoLogo";
import { PasswordChecklist } from "./PasswordChecklist";
import { GoogleButton } from "./GoogleButton";

type Mode = "signin" | "signup";
type ResetStep = "email" | "otp" | "reset";

const inputCls =
  "w-full h-12 pl-11 pr-4 rtl:pr-11 rtl:pl-4 rounded-2xl bg-surface-2 border border-line text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/15 transition-[border-color,box-shadow] duration-200";
const iconCls =
  "w-[18px] h-[18px] text-white/55 absolute left-4 top-1/2 -translate-y-1/2 rtl:left-auto rtl:right-4 pointer-events-none";
const labelCls =
  "block text-xs font-semibold text-white/70 mb-1.5";

export const AuthScreen: React.FC<{ initialMode?: Mode }> = ({ initialMode = "signin" }) => {
  const {
    language,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordResetOtp,
    verifyRecoveryOtp,
    updatePassword,
    isSupabaseOnline,
    googleAuthEnabled,
    setShowLandingPage,
  } = useApp();
  const isAr = language === "ar";

  // Arriving from a recovery email LINK (?recovery=1) drops the user straight on
  // the "set new password" step — the recovery session is already active.
  const isRecoveryLink =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("recovery") === "1";

  const [mode, setMode] = useState<Mode>(initialMode);
  const [forgot, setForgot] = useState(isRecoveryLink);
  const [resetStep, setResetStep] = useState<ResetStep>(isRecoveryLink ? "reset" : "email");

  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otp, setOtp] = useState("");
  const [showPw, setShowPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const reset = () => {
    setError(null);
    setInfo(null);
  };

  const errMsg = (e: any, fallback: string) =>
    (typeof e === "string" ? e : e?.message) || fallback;

  // ── Sign in ────────────────────────────────────────────────────────────────
  // A client-side cooldown after repeated failures. The real protection is
  // Supabase Auth's server-side rate limits + CAPTCHA (see docs/SECURITY.md);
  // this just stops the form from being hammered and tells the user why.
  const COOLDOWN_KEY = "raqimo.signin.failures";
  const readFailures = (): { n: number; until: number } => {
    try { return JSON.parse(localStorage.getItem(COOLDOWN_KEY) || "") || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; }
  };
  const writeFailures = (v: { n: number; until: number }) => {
    try { localStorage.setItem(COOLDOWN_KEY, JSON.stringify(v)); } catch { /* storage unavailable */ }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    const f = readFailures();
    const wait = Math.ceil((f.until - Date.now()) / 1000);
    if (wait > 0) {
      setError(isAr ? `محاولات كثيرة. حاول مرة أخرى بعد ${wait} ثانية.` : `Too many attempts. Try again in ${wait} seconds.`);
      return;
    }
    setLoading(true);
    try {
      const { error } = await signInWithEmail(email, password);
      if (error) {
        const n = f.n + 1;
        // 5 free tries, then 30s, 60s, 120s … capped at 15 minutes.
        const until = n >= 5 ? Date.now() + Math.min(30_000 * 2 ** (n - 5), 900_000) : 0;
        writeFailures({ n, until });
        setError(errMsg(error, isAr ? "بيانات الدخول غير صحيحة." : "Invalid email or password."));
      } else {
        writeFailures({ n: 0, until: 0 });
        navigate("/app");
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Sign up ────────────────────────────────────────────────────────────────
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!isPasswordValid(password)) {
      setError(isAr ? "كلمة المرور لا تحقق الشروط المطلوبة." : "Password doesn't meet the requirements below.");
      return;
    }
    if (password !== confirm) {
      setError(isAr ? "كلمتا المرور غير متطابقتين." : "Passwords don't match.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await signUpWithEmail(email, password, businessName, ownerName);
      if (error) {
        setError(errMsg(error, isAr ? "تعذّر إنشاء الحساب." : "Couldn't create your account."));
      } else {
        // If email confirmation is enabled, no session is returned — the context
        // won't have signed us in. Tell the user to check their inbox. Otherwise
        // the auth listener routes to the dashboard.
        setInfo(
          isAr
            ? "تحقّق من بريدك الإلكتروني لتأكيد الحساب إن لزم — وإلا فأنت الآن مسجّل الدخول."
            : "If email confirmation is required, check your inbox to confirm. Otherwise you're signed in."
        );
        navigate("/app");
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Forgot password (email OTP) ──────────────────────────────────────────────
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    setLoading(true);
    try {
      const { error } = await sendPasswordResetOtp(email);
      if (error) {
        // Email delivery can fail server-side (e.g. SMTP not configured). Show a
        // calm, actionable message instead of a raw 500 — and keep it graceful
        // so a transient hiccup never looks like the app is broken.
        const raw = (typeof error === "string" ? error : error?.message) || "";
        const rate = /rate limit/i.test(raw);
        setError(
          rate
            ? isAr ? "لقد طلبت الرمز كثيرًا. انتظر قليلًا ثم حاول مجددًا." : "Too many requests — please wait a moment and try again."
            : isAr ? "تعذّر إرسال بريد الاستعادة الآن. حاول لاحقًا أو تواصل مع الدعم." : "We couldn't send the reset email right now. Please try again shortly or contact support."
        );
      } else {
        setInfo(
          isAr
            ? `أرسلنا بريدًا إلى ${email}. اضغط الرابط داخله أو أدخل الرمز أدناه.`
            : `We emailed ${email}. Click the link in it, or enter the code below.`
        );
        setResetStep("otp");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    setLoading(true);
    try {
      const { error } = await verifyRecoveryOtp(email, otp);
      if (error) setError(errMsg(error, isAr ? "الرمز غير صحيح أو منتهي." : "That code is invalid or expired."));
      else setResetStep("reset");
    } finally {
      setLoading(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!isPasswordValid(password)) {
      setError(isAr ? "كلمة المرور لا تحقق الشروط المطلوبة." : "Password doesn't meet the requirements below.");
      return;
    }
    if (password !== confirm) {
      setError(isAr ? "كلمتا المرور غير متطابقتين." : "Passwords don't match.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await updatePassword(password);
      if (error) setError(errMsg(error, isAr ? "تعذّر تحديث كلمة المرور." : "Couldn't update your password."));
      else navigate("/app");
    } finally {
      setLoading(false);
    }
  };

  const openForgot = () => {
    reset();
    setForgot(true);
    setResetStep("email");
    setPassword("");
    setConfirm("");
    setOtp("");
  };

  const backToSignIn = () => {
    reset();
    setForgot(false);
    setMode("signin");
    setPassword("");
    setConfirm("");
  };

  const google = () => {
    reset();
    signInWithGoogle();
  };

  const spinner = <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />;

  return (
    <div className="min-h-screen canvas-glow text-white flex font-sans antialiased">
      {/* Brand panel (desktop) */}
      <aside className="hidden lg:flex flex-col justify-between w-[44%] max-w-[640px] p-12 border-e border-line bg-surface-sunken relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-40 -start-40 w-[36rem] h-[36rem] rounded-full opacity-60 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(38,128,235,0.28), transparent 65%)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-48 -end-32 w-[30rem] h-[30rem] rounded-full opacity-50 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(16,185,129,0.22), transparent 65%)" }}
        />

        <div className="relative flex items-center gap-3">
          <RaqimoLogo className="w-12 h-12" />
          <span className="text-2xl font-extrabold tracking-wide text-brand-gradient">
            {isAr ? "رقيمو" : "RAQIMO"}
          </span>
        </div>

        <div className="relative space-y-6 max-w-md">
          <p className="text-sm font-semibold text-white/60">
            {isAr ? "عملك، بوضوح." : "Your Business, Clearly."}
          </p>
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-[1.1] text-balance">
            {isAr ? "فواتيرك وحساباتك في مكان واحد." : "Invoicing & finances, all in one place."}
          </h1>
          <p className="text-white/65 text-base leading-relaxed text-pretty">
            {isAr
              ? "أنشئ الفواتير، اعرف من يدين لك، وتابع مصروفاتك وأرباحك — بالعربية والإنجليزية."
              : "Create invoices, see who owes you, and track your spending and profit — in Arabic and English."}
          </p>
          <ul className="space-y-3 pt-2">
            {(isAr
              ? ["أنشئ الفواتير وشاركها", "تابع من يدين لك", "اعرف مصروفاتك وأرباحك"]
              : ["Create and share invoices", "See who owes you", "Track spending and profit"]
            ).map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-white/80">
                <span className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-white/55 text-xs">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          {isAr ? "تسجيل دخول آمن" : "Secure sign-in"}
          <span className="text-white/30" aria-hidden="true">·</span>
          <span dir="ltr">app.raqmio.com</span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          {/* Mobile brand */}
          <div className="flex lg:hidden flex-col items-center gap-3 mb-10 text-center">
            <div className="flex items-center gap-3">
              <RaqimoLogo className="w-12 h-12" />
              <span className="text-2xl font-extrabold tracking-wide text-brand-gradient">
                {isAr ? "رقيمو" : "RAQIMO"}
              </span>
            </div>
            <p className="text-sm text-white/60">{isAr ? "عملك، بوضوح." : "Your Business, Clearly."}</p>
          </div>

          {!isSupabaseOnline && (
            <div role="status" className="mb-5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              {isAr
                ? "تسجيل الدخول غير متاح الآن. حاول مرة أخرى بعد قليل."
                : "Sign-in is unavailable right now. Please try again shortly."}
            </div>
          )}

          {/* Header */}
          <div className="mb-7">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              {forgot
                ? isAr ? "استعادة كلمة المرور" : "Reset your password"
                : mode === "signin"
                ? isAr ? "مرحبًا بعودتك" : "Welcome back"
                : isAr ? "إنشاء حساب" : "Create your account"}
            </h2>
            <p className="text-white/65 text-sm mt-2">
              {forgot
                ? resetStep === "email"
                  ? isAr ? "أدخل بريدك وسنرسل لك رمزًا." : "Enter your email and we'll send you a code."
                  : resetStep === "otp"
                  ? isAr ? "أدخل رمز التحقق المُرسَل إلى بريدك." : "Enter the verification code we emailed you."
                  : isAr ? "اختر كلمة مرور جديدة." : "Choose a new password."
                : mode === "signin"
                ? isAr ? "سجّل الدخول لمتابعة أعمالك." : "Sign in to keep track of your business."
                : isAr ? "ابدأ في دقائق — لا حاجة لبطاقة." : "Get started in minutes — no card required."}
            </p>
          </div>

          {error && (
            <div role="alert" className="mb-5 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          {info && !error && (
            <div role="status" className="mb-5 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{info}</span>
            </div>
          )}

          {/* ── Forgot-password flow ── */}
          {forgot ? (
            <>
              {resetStep === "email" && (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div>
                    <label className={labelCls}>{isAr ? "البريد الإلكتروني" : "Email"}</label>
                    <div className="relative">
                      <Mail className={iconCls} />
                      <input type="email" required autoFocus placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
                    </div>
                  </div>
                  <PrimaryButton loading={loading} label={isAr ? "إرسال الرمز" : "Send code"} isAr={isAr} spinner={spinner} />
                </form>
              )}

              {resetStep === "otp" && (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div>
                    <label className={labelCls}>{isAr ? "رمز التحقق" : "Verification code"}</label>
                    <div className="relative">
                      <KeyRound className={iconCls} />
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        autoFocus
                        placeholder="12345678"
                        maxLength={8}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\s/g, ""))}
                        className={`${inputCls} tracking-[0.4em] font-mono`}
                      />
                    </div>
                  </div>
                  <PrimaryButton loading={loading} label={isAr ? "تحقّق" : "Verify code"} isAr={isAr} spinner={spinner} />
                  <button type="button" onClick={handleSendOtp} className="w-full py-2 text-center text-sm text-white/65 hover:text-white transition-colors">
                    {isAr ? "لم يصلك الرمز؟ إعادة الإرسال" : "Didn't get it? Resend code"}
                  </button>
                </form>
              )}

              {resetStep === "reset" && (
                <form onSubmit={handleSetNewPassword} className="space-y-3.5">
                  <PasswordField label={isAr ? "كلمة المرور الجديدة" : "New password"} value={password} onChange={setPassword} showPw={showPw} setShowPw={setShowPw} isAr={isAr} />
                  <PasswordChecklist password={password} isAr={isAr} />
                  <PasswordField label={isAr ? "تأكيد كلمة المرور" : "Confirm password"} value={confirm} onChange={setConfirm} showPw={showPw} setShowPw={setShowPw} isAr={isAr} noToggle />
                  <PrimaryButton loading={loading} label={isAr ? "تحديث كلمة المرور" : "Update password"} isAr={isAr} spinner={spinner} />
                </form>
              )}

              <button onClick={backToSignIn} className="mt-6 w-full py-2 flex items-center justify-center gap-1.5 text-sm text-white/65 hover:text-white transition-colors">
                <ArrowLeft className={`w-3.5 h-3.5 ${isAr ? "rotate-180" : ""}`} />
                {isAr ? "العودة لتسجيل الدخول" : "Back to sign in"}
              </button>
            </>
          ) : (
            /* ── Sign in / Sign up ── */
            <>
              <form onSubmit={mode === "signin" ? handleSignIn : handleSignUp} className="space-y-4">
                {mode === "signup" && (
                  <>
                    <div>
                      <label className={labelCls}>{isAr ? "اسم النشاط / العلامة التجارية" : "Business / Brand name"}</label>
                      <div className="relative">
                        <Building2 className={iconCls} />
                        <input type="text" required placeholder={isAr ? "مثال: وكالة الإبداع" : "e.g. Acme Studio"} value={businessName} onChange={(e) => setBusinessName(e.target.value)} className={inputCls} />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>{isAr ? "اسمك" : "Your name"}</label>
                      <div className="relative">
                        <User className={iconCls} />
                        <input type="text" required placeholder={isAr ? "مثال: كريم فؤاد" : "e.g. Karim Fouad"} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputCls} />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className={labelCls}>{isAr ? "البريد الإلكتروني" : "Email"}</label>
                  <div className="relative">
                    <Mail className={iconCls} />
                    <input type="email" required placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className={labelCls}>{isAr ? "كلمة المرور" : "Password"}</label>
                    {mode === "signin" && (
                      <button type="button" onClick={openForgot} className="text-xs font-semibold text-brand-blue hover:text-brand-teal transition-colors mb-1.5">
                        {isAr ? "نسيت كلمة المرور؟" : "Forgot password?"}
                      </button>
                    )}
                  </div>
                  <PasswordField value={password} onChange={setPassword} showPw={showPw} setShowPw={setShowPw} isAr={isAr} bare />
                </div>

                {mode === "signup" && (
                  <>
                    <PasswordChecklist password={password} isAr={isAr} />
                    <div>
                      <label className={labelCls}>{isAr ? "تأكيد كلمة المرور" : "Confirm password"}</label>
                      <PasswordField value={confirm} onChange={setConfirm} showPw={showPw} setShowPw={setShowPw} isAr={isAr} bare noToggle />
                    </div>
                  </>
                )}

                <PrimaryButton
                  loading={loading}
                  label={mode === "signin" ? (isAr ? "تسجيل الدخول" : "Sign in") : isAr ? "إنشاء الحساب" : "Create account"}
                  isAr={isAr}
                  spinner={spinner}
                />
              </form>

              {googleAuthEnabled && (
                <>
                  <div className="flex items-center gap-4 my-6">
                    <div className="h-px flex-1 bg-line" />
                    <span className="text-xs text-white/55">{isAr ? "أو" : "or"}</span>
                    <div className="h-px flex-1 bg-line" />
                  </div>
                  <GoogleButton onClick={google} disabled={loading || !isSupabaseOnline} label={isAr ? "المتابعة عبر Google" : "Continue with Google"} />
                </>
              )}

              <div className="mt-7 text-center text-sm">
                <span className="text-white/60">
                  {mode === "signin"
                    ? isAr ? "ليس لديك حساب؟" : "Don't have an account?"
                    : isAr ? "لديك حساب بالفعل؟" : "Already have an account?"}
                </span>{" "}
                <button
                  onClick={() => {
                    reset();
                    setMode(mode === "signin" ? "signup" : "signin");
                  }}
                  className="ms-1 text-brand-blue hover:text-brand-teal font-semibold transition-colors"
                >
                  {mode === "signin" ? (isAr ? "إنشاء حساب" : "Sign up") : isAr ? "تسجيل الدخول" : "Sign in"}
                </button>
              </div>
            </>
          )}

          <div className="mt-8 pt-6 border-t border-line flex items-center justify-center text-xs">
            <button
              onClick={() => { setShowLandingPage(true); navigate("/"); }}
              className="py-1 text-white/60 hover:text-white transition-colors flex items-center gap-1.5"
            >
              <ArrowLeft className={`w-3.5 h-3.5 ${isAr ? "rotate-180" : ""}`} aria-hidden="true" />
              {isAr ? "العودة للصفحة الرئيسية" : "Back to home"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

// ── Small building blocks ──────────────────────────────────────────────────────

const PrimaryButton: React.FC<{ loading: boolean; label: string; isAr: boolean; spinner: React.ReactNode }> = ({
  loading,
  label,
  isAr,
  spinner,
}) => (
  <button
    type="submit"
    disabled={loading}
    aria-busy={loading}
    className="btn-liquid w-full h-12 mt-2 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
  >
    {loading ? spinner : (
      <>
        <span>{label}</span>
        <ArrowRight className={`w-4 h-4 ${isAr ? "rotate-180" : ""}`} aria-hidden="true" />
      </>
    )}
  </button>
);

const PasswordField: React.FC<{
  label?: string;
  value: string;
  onChange: (v: string) => void;
  showPw: boolean;
  setShowPw: (v: boolean) => void;
  isAr: boolean;
  bare?: boolean;
  noToggle?: boolean;
}> = ({ label, value, onChange, showPw, setShowPw, bare, noToggle, isAr }) => {
  const field = (
    <div className="relative">
      <Lock className={iconCls} />
      <input
        type={showPw ? "text" : "password"}
        required
        placeholder="••••••••"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label ?? (isAr ? "كلمة المرور" : "Password")}
        className={`${inputCls} pr-12 rtl:pr-11 rtl:pl-12`}
      />
      {!noToggle && (
        <button
          type="button"
          onClick={() => setShowPw(!showPw)}
          aria-label={showPw ? (isAr ? "إخفاء كلمة المرور" : "Hide password") : (isAr ? "إظهار كلمة المرور" : "Show password")}
          aria-pressed={showPw}
          className="absolute right-2 rtl:right-auto rtl:left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-white/55 hover:text-white hover:bg-white/5 transition-colors"
        >
          {showPw ? <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" /> : <Eye className="w-[18px] h-[18px]" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
  if (bare) return field;
  return (
    <div>
      {label && <label className={labelCls}>{label}</label>}
      {field}
    </div>
  );
};
