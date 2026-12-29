import React from "react";
import { useCrm } from "../../os/crm/shared";
import { useLoad } from "../../os/hr/ui";
import { consentApi } from "./api";

const CHANNEL: [string, string, string][] = [["whatsapp", "WhatsApp", "واتساب"], ["messenger", "Messenger", "ماسنجر"], ["instagram", "Instagram", "إنستجرام"], ["email", "Email", "البريد"]];

/** May we send this person offers? Without a saved yes, Raqimo never does. Hidden on a server that does not know consents. */
export const ConsentCard: React.FC<{ customerId: string; canWrite?: boolean }> = ({ customerId, canWrite: allowed }) => {
  const { t, fail, pushToast, canWrite: mine } = useCrm();
  const canWrite = allowed ?? mine;
  const c = useLoad(() => consentApi.get(customerId).catch(() => null), [customerId]);
  if (!c.data) return null;
  const set = async (channel: string, granted: boolean) => {
    try { c.setData(await consentApi.add(customerId, { channel, granted, source: "in_person" })); pushToast(granted ? t("Saved: offers are welcome.", "تم الحفظ: يوافق على العروض.") : t("Saved: no offers.", "تم الحفظ: بدون عروض."), "success"); } catch (e) { fail(e); }
  };
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-black text-white">{t("Offers and news", "العروض والأخبار")}</h3>
      <p className="text-[11px] text-white/50">{t("Turn on only when the customer said yes. Order messages do not need this.", "فعّل فقط إذا وافق العميل. رسائل الطلبات لا تحتاج هذا.")}</p>
      <div className="flex flex-wrap gap-2">{CHANNEL.map(([k, en, ar]) => { const on = !!c.data!.latest[k]?.granted; return <button key={k} role="switch" aria-checked={on} disabled={!canWrite} onClick={() => void set(k, !on)} className={`rqx-chip min-h-11 ${on ? "is-on" : ""}`}>{t(en, ar)}</button>; })}</div>
    </section>
  );
};
