import React, { useState } from "react";
import { FileSpreadsheet, MapPin, PackageMinus, Pencil, Plus } from "lucide-react";
import { SelectField } from "@/src/components/ui/select-field";
import { apiRequest } from "../../lib/api";
import { osApi } from "../../lib/osApi";
import { useCrm } from "../../os/crm/shared";
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, tile, useLoad } from "../../os/hr/ui";
import { saveSheets } from "./exports";
import { ok } from "./model";
import { type CenterRow, materialsSheet, reportsApi } from "./reports";

type Period = { from: string; to: string };
/** What each site, branch, contract or campaign costs: the expenses given to it and the materials taken for it. */
export const Centers: React.FC<{ period: Period; canWrite: boolean; canTake: boolean; onChange: () => void }> = ({ period, canWrite, canTake, onChange }) => {
  const { t, money } = useCrm(); const d = useLoad(() => reportsApi.centers(period.from, period.to), [period.from, period.to]); const [open, setOpen] = useState<CenterRow | null>(null); const [form, setForm] = useState<"add" | "take" | CenterRow | null>(null); const done = () => { setForm(null); void d.reload(); onChange(); };
  const rows = d.data?.rows ?? []; const top = Math.max(...rows.map((r) => Number(r.total)), 1);
  return <section className="space-y-4">
    {canWrite && <div className="flex flex-wrap gap-2"><button type="button" className={`${btnPrimary} min-h-11`} onClick={() => setForm("add")}><Plus className="size-4" aria-hidden="true" />{t("Add a cost centre", "أضف مركز تكلفة")}</button>{canTake && rows.some((r) => r.isActive) && <button type="button" className={`${btnGhost} min-h-11`} onClick={() => setForm("take")}><PackageMinus className="size-4" aria-hidden="true" />{t("Take materials from stock", "صرف خامات من المخزن")}</button>}</div>}
    {!d.data ? (d.error ? <ErrorBox message={d.error} onRetry={d.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <div className={card}><Loading /></div>) : rows.length === 0 ? <div className={card}><Empty icon={<MapPin className="size-5" />} title={t("No cost centres yet", "لا توجد مراكز تكلفة بعد")} hint={t("Add one for each site, branch, contract or big client. Then choose it on every expense, and see what each one costs.", "أضف مركزًا لكل موقع أو فرع أو عقد أو عميل كبير. ثم اختره على كل مصروف، وستعرف تكلفة كل واحد.")} /></div> : <>
      <ul className="grid gap-3 lg:grid-cols-2">{rows.map((r) => <li key={r.id} className={`${card} !p-4 space-y-3`}>
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><b className="block truncate text-sm text-white" dir="auto">{r.name}</b>{r.project && <span className="text-[11px] text-white/60" dir="auto">{r.project}</span>} {!r.isActive && <Badge>{t("Finished", "منتهٍ")}</Badge>}</div><b className="shrink-0 text-base tabular-nums text-white"><bdi>{money(Number(r.total))}</bdi></b></div>
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full rq-inset" aria-hidden="true"><i className="bg-sky-500" style={{ width: `${(Math.max(0, Number(r.expenses)) / top) * 100}%` }} /><i className="bg-amber-500" style={{ width: `${(Math.max(0, Number(r.materials)) / top) * 100}%` }} /></div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/65"><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-sky-500" aria-hidden="true" />{t("Expenses", "مصروفات")} <bdi className="tabular-nums">{money(Number(r.expenses))}</bdi></span><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-amber-500" aria-hidden="true" />{t("Materials", "خامات")} <bdi className="tabular-nums">{money(Number(r.materials))}</bdi></span></p>
        <div className="flex gap-2"><button type="button" className={`${btnGhost} min-h-11`} onClick={() => setOpen(r)}>{t("Details", "التفاصيل")}</button>{canWrite && <button type="button" className={`${btnGhost} min-h-11`} aria-label={t(`Edit ${r.name}`, `تعديل ${r.name}`)} onClick={() => setForm(r)}><Pencil className="size-4" aria-hidden="true" /></button>}</div></li>)}</ul>
      {Number(d.data.noCenter) > 0 && <p className="text-xs text-white/65">{t(`${money(d.data.noCenter)} of expenses in this period has no cost centre.`, `${money(d.data.noCenter)} من مصروفات هذه الفترة بدون مركز تكلفة.`)}</p>}</>}
    {open && <Detail center={open} period={period} onClose={() => setOpen(null)} />}
    {(form === "add" || (form && typeof form === "object")) && <CenterForm center={typeof form === "object" ? form : null} onClose={() => setForm(null)} onDone={done} />}
    {form === "take" && <Take list={rows.filter((r) => r.isActive)} onClose={() => setForm(null)} onDone={done} />}
  </section>;
};

const Detail: React.FC<{ center: CenterRow; period: Period; onClose: () => void }> = ({ center, period, onClose }) => {
  const { t, isAr, money, fail } = useCrm(); const s = useLoad(() => reportsApi.center(center.id, period.from, period.to), [center.id, period.from, period.to]); const d = s.data;
  return <Modal title={center.name} onClose={onClose} wide>{!d ? (s.error ? <ErrorBox message={s.error} onRetry={s.reload} retryLabel={t("Retry", "إعادة المحاولة")} /> : <Loading />) : <>
    <div className={`${tile} flex items-center justify-between gap-3`}><span className="text-xs text-white/65">{t("Total cost in this period", "إجمالي التكلفة في هذه الفترة")}</span><b className="text-base tabular-nums text-white"><bdi>{money(Number(d.total))}</bdi></b></div>
    {center.accounts.length > 0 && <dl className="grid gap-2 sm:grid-cols-2">{center.accounts.map((a) => <div key={a.code} className="flex justify-between gap-3 text-xs"><dt className="text-white/65">{isAr ? a.name.ar : a.name.en}</dt><dd className="tabular-nums text-white"><bdi>{money(Number(a.amount))}</bdi></dd></div>)}</dl>}
    {d.expenses.length > 0 && <section><h3 className="mb-1 text-sm font-black text-white">{t("Expenses", "المصروفات")}</h3><ul className="divide-y divide-white/5">{d.expenses.map((e, i) => <li key={i} className="flex justify-between gap-3 py-2.5 text-xs"><span className="min-w-0"><b className="block truncate text-white" dir="auto">{e.memo}</b><span className="text-[11px] text-white/60">{fmtDate(e.day, isAr)}{e.supplier ? <> · <bdi>{e.supplier}</bdi></> : ""}</span></span><b className="shrink-0 tabular-nums text-white"><bdi>{money(Number(e.amount))}</bdi></b></li>)}</ul></section>}
    {d.materials.length > 0 && <section><div className="mb-1 flex items-center justify-between gap-3"><h3 className="text-sm font-black text-white">{t("Materials taken from stock", "خامات من المخزن")}</h3><button type="button" className={`${btnGhost} min-h-11`} onClick={() => void saveSheets([materialsSheet([d], isAr)], `raqimo-materials-${period.from}-${period.to}`).catch(fail)}><FileSpreadsheet className="size-4" aria-hidden="true" />Excel</button></div><ul className="divide-y divide-white/5">{d.materials.map((m) => <li key={m.product} className="flex justify-between gap-3 py-2.5 text-xs"><span className="min-w-0"><b className="block truncate text-white" dir="auto">{m.product}</b><span className="text-[11px] text-white/60">{t("Quantity", "الكمية")} {Number(m.qty).toLocaleString(isAr ? "ar-EG" : "en-US")} · {t("last", "آخر مرة")} {fmtDate(m.lastDay, isAr)}</span></span><b className="shrink-0 tabular-nums text-white"><bdi>{money(Number(m.amount))}</bdi></b></li>)}</ul></section>}
    {!d.expenses.length && !d.materials.length && <p className="text-sm text-white/65">{t("Nothing was given to this cost centre in this period.", "لم يُحمّل شيء على هذا المركز في هذه الفترة.")}</p>}</>}</Modal>;
};

const CenterForm: React.FC<{ center: CenterRow | null; onClose: () => void; onDone: () => void }> = ({ center, onClose, onDone }) => {
  const { t, fail, pushToast } = useCrm(); const [name, setName] = useState(center?.name ?? ""); const [active, setActive] = useState(center?.isActive ?? true); const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { if (center) await reportsApi.editCenter(center.id, { name: name.trim(), isActive: active }); else await reportsApi.addCenter(name.trim()); pushToast(t("Saved.", "تم الحفظ.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={center ? t("Edit the cost centre", "تعديل مركز التكلفة") : t("Add a cost centre", "أضف مركز تكلفة")} onClose={onClose}><form className="space-y-4" onSubmit={save}><Field label={t("Name", "الاسم")}><input className={`${input} min-h-11`} autoFocus required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Site 1, New branch", "مثال: موقع ١، الفرع الجديد")} /></Field>
    {center && <label className="flex min-h-11 items-center gap-2 text-xs text-white/80"><input type="checkbox" className="size-4" checked={active} onChange={(e) => setActive(e.target.checked)} />{t("Still running", "ما زال يعمل")}</label>}
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || name.trim().length < 2}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save", "حفظ")}</button></form></Modal>;
};

interface Goods { id: string; name: string; track_stock?: boolean; stock_qty?: number }
const stocked = async () => { const d = await ok(apiRequest<Goods[] | { data: Goods[] }>("/products?limit=500")); return (Array.isArray(d) ? d : d.data).filter((p) => p.track_stock); };
const Take: React.FC<{ list: CenterRow[]; onClose: () => void; onDone: () => void }> = ({ list, onClose, onDone }) => {
  const { t, fail, pushToast } = useCrm(); const found = useLoad(() => stocked(), []); const goods = found.data ?? []; const [center, setCenter] = useState(list[0]?.id ?? ""); const [product, setProduct] = useState(""); const [qty, setQty] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const p = goods.find((x) => x.id === product); const short = p && Number(qty) > Number(p.stock_qty ?? 0);
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await osApi.commerce.addStock({ productId: product, qtyChange: -Number(qty), reason: "adjustment", costCenterId: center, ...(note.trim() ? { note: note.trim() } : {}) }); pushToast(t("Materials recorded.", "تم تسجيل الخامات.")); onDone(); } catch (x) { fail(x); } finally { setBusy(false); } };
  return <Modal title={t("Take materials from stock", "صرف خامات من المخزن")} onClose={onClose}><form className="space-y-4" onSubmit={save}>
    <Field label={t("For which cost centre", "لأي مركز تكلفة")}><SelectField className={`${input} min-h-11`} value={center} onChange={(e) => setCenter(e.target.value)}>{list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField></Field>
    <Field label={t("Product", "الصنف")}><SelectField className={`${input} min-h-11`} value={product} onChange={(e) => setProduct(e.target.value)}><option value="">{t("Choose a product", "اختر صنفًا")}</option>{goods.map((x) => <option key={x.id} value={x.id}>{x.name} ({Number(x.stock_qty ?? 0)})</option>)}</SelectField></Field>
    <Field label={t("Quantity", "الكمية")}><input className={`${input} min-h-11 tabular-nums`} inputMode="decimal" required value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9.]/g, ""))} /></Field>
    {short && <p role="alert" className="text-xs text-amber-300">{t("There is less than this in stock.", "المتاح في المخزن أقل من ذلك.")}</p>}
    <Field label={t("Note (optional)", "ملاحظة (اختياري)")}><input className={`${input} min-h-11`} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    <button type="submit" className={`${btnPrimary} min-h-12 w-full text-sm`} disabled={busy || !center || !product || !(Number(qty) > 0) || !!short}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Take from stock", "اصرف من المخزن")}</button></form></Modal>;
};
