import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle, ArrowLeft, ArrowRight, BadgeCheck, CalendarClock, Check, CheckCircle2, CreditCard, Loader2, Lock, Mail,
  Receipt, RefreshCw, ShieldCheck, Sparkles, XCircle,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { raqimoApi, type BillingAccess, type BillingPayment, type BillingPlan, type PaidPlanId } from "../../lib/api";
import { GlassCard, PageHeader } from "../../components/v2/ui";
import { ActionError, Body, GhostButton, useAccess, useLang, useLoad } from "../../os/v2/shared";
import { site } from "../../site.config";
import { ADDON_LABEL, clearSignupIntent, readSignupIntent, type SignupIntent } from "./signupIntent";

/**
 * Subscription & plan: what you're on, then a four-step checkout —
 * choose → review → pay on Paymob → confirmed. The plan only changes when
 * Paymob confirms the payment to our signed webhook; this page never upgrades
 * anything itself. Returning from Paymob lands on step 4, which waits for
 * that confirmation.
 */

/** A checkout started here, kept across the trip to Paymob and back. */
const PENDING_KEY = "raqimo.billing.pending";
const RANK: Record<PaidPlanId, number> = { starter: 1, pro: 2, business: 3 };
/** Paymob's return parameters, stashed by App.tsx before it routes here. */
export const RETURN_KEY = "raqimo.billing.return";

type Step = "plan" | "review" | "pay" | "done";
type Pending = { merchantOrderId: string; plan: PaidPlanId; startedAt: number };
type Outcome = "waiting" | "paid" | "failed" | "slow" | "unknown";

const clearCheckout = () => {
  try { sessionStorage.removeItem(PENDING_KEY); sessionStorage.removeItem(RETURN_KEY); } catch { /* ignore */ }
};

const readJson = <T,>(key: string): T | null => {
  try { const v = sessionStorage.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
};

export const SubscriptionPage: React.FC = () => {
  const { t, isAr, date } = useLang();
  const { business } = useApp();
  const { ctx } = useAccess();
  const canBuy = ctx ? ctx.me.role === "owner" || ctx.me.role === "admin" : false;

  const plans = useLoad(() => raqimoApi.getBillingPlans());
  const access = useLoad(() => (canBuy ? raqimoApi.getBillingAccess() : Promise.resolve({ success: true, data: null as BillingAccess | null })), [canBuy]);
  // The free tier's real limit comes from the same counter that blocks the 11th invoice.
  const quota = useLoad(() => (canBuy ? raqimoApi.getInvoiceQuota() : Promise.resolve({ success: true, data: null })), [canBuy]);
  const history = useLoad(() => (canBuy ? raqimoApi.getBillingPayments() : Promise.resolve({ success: true, data: [] as BillingPayment[] })), [canBuy]);

  const [step, setStep] = useState<Step>("plan");
  const [chosen, setChosen] = useState<PaidPlanId | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<Pending | null>(null);
  const [outcome, setOutcome] = useState<Outcome>("waiting");
  const [confirmCancel, setConfirmCancel] = useState(false);
  // The plan picked on the sign-up link (e.g. the AI salesperson's trial link).
  const [intent, setIntent] = useState<SignupIntent | null>(() => readSignupIntent());
  const top = useRef<HTMLDivElement>(null);

  const egp = (n: number) => `${n.toLocaleString(isAr ? "ar-EG" : "en-US")} ${isAr ? "ج.م" : "EGP"}`;
  const planName = (p: { nameEn: string; nameAr: string } | undefined | null) => (p ? (isAr ? p.nameAr : p.nameEn) : "—");
  const list = plans.data ?? [];
  const selected = list.find((p) => p.id === chosen) ?? null;
  const paymentsOn = list.some((p) => p.cardPaymentsAvailable);
  const a = access.data;
  // Free is not a purchase: no renewal date, nothing to stop (F-02).
  const isFree = !!a && !a.isTrial && (a.plan === "free" || a.displayPlan === "free");
  // Only a bought plan renews; Free and an ended trial (Free allowance, F-05) have nothing to stop.
  const PAID: readonly string[] = ["starter", "pro", "business"];
  const currentPaid = a && a.isActive && !a.isTrial && !isFree && PAID.includes(a.plan) ? (a.plan as PaidPlanId) : null;
  const plansRef = useRef<HTMLDivElement>(null);
  const showPlans = () => {
    if (step !== "plan") go("plan");
    window.setTimeout(() => {
      plansRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      plansRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    }, 50);
  };
  const q = quota.data;

  const go = (s: Step) => { setStep(s); setError(null); top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  // Back from Paymob: pick up the checkout we started, then wait for the webhook.
  useEffect(() => {
    // Kept (not removed) until the flow ends: the page can mount twice while
    // the workspace loads, and the second mount must still see it.
    const raw = readJson<Record<string, string>>(RETURN_KEY);
    const back = raw && Date.now() - Number(raw.at ?? 0) < 10 * 60_000 ? raw : null;
    const pending = readJson<Pending>(PENDING_KEY);
    if (!back && !pending) return;
    const ref = back?.merchant_order_id || pending?.merchantOrderId;
    if (!back || !ref) return; // started but never left for Paymob: stay on step 1
    const plan = (pending?.plan ?? ref.split("-")[2]) as PaidPlanId;
    setCheckout({ merchantOrderId: ref, plan, startedAt: pending?.startedAt ?? Date.now() });
    setChosen(plan);
    setOutcome(back.success === "false" ? "failed" : "waiting");
    setStep("done");
  }, []);

  // Pre-select the plan from the sign-up link once the plans are known; the
  // person still reviews and pays through the normal checkout.
  useEffect(() => {
    if (!intent?.plan || !list.some((p) => p.id === intent.plan)) return;
    // Already on that plan or a bigger one: nothing to suggest.
    if (currentPaid && RANK[currentPaid] >= RANK[intent.plan]) {
      clearSignupIntent(); setIntent(null);
      if (chosen === intent.plan && step === "plan") setChosen(null);
      return;
    }
    if (chosen || step !== "plan") return;
    setChosen(intent.plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent, list.length, currentPaid]);
  const showIntent = !!intent && !(currentPaid && intent.plan && RANK[currentPaid] >= RANK[intent.plan]) && !access.loading;
  const dismissIntent = () => { clearSignupIntent(); setIntent(null); setChosen(null); };
  const intentPlan = intent?.plan ? list.find((p) => p.id === intent.plan) ?? null : null;

  // Step 4: ask the server (not the redirect URL) whether Paymob confirmed it.
  useEffect(() => {
    if (step !== "done" || !checkout || outcome !== "waiting") return;
    let stop = false;
    let tries = 0;
    const tick = async () => {
      if (stop) return;
      tries += 1;
      const res = await raqimoApi.getCheckoutStatus(checkout.merchantOrderId);
      if (stop) return;
      if (res.success && res.data?.status === "paid") {
        setOutcome("paid");
        clearCheckout();
        void access.reload(); void history.reload();
        return;
      }
      if (res.success && res.data?.status === "failed") { setOutcome("failed"); return; }
      if (!res.success && tries > 2) { setOutcome("unknown"); return; }
      if (tries >= 20) { setOutcome("slow"); return; }
      setTimeout(tick, 3000);
    };
    void tick();
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, checkout, outcome]);

  const pay = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const res = await raqimoApi.startCheckout(selected.id);
    if (!res.success || !res.data?.checkoutUrl) {
      setBusy(false);
      setError(res.error || t("The payment couldn't be started. Please try again.", "تعذّر بدء الدفع. حاول مرة أخرى."));
      return;
    }
    const p: Pending = { merchantOrderId: res.data.merchantOrderId, plan: selected.id, startedAt: Date.now() };
    if (intent) { clearSignupIntent(); setIntent(null); }
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch { /* ignore */ }
    setCheckout(p);
    go("pay");
    window.setTimeout(() => window.location.assign(res.data!.checkoutUrl), 900);
  };

  const cancel = async () => {
    setBusy(true);
    const res = await raqimoApi.cancelSubscription();
    setBusy(false);
    if (res.success) { setConfirmCancel(false); void access.reload(); }
    else setError(res.error || t("The renewal wasn't stopped. Try again.", "لم يتم إيقاف التجديد. حاول مرة أخرى."));
  };

  const restart = () => {
    clearCheckout();
    setCheckout(null); setOutcome("waiting"); setAgreed(false); go(chosen ? "review" : "plan");
  };

  const STEPS: [Step, string, string][] = [
    ["plan", "Choose a plan", "اختر الخطة"],
    ["review", "Review", "المراجعة"],
    ["pay", "Secure payment", "الدفع الآمن"],
    ["done", "Confirmed", "التأكيد"],
  ];
  const stepIndex = STEPS.findIndex(([s]) => s === step);

  const statusLine = useMemo(() => {
    if (!a) return null;
    if (isFree) return { tone: "ok", text: t("Free plan · nothing to renew, no card needed", "الخطة المجانية · لا يوجد تجديد ولا حاجة لبطاقة") };
    if (a.isTrial) return { tone: "info", text: t(`Free trial · ${a.trialDaysLeft ?? 0} days left`, `تجربة مجانية · متبقٍ ${a.trialDaysLeft ?? 0} أيام`) };
    // Not paying: the Free allowance applies (F-05) — nothing is paused or hidden.
    if (!a.isActive) return { tone: "warn", text: t("Your trial ended — the Free allowance applies. Choose a plan for more.", "انتهت التجربة — تُطبَّق الباقة المجانية. اختر باقة للمزيد.") };
    if (a.cancelAtPeriodEnd) return { tone: "warn", text: t(`Ends ${date(a.periodEnd)} · won't renew`, `ينتهي ${date(a.periodEnd)} · لن يتجدد`) };
    if (!a.periodEnd) return { tone: "ok", text: t("Active", "مفعّل") };
    return { tone: "ok", text: t(`Active · renews ${date(a.periodEnd)}`, `مفعّل · يتجدد ${date(a.periodEnd)}`) };
  }, [a, isAr, isFree]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6" ref={top}>
      <PageHeader breadcrumb={t("SETTINGS", "الإعدادات")} title={t("Subscription & plan", "الاشتراك والخطة")}
        subtitle={t("One plan for your business, on web and mobile. Pay by card through Paymob; cancel the renewal any time.", "خطة واحدة لنشاطك على الويب والموبايل. ادفع بالبطاقة عبر Paymob، وأوقف التجديد متى شئت.")}
        icon={<CreditCard className="w-5 h-5" />} />

      {!canBuy && ctx && (
        <GlassCard className="flex items-start gap-3">
          <Lock className="w-5 h-5 shrink-0 mt-0.5 rqx-sub" />
          <p className="rqx-sub text-sm">{t("Only the business owner or an admin can change the plan.", "يمكن لمالك النشاط أو المسؤول فقط تغيير الخطة.")}</p>
        </GlassCard>
      )}

      {canBuy && (
        <>
          {/* Current plan */}
          <GlassCard className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-brand-gradient grid place-items-center text-white shrink-0" aria-hidden="true"><BadgeCheck className="w-5 h-5" /></span>
              <div className="min-w-0">
                <p className="rqx-label">{t("Your plan", "خطتك")}</p>
                <p className="rqx-strong text-lg font-extrabold">
                  {a ? (a.isTrial ? t("Free trial — every feature", "تجربة مجانية — كل المميزات")
                    : isFree ? t("Free", "مجانية")
                    : list.find((p) => p.id === a.displayPlan) ? planName(list.find((p) => p.id === a.displayPlan))
                    : t("Trial ended — Free allowance", "انتهت التجربة — الباقة المجانية")) : "…"}
                </p>
                {a?.limitations && (
                  <p className="rqx-sub text-xs" data-testid="plan-limits">
                    {[
                      a.limitations.invoiceLimit === null ? t("Unlimited invoices", "فواتير غير محدودة") : t(`${a.limitations.invoiceLimit} invoices a month`, `${a.limitations.invoiceLimit} فاتورة شهريًا`),
                      a.limitations.teamMembersLimit === null ? t("unlimited team logins", "دخول فريق بلا حدود")
                        : t(`${a.limitations.teamMembersLimit} team login${a.limitations.teamMembersLimit === 1 ? "" : "s"}`, `${a.limitations.teamMembersLimit} دخول للفريق`),
                      // Usage this window, from /invoices/quota (same source, F-05).
                      ...(q && q.limit !== null ? [t(`${q.used} used, resets ${date(q.resets_at)}`, `استخدمت ${q.used.toLocaleString("ar-EG")}، تتجدد ${date(q.resets_at)}`)] : []),
                    ].join(" · ")}
                  </p>
                )}
                {statusLine && (
                  <p className={`text-sm font-semibold ${statusLine.tone === "ok" ? "text-emerald-500" : statusLine.tone === "warn" ? "text-amber-500" : "text-sky-500"}`}>{statusLine.text}</p>
                )}
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-1.5 text-sm">
              {(isFree || (a && !a.isActive)) && (
                <button type="button" onClick={showPlans}
                  className="h-10 px-4 rounded-xl bg-brand-gradient text-white text-sm font-bold inline-flex items-center gap-2 shadow-lg shadow-sky-500/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />{t("Upgrade", "ترقية الخطة")}
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
              {a?.card && <span className="rqx-sub flex items-center gap-1.5"><CreditCard className="w-4 h-4" /><bdi dir="ltr">{a.card.brand ?? ""} •••• {a.card.last4}</bdi></span>}
              {currentPaid && !a?.cancelAtPeriodEnd && (confirmCancel ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="rqx-sub text-xs">{t("Stop renewal? You keep the plan until the period ends.", "إيقاف التجديد؟ تبقى الخطة حتى نهاية الفترة.")}</span>
                  <GhostButton onClick={() => setConfirmCancel(false)}>{t("Keep it", "إبقاء")}</GhostButton>
                  <button onClick={cancel} disabled={busy} className="h-9 px-3 rounded-xl bg-rose-500 text-white text-xs font-bold disabled:opacity-50">{t("Stop renewal", "إيقاف التجديد")}</button>
                </span>
              ) : (
                <button onClick={() => setConfirmCancel(true)} className="rqx-sub text-xs underline hover:opacity-80">{t("Stop automatic renewal", "إيقاف التجديد التلقائي")}</button>
              ))}
            </div>
          </GlassCard>

          {/* Stepper */}
          <ol className="grid grid-cols-4 gap-2" aria-label={t("Checkout steps", "خطوات الاشتراك")}>
            {STEPS.map(([s, en, ar], i) => {
              const done = i < stepIndex || (s === "done" && outcome === "paid");
              const on = i === stepIndex;
              return (
                <li key={s} aria-current={on ? "step" : undefined} className="flex flex-col items-center gap-1.5 text-center">
                  <span className={`w-9 h-9 rounded-full grid place-items-center text-sm font-extrabold ${done || on ? "bg-brand-gradient text-white shadow-lg shadow-sky-500/20" : "border border-slate-500/30 rqx-sub"}`}>
                    {done ? <Check className="w-4 h-4" /> : i + 1}
                  </span>
                  <span className={`text-[11px] sm:text-xs font-bold leading-tight ${on ? "rqx-strong" : "rqx-sub"}`}>{isAr ? ar : en}</span>
                </li>
              );
            })}
          </ol>

          <Body loading={plans.loading || access.loading} error={plans.error || access.error} onRetry={() => { void plans.reload(); void access.reload(); }}>
            {/* Step 1 — choose */}
            {step === "plan" && (
              <div className="space-y-4">
                {canBuy && intent && showIntent && (intentPlan || intent.addons.length > 0) && (
                  <GlassCard className="flex flex-col sm:flex-row sm:items-center gap-3 text-sm" data-testid="signup-intent">
                    <Sparkles className="w-5 h-5 shrink-0 text-sky-500" />
                    <div className="flex-1 min-w-0">
                      <p className="rqx-strong font-bold">
                        {intentPlan
                          ? t(`You chose ${intentPlan.nameEn} when you signed up`, `اخترت خطة ${intentPlan.nameAr} عند التسجيل`)
                          : t("You asked for an add-on when you signed up", "طلبت إضافة عند التسجيل")}
                      </p>
                      <p className="rqx-sub text-xs">
                        {a?.isTrial && a.isActive
                          ? t("Your free trial keeps running. Continue when you're ready — you pay only after you review it.", "تجربتك المجانية مستمرة. تابع عندما تكون جاهزًا — لا تدفع إلا بعد المراجعة.")
                          : t("Review it and pay by card when you're ready.", "راجعها وادفع بالبطاقة عندما تكون جاهزًا.")}
                        {intent.addons.length > 0 && (
                          <> {t("Add-on: ", "الإضافة: ")}{intent.addons.map((x) => ADDON_LABEL[x][isAr ? 1 : 0]).join(isAr ? "، " : ", ")} — {t("our team will contact you to set it up.", "سيتواصل معك فريقنا لإعدادها.")}</>
                        )}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {intentPlan && paymentsOn && (
                        <button type="button" className="min-h-11 px-4 rounded-xl bg-brand-gradient text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                          onClick={() => { setChosen(intentPlan.id); setAgreed(false); go("review"); }}>
                          {t(`Continue with ${intentPlan.nameEn}`, `تابع بخطة ${intentPlan.nameAr}`)}<ArrowRight className="w-4 h-4 rtl:rotate-180" />
                        </button>
                      )}
                      <GhostButton className="min-h-11" onClick={dismissIntent}>{t("Not now", "ليس الآن")}</GhostButton>
                    </div>
                  </GlassCard>
                )}
                {!paymentsOn && (
                  <GlassCard className="flex items-start gap-3 text-sm">
                    <Mail className="w-5 h-5 shrink-0 mt-0.5 text-sky-500" />
                    <p className="rqx-sub">
                      {t("Card payment isn't switched on yet. To subscribe now, email ", "الدفع بالبطاقة غير مفعّل بعد. للاشتراك الآن راسلنا على ")}
                      <a className="font-bold underline rqx-strong" href={`mailto:${site.supportEmail}?subject=${encodeURIComponent("Raqimo subscription")}`}>{site.supportEmail}</a>
                    </p>
                  </GlassCard>
                )}
                <div ref={plansRef} className="grid grid-cols-1 md:grid-cols-3 gap-4 scroll-mt-24">
                  {list.map((p) => (
                    <PlanCard key={p.id} plan={p} isAr={isAr} popular={p.id === "pro"} current={currentPaid === p.id} selected={chosen === p.id}
                      price={egp(p.priceEgp)} disabled={!paymentsOn || currentPaid === p.id}
                      onChoose={() => { setChosen(p.id); setAgreed(false); go("review"); }} />
                  ))}
                </div>
                <p className="rqx-sub text-xs flex items-center gap-1.5 justify-center text-center">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  {t("Prices are per business per month, in Egyptian pounds. Each business type runs on its own account and plan.", "الأسعار لكل نشاط شهريًا بالجنيه المصري. كل نوع نشاط يعمل بحساب وخطة مستقلين.")}
                </p>
              </div>
            )}

            {/* Step 2 — review */}
            {step === "review" && selected && (
              <div className="grid lg:grid-cols-[1.3fr_1fr] gap-4">
                <GlassCard className="space-y-4">
                  <h2 className="rqx-strong font-extrabold text-lg">{t("Review your subscription", "راجع اشتراكك")}</h2>
                  <dl className="divide-y divide-slate-500/15 text-sm">
                    <Row k={t("Business", "النشاط")} v={business.businessName || ctx?.business.name || "—"} />
                    <Row k={t("Plan", "الخطة")} v={planName(selected)} />
                    <Row k={t("Billed", "الفوترة")} v={t("Monthly", "شهريًا")} />
                    <Row k={t("Starts", "يبدأ")} v={t("As soon as the payment is confirmed", "فور تأكيد الدفع")} />
                    {a?.isTrial && <Row k={t("Your trial", "تجربتك")} v={t("Ends now — the paid plan replaces it", "تنتهي الآن — وتحل الخطة المدفوعة محلها")} />}
                    <Row k={t("Due today", "المستحق اليوم")} v={egp(selected.priceEgp)} strong />
                  </dl>
                  <ul className="space-y-1.5 text-sm rqx-sub">
                    {(isAr ? selected.featuresAr : selected.featuresEn).map((f) => (
                      <li key={f} className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /><span>{f}</span></li>
                    ))}
                  </ul>
                </GlassCard>
                <GlassCard className="space-y-4 self-start">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="rqx-label">{t("Total", "الإجمالي")}</span>
                    <span className="text-3xl font-black text-brand-gradient">{egp(selected.priceEgp)}</span>
                  </div>
                  <p className="rqx-sub text-xs">{t("Renews every month at the same price. We email you a receipt after each payment. Stop the renewal any time from this page.", "يتجدد كل شهر بنفس السعر. نرسل لك إيصالًا بالبريد بعد كل دفعة. أوقف التجديد متى شئت من هذه الصفحة.")}</p>
                  <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                    <input type="checkbox" className="mt-1 accent-sky-500" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                    <span className="rqx-sub">
                      {t("I agree to the ", "أوافق على ")}
                      <a className="underline rqx-strong" href={`/${isAr ? "ar" : "en"}/terms`} target="_blank" rel="noreferrer">{t("Terms", "الشروط")}</a>
                      {t(" and the ", " و")}
                      <a className="underline rqx-strong" href={`/${isAr ? "ar" : "en"}/refunds`} target="_blank" rel="noreferrer">{t("Refund policy", "سياسة الاسترداد")}</a>.
                    </span>
                  </label>
                  <ActionError error={error} />
                  <button className="rqx-btn w-full" disabled={!agreed || busy || !paymentsOn} onClick={pay}>
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                    {t(`Pay ${egp(selected.priceEgp)} securely`, `ادفع ${egp(selected.priceEgp)} بأمان`)}
                  </button>
                  <GhostButton className="w-full justify-center" onClick={() => go("plan")}><ArrowLeft className="w-4 h-4 rtl:rotate-180" />{t("Change plan", "تغيير الخطة")}</GhostButton>
                  <p className="rqx-sub text-[11px] flex items-start gap-1.5"><ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-px" />{t("You'll pay on Paymob's secure page. Raqimo never sees or stores your card number.", "ستدفع على صفحة Paymob الآمنة. لا يرى رقيمو رقم بطاقتك ولا يخزنه.")}</p>
                </GlassCard>
              </div>
            )}

            {/* Step 3 — handing over to Paymob */}
            {step === "pay" && (
              <GlassCard className="py-12 flex flex-col items-center text-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
                <h2 className="rqx-strong font-extrabold text-lg">{t("Opening Paymob's secure checkout…", "جارٍ فتح صفحة الدفع الآمنة من Paymob…")}</h2>
                <p className="rqx-sub text-sm max-w-md">{t("Pay with your card there. When you're done, Paymob brings you back here and we confirm your plan.", "ادفع ببطاقتك هناك. بعد الانتهاء يعيدك Paymob إلى هنا ونؤكد خطتك.")}</p>
              </GlassCard>
            )}

            {/* Step 4 — confirmation */}
            {step === "done" && checkout && (
              <GlassCard className="py-10 flex flex-col items-center text-center gap-3">
                {outcome === "waiting" && <>
                  <Loader2 className="w-9 h-9 animate-spin text-sky-500" />
                  <h2 className="rqx-strong font-extrabold text-lg">{t("Confirming your payment…", "جارٍ تأكيد الدفع…")}</h2>
                  <p className="rqx-sub text-sm max-w-md">{t("Paymob is telling us the result. This usually takes a few seconds.", "يرسل لنا Paymob النتيجة. يستغرق ذلك عادة بضع ثوانٍ.")}</p>
                </>}
                {outcome === "paid" && <>
                  <span className="w-14 h-14 rounded-full bg-brand-gradient grid place-items-center text-white"><Check className="w-7 h-7" /></span>
                  <h2 className="rqx-strong font-extrabold text-xl">{t(`You're on ${planName(list.find((p) => p.id === checkout.plan))}`, `أنت الآن على خطة ${planName(list.find((p) => p.id === checkout.plan))}`)}</h2>
                  <p className="rqx-sub text-sm max-w-md">{t("Payment received. We've emailed your receipt to the account owner.", "تم استلام الدفع. أرسلنا الإيصال إلى بريد مالك الحساب.")}</p>
                  <p className="rqx-sub text-xs"><bdi dir="ltr">{checkout.merchantOrderId}</bdi></p>
                  <a href="/app" className="rqx-btn mt-2">{t("Go to your workspace", "اذهب إلى مساحة عملك")}<ArrowRight className="w-4 h-4 rtl:rotate-180" /></a>
                </>}
                {outcome === "failed" && <>
                  <XCircle className="w-12 h-12 text-rose-500" />
                  <h2 className="rqx-strong font-extrabold text-lg">{t("The payment didn't go through", "لم تتم عملية الدفع")}</h2>
                  <p className="rqx-sub text-sm max-w-md">{t("Your plan hasn't changed. Check the card details or try another card.", "لم تتغير خطتك. راجع بيانات البطاقة أو جرّب بطاقة أخرى.")}</p>
                  <button className="rqx-btn mt-2" onClick={restart}><RefreshCw className="w-4 h-4" />{t("Try again", "حاول مرة أخرى")}</button>
                </>}
                {(outcome === "slow" || outcome === "unknown") && <>
                  <CalendarClock className="w-12 h-12 text-amber-500" />
                  <h2 className="rqx-strong font-extrabold text-lg">{t("Still waiting for Paymob", "ما زلنا ننتظر Paymob")}</h2>
                  <p className="rqx-sub text-sm max-w-md">{t("If you paid, your plan switches on as soon as Paymob confirms, and we email your receipt. You can check again now.", "إذا دفعت، تُفعّل خطتك فور تأكيد Paymob ونرسل لك الإيصال. يمكنك التحقق مرة أخرى الآن.")}</p>
                  <div className="flex gap-2 mt-2">
                    <button className="rqx-btn" onClick={() => setOutcome("waiting")}><RefreshCw className="w-4 h-4" />{t("Check again", "تحقّق مرة أخرى")}</button>
                    <GhostButton onClick={restart}>{t("Start over", "ابدأ من جديد")}</GhostButton>
                  </div>
                </>}
              </GlassCard>
            )}
          </Body>

          {/* Payment history */}
          <GlassCard className="space-y-3">
            <h2 className="rqx-strong font-bold flex items-center gap-2"><Receipt className="w-4 h-4" />{t("Payments", "المدفوعات")}</h2>
            {history.loading ? <Loader2 className="w-4 h-4 animate-spin rqx-sub" /> : !(history.data ?? []).length ? (
              <p className="rqx-sub text-sm">{t("No payments yet. Your receipts will show here.", "لا توجد مدفوعات بعد. ستظهر إيصالاتك هنا.")}</p>
            ) : (
              <ul className="divide-y divide-slate-500/15">
                {(history.data ?? []).map((h) => (
                  <li key={h.id} className="py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
                    <span className="min-w-0">
                      <span className="rqx-strong font-semibold">{(isAr ? h.planNameAr : h.planNameEn) ?? t("Subscription", "اشتراك")}</span>
                      <span className="rqx-sub"> · {date(h.createdAt)}</span>
                    </span>
                    <span className="flex items-center gap-3 ms-auto">
                      <span className={`text-xs font-bold ${h.status === "success" ? "text-emerald-500" : h.status === "refunded" ? "text-amber-500" : "text-rose-500"}`}>
                        {h.status === "success" ? t("Paid", "مدفوع") : h.status === "refunded" ? t("Refunded", "مسترد") : t("Failed", "فشل")}
                      </span>
                      <span className="rqx-strong font-bold whitespace-nowrap">{egp(h.amountEgp)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </>
      )}

      <p className="rqx-sub text-xs flex items-center justify-center gap-1.5 text-center">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        {t("Payments are processed by Paymob. Raqimo never stores your card details.", "تتم المدفوعات عبر Paymob. لا يخزن رقيمو بيانات بطاقتك.")}
        {error && step !== "review" && <span className="text-rose-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{error}</span>}
      </p>
    </div>
  );
};

const Row: React.FC<{ k: string; v: string; strong?: boolean }> = ({ k, v, strong }) => (
  <div className="flex items-start justify-between gap-4 py-2.5">
    <dt className="rqx-sub">{k}</dt>
    <dd className={`text-end ${strong ? "rqx-strong font-extrabold" : "rqx-strong font-semibold"}`}>{v}</dd>
  </div>
);

const PlanCard: React.FC<{
  plan: BillingPlan; isAr: boolean; popular: boolean; current: boolean; selected: boolean; price: string; disabled: boolean; onChoose: () => void;
}> = ({ plan, isAr, popular, current, selected, price, disabled, onChoose }) => {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return (
    <div className={`relative rounded-3xl p-[1.5px] ${popular || selected ? "bg-brand-gradient" : "bg-slate-500/20"}`}>
      <GlassCard className="h-full !rounded-[calc(1.5rem-1.5px)] flex flex-col gap-3">
        {popular && (
          <span className="absolute -top-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 px-3 py-1 rounded-full bg-brand-gradient text-white text-[11px] font-extrabold whitespace-nowrap shadow-lg shadow-sky-500/25">
            {t("Most popular", "الأكثر اختيارًا")}
          </span>
        )}
        <div className="flex items-center justify-between gap-2 pt-1">
          <h3 className="rqx-strong font-extrabold text-lg">{isAr ? plan.nameAr : plan.nameEn}</h3>
          {current && <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold">{t("Your plan", "خطتك")}</span>}
        </div>
        <p className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-3xl font-black rqx-strong whitespace-nowrap">{price}</span>
          <span className="rqx-sub text-sm">/ {t("month", "شهريًا")}</span>
        </p>
        <ul className="space-y-1.5 text-sm rqx-sub flex-1">
          {(isAr ? plan.featuresAr : plan.featuresEn).map((f) => (
            <li key={f} className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /><span>{f}</span></li>
          ))}
        </ul>
        {popular ? (
          <button className="rqx-btn w-full" disabled={disabled} onClick={onChoose}>
            {current ? t("Current plan", "خطتك الحالية") : t(`Choose ${plan.nameEn}`, `اختر ${plan.nameAr}`)}
          </button>
        ) : (
          <button onClick={onChoose} disabled={disabled}
            className="h-11 w-full rounded-[14px] border border-sky-500/50 text-sky-500 font-bold text-sm hover:bg-sky-500/10 disabled:opacity-45 disabled:cursor-not-allowed">
            {current ? t("Current plan", "خطتك الحالية") : t(`Choose ${plan.nameEn}`, `اختر ${plan.nameAr}`)}
          </button>
        )}
      </GlassCard>
    </div>
  );
};
