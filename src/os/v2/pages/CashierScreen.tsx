import React, { useCallback, useEffect, useState } from "react";
import { SignOutDialog } from "../../components/shared/SignOutDialog";
import { Clock, Globe, LogOut, Moon, Sun, Wallet, X } from "lucide-react";
import { GlassCard } from "../../../components/v2/ui";
import { CompanyMark } from "../../../components/CompanyMark";
import { useApp } from "../../../context/AppContext";
import { osApi, PosShift } from "../../../lib/osApi";
import { ActionError, Field, GhostButton, Modal, inputCls, useAccess, useAction, useLang } from "../shared";
import { PosRegister } from "./PosRegister";
import { PAYMENT_METHOD_LABELS } from "../../../utils/formatters";
import type { PaymentMethod } from "../../../types";

/**
 * The store computer's till, full screen: no sidebar, no AI button. A cashier
 * is kept here (it is all their role opens); an owner or manager comes here
 * from the store menu and can leave. Selling needs an open shift, so every
 * sale lands in someone's cash-drawer count.
 */
export const CashierScreen: React.FC<{ canExit: boolean; onExit: () => void }> = ({ canExit, onExit }) => {
  const app = useApp();
  const { t, time, isAr } = useLang();
  const { ctx } = useAccess();
  const [shift, setShift] = useState<PosShift | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const stay = useCallback(() => setLeaving(false), []);
  const [closed, setClosed] = useState<PosShift | null>(null);

  const load = useCallback(async () => {
    const r = await osApi.commerce.shift();
    if (r.success) { setShift(r.data ?? null); setState("ready"); setLoadError(null); }
    else { setState("error"); setLoadError(r.error ?? null); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const business = ctx?.business.name ?? "Raqimo";
  const who = ctx?.me.displayName ?? t("Cashier", "الكاشير");

  return (
    <div className="rq-app min-h-screen flex flex-col">
      <SignOutDialog open={leaving} isAr={isAr} onStay={stay} onLeave={() => { setLeaving(false); void app.signOut(); }} />
      <header className="flex flex-wrap items-center gap-3 px-4 sm:px-6 py-3 border-b border-white/10 rqx-glass !rounded-none">
        <CompanyMark name={business} logoUrl={ctx?.business.logoUrl} className="size-9" />
        <div className="min-w-0 me-auto">
          <p className="font-bold rqx-strong truncate">{business} · {t("Cashier screen", "شاشة الكاشير")}</p>
          <p className="rqx-sub text-xs truncate">
            {who}{shift ? ` · ${t("shift open since", "الوردية مفتوحة منذ")} ${time(shift.openedAt)}` : ""}
          </p>
        </div>
        {shift && (
          <GhostButton onClick={() => setClosing(true)}><Clock className="w-4 h-4" />{t("Shift & cash drawer", "الوردية والدرج")}</GhostButton>
        )}
        <GhostButton aria-label={t("Language", "اللغة")} onClick={() => app.setLanguage(isAr ? "en" : "ar")}><Globe className="w-4 h-4" />{isAr ? "EN" : "ع"}</GhostButton>
        <GhostButton aria-label={t("Theme", "المظهر")} onClick={() => app.setIsDark(!app.isDark)}>{app.isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}</GhostButton>
        {canExit
          ? <GhostButton onClick={onExit}><X className="w-4 h-4" />{t("Exit cashier screen", "خروج من شاشة الكاشير")}</GhostButton>
          : <GhostButton onClick={() => setLeaving(true)}><LogOut className="w-4 h-4" />{t("Sign out", "خروج")}</GhostButton>}
      </header>

      <main className="flex-1 p-3 sm:p-5">
        {state === "loading" && <p className="rqx-sub p-6" role="status">{t("Loading…", "جارٍ التحميل…")}</p>}
        {state === "error" && (
          <GlassCard className="max-w-md mx-auto mt-10 space-y-3 text-center">
            <p className="rqx-strong font-semibold">{t("The register could not load.", "تعذر تحميل شاشة البيع.")}</p>
            {loadError && <p className="rqx-sub text-sm">{loadError}</p>}
            <button className="rqx-btn mx-auto" onClick={() => { setState("loading"); void load(); }}>{t("Try again", "حاول مرة أخرى")}</button>
          </GlassCard>
        )}
        {state === "ready" && !shift && !closed && <OpenShift onOpened={setShift} />}
        {state === "ready" && !shift && closed && <ShiftSummary shift={closed} onNew={() => setClosed(null)} onSignOut={canExit ? onExit : () => setLeaving(true)} canExit={canExit} />}
        {state === "ready" && shift && <PosRegister counter onSold={() => void load()} />}
      </main>

      {shift && closing && (
        <CloseShift shift={shift} onCancel={() => setClosing(false)} onClosed={(s) => { setClosing(false); setShift(null); setClosed(s); }} />
      )}
    </div>
  );

};

const OpenShift: React.FC<{ onOpened: (s: PosShift) => void }> = ({ onOpened }) => {
  const { t } = useLang();
  const [cash, setCash] = useState("");
  const act = useAction();
  const open = async () => {
    const r = await act.run(() => osApi.commerce.openShift(Number(cash || 0)));
    if (r.success && r.data) onOpened(r.data);
  };
  return (
    <GlassCard className="max-w-md mx-auto mt-10 space-y-4">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-cyan-400/10 text-cyan-300 flex items-center justify-center"><Wallet className="w-5 h-5" /></span>
        <div>
          <h1 className="font-bold rqx-strong text-lg">{t("Open your shift", "افتح ورديتك")}</h1>
          <p className="rqx-sub text-sm">{t("Count the cash in the drawer before the first sale.", "عُدّ النقدية في الدرج قبل أول عملية بيع.")}</p>
        </div>
      </div>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void open(); }}>
        <Field label={t("Cash in the drawer now", "النقدية في الدرج الآن")}>
          <input className={inputCls} inputMode="decimal" autoFocus value={cash} placeholder="0" onChange={(e) => setCash(e.target.value.replace(/[^\d.]/g, ""))} />
        </Field>
        <ActionError error={act.error} />
        <button type="submit" className="rqx-btn w-full justify-center" disabled={act.busy}>{t("Open shift and start selling", "افتح الوردية وابدأ البيع")}</button>
      </form>
    </GlassCard>
  );
};

const methodName = (isAr: boolean, m: string) => {
  const l = PAYMENT_METHOD_LABELS[m as PaymentMethod];
  return l ? (isAr ? l.ar : l.en) : m;
};

const Row: React.FC<{ k: string; v: string; tone?: string }> = ({ k, v, tone }) => (
  <div className="flex justify-between gap-3 py-1"><span className="rqx-sub text-sm">{k}</span><span className={`font-semibold ${tone ?? "rqx-strong"}`}>{v}</span></div>
);

const CloseShift: React.FC<{ shift: PosShift; onCancel: () => void; onClosed: (s: PosShift) => void }> = ({ shift, onCancel, onClosed }) => {
  const { t, money, isAr, date, time } = useLang();
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");
  const act = useAction();
  const diff = counted === "" ? null : Math.round((Number(counted) - shift.expectedCash) * 100) / 100;
  const close = async () => {
    if (counted === "") return;
    const r = await act.run(() => osApi.commerce.closeShift(Number(counted), notes.trim() || undefined));
    if (r.success && r.data) onClosed(r.data);
  };
  return (
    <Modal open onClose={onCancel} title={t("Shift and cash drawer", "الوردية ودرج النقدية")} footer={<>
      <GhostButton onClick={onCancel}>{t("Keep selling", "متابعة البيع")}</GhostButton>
      <button className="rqx-btn !bg-none !bg-rose-600" disabled={counted === "" || act.busy} onClick={() => void close()}>{t("Close shift", "إغلاق الوردية")}</button>
    </>}>
      <div className="rqx-glass rounded-xl p-4 grid sm:grid-cols-2 gap-x-6">
        <Row k={t("Opened", "وقت الفتح")} v={`${date(shift.openedAt)} · ${time(shift.openedAt)}`} />
        <Row k={t("Sales", "عدد العمليات")} v={String(shift.salesCount)} />
        <Row k={t("Opening cash", "الرصيد الافتتاحي")} v={money(shift.openingCash)} />
        <Row k={t("Cash sales", "مبيعات الكاش")} v={money(shift.cashSales)} tone="text-emerald-400" />
        {Object.entries(shift.byMethod).filter(([m]) => m !== "cash").map(([m, v]) => <Row key={m} k={methodName(isAr, m)} v={money(v)} />)}
        {(shift.cashRefunds ?? 0) > 0 && <Row k={t("Cash refunds", "مردودات نقدية")} v={`−${money(shift.cashRefunds)}`} tone="text-amber-400" />}
        {(shift.otherRefunds ?? 0) > 0 && <Row k={t("Card & wallet refunds", "مردودات بطاقات ومحافظ")} v={`−${money(shift.otherRefunds)}`} />}
        <div className="sm:col-span-2 mt-1 pt-2 border-t border-white/10">
          <Row k={t("Expected cash in drawer", "النقدية المتوقعة بالدرج")} v={money(shift.expectedCash)} tone="text-amber-400" />
        </div>
      </div>
      <Field label={t("Cash you counted", "النقدية المعدودة فعليًا")}>
        <input className={inputCls} inputMode="decimal" autoFocus value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^\d.]/g, ""))} />
      </Field>
      {diff !== null && (
        <p className={`text-sm font-semibold ${diff === 0 ? "text-emerald-400" : "text-rose-400"}`}>
          {diff === 0 ? t("The drawer matches.", "الدرج مطابق.") : diff < 0 ? t(`Short by ${money(-diff)}`, `عجز ${money(-diff)}`) : t(`Over by ${money(diff)}`, `زيادة ${money(diff)}`)}
        </p>
      )}
      <Field label={t("Notes (optional)", "ملاحظات (اختياري)")}>
        <input className={inputCls} value={notes} maxLength={500} placeholder={t("e.g. cash handed to the manager", "مثال: تسليم النقدية لمدير الفرع")} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <ActionError error={act.error} />
    </Modal>
  );
};

const ShiftSummary: React.FC<{ shift: PosShift; canExit: boolean; onNew: () => void; onSignOut: () => void }> = ({ shift, canExit, onNew, onSignOut }) => {
  const { t, money } = useLang();
  const diff = shift.difference ?? 0;
  return (
    <GlassCard className="max-w-md mx-auto mt-10 space-y-3">
      <h1 className="font-bold rqx-strong text-lg">{t("Shift closed", "تم إغلاق الوردية")}</h1>
      <div>
        <Row k={t("Sales", "عدد العمليات")} v={String(shift.salesCount)} />
        <Row k={t("Cash sales", "مبيعات الكاش")} v={money(shift.cashSales)} />
        <Row k={t("Card & wallets", "البطاقات والمحافظ")} v={money(shift.otherSales)} />
        {(shift.returnsCount ?? 0) > 0 && <Row k={t("Returns", "المرتجعات")} v={String(shift.returnsCount)} />}
        {(shift.cashRefunds ?? 0) > 0 && <Row k={t("Cash refunds", "مردودات نقدية")} v={`−${money(shift.cashRefunds)}`} tone="text-amber-400" />}
        <Row k={t("Expected cash", "النقدية المتوقعة")} v={money(shift.expectedCash)} />
        <Row k={t("Counted", "المعدود")} v={money(shift.countedCash ?? 0)} />
        <Row k={t("Difference", "الفرق")} v={money(diff)} tone={diff === 0 ? "text-emerald-400" : "text-rose-400"} />
      </div>
      {Math.abs(diff) >= 1 && <p className="rqx-sub text-xs">{t("Your manager has been notified of the difference.", "تم إبلاغ المدير بالفرق.")}</p>}
      <div className="flex gap-2 pt-1">
        <button className="rqx-btn flex-1 justify-center" onClick={onNew}>{t("Open a new shift", "فتح وردية جديدة")}</button>
        <GhostButton className="flex-1 justify-center" onClick={onSignOut}>{canExit ? t("Exit", "خروج") : t("Sign out", "تسجيل الخروج")}</GhostButton>
      </div>
    </GlassCard>
  );
};
