import React, { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useCrm } from "../crm/shared";
import { btnGhost, btnPrimary, ErrorBox, Field, input, Loading, Modal, tile, useLoad } from "../hr/ui";
import { Channel, socialApi } from "./socialApi";

/** Connects the shop's products to a WhatsApp number, so they go out as real WhatsApp products with a cart. */
export const CatalogModal: React.FC<{ ch: Channel; onClose: () => void }> = ({ ch, onClose }) => {
  const { t, fail, pushToast } = useCrm();
  const now = useLoad(() => socialApi.catalog(ch.id), [ch.id]);
  const [id, setId] = useState<string | null>(null);
  const [show, setShow] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const d = now.data; const value = id ?? d?.catalogId ?? ""; const visible = show ?? (d?.catalogId ? d.visible : null) ?? true;
  const save = async (catalogId: string | null) => {
    setBusy(true);
    try {
      await socialApi.setCatalog(ch.id, { catalogId, ...(catalogId ? { visible } : {}) });
      pushToast(catalogId ? t("Saved. Products you send from this number now open as WhatsApp products.", "اتحفظ. المنتجات اللي بتبعتها من الرقم ده هتفتح كمنتجات واتساب.") : t("Off. Products go as pictures with buttons.", "اتقفل. المنتجات هتوصل كصور بأزرار."), "success");
      onClose();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(d!.feedUrl); pushToast(t("Address copied.", "تم نسخ العنوان."), "success"); } catch { pushToast(t("Could not copy. Select the address and copy it.", "تعذر النسخ. حدد العنوان وانسخه."), "warning"); } };
  return (
    <Modal title={`${t("WhatsApp catalogue", "كتالوج واتساب")} · ${ch.name}`} onClose={onClose} wide>
      <p className="text-xs text-white/65">{t("With a catalogue, a customer opens your product inside WhatsApp, fills a cart and sends you the order. Without one, products still go out as a picture with buttons.", "مع الكتالوج، العميل بيفتح المنتج جوه واتساب ويملأ السلة ويبعتلك الطلب. من غيره، المنتجات بتوصل برضه كصورة بأزرار.")}</p>
      {!d ? (now.error ? <ErrorBox message={now.error} onRetry={now.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(value.trim()); }}>
          <div className={`${tile} space-y-1 text-xs`}>
            <p className="font-bold text-white">{t(`${d.ready} of ${d.products} products are ready`, `${d.ready} من ${d.products} منتج جاهز`)}</p>
            {d.withoutPicture > 0 && <p className="text-amber-400">{t(`Without a JPG or PNG picture: ${d.withoutPicture}`, `من غير صورة JPG أو PNG: ${d.withoutPicture}`)}</p>}
            {d.withoutPrice > 0 && <p className="text-amber-400">{t(`Without a price: ${d.withoutPrice}`, `من غير سعر: ${d.withoutPrice}`)}</p>}
            {d.ready < d.products && <a className="inline-flex min-h-11 items-center font-bold underline" href="/app/products">{t("Open products", "افتح المنتجات")}</a>}
          </div>
          <ol className="list-decimal space-y-3 ps-5 text-xs text-white/80">
            <li className="space-y-2">
              <p>{t("In Meta Commerce Manager, make a catalogue. Under Data sources, choose a scheduled list and paste this address. Meta then reads your products by itself.", "من Meta Commerce Manager اعمل كتالوج. من مصادر البيانات اختار قائمة مجدولة والصق العنوان ده. بعدها Meta بتقرأ منتجاتك لوحدها.")}</p>
              <div className="flex gap-2"><input readOnly dir="ltr" className={`${input} min-h-11`} value={d.feedUrl} aria-label={t("Product list address", "عنوان قائمة المنتجات")} onFocus={(e) => e.target.select()} /><button type="button" className={`${btnGhost} min-h-11 shrink-0`} onClick={() => void copy()}><Copy className="size-3.5" />{t("Copy", "نسخ")}</button></div>
              <a className="inline-flex min-h-11 items-center gap-1 font-bold underline" href="https://business.facebook.com/commerce" target="_blank" rel="noreferrer">{t("Open Commerce Manager", "افتح Commerce Manager")}<ExternalLink className="size-3" /></a>
            </li>
            <li>{t("In WhatsApp Manager, connect that catalogue to this number's account.", "من WhatsApp Manager اربط الكتالوج بحساب الرقم ده.")}</li>
            <li className="space-y-2">
              <p>{t("Put the catalogue number here.", "اكتب رقم الكتالوج هنا.")}</p>
              {d.found.length > 0 && <div className="flex flex-wrap gap-2">{d.found.map((x) => <button key={x.id} type="button" aria-pressed={value === x.id} className={`${btnGhost} min-h-11`} onClick={() => setId(x.id)}>{value === x.id && <Check className="size-3.5" />}<bdi>{x.name}</bdi></button>)}</div>}
              <Field label={t("Catalogue number", "رقم الكتالوج")}><input className={`${input} min-h-11`} dir="ltr" inputMode="numeric" pattern="[0-9]{5,30}" value={value} onChange={(e) => setId(e.target.value.replace(/\D/g, ""))} placeholder="123456789012345" /></Field>
            </li>
          </ol>
          <label className="flex min-h-11 items-center gap-2 text-xs text-white/80"><input type="checkbox" className="size-4 accent-cyan-500" checked={visible} onChange={(e) => setShow(e.target.checked)} />{t("Show the catalogue on my WhatsApp profile", "أظهر الكتالوج في صفحة واتساب بتاعتي")}</label>
          <div className="flex flex-wrap justify-end gap-2">
            {d.catalogId && <button type="button" className={`${btnGhost} me-auto min-h-11`} disabled={busy} onClick={() => void save(null)}>{t("Stop using it", "أوقف استخدامه")}</button>}
            <button type="button" className={`${btnGhost} min-h-11`} onClick={onClose}>{t("Cancel", "إلغاء")}</button>
            <button type="submit" className={`${btnPrimary} min-h-11`} disabled={busy || !/^\d{5,30}$/.test(value.trim())}><Check className="size-3.5" />{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save", "حفظ")}</button>
          </div>
        </form>)}
    </Modal>
  );
};
