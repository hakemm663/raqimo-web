import { DateField } from "@/src/components/ui/date-field";
import { SelectField } from "@/src/components/ui/select-field";
import React, { useMemo, useState } from "react";
import { CalendarClock, PackagePlus, Plus, Trash2, X } from "lucide-react";
import { GlassCard, StatCard, StatusBadge, EmptyState } from "../../../components/v2/ui";
import { raqimoApi, type ProductBatch } from "../../../lib/api";
import { ProductThumb } from "../../../features/catalog/ProductThumb";
import { daysLeft, expiryBuckets } from "../../../features/catalog/expiry";
import { ActionError, Body, Field, GhostButton, Modal, inputCls, useAction, useLang, useLoad } from "../shared";

/**
 * Pharmacy stock by batch: what expires when, write-offs, and receiving a
 * supplier delivery with batch numbers and expiry dates. The till sells the
 * earliest expiry first and refuses expired stock (enforced in Postgres).
 */

export interface BatchProduct { id: string; name: string; variant_label?: string | null; track_batches?: boolean; parent_id?: string | null }

const label = (p: { name: string; variant_label?: string | null } | null | undefined) => (p ? (p.variant_label ? `${p.name} · ${p.variant_label}` : p.name) : "—");


export const ExpiryPanel: React.FC<{ writable: boolean; refreshKey: number; onChanged: () => void }> = ({ writable, refreshKey, onChanged }) => {
  const { t, date } = useLang();
  const list = useLoad(() => raqimoApi.listBatches({ within: 90 }), [refreshKey]);
  const [off, setOff] = useState<ProductBatch | null>(null);
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const act = useAction();
  const rows = list.data ?? [];
  const { expired, soon, later } = expiryBuckets(rows);
  const units = (bs: ProductBatch[]) => bs.reduce((a, b) => a + Number(b.qty_left), 0);

  const writeOff = async () => {
    if (!off) return;
    const n = qty === "" ? undefined : Number(qty);
    const r = await act.run(() => raqimoApi.writeOffBatch(off.id, { ...(n ? { qty: n } : {}), ...(note.trim() ? { note: note.trim() } : {}) }));
    if (r.success) { setOff(null); void list.reload(); onChanged(); }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label={t("Expired, still on the shelf", "منتهي الصلاحية وما زال موجودًا")} tone={expired.length ? "negative" : "default"}
          value={expired.length ? t(`${units(expired)} units`, `${units(expired)} وحدة`) : "0"} hint={expired.length ? t(`${expired.length} batches — write them off`, `${expired.length} تشغيلة — اشطبها`) : undefined} />
        <StatCard label={t("Expire within 30 days", "تنتهي خلال 30 يومًا")} tone={soon.length ? "warning" : "default"}
          value={soon.length ? t(`${units(soon)} units`, `${units(soon)} وحدة`) : "0"} hint={soon.length ? t("Sell these first", "بِعها أولًا") : undefined} />
        <StatCard label={t("Expire in 31–90 days", "تنتهي خلال 31–90 يومًا")} value={later.length ? t(`${units(later)} units`, `${units(later)} وحدة`) : "0"} />
      </div>
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !rows.length}
        emptyNode={<EmptyState icon={<CalendarClock className="w-6 h-6" />} title={t("Nothing expires in the next 90 days", "لا شيء تنتهي صلاحيته خلال 90 يومًا")} body={t("Receive stock with its expiry date below; batches close to expiry show here.", "استلم البضاعة بتاريخ صلاحيتها بالأسفل؛ التشغيلات القريبة من الانتهاء تظهر هنا.")} />}>
        <GlassCard className="!p-0 overflow-hidden">
          <ul className="divide-y divide-white/5">
            {rows.map((b) => {
              const d = daysLeft(b.expiry_date);
              return (
                <li key={b.id} className="flex items-center gap-3 p-3">
                  <ProductThumb name={b.product?.name ?? "?"} collection={b.product?.collection} image={b.product?.image_url} className="w-10 h-10" />
                  <span className="min-w-0 flex-1">
                    <b className="rqx-strong text-sm block truncate">{label(b.product)}{b.product?.rx_only && <span className="mx-1.5 text-[10px] text-rose-300">Rx</span>}</b>
                    <span className="rqx-sub text-xs">{t("Batch", "تشغيلة")} {b.batch_no ?? "—"} · {t("exp", "ينتهي")} {date(b.expiry_date)} · {t(`${b.qty_left} left`, `${b.qty_left} متبقي`)}</span>
                  </span>
                  <StatusBadge tone={d < 0 ? "negative" : d <= 30 ? "warning" : "info"}>
                    {d < 0 ? t("Expired", "منتهي") : d === 0 ? t("Today", "اليوم") : t(`${d} days`, `${d} يوم`)}
                  </StatusBadge>
                  {writable && <GhostButton className="!px-2.5 !py-1 text-xs" onClick={() => { setOff(b); setQty(""); setNote(""); act.setError(null); }}><Trash2 className="w-3.5 h-3.5" />{t("Write off", "شطب")}</GhostButton>}
                </li>
              );
            })}
          </ul>
        </GlassCard>
      </Body>

      <Modal open={!!off} onClose={() => setOff(null)} title={off ? t(`Write off ${label(off.product)}`, `شطب ${label(off.product)}`) : ""}
        footer={<><GhostButton onClick={() => setOff(null)}>{t("Keep", "إبقاء")}</GhostButton><button className="rqx-btn" disabled={act.busy} onClick={writeOff}><Trash2 className="w-4 h-4" />{t("Write off", "شطب")}</button></>}>
        {off && (
          <div className="space-y-3">
            <p className="rqx-sub text-sm">{t(`Batch ${off.batch_no ?? "—"}, expires ${date(off.expiry_date)}: ${off.qty_left} left. They leave stock and the ledger records why.`, `تشغيلة ${off.batch_no ?? "—"}، تنتهي ${date(off.expiry_date)}: متبقي ${off.qty_left}. تخرج من المخزون ويُسجَّل السبب.`)}</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t("How many", "كم وحدة")}><input className={inputCls} inputMode="decimal" placeholder={String(off.qty_left)} value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))} /></Field>
              <Field label={t("Reason (optional)", "السبب (اختياري)")}><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder={daysLeft(off.expiry_date) < 0 ? t("Expired", "منتهي الصلاحية") : t("Damaged, recalled…", "تالف، مسحوب…")} /></Field>
            </div>
            <ActionError error={act.error} />
          </div>
        )}
      </Modal>
    </div>
  );
};

type Line = { productId: string; qty: string; expiry: string; batchNo: string; cost: string };
const blank = (): Line => ({ productId: "", qty: "", expiry: "", batchNo: "", cost: "" });

/** A supplier delivery: one line per product and batch. */
export const ReceiveBatches: React.FC<{ products: readonly BatchProduct[]; onDone: () => void }> = ({ products, onDone }) => {
  const { t } = useLang();
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [saved, setSaved] = useState<string | null>(null);
  const act = useAction();
  // Styles with sizes hold no stock themselves: pick the size.
  const parents = useMemo(() => new Set(products.map((p) => p.parent_id).filter(Boolean)), [products]);
  const options = products.filter((p) => !parents.has(p.id));
  const set = (i: number, k: keyof Line, v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const ready = lines.filter((l) => l.productId && Number(l.qty) > 0 && l.expiry);
  const minDate = new Date().toLocaleDateString("en-CA");

  const save = async () => {
    setSaved(null);
    const items = ready.map((l) => ({
      productId: l.productId, qty: Number(l.qty), expiry: l.expiry,
      ...(l.batchNo.trim() ? { batchNo: l.batchNo.trim() } : {}), ...(l.cost !== "" ? { cost: Number(l.cost) } : {}),
    }));
    const r = await act.run(() => raqimoApi.receiveBatches(items));
    if (r.success) {
      setSaved(t(`${items.length} batch(es) received.`, `تم استلام ${items.length} تشغيلة.`));
      setLines([blank()]); onDone();
    }
  };

  return (
    <GlassCard className="space-y-3">
      <h3 className="font-bold rqx-strong flex items-center gap-2"><PackagePlus className="w-4 h-4" />{t("Receive a delivery (batch & expiry)", "استلام شحنة (التشغيلة والصلاحية)")}</h3>
      {lines.map((l, i) => (
        <div key={i} className="grid grid-cols-2 sm:grid-cols-[1.6fr_.7fr_1fr_1fr_.8fr_auto] gap-2 items-end">
          <div className="col-span-2 sm:col-span-1">
            <Field label={t("Product", "المنتج")}>
              <SelectField className={inputCls} value={l.productId} onChange={(e) => set(i, "productId", e.target.value)}>
                <option value="">—</option>
                {options.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
              </SelectField>
            </Field>
          </div>
          <Field label={t("Quantity", "الكمية")}><input className={inputCls} inputMode="decimal" value={l.qty} onChange={(e) => set(i, "qty", e.target.value.replace(/[^\d.]/g, ""))} /></Field>
          <Field label={t("Expiry date", "تاريخ الصلاحية")}><DateField className={inputCls} min={minDate} value={l.expiry} onChange={(e) => set(i, "expiry", e.target.value)} /></Field>
          <Field label={t("Batch no.", "رقم التشغيلة")}><input className={inputCls} value={l.batchNo} maxLength={60} onChange={(e) => set(i, "batchNo", e.target.value)} /></Field>
          <Field label={t("Cost each", "تكلفة الوحدة")}><input className={inputCls} inputMode="decimal" value={l.cost} onChange={(e) => set(i, "cost", e.target.value.replace(/[^\d.]/g, ""))} /></Field>
          <GhostButton aria-label={t("Remove line", "حذف السطر")} className="!px-2 justify-self-end" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}><X className="w-4 h-4" /></GhostButton>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <GhostButton onClick={() => setLines([...lines, blank()])} disabled={lines.length >= 50}><Plus className="w-4 h-4" />{t("Add a line", "إضافة سطر")}</GhostButton>
        <button className="rqx-btn" disabled={!ready.length || act.busy} onClick={save}><PackagePlus className="w-4 h-4" />{t(`Receive ${ready.length || ""}`.trim(), `استلام ${ready.length || ""}`.trim())}</button>
      </div>
      <ActionError error={act.error} />
      {saved && <p role="status" className="text-sm text-emerald-400">{saved}</p>}
    </GlassCard>
  );
};
