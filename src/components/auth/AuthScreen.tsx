import React, { useEffect, useId, useRef, useState } from "react";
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
  Users,
  MessageSquare,
  Boxes,
  Sparkles,
  Globe,
  MailCheck,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { navigate } from "../../lib/navigation";
import { isPasswordValid } from "../../lib/passwordPolicy";
import { authMessage, isUnconfirmed, latinDigits } from "../../lib/authMessages";
import { RaqimoLogo } from "../RaqimoLogo";
import { PasswordChecklist } from "./PasswordChecklist";
import { GoogleButton } from "./GoogleButton";

type Mode = "signin" | "signup";
type ResetStep = "email" | "otp" | "reset";

const inputCls =
  "w-full pl-10 pr-4 rtl:pr-10 rtl:pl-4 py-2.5 rounded-2xl rq-inset border border-white/10 text-base sm:text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-brand focus-visible:ring-2 focus-visible:ring-cyan-500/30 transition-colors";
const iconCls =
  "w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 rtl:left-auto rtl:right-3.5";
const labelCls =
  "block text-xs font-semibold text-white/75 mb-1.5";

export const AuthScreen: React.FC<{ initialMode?: Mode }> = ({ initialMode = "signin" }) => {
  const {
    language,
    signInWithEmail,
    signUpWithEmail,
    resendConfirmation,
    setLanguage,
    signInWithGoogle,
    sendPasswordResetOtp,
    verifyRecoveryOtp,
    updatePassword,
    isSupabaseOnline,
    googleAuthEnabled,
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
  /** The address that waits for its confirmation link. */
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  // A message can be asked for once a minute: the mail service refuses more, and a second one makes the first link useless.
  const [resendIn, setResendIn] = useState(0);
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);
  // State is one render late: two fast taps would both pass `loading`.
  const running = useRef(false);
  const once = async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true; setLoading(true);
    try { await work(); }
    catch (e) { setError(authMessage(e as Error, isAr, ["Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى."])); }
    finally { running.current = false; setLoading(false); }
  };

  const reset = () => {
    setError(null);
    setInfo(null);
  };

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
    await once(async () => {
      const { error } = await signInWithEmail(email.trim(), password);
      if (error && isUnconfirmed(error)) {
        setWaitingFor(email.trim());
      } else if (error) {
        const n = f.n + 1;
        // 5 free tries, then 30s, 60s, 120s … capped at 15 minutes.
        const until = n >= 5 ? Date.now() + Math.min(30_000 * 2 ** (n - 5), 900_000) : 0;
        writeFailures({ n, until });
        setError(authMessage(error, isAr, ["We could not sign you in. Please try again.", "تعذّر تسجيل الدخول. حاول مرة أخرى."]));
      } else {
        writeFailures({ n: 0, until: 0 });
        navigate("/app");
      }
    });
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
    if (!businessName.trim() || !ownerName.trim()) {
      setError(isAr ? "اكتب اسم نشاطك واسمك." : "Enter your business name and your name.");
      return;
    }
    await once(async () => {
      const { error, needsConfirmation } = await signUpWithEmail(email.trim(), password, businessName.trim(), ownerName.trim());
      if (error) setError(authMessage(error, isAr, ["We could not create your account. Please try again.", "تعذّر إنشاء الحساب. حاول مرة أخرى."]));
      else if (needsConfirmation) { setWaitingFor(email.trim()); setResendIn(60); }
      else navigate("/app");
    });
  };

  const handleResend = async () => {
    if (!waitingFor || resendIn > 0) return;
    reset();
    await once(async () => {
      const { error } = await resendConfirmation(waitingFor);
      if (error) setError(authMessage(error, isAr, ["We could not send the message. Please try again.", "تعذّر إرسال الرسالة. حاول مرة أخرى."]));
      else { setInfo(isAr ? "أرسلنا رسالة جديدة. استخدم أحدث رابط." : "We sent a new message. Use the newest link."); setResendIn(60); }
    });
  };

  // ── Forgot password (email OTP) ──────────────────────────────────────────────
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    await once(async () => {
      const { error } = await sendPasswordResetOtp(email.trim());
      if (error) {
        setError(authMessage(error, isAr, ["We could not send the email right now. Try again shortly or contact us.", "تعذّر إرسال البريد الآن. حاول بعد قليل أو تواصل معنا."]));
      } else {
        // Said the same way for every address: this form must not tell a stranger who has an account.
        setInfo(isAr ? `إن كان ${email.trim()} مسجلًا لدينا فستصله رسالة. اضغط الرابط داخلها أو أدخل الرمز أدناه.` : `If ${email.trim()} has an account, a message is on its way. Click the link in it, or enter the code below.`);
        setResetStep("otp");
        setResendIn(60);
      }
    });
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    await once(async () => {
      const { error } = await verifyRecoveryOtp(email.trim(), otp);
      if (error) setError(authMessage(error, isAr, ["This code is wrong or has expired. Ask for a new one.", "الرمز غير صحيح أو انتهت صلاحيته. اطلب رمزًا جديدًا."]));
      else setResetStep("reset");
    });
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
    await once(async () => {
      const { error } = await updatePassword(password);
      if (error) setError(authMessage(error, isAr, ["We could not save your password. Please try again.", "تعذّر حفظ كلمة المرور. حاول مرة أخرى."]));
      else navigate("/app");
    });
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
    setWaitingFor(null);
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
    <div className="min-h-screen rq-canvas rq-auth text-white flex font-sans antialiased relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -start-32 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(38,128,235,0.45),transparent_65%)] blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-[-180px] end-[-120px] w-[480px] h-[480px] rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.32),transparent_65%)] blur-3xl" />
      {/* Left brand panel (desktop) */}
      <div className="hidden lg:flex flex-col justify-between w-[42%] m-4 p-12 rounded-[32px] rq-glass-card relative overflow-hidden">
        <div className="flex items-center gap-3">
          <RaqimoLogo className="w-11 h-11" />
          <span className="text-2xl font-black">{isAr ? "رقيمو" : "Raqimo"}</span>
        </div>
        <div className="space-y-5 max-w-sm">
          <h1 className="text-4xl font-black leading-tight">
            {isAr ? "نشاطك كله في تطبيق واحد." : "Your whole business, in one app."}
          </h1>
          <p className="text-white/80 text-sm leading-relaxed">
            {isAr
              ? "العملاء والرسائل والفواتير والمخزون والتوصيل والفريق — مترابطة، مع مساعد ذكي يخبرك بخطوتك التالية."
              : "Customers, messages, invoices, stock, deliveries and your team — connected, with an AI assistant that tells you what to do next."}
          </p>
          <ul className="space-y-2.5 text-sm text-white/80">
            {[
              [Users, isAr ? "إدارة العملاء ومراحل البيع" : "CRM, leads & deals pipeline"],
              [MessageSquare, isAr ? "واتساب وإنستجرام وماسنجر في صندوق واحد" : "WhatsApp, Instagram & Messenger inbox"],
              [Boxes, isAr ? "الطلبات والمخزون والتوصيل" : "Orders, stock & delivery tracking"],
              [Sparkles, isAr ? "ذكاء رقيمو بالعربية والإنجليزية" : "Raqimo AI in Arabic & English"],
            ].map(([Icon, label]) => {
              const I = Icon as typeof Users;
              return (
                <li key={label as string} className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
                    <I className="w-4 h-4 text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
                  </span>
                  {label as string}
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-2 text-white/70 text-xs font-mono">
            <ShieldCheck className="w-4 h-4" />
            {isAr ? "تسجيل دخول آمن" : "Secure sign-in"}
          </div>
        </div>
        <div className="text-white/65 text-[11px] font-mono">app.raqmio.com</div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 sm:px-8 relative">
        <div className="w-full max-w-md rq-glass-card rounded-[28px] p-6 sm:p-8">
          {/* Mobile brand */}
          <div className="flex lg:hidden items-center gap-3 mb-8 justify-center">
            <RaqimoLogo className="w-10 h-10" />
            <span className="text-xl font-black">{isAr ? "رقيمو" : "Raqimo"}</span>
          </div>

          {!isSupabaseOnline && (
            <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-mono">
              {isAr
                ? "تسجيل الدخول غير متاح الآن. حاول مرة أخرى بعد قليل."
                : "Sign-in is unavailable right now. Please try again shortly."}
            </div>
          )}

          {/* Header */}
          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
            <h2 className="text-2xl font-black">
              {waitingFor
                ? isAr ? "افتح بريدك" : "Check your email"
                : forgot
                ? isAr ? "استعادة كلمة المرور" : "Reset your password"
                : mode === "signin"
                ? isAr ? "تسجيل الدخول" : "Welcome back"
                : isAr ? "إنشاء حساب" : "Create your account"}
            </h2>
            <p className="text-white/65 text-sm mt-1">
              {waitingFor
                ? isAr ? "خطوة واحدة وتبدأ." : "One step left before you start."
                : forgot
                ? resetStep === "email"
                  ? isAr ? "أدخل بريدك وسنرسل لك رمزًا." : "Enter your email and we'll send you a code."
                  : resetStep === "otp"
                  ? isAr ? "أدخل رمز التحقق المُرسَل إلى بريدك." : "Enter the verification code we emailed you."
                  : isAr ? "اختر كلمة مرور جديدة." : "Choose a new password."
                : mode === "signin"
                ? isAr ? "سجّل الدخول إلى مساحة عملك." : "Sign in to your workspace."
                : isAr ? "ابدأ في دقائق، ولا حاجة لبطاقة." : "Start in minutes. No card needed."}
            </p>
            </div>
            <button type="button" onClick={() => { reset(); setLanguage(isAr ? "en" : "ar"); }} aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
              className="shrink-0 h-9 px-3 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white/80 hover:text-white flex items-center gap-1.5 cursor-pointer">
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />{isAr ? "EN" : "العربية"}
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {info && !error && (
            <div role="status" className="mb-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          {waitingFor ? (
            <div className="space-y-4 text-sm text-white/80 leading-relaxed">
              <MailCheck className="w-10 h-10 text-cyan-400" aria-hidden="true" />
              <p>{isAr ? "أرسلنا رابط تأكيد إلى" : "We sent a confirmation link to"} <bdi className="font-bold text-white break-all">{waitingFor}</bdi>. {isAr ? "افتحه لتبدأ. انظر أيضًا في الرسائل غير المرغوبة." : "Open it to start. Look in the spam folder too."}</p>
              <p className="text-white/65">{isAr ? "إن كان لديك حساب بهذا البريد فسجّل الدخول بدلًا من ذلك." : "If you already have an account with this email, sign in instead."}</p>
              <button type="button" onClick={() => void handleResend()} disabled={loading || resendIn > 0} className="rqx-btn w-full h-11 inline-flex items-center justify-center gap-2 disabled:opacity-60">
                {loading ? spinner : resendIn > 0 ? (isAr ? `إعادة الإرسال بعد ${resendIn} ث` : `Send again in ${resendIn}s`) : isAr ? "أرسل الرسالة مرة أخرى" : "Send the message again"}
              </button>
              <div className="flex flex-wrap justify-between gap-3">
                <button type="button" className="text-brand-teal hover:underline font-semibold" onClick={() => { reset(); setWaitingFor(null); setMode("signup"); }}>{isAr ? "تغيير البريد" : "Change the email"}</button>
                <button type="button" className="text-brand-teal hover:underline font-semibold" onClick={backToSignIn}>{isAr ? "تسجيل الدخول" : "Sign in"}</button>
              </div>
            </div>
          ) : /* ── Forgot-password flow ── */
          forgot ? (
            <>
              {resetStep === "email" && (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div>
                    <label htmlFor="reset-email" className={labelCls}>{isAr ? "البريد الإلكتروني" : "Email"}</label>
                    <div className="relative">
                      <Mail className={iconCls} />
                      <input id="reset-email" name="email" type="email" autoComplete="username" dir="ltr" required autoFocus placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
                    </div>
                  </div>
                  <PrimaryButton loading={loading} label={isAr ? "إرسال الرمز" : "Send code"} isAr={isAr} spinner={spinner} />
                </form>
              )}

              {resetStep === "otp" && (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div>
                    <label htmlFor="reset-code" className={labelCls}>{isAr ? "رمز التحقق" : "Verification code"}</label>
                    <div className="relative">
                      <KeyRound className={iconCls} />
                      <input
                        id="reset-code"
                        dir="ltr"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        autoFocus
                        placeholder="12345678"
                        maxLength={8}
                        value={otp}
                        onChange={(e) => setOtp(latinDigits(e.target.value).replace(/\D/g, ""))}
                        className={`${inputCls} tracking-[0.4em] font-mono`}
                      />
                    </div>
                  </div>
                  <PrimaryButton loading={loading} label={isAr ? "تحقّق" : "Verify code"} isAr={isAr} spinner={spinner} />
                  <button type="button" onClick={handleSendOtp} disabled={loading || resendIn > 0} className="w-full text-center text-sm text-white/70 hover:text-white disabled:cursor-default">
                    {resendIn > 0 ? (isAr ? `إعادة الإرسال بعد ${resendIn} ث` : `Send again in ${resendIn}s`) : isAr ? "لم يصلك الرمز؟ أرسله مرة أخرى" : "Didn't get it? Send it again"}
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

              <button onClick={backToSignIn} className="mt-5 w-full flex items-center justify-center gap-1.5 text-xs text-white/65 hover:text-white">
                <ArrowLeft className={`w-3.5 h-3.5 ${isAr ? "rotate-180" : ""}`} />
                {isAr ? "العودة لتسجيل الدخول" : "Back to sign in"}
              </button>
            </>
          ) : (
            /* ── Sign in / Sign up ── */
            <>
              {googleAuthEnabled && (
                <>
                  <GoogleButton onClick={google} disabled={loading || !isSupabaseOnline} label={isAr ? "المتابعة عبر Google" : "Continue with Google"} />
                  <div className="flex items-center gap-3 my-5">
                    <div className="h-px flex-1 bg-white/10" />
                    <span className="text-[10px] text-white/60 font-mono uppercase tracking-widest">{isAr ? "أو" : "or"}</span>
                    <div className="h-px flex-1 bg-white/10" />
                  </div>
                </>
              )}

              <form onSubmit={mode === "signin" ? handleSignIn : handleSignUp} className="space-y-3.5">
                {mode === "signup" && (
                  <>
                    <div>
                      <label htmlFor="business-name" className={labelCls}>{isAr ? "اسم النشاط" : "Business name"}</label>
                      <div className="relative">
                        <Building2 className={iconCls} />
                        <input id="business-name" name="organization" autoComplete="organization" maxLength={120} type="text" required placeholder={isAr ? "مثال: وكالة الإبداع" : "e.g. Acme Studio"} value={businessName} onChange={(e) => setBusinessName(e.target.value)} className={inputCls} />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="owner-name" className={labelCls}>{isAr ? "اسمك" : "Your name"}</label>
                      <div className="relative">
                        <User className={iconCls} />
                        <input id="owner-name" name="name" autoComplete="name" maxLength={120} type="text" required placeholder={isAr ? "مثال: كريم فؤاد" : "e.g. Karim Fouad"} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputCls} />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="email" className={labelCls}>{isAr ? "البريد الإلكتروني" : "Email"}</label>
                  <div className="relative">
                    <Mail className={iconCls} />
                    <input id="email" name="email" type="email" autoComplete={mode === "signin" ? "username" : "email"} dir="ltr" required placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className={labelCls}>{isAr ? "كلمة المرور" : "Password"}</label>
                    {mode === "signin" && (
                      <button type="button" onClick={openForgot} className="text-xs text-brand-teal hover:underline font-semibold mb-1.5">
                        {isAr ? "نسيت كلمة المرور؟" : "Forgot password?"}
                      </button>
                    )}
                  </div>
                  <PasswordField id="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={setPassword} showPw={showPw} setShowPw={setShowPw} isAr={isAr} bare />
                </div>

                {mode === "signup" && (
                  <>
                    <PasswordChecklist password={password} isAr={isAr} />
                    <div>
                      <label htmlFor="confirm" className={labelCls}>{isAr ? "تأكيد كلمة المرور" : "Confirm password"}</label>
                      <PasswordField id="confirm" value={confirm} onChange={setConfirm} showPw={showPw} setShowPw={setShowPw} isAr={isAr} bare noToggle />
                    </div>
                  </>
                )}

                <PrimaryButton
                  loading={loading}
                  label={mode === "signin" ? (isAr ? "تسجيل الدخول" : "Sign in") : isAr ? "إنشاء الحساب" : "Create account"}
                  isAr={isAr}
                  spinner={spinner}
                />
                {mode === "signup" && (
                  <p className="text-xs text-white/65 leading-relaxed">
                    {isAr ? "بإنشاء الحساب أنت توافق على " : "By creating an account you agree to the "}
                    <a className="underline" href={isAr ? "/ar/terms" : "/en/terms"} target="_blank" rel="noreferrer">{isAr ? "الشروط" : "Terms"}</a>
                    {isAr ? " و" : " and the "}
                    <a className="underline" href={isAr ? "/ar/privacy" : "/en/privacy"} target="_blank" rel="noreferrer">{isAr ? "سياسة الخصوصية" : "Privacy policy"}</a>.
                  </p>
                )}
              </form>

              <div className="mt-5 text-center text-sm">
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
                  className="text-brand-teal hover:underline font-bold"
                >
                  {mode === "signin" ? (isAr ? "إنشاء حساب" : "Sign up") : isAr ? "تسجيل الدخول" : "Sign in"}
                </button>
              </div>
            </>
          )}

          <div className="mt-6 pt-5 border-t border-white/5 flex items-center justify-center gap-4 text-xs">
            <button
              onClick={() => window.location.assign(isAr ? "/ar" : "/en")}
              className="text-white/65 hover:text-white transition-colors flex items-center gap-1"
            >
              <ArrowRight className={`w-3 h-3 ${isAr ? "" : "rotate-180"}`} aria-hidden="true" />
              {isAr ? "العودة للصفحة الرئيسية" : "Back to home"}
            </button>
          </div>
        </div>
      </div>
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
    className="w-full py-3 rounded-2xl bg-brand-gradient hover:brightness-110 text-white font-extrabold text-sm transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
  >
    {loading ? spinner : (
      <>
        <span>{label}</span>
        <ArrowRight className={`w-4 h-4 ${isAr ? "rotate-180" : ""}`} />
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
  id?: string;
  autoComplete?: "current-password" | "new-password";
}> = ({ label, value, onChange, showPw, setShowPw, bare, noToggle, isAr, id, autoComplete = "new-password" }) => {
  const own = useId();
  const fieldId = id ?? own;
  const field = (
    <div className="relative">
      <Lock className={iconCls} />
      <input
        id={fieldId}
        name={fieldId}
        type={showPw ? "text" : "password"}
        autoComplete={autoComplete}
        dir="ltr"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} pr-10 rtl:pr-10 rtl:pl-10`}
      />
      {!noToggle && (
        <button
          type="button"
          onClick={() => setShowPw(!showPw)}
          aria-label={showPw ? (isAr ? "إخفاء كلمة المرور" : "Hide password") : (isAr ? "إظهار كلمة المرور" : "Show password")}
          className="absolute right-3 rtl:right-auto rtl:left-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white p-1 rounded-lg"
        >
          {showPw ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
  if (bare) return field;
  return (
    <div>
      {label && <label htmlFor={fieldId} className={labelCls}>{label}</label>}
      {field}
    </div>
  );
};
