import React, { useMemo, useRef, useState } from "react";
import { Minus, Plus, Printer, Repeat, RotateCcw, Search } from "lucide-react";
import { osApi, PosReturn, ReturnLine, ReturnLookup } from "../../../lib/osApi";
import { ActionError, Field, GhostButton, Modal, inputCls, useAccess, useAction, useLang } from "../shared";
import { ReturnPick, pickQty, returnable, returnValue } from "../../../features/pos/register";
import type { ReceiptDoc } from "../../../features/pos/printReceipt";
import { ReceiptPaper, type ReceiptPaperHandle } from "../../../features/pos/ReceiptPaper";
import { PAYMENT_METHOD_LABELS } from "../../../utils/formatters";
import type { PaymentMethod } from "../../../types";

/** What the till needs to ring up an exchange: the credit and the lines going back. */
export interface ExchangeDraft {
  orderId: string; invoiceNumber: string | null; lines: ReturnLine[]; reason?: string;
  credit: number; currency: string; items: string[];
}

const METHODS: [string, string, string][] = [["cash", "Cash", "نقدي"], ["card", "Card", "بطاقة"], ["instapay", "InstaPay", "إنستاباي"], ["mobile_wallet", "Wallet", "محفظة"]];

export const methodLabel = (isAr: boolean, m: string | null | undefined) => {
  if (!m) return "";
  const l = PAYMENT_METHOD_LABELS[m as PaymentMethod];
  return l ? (isAr ? l.ar : l.en) : m;
};

/**
 * Returns and exchanges, always against the original sale: find it by the
 * invoice or order number on the receipt, choose what comes back, then give
 * the money back (printed return receipt) or exchange it for other items.
 */
export const ReturnDialog: React.FC<{ open: boolean; onClose: () => void; onExchange: (d: ExchangeDraft) => void; onRefunded?: () => void }> = ({
  open, onClose, onExchange, onRefunded,
}) => {
  const { t, money, isAr, date, time } = useLang();
  const { ctx } = useAccess();
  const [code, setCode] = useState("");
  const [sale, setSale] = useState<ReturnLookup | null>(null);
  const [missing, setMissing] = useState(false);
  const [picks, setPicks] = useState<ReturnPick[]>([]);
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState("cash");
  const [done, setDone] = useState<PosReturn | null>(null);
  const paper = useRef<ReceiptPaperHandle>(null);
  const act = useAction();

  const reset = () => { setCode(""); setSale(null); setMissing(false); setPicks([]); setReason(""); setMethod("cash"); setDone(null); };
  const close = () => { reset(); onClose(); };

  const find = async () => {
    if (!code.trim()) return;
    setMissing(false); setSale(null);
    const r = await act.run(() => osApi.commerce.returnLookup(code.trim()));
    if (!r.success) return;
    if (!r.data) { setMissing(true); return; }
    setSale(r.data);
    setPicks(r.data.lines.map((l) => ({ orderItemId: l.orderItemId, description: l.description, unitPrice: Number(l.unitPrice), quantity: Number(l.quantity), returned: Number(l.returned), take: 0, vatRate: l.vatRate == null ? undefined : Number(l.vatRate) })));
  };

  const chosen = picks.filter((p) => p.take > 0);
  const value = sale ? returnValue(chosen, sale.vatRate) : null;
  const paid = sale?.invoiceStatus === "paid";
  const nothingLeft = !!sale && picks.every((p) => returnable(p) === 0);
  const lines: ReturnLine[] = chosen.map((p) => ({ orderItemId: p.orderItemId, quantity: p.take }));
  const setTake = (i: number, n: number) => setPicks(picks.map((p, j) => (j === i ? { ...p, take: pickQty(p, n) } : p)));

  const refund = async () => {
    if (!sale || !lines.length) return;
    const r = await act.run(() => osApi.commerce.refund({ orderId: sale.orderId, lines, method, reason: reason.trim() || undefined }));
    if (r.success && r.data) { setDone(r.data); onRefunded?.(); }
  };
  const exchange = () => {
    if (!sale || !lines.length || !value) return;
    onExchange({ orderId: sale.orderId, invoiceNumber: sale.invoiceNumber, lines, reason: reason.trim() || undefined, credit: value.total, currency: sale.currency, items: chosen.map((p) => `${p.description} ×${p.take}`) });
    reset();
  };

  const doc = useMemo<ReceiptDoc | null>(() => {
    if (!done) return null;
    const shop = done.business;
    const cur = done.currency;
    return {
      rtl: isAr,
      title: t("Return receipt", "إيصال مرتجع"),
      business: (isAr ? shop?.nameAr || shop?.name : shop?.name) || ctx?.business.name || "Raqimo",
      meta: [
        [shop?.address, shop?.phone].filter(Boolean).join(" · "),
        shop?.taxNumber ? `${t("Tax reg. no.", "رقم التسجيل الضريبي")}: ${shop.taxNumber}` : "",
        `${t("Return", "مرتجع")} ${done.returnNumber}`,
        done.invoiceNumber ? `${t("Original invoice", "الفاتورة الأصلية")} ${done.invoiceNumber}` : "",
        `${date(done.createdAt)} · ${time(done.createdAt)}`,
        done.cashier ? `${t("Cashier", "الكاشير")}: ${done.cashier}` : "",
        done.reason ? `${t("Reason", "السبب")}: ${done.reason}` : "",
      ],
      lines: done.items.map((l) => ({ name: l.description, qty: `×${l.quantity}`, amount: money(l.lineTotal, cur) })),
      rows: [
        ...(done.vatAmount > 0 ? [
          { label: t("Subtotal", "المجموع الفرعي"), value: money(done.subtotal, cur) },
          { label: done.vatMixed ? t("VAT", "ضريبة القيمة المضافة") : t(`VAT (${done.vatRate}%)`, `ضريبة القيمة المضافة (${done.vatRate}%)`), value: money(done.vatAmount, cur) },
        ] : []),
        { label: t("Total returned", "إجمالي المرتجع"), value: money(done.total, cur), strong: true },
        { label: `${t("Refunded", "تم الرد")} · ${methodLabel(isAr, done.refundMethod)}`, value: money(done.refunded, cur) },
      ],
      footer: [t("Keep this receipt with your invoice", "احتفظ بهذا الإيصال مع فاتورتك"), ...(ctx?.business.receiptFooter?.trim() ? [ctx.business.receiptFooter.trim()] : []), "Raqimo"],
    };
  }, [done, isAr]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    return (
      <Modal open={open} onClose={close} title={t("Refund done", "تم رد المبلغ")} footer={<>
        <GhostButton onClick={() => paper.current?.print()}><Printer className="w-4 h-4" />{t("Print receipt", "طباعة الإيصال")}</GhostButton>
        <button className="rqx-btn" onClick={close}>{t("Done", "تم")}</button>
      </>}>
        <div className="space-y-1">
          <p className="rqx-strong text-3xl font-extrabold">{money(done.refunded, done.currency)}</p>
          <p className="text-amber-400 font-semibold">{t("Give back", "رُد للعميل")} · {methodLabel(isAr, done.refundMethod)}</p>
          <p className="rqx-sub">{done.returnNumber} · {t("stock returned to the shelf.", "عادت الكميات للمخزون.")}</p>
          {doc && <div className="pt-2"><ReceiptPaper ref={paper} doc={doc} title={t("Receipt preview", "معاينة الإيصال")} /></div>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={close} wide title={t("Returns and exchanges", "المرتجعات والاستبدال")} footer={sale && paid && !nothingLeft ? <>
      <GhostButton disabled={!lines.length || act.busy} onClick={exchange}><Repeat className="w-4 h-4" />{t("Exchange for other items", "استبدال بأصناف أخرى")}</GhostButton>
      <button className="rqx-btn" disabled={!lines.length || act.busy} onClick={() => void refund()}><RotateCcw className="w-4 h-4" />{t("Refund", "رد المبلغ")}{value && value.total > 0 ? ` · ${money(value.total, sale.currency)}` : ""}</button>
    </> : undefined}>
      <form className="flex gap-2 items-end" onSubmit={(e) => { e.preventDefault(); void find(); }}>
        <Field label={t("Invoice or order number on the receipt", "رقم الفاتورة أو الطلب على الإيصال")}>
          <input className={inputCls} value={code} autoFocus onChange={(e) => setCode(e.target.value)} placeholder="INV-2026-0001" />
        </Field>
        <button type="submit" className="rqx-btn mb-[1px]" disabled={!code.trim() || act.busy}><Search className="w-4 h-4" />{t("Find", "بحث")}</button>
      </form>
      {missing && <p className="text-rose-400 text-sm">{t("No sale has this number. Check the receipt and try again.", "لا يوجد بيع بهذا الرقم. راجع الإيصال وحاول مرة أخرى.")}</p>}
      {sale && (
        <div className="space-y-3">
          <div className="rqx-glass rounded-xl px-3 py-2 text-sm flex flex-wrap gap-x-4 gap-y-1">
            <span className="rqx-strong font-semibold">{sale.invoiceNumber ?? sale.orderNumber}</span>
            <span className="rqx-sub">{date(sale.issuedAt)}</span>
            <span className="rqx-sub">{sale.customer ?? t("Walk-in customer", "عميل بدون اسم")}</span>
            <span className="rqx-sub">{t("Total", "الإجمالي")} {money(sale.total, sale.currency)}</span>
            {sale.returnedTotal > 0 && <span className="text-amber-400">{t("Already returned", "سبق إرجاع")} {money(sale.returnedTotal, sale.currency)}</span>}
          </div>
          {!paid ? (
            <p className="text-rose-400 text-sm">{t("This sale is not fully paid yet. Record its payment before taking a return.", "هذا البيع غير مدفوع بالكامل. سجّل الدفع قبل قبول المرتجع.")}</p>
          ) : nothingLeft ? (
            <p className="text-amber-400 text-sm">{t("Everything on this sale has already been returned.", "تم إرجاع كل أصناف هذا البيع بالفعل.")}</p>
          ) : (
            <>
              <ul className="space-y-2">
                {picks.map((p, i) => {
                  const left = returnable(p);
                  return (
                    <li key={p.orderItemId} className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="truncate rqx-strong text-sm">{p.description}</p>
                        <p className="rqx-sub text-[11px]">{money(p.unitPrice, sale.currency)} · {t(`sold ${p.quantity}`, `المباع ${p.quantity}`)}{p.returned > 0 ? ` · ${t(`returned ${p.returned}`, `المرتجع ${p.returned}`)}` : ""}</p>
                      </div>
                      {left > 0 ? (
                        <>
                          <GhostButton aria-label={t("One less", "أقل")} className="!px-2" onClick={() => setTake(i, p.take - 1)}><Minus className="w-3 h-3" /></GhostButton>
                          <span className="w-8 text-center rqx-strong text-sm" aria-live="polite">{p.take}</span>
                          <GhostButton aria-label={t("One more", "أكثر")} className="!px-2" onClick={() => setTake(i, p.take + 1)}><Plus className="w-3 h-3" /></GhostButton>
                        </>
                      ) : <span className="rqx-sub text-xs">{t("returned", "مُرتجع")}</span>}
                    </li>
                  );
                })}
              </ul>
              {value && value.total > 0 && (
                <p className="text-sm flex justify-between border-t border-white/10 pt-2">
                  <span className="rqx-sub">{value.vat > 0 ? (value.vatMixed ? t("Value incl. VAT", "القيمة شاملة الضريبة") : t(`Value incl. VAT ${value.vatRate}%`, `القيمة شاملة الضريبة ${value.vatRate}%`)) : t("Value", "القيمة")}</span>
                  <span className="rqx-strong font-bold">{money(value.total, sale.currency)}</span>
                </p>
              )}
              <Field label={t("Reason (optional)", "السبب (اختياري)")}>
                <input className={inputCls} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder={t("e.g. wrong size", "مثال: مقاس غير مناسب")} />
              </Field>
              <div>
                <p className="rqx-sub text-xs mb-1">{t("Refund by", "طريقة الرد")}</p>
                <div role="radiogroup" aria-label={t("Refund by", "طريقة الرد")} className="grid grid-cols-4 gap-1.5">
                  {METHODS.map(([v, en, ar]) => (
                    <button key={v} role="radio" aria-checked={method === v} onClick={() => setMethod(v)}
                      className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${method === v ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-300" : "border-white/10 rqx-sub"}`}>{isAr ? ar : en}</button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
      <ActionError error={act.error} />
    </Modal>
  );
};
