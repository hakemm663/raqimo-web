import { SelectField } from "@/src/components/ui/select-field";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, Circle, Globe, Loader2, Lock, MinusCircle, Moon, Sparkles, Sun, X,
} from "lucide-react";
import { RaqimoLogo } from "../../os/components/RaqimoLogo";
import { useApp } from "../../context/AppContext";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import type { NavSectionId } from "../../os/types/shared";
import type { BusinessProfile, CurrencyCode } from "../../types";
import { GlassCard, LoadError } from "../../components/v2/ui";
import { buildNav } from "../verticals/nav";
import { SHARED_TAIL, VERTICAL_LIST, VERTICALS, isBusinessType, type BusinessType } from "../verticals/registry";
import type { ModuleKey } from "../verticals/sections";
import { cleanPhone } from "../../lib/authMessages";
import { onboardingApi } from "./onboardingApi";
import {
  OPTIONAL_MODULES, firstAction, modulesToSave, optionalOn, stepTarget, type OnboardingSteps,
} from "./onboardingModel";

const SHARED_GROUP_IDS = new Set(SHARED_TAIL.map((g) => g.id));

type StepId = "type" | "profile" | "tools" | "preview" | "checklist";
/** Three screens to a first result. Choosing tools is a side road from the second one. */
const FLOW: StepId[] = ["type", "profile", "checklist"];
const CURRENCIES: CurrencyCode[] = ["EGP", "USD", "SAR", "AED", "EUR"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT =
  "w-full h-11 px-3.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-cyan-500/60 focus:ring-2 focus:ring-cyan-500/20";
const GHOST_BTN =
  "h-11 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
const PRIMARY_BTN = "rqx-btn h-11 inline-flex items-center justify-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed";

interface Props {
  open: boolean;
  /** Close without finishing ("Set up later"). */
  onClose: () => void;
  /** Leave the wizard and open a page (from the first-steps checklist). */
  onGo: (section: NavSectionId) => void;
}

/**
 * Business setup after sign-up: type → details (saved with the usual tools of
 * that type) → first result. Tools and preview are optional. Saves through the
 * real API only: the business profile
 * (PATCH /businesses/:id), type + modules (PATCH /workspace/profile) and the
 * per-type checklist (/workspace/onboarding-steps). Every step can be left.
 */
export const OnboardingWizard: React.FC<Props> = ({ open, onClose, onGo }) => {
  const app = useApp();
  const { businessType, canSwitchType, serverModules, serverRole, refreshWorkspaceContext } = useWorkspace();
  // An account runs one kind of business: once chosen, only the tools can change.
  const typeLocked = !!businessType && !canSwitchType;
  const isAr = app.language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);

  const [step, setStep] = useState<StepId>("type");
  const [type, setType] = useState<BusinessType | null>(isBusinessType(businessType) ? businessType : null);

  // Profile draft (prefilled from the real business profile).
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("EGP");

  // Modules
  const [presets, setPresets] = useState<Record<string, string[]> | null>(null);
  const [presetsError, setPresetsError] = useState(false);
  const [base, setBase] = useState<string[]>([]);
  const [chosen, setChosen] = useState<ModuleKey[]>([]);

  // Checklist
  const [checklist, setChecklist] = useState<OnboardingSteps | null>(null);
  const [checklistError, setChecklistError] = useState(false);
  const [busyStep, setBusyStep] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Fresh start each time it opens.
  useEffect(() => {
    if (!open) return;
    setStep("type");
    setType(isBusinessType(businessType) ? businessType : null);
    setName(app.business.businessName || "");
    setPhone(app.business.phone || "");
    setEmail(app.business.email || "");
    setAddress(app.business.address || "");
    setCurrency((app.business.defaultCurrency as CurrencyCode) || "EGP");
    setError(null);
    setChecklist(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadPresets = useCallback(async () => {
    setPresetsError(false);
    const res = await onboardingApi.presets();
    if (res.success && res.data?.typePresets) setPresets(res.data.typePresets);
    else setPresetsError(true);
  }, []);
  useEffect(() => {
    if (open && !presets) void loadPresets();
  }, [open, presets, loadPresets]);

  const loadChecklist = useCallback(async () => {
    setChecklistError(false);
    const res = await onboardingApi.steps();
    if (res.success && res.data) setChecklist(res.data);
    else setChecklistError(true);
  }, []);

  // Focus the step title for screen readers and keyboard users.
  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open, step]);

  // Escape = set up later; Tab stays inside the wizard (the page behind is inert to keyboards).
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, textarea, [href], [tabindex]:not([tabindex="-1"])'),
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const inside = dialogRef.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  const vertical = type ? VERTICALS[type] : null;
  const savedModules = useMemo(() => modulesToSave(base, chosen), [base, chosen]);
  const preview = useMemo(
    () => (type ? buildNav({ businessType: type, role: serverRole ?? "owner", modules: savedModules }) : []),
    [type, serverRole, savedModules],
  );

  const previewOwn = preview.filter((g) => !SHARED_GROUP_IDS.has(g.id) && g.id !== "more");
  const previewShared = preview.filter((g) => SHARED_GROUP_IDS.has(g.id));
  const previewMore = preview.find((g) => g.id === "more")?.items.length ?? 0;

  if (!open) return null;

  const index = step === "tools" || step === "preview" ? 1 : FLOW.indexOf(step);
  const visibleSteps = FLOW.length;

  // ── Step transitions ──────────────────────────────────────────────────────
  const fromType = () => {
    if (!type) return;
    // Same type as today → start from the modules the business already has.
    const current = type === businessType && serverModules?.length ? serverModules : null;
    const start = current ?? presets?.[type] ?? [];
    setBase(start);
    setChosen(optionalOn(start));
    setError(null);
    setStep("profile");
  };

  const fromProfile = async (then: "save" | "tools") => {
    setError(null);
    if (!name.trim()) return setError(t("Enter your business name.", "اكتب اسم نشاطك التجاري."));
    if (email.trim() && !EMAIL_RE.test(email.trim())) return setError(t("That email doesn't look right.", "البريد الإلكتروني غير صحيح."));
    const tel = cleanPhone(phone);
    if (tel === null) return setError(t("This phone number is not complete. Example: 01012345678", "رقم الهاتف غير مكتمل. مثال: 01012345678"));
    const b = app.business;
    const changes: Partial<BusinessProfile> = {};
    if (name.trim() !== (b.businessName || "")) changes.businessName = name.trim();
    if (tel !== (b.phone || "")) changes.phone = tel;
    if (email.trim() !== (b.email || "")) changes.email = email.trim();
    if (address.trim() !== (b.address || "")) changes.address = address.trim();
    if (currency !== b.defaultCurrency) changes.defaultCurrency = currency;
    if (Object.keys(changes).length) {
      setSaving(true);
      const res = await app.updateBusinessProfile(changes);
      setSaving(false);
      if (!res.success) {
        return setError(typeof res.error === "string" ? res.error : t("We couldn't save your profile. Try again.", "تعذّر حفظ ملفك. حاول مرة أخرى."));
      }
    }
    if (then === "tools") setStep("tools");
    else await saveWorkspace();
  };

  const saveWorkspace = async () => {
    if (!type) return;
    setError(null);
    setSaving(true);
    const res = await onboardingApi.saveType(type, savedModules);
    if (!res.success) {
      setSaving(false);
      return setError(res.error || t("We couldn't save your setup. Try again.", "تعذّر حفظ الإعداد. حاول مرة أخرى."));
    }
    await refreshWorkspaceContext();
    setSaving(false);
    setStep("checklist");
    void loadChecklist();
  };

  const toggleSkip = async (key: string, skipped: boolean) => {
    setBusyStep(key);
    const res = skipped ? await onboardingApi.unskip(key) : await onboardingApi.skip(key);
    setBusyStep(null);
    if (res.success && res.data) setChecklist(res.data);
    else setError(res.error || t("That didn't save. Try again.", "لم يتم الحفظ. حاول مرة أخرى."));
  };

  // ── Render helpers ────────────────────────────────────────────────────────
  const title = (en: string, ar: string, subEn?: string, subAr?: string) => (
    <div className="space-y-1.5">
      <h2 ref={titleRef} tabIndex={-1} className="rqx-title outline-none">{t(en, ar)}</h2>
      {subEn && <p className="rqx-sub max-w-2xl">{t(subEn, subAr ?? subEn)}</p>}
    </div>
  );
  const errorBox = error && (
    <p role="alert" className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2.5">{error}</p>
  );
  const back = (to: StepId) => (
    <button type="button" className={GHOST_BTN} onClick={() => { setError(null); setStep(to); }} disabled={saving}>
      <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
      {t("Back", "السابق")}
    </button>
  );
  const next = (onClick: () => void, children: React.ReactNode, disabled = false) => (
    <button type="button" className={PRIMARY_BTN} onClick={onClick} disabled={disabled || saving}>
      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
      {children}
      {!saving && <ArrowRight className="w-4 h-4 rtl:rotate-180" />}
    </button>
  );
  const footer = (left: React.ReactNode, right: React.ReactNode) => (
    <div className="flex items-center justify-between gap-3 pt-2">{left ?? <span />}{right}</div>
  );

  const body = (() => {
    switch (step) {
      case "type":
        return (
          <div className="space-y-5">
            {typeLocked
              ? title(
                  "Your kind of business",
                  "نوع نشاطك",
                  "It was set when you signed up. In the next steps you can still choose which tools are on.",
                  "تم تحديده عند التسجيل. في الخطوات التالية يمكنك اختيار الأدوات المفعّلة.",
                )
              : title(
                  "What kind of business do you run?",
                  "ما نوع نشاطك التجاري؟",
                  "Raqimo shapes your menu, words and first steps around it. Choose carefully: each Raqimo account runs one kind of business, and it stays once set.",
                  "سيُخصّص رقيمو القائمة والمصطلحات والخطوات الأولى حسب اختيارك. اختر بعناية: كل حساب في رقيمو يدير نوع نشاط واحدًا، ولا يتغيّر بعد تحديده.",
                )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" role="radiogroup" aria-label={t("Business type", "نوع النشاط")}>
              {VERTICAL_LIST.map((v) => {
                const Icon = v.icon;
                const selected = type === v.id;
                const locked = typeLocked && v.id !== businessType;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={locked}
                    onClick={() => setType(v.id)}
                    className={`text-start p-4 rounded-2xl border transition-colors flex gap-3 min-h-[88px] ${
                      selected ? "bg-cyan-500/10 border-cyan-500/60 cursor-pointer"
                        : locked ? "rq-panel border-white/10 opacity-40 cursor-not-allowed"
                        : "rq-panel border-white/10 hover:border-white/25 cursor-pointer"
                    }`}
                  >
                    <span className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-cyan-400 shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{isAr ? v.name.ar : v.name.en}</span>
                        {selected && <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />}
                      </span>
                      <span className="block text-[11px] text-white/60 mt-1 leading-relaxed">{isAr ? v.description.ar : v.description.en}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {typeLocked && (
              <p className="text-xs rqx-sub bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                {t(
                  "An account runs one kind of business. To run another kind, create a separate Raqimo account.",
                  "كل حساب يدير نوع نشاط واحدًا. لإدارة نوع آخر، أنشئ حسابًا منفصلًا في رقيمو.",
                )}
              </p>
            )}
            {businessType && type && type !== businessType && (
              <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2.5">
                {t(
                  "Changing your business type changes your menu and the tools switched on. Your data stays as it is.",
                  "تغيير نوع النشاط يغيّر القائمة والأدوات المفعّلة. بياناتك تبقى كما هي.",
                )}
              </p>
            )}
            {presetsError && (
              <p role="alert" className="text-xs text-rose-400">
                {t("We couldn't load the setup options.", "تعذّر تحميل خيارات الإعداد.")}{" "}
                <button type="button" className="underline font-bold cursor-pointer" onClick={() => void loadPresets()}>{t("Try again", "حاول مرة أخرى")}</button>
              </p>
            )}
            {footer(
              null,
              next(
                fromType,
                vertical ? t(`Continue as ${vertical.name.en}`, `متابعة كـ ${vertical.name.ar}`) : t("Continue", "متابعة"),
                !type || (!presets && !(type === businessType && serverModules?.length)),
              ),
            )}
          </div>
        );

      case "profile":
        return (
          <div className="space-y-5 max-w-2xl mx-auto">
            {title(
              "Your business details",
              "بيانات نشاطك",
              "These appear on your invoices and messages to customers.",
              "تظهر هذه البيانات في فواتيرك ورسائلك للعملاء.",
            )}
            <GlassCard className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2 space-y-1.5">
                <span className="rqx-label">{t("Business name", "اسم النشاط")} *</span>
                <input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} autoComplete="organization" required />
              </label>
              <label className="space-y-1.5">
                <span className="rqx-label">{t("Phone", "الهاتف")}</span>
                <input className={INPUT} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" dir="ltr" />
              </label>
              <label className="space-y-1.5">
                <span className="rqx-label">{t("Business email", "البريد الإلكتروني")}</span>
                <input className={INPUT} value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" dir="ltr" />
              </label>
              <label className="sm:col-span-2 space-y-1.5">
                <span className="rqx-label">{t("Address", "العنوان")}</span>
                <input className={INPUT} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" />
              </label>
              <label className="space-y-1.5">
                <span className="rqx-label">{t("Currency", "العملة")}</span>
                <SelectField className={INPUT} value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
                  {CURRENCIES.map((c) => <option key={c} value={c} className="rq-panel">{c}</option>)}
                </SelectField>
              </label>
            </GlassCard>
            {errorBox}
            {footer(back("type"), next(() => void fromProfile("save"), t("Set up my workspace", "جهّز مساحة عملي")))}
            <p className="text-sm text-white/65 text-center">
              {t(`You get the usual tools for ${vertical?.name.en ?? "your business"}.`, `ستحصل على الأدوات المعتادة لنشاط ${vertical?.name.ar ?? "ك"}.`)}{" "}
              <button type="button" className="underline font-semibold text-white/85 cursor-pointer" disabled={saving} onClick={() => void fromProfile("tools")}>{t("Choose them myself", "أختارها بنفسي")}</button>
            </p>
          </div>
        );

      case "tools":
        return (
          <div className="space-y-5 max-w-3xl mx-auto">
            {title(
              "Pick your tools",
              "اختر أدواتك",
              `We switched on the usual tools for ${vertical?.name.en ?? "your business"}. Turn anything on or off.`,
              `فعّلنا الأدوات المعتادة لنشاط ${vertical?.name.ar ?? "ك"}. فعّل أو أوقف ما تريد.`,
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OPTIONAL_MODULES.map((m) => {
                const on = chosen.includes(m.key);
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() => setChosen((c) => (on ? c.filter((k) => k !== m.key) : [...c, m.key]))}
                    className={`text-start p-4 rounded-2xl border transition-colors cursor-pointer flex items-start gap-3 min-h-[72px] ${
                      on ? "bg-cyan-500/10 border-cyan-500/50" : "rq-panel border-white/10 hover:border-white/25"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-9 h-5 rounded-full p-0.5 shrink-0 transition-colors ${on ? "bg-cyan-500" : "bg-slate-500/50"}`}
                    >
                      <span className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4 rtl:-translate-x-4" : ""}`} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-white">{isAr ? m.name.ar : m.name.en}</span>
                      <span className="block text-[11px] text-white/60 mt-0.5">{isAr ? m.detail.ar : m.detail.en}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-white/55 flex items-start gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-px" />
              <span>
                {t(
                  "Always included: invoices, payments, expenses, customers, products & services, reports, Raqimo AI, team and settings.",
                  "متاح دائماً: الفواتير والمدفوعات والمصروفات والعملاء والمنتجات والخدمات والتقارير وذكاء رقيمو والفريق والإعدادات.",
                )}
              </span>
            </p>
            {footer(back("profile"), next(() => setStep("preview"), t("Preview my workspace", "معاينة مساحة العمل")))}
          </div>
        );

      case "preview":
        return (
          <div className="space-y-5 max-w-3xl mx-auto">
            {title(
              "Here's your workspace",
              "هذه مساحة عملك",
              "This is the menu you and your team will see. Nothing is saved until you confirm.",
              "هذه هي القائمة التي ستراها أنت وفريقك. لن يُحفظ شيء قبل التأكيد.",
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {previewOwn.map((g) => (
                <GlassCard key={g.id} className="space-y-2.5">
                  <p className="rqx-eyebrow">{isAr ? g.ar : g.en}</p>
                  <ul className="space-y-1.5">
                    {g.items.map((it) => {
                      const Icon = it.icon;
                      return (
                        <li key={it.id} className="flex items-center gap-2 text-xs text-white/85">
                          <Icon className="w-3.5 h-3.5 text-white/50 shrink-0" />
                          <span>{isAr ? it.ar : it.en}</span>
                        </li>
                      );
                    })}
                  </ul>
                </GlassCard>
              ))}
            </div>
            {previewShared.length > 0 && (
              <p className="text-xs text-white/60">
                {t("Also in your menu: ", "وأيضاً في قائمتك: ")}
                <span className="text-white/85 font-bold">
                  {previewShared.map((g) => (isAr ? g.ar : g.en)).join(isAr ? "، " : " · ")}
                </span>
                {previewMore > 0 && (
                  <span>
                    {t(` — plus ${previewMore} more tools.`, ` — و${previewMore} أدوات أخرى.`)}
                  </span>
                )}
              </p>
            )}
            {errorBox}
            {footer(back("tools"), next(() => void saveWorkspace(), t("Set up my workspace", "جهّز مساحة عملي")))}
          </div>
        );

      case "checklist": {
        const steps = checklist?.steps ?? [];
        const now = checklist ? firstAction(checklist.businessType, steps) : null;
        const nowTarget = now && stepTarget(now.key);
        return (
          <div className="space-y-5 max-w-2xl mx-auto">
            {title(
              "Your workspace is ready",
              "مساحة عملك جاهزة",
              "Raqimo ticks each one off as soon as it's done in your account.",
              "يضع رقيمو علامة على كل خطوة بمجرد إتمامها في حسابك.",
            )}
            {checklistError ? (
              <LoadError isAr={isAr} onRetry={() => void loadChecklist()} />
            ) : !checklist ? (
              <GlassCard className="flex items-center justify-center py-10" role="status">
                <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                <span className="sr-only">{t("Loading…", "جارٍ التحميل…")}</span>
              </GlassCard>
            ) : (
              <>
                {now && nowTarget && (
                  <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-cyan-500/40">
                    <div>
                      <p className="rqx-eyebrow">{t("Start here", "ابدأ من هنا")}</p>
                      <p className="text-lg font-black text-white mt-1">{isAr ? now.labelAr : now.labelEn}</p>
                    </div>
                    <button type="button" className={PRIMARY_BTN} onClick={() => onGo(nowTarget)} data-testid="first-action">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />{t("Do it now", "نفّذها الآن")}
                    </button>
                  </GlassCard>
                )}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-white/60">
                    <span>{t("Progress", "التقدّم")}</span>
                    <span className="font-mono">{checklist.completionPercentage}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={checklist.completionPercentage}>
                    <div className="h-full bg-brand-gradient rounded-full transition-all" style={{ width: `${checklist.completionPercentage}%` }} />
                  </div>
                </div>
                <ul className="space-y-2">
                  {steps.filter((s) => s.key !== now?.key).map((s) => {
                    const target = stepTarget(s.key);
                    const done = s.status === "completed";
                    const skipped = s.status === "skipped";
                    return (
                      <li key={s.key} className="p-3.5 rounded-2xl rq-panel border border-white/10 flex items-center gap-3">
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" aria-label={t("Done", "تم")} />
                        ) : skipped ? (
                          <MinusCircle className="w-5 h-5 text-white/40 shrink-0" aria-label={t("Skipped", "تم التخطي")} />
                        ) : (
                          <Circle className="w-5 h-5 text-white/30 shrink-0" aria-label={t("To do", "متبقية")} />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-bold ${done || skipped ? "text-white/60" : "text-white"} ${skipped ? "line-through" : ""}`}>
                            {isAr ? s.labelAr : s.labelEn}
                          </p>
                          <p className="text-[11px] text-white/50">
                            {!done && !target
                              ? t("Not on Raqimo web yet — coming soon.", "غير متاح على رقيمو ويب بعد — قريباً.")
                              : s.required ? t("Recommended", "موصى بها") : t("Optional", "اختيارية")}
                          </p>
                        </div>
                        {!done && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!skipped && target && (
                              <button type="button" className={`${now ? GHOST_BTN : PRIMARY_BTN} h-9 px-3 text-xs`} onClick={() => onGo(target)}>
                                {t("Start", "ابدأ")}
                              </button>
                            )}
                            <button
                              type="button"
                              className={`${GHOST_BTN} h-9 px-3`}
                              onClick={() => void toggleSkip(s.key, skipped)}
                              disabled={busyStep === s.key}
                            >
                              {busyStep === s.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : skipped ? t("Undo", "تراجع") : t("Skip", "تخطي")}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {errorBox}
            {footer(null, <button type="button" className={GHOST_BTN} onClick={() => onGo("home")}>{t("Go to my workspace", "اذهب إلى مساحة عملي")}<ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /></button>)}
          </div>
        );
      }
    }
  })();

  return (
    <div ref={dialogRef} className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={t("Set up your business", "إعداد نشاطك")}>
      <div className="rq-canvas h-full overflow-y-auto">
        <header className="sticky top-0 z-10 rq-canvas border-b border-white/10 px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <RaqimoLogo className="w-9 h-9 shrink-0" />
            <div className="min-w-0 hidden sm:block">
              <p className="font-black text-sm tracking-wider text-white">RAQIMO</p>
              <p className="text-[10px] text-white/50 truncate">{t("Business setup", "إعداد النشاط")}</p>
            </div>
          </div>
          <div className={`flex items-center gap-2 text-[11px] text-white/60 ${isAr ? "" : "font-mono"}`} aria-live="polite">
              <span>{isAr ? `الخطوة ${index + 1} من ${visibleSteps}` : `Step ${index + 1} of ${visibleSteps}`}</span>
              <div className="hidden sm:block w-32 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-brand-gradient transition-all" style={{ width: `${Math.round(((index + 1) / visibleSteps) * 100)}%` }} />
              </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => app.setIsDark(!app.isDark)}
            className={`${GHOST_BTN} w-11 px-0`}
            aria-label={app.isDark ? t("Switch to light mode", "الوضع الفاتح") : t("Switch to dark mode", "الوضع الداكن")}
            title={app.isDark ? t("Switch to light mode", "الوضع الفاتح") : t("Switch to dark mode", "الوضع الداكن")}
          >
            {app.isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
          </button>
          <button
            type="button"
            onClick={() => app.setLanguage(isAr ? "en" : "ar")}
            className={`${GHOST_BTN} px-3`}
            aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
          >
            <Globe className="w-4 h-4 text-white/60" />
            <span>{isAr ? "EN" : "العربية"}</span>
          </button>
          <button type="button" onClick={onClose} disabled={saving} className={`${GHOST_BTN} px-3`}>
            {step === "checklist" ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {step === "checklist" || businessType ? t("Close", "إغلاق") : t("Set up later", "لاحقاً")}
            </span>
          </button>
          </div>
        </header>
        <main className="px-4 sm:px-8 py-6 sm:py-10">
          <div className="max-w-5xl mx-auto">{body}</div>
        </main>
      </div>
    </div>
  );
};
