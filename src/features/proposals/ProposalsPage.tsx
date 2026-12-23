import { DateField } from "@/src/components/ui/date-field";
import React, { useEffect, useState } from "react";
import { Check, Edit3, FileSignature, FileText, Plus, Search, Send, Trash2, X, XCircle } from "lucide-react";
import { PageHeader } from "../../os/components/shared/PageHeader";
import { useApp } from "../../context/AppContext";
import { Badge, btnDanger, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, fmtDate, input, Loading, Modal, useLoad } from "../../os/hr/ui";
import { Drawer, Select, useCrm } from "../../os/crm/shared";
import { raqimoApi, type Proposal, type ProposalInput, type ProposalItem, type ProposalStatus } from "../../lib/api";

/**
 * Proposals / quotations (freelancer, agency, services, furniture).
 * Everything is the backend's: numbering, subtotal/total (Postgres trigger),
 * the status rules and the conversion into a real invoice.
 */

const STATUS: Record<ProposalStatus, { en: string; ar: string; tone: "grey" | "cyan" | "green" | "rose" | "amber" }> = {
  draft: { en: "Draft", ar: "مسودة", tone: "grey" },
  sent: { en: "Sent", ar: "مُرسل", tone: "cyan" },
  accepted: { en: "Accepted", ar: "مقبول", tone: "green" },
  rejected: { en: "Rejected", ar: "مرفوض", tone: "rose" },
  expired: { en: "Expired", ar: "منتهي", tone: "amber" },
  converted: { en: "Invoiced", ar: "تحوّل لفاتورة", tone: "green" },
};
const FILTERS: (ProposalStatus | "all")[] = ["all", "draft", "sent", "accepted", "rejected", "converted"];

const unwrap = async <T,>(p: Promise<{ success: boolean; data?: T; error?: string }>) => {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not complete the request.");
  return r.data as T;
};

function useProposalRoles() {
  const { role } = useCrm();
  return {
    canWrite: ["owner", "admin", "accountant", "sales"].includes(role ?? ""),
    canConvert: ["owner", "admin", "accountant"].includes(role ?? ""),
    canDelete: role === "owner" || role === "admin",
  };
}

const StatusBadge: React.FC<{ s: ProposalStatus }> = ({ s }) => {
  const { t } = useCrm();
  const v = STATUS[s] ?? STATUS.draft;
  return <Badge tone={v.tone}>{t(v.en, v.ar)}</Badge>;
};

// ── Form ────────────────────────────────────────────────────────────────────

type Row = { productId: string; description: string; quantity: string; unitPrice: string };
const emptyRow = (): Row => ({ productId: "", description: "", quantity: "1", unitPrice: "" });

const ProposalForm: React.FC<{ initial?: Proposal | null; onClose: () => void; onSaved: (p: Proposal) => void }> = ({ initial, onClose, onSaved }) => {
  const { t, currency, fail, pushToast } = useCrm();
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  useEffect(() => {
    raqimoApi.listCustomers({ limit: 100 }).then((r) => r.success && setCustomers(Array.isArray(r.data) ? r.data : r.data?.data ?? [])).catch(() => undefined);
    raqimoApi.listProducts({ limit: 100 }).then((r) => r.success && setProducts(Array.isArray(r.data) ? r.data : r.data?.data ?? [])).catch(() => undefined);
  }, []);
  const [f, setF] = useState({
    title: initial?.title ?? "", customerId: initial?.customer?.id ?? "", validUntil: initial?.valid_until ?? "",
    discount: initial && Number(initial.discount) > 0 ? String(initial.discount) : "", notes: initial?.notes ?? "",
  });
  const [rows, setRows] = useState<Row[]>(
    initial?.line_items?.length
      ? initial.line_items.map((i) => ({ productId: i.productId ?? "", description: i.description, quantity: String(i.quantity), unitPrice: String(i.unitPrice) }))
      : [emptyRow()],
  );
  const [busy, setBusy] = useState(false);
  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const pickProduct = (i: number, id: string) => {
    const p = products.find((x) => x.id === id);
    setRow(i, p ? { productId: id, description: p.name, unitPrice: String(p.unit_price ?? "") } : { productId: "" });
  };

  const save = async () => {
    if (!f.title.trim()) return pushToast(t("Give the proposal a title, e.g. “Website redesign”.", "اكتب عنوانًا للعرض، مثل «إعادة تصميم الموقع»."), "error");
    const items: ProposalItem[] = [];
    for (const r of rows) {
      if (!r.description.trim() && !r.unitPrice) continue;
      const quantity = Number(r.quantity), unitPrice = Number(r.unitPrice);
      if (!r.description.trim() || !(quantity > 0) || !(unitPrice >= 0) || r.unitPrice === "")
        return pushToast(t("Each line needs a description, a quantity above 0 and a price.", "كل بند يحتاج وصفًا وكمية أكبر من صفر وسعرًا."), "error");
      items.push({ ...(r.productId ? { productId: r.productId } : {}), description: r.description.trim(), quantity, unitPrice });
    }
    if (items.length === 0) return pushToast(t("Add at least one line.", "أضف بندًا واحدًا على الأقل."), "error");
    const body: ProposalInput = { title: f.title.trim(), items };
    if (f.customerId) body.customerId = f.customerId;
    if (f.validUntil) body.validUntil = f.validUntil;
    if (f.notes.trim()) body.notes = f.notes.trim();
    if (f.discount !== "") body.discount = Math.max(0, Number(f.discount));
    if (!initial) body.currency = currency;
    setBusy(true);
    try {
      const p = await unwrap(initial ? raqimoApi.updateProposal(initial.id, body) : raqimoApi.createProposal(body));
      pushToast(initial ? t("Proposal updated.", "تم تحديث العرض.") : t("Draft proposal saved.", "تم حفظ مسودة العرض."), "success");
      onSaved(p);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  return (
    <Modal title={initial ? t(`Edit ${initial.proposal_number}`, `تعديل ${initial.proposal_number}`) : t("New proposal", "عرض سعر جديد")} onClose={onClose} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Title *", "العنوان *")}><input className={input} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus maxLength={200} /></Field>
        <Field label={t("Client", "العميل")} hint={customers.length === 0 ? t("No clients yet — you can add one later.", "لا عملاء بعد — يمكنك الإضافة لاحقًا.") : undefined}>
          <Select value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}>
            <option value="">{t("No client yet", "بدون عميل")}</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label={t("Valid until", "صالح حتى")}><DateField className={input} value={f.validUntil} onChange={(e) => setF({ ...f, validUntil: e.target.value })} /></Field>
        <Field label={t(`Discount (${initial?.currency ?? currency})`, `الخصم (${initial?.currency ?? currency})`)}><input className={input} type="number" min={0} step="0.01" value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} /></Field>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-white/60">{t("What you will deliver", "ما ستقدمه")}</p>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-12 gap-2 items-start p-2.5 rounded-2xl bg-white/5 border border-white/5">
            {products.length > 0 && (
              <div className="col-span-12">
                <Select aria-label={t("Pick a service", "اختر خدمة")} value={r.productId} onChange={(e) => pickProduct(i, e.target.value)}>
                  <option value="">{t("Pick from your services… (optional)", "اختر من خدماتك… (اختياري)")}</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </div>
            )}
            <input aria-label={t("Description", "الوصف")} placeholder={t("Description", "الوصف")} className={`${input} col-span-12 sm:col-span-6`} value={r.description} maxLength={300} onChange={(e) => setRow(i, { description: e.target.value })} />
            <input aria-label={t("Quantity", "الكمية")} placeholder={t("Qty", "الكمية")} className={`${input} col-span-4 sm:col-span-2`} type="number" min={0} step="any" value={r.quantity} onChange={(e) => setRow(i, { quantity: e.target.value })} />
            <input aria-label={t("Unit price", "سعر الوحدة")} placeholder={t("Price", "السعر")} className={`${input} col-span-6 sm:col-span-3`} type="number" min={0} step="0.01" value={r.unitPrice} onChange={(e) => setRow(i, { unitPrice: e.target.value })} />
            <button type="button" aria-label={t("Remove line", "حذف البند")} disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}
              className="col-span-2 sm:col-span-1 h-full min-h-9 rounded-xl bg-white/5 text-white/50 hover:text-rose-400 flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:pointer-events-none"><X className="w-4 h-4" /></button>
          </div>
        ))}
        <button type="button" className={btnGhost} onClick={() => setRows([...rows, emptyRow()])}><Plus className="w-3.5 h-3.5" />{t("Add line", "إضافة بند")}</button>
        <p className="text-[11px] text-white/40">{t("Prices are before VAT. Raqimo works out the totals when you save, and adds VAT on the invoice.", "الأسعار قبل الضريبة. يحسب رقيمو الإجمالي عند الحفظ ويضيف الضريبة في الفاتورة.")}</p>
      </div>

      <Field label={t("Notes for the client", "ملاحظات للعميل")}><textarea className={`${input} min-h-20`} maxLength={2000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      <div className="flex justify-end gap-2">
        <button className={btnGhost} onClick={onClose}>{t("Cancel", "إلغاء")}</button>
        <button className={btnPrimary} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{initial ? t("Save changes", "حفظ التغييرات") : t("Save draft", "حفظ كمسودة")}</button>
      </div>
    </Modal>
  );
};

// ── Detail drawer ───────────────────────────────────────────────────────────

const ProposalDrawer: React.FC<{ proposal: Proposal; onClose: () => void; onChanged: (p: Proposal | null) => void; onEdit: () => void }> = ({ proposal: p, onClose, onChanged, onEdit }) => {
  const { t, isAr, money, fail, pushToast } = useCrm();
  const app = useApp();
  const { canWrite, canConvert, canDelete } = useProposalRoles();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const run = async (fn: () => Promise<Proposal | null>, msg: string) => {
    setBusy(true);
    try { const next = await fn(); pushToast(msg, "success"); onChanged(next); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const act = (a: "send" | "accept" | "reject", msg: string) => run(() => unwrap(raqimoApi.proposalAction(p.id, a)), msg);
  const convert = () => run(async () => {
    const r = await unwrap(raqimoApi.convertProposal(p.id));
    await app.refreshData(); // the invoice list and totals live in the app context
    return r.proposal;
  }, t("Invoice created from the proposal.", "تم إنشاء فاتورة من العرض."));
  const remove = () => run(async () => { await unwrap(raqimoApi.deleteProposal(p.id)); return null; }, t("Proposal deleted.", "تم حذف العرض."));

  const cur = p.currency;
  return (
    <Drawer title={<span className="flex items-center gap-2">{p.title}</span>}
      subtitle={<span className="flex flex-wrap items-center gap-2"><span className="tabular-nums">{p.proposal_number}</span><StatusBadge s={p.status} />{p.customer && <span>· {p.customer.name}</span>}</span>}
      onClose={onClose}
      actions={<>
        {canWrite && p.status === "draft" && <button className={btnGhost} disabled={busy} onClick={onEdit}><Edit3 className="w-3.5 h-3.5" />{t("Edit", "تعديل")}</button>}
        {canWrite && p.status === "draft" && <button className={btnPrimary} disabled={busy} onClick={() => act("send", t("Marked as sent.", "تم تسجيله كمُرسل."))}><Send className="w-3.5 h-3.5" />{t("Mark as sent", "تسجيل كمُرسل")}</button>}
        {canWrite && p.status === "sent" && <button className={btnPrimary} disabled={busy} onClick={() => act("accept", t("Marked as accepted.", "تم تسجيل القبول."))}><Check className="w-3.5 h-3.5" />{t("Client accepted", "العميل وافق")}</button>}
        {canWrite && p.status === "sent" && <button className={btnGhost} disabled={busy} onClick={() => act("reject", t("Marked as rejected.", "تم تسجيل الرفض."))}><XCircle className="w-3.5 h-3.5" />{t("Client declined", "العميل رفض")}</button>}
        {canConvert && p.status === "accepted" && <button className={btnPrimary} disabled={busy} onClick={convert}><FileText className="w-3.5 h-3.5" />{t("Create invoice", "إنشاء فاتورة")}</button>}
        {p.status === "converted" && p.converted_invoice_id && <button className={btnPrimary} onClick={() => { app.setDetailInvoiceId(p.converted_invoice_id); onClose(); }}><FileText className="w-3.5 h-3.5" />{t("Open the invoice", "افتح الفاتورة")}</button>}
        {canDelete && p.status !== "converted" && <button className={btnDanger} disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 className="w-3.5 h-3.5" />{t("Delete", "حذف")}</button>}
      </>}>
      {p.status === "accepted" && !canConvert && <p className="text-xs text-amber-400">{t("An owner, admin or accountant can turn this into an invoice.", "يمكن للمالك أو المدير أو المحاسب تحويله إلى فاتورة.")}</p>}
      <section className={card + " space-y-2"}>
        {(p.line_items ?? []).map((it, i) => (
          <div key={i} className="flex items-start justify-between gap-3 text-xs">
            <span className="min-w-0"><b className="text-white block">{it.description}</b><span className="text-white/45 tabular-nums">{Number(it.quantity)} × {money(Number(it.unitPrice), cur)}</span></span>
          </div>
        ))}
        <div className="border-t border-white/10 pt-2 space-y-1 text-xs">
          <p className="flex justify-between"><span className="text-white/50">{t("Subtotal", "الإجمالي الفرعي")}</span><span className="tabular-nums text-white">{money(p.subtotal, cur)}</span></p>
          {Number(p.discount) > 0 && <p className="flex justify-between"><span className="text-white/50">{t("Discount", "الخصم")}</span><span className="tabular-nums text-white">− {money(p.discount, cur)}</span></p>}
          <p className="flex justify-between text-sm font-black"><span className="text-white">{t("Total before VAT", "الإجمالي قبل الضريبة")}</span><span className="tabular-nums text-white">{money(p.total, cur)}</span></p>
        </div>
      </section>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div><dt className="text-white/45">{t("Created", "أُنشئ")}</dt><dd className="text-white">{fmtDate(p.created_at, isAr)}</dd></div>
        <div><dt className="text-white/45">{t("Valid until", "صالح حتى")}</dt><dd className="text-white">{p.valid_until ? fmtDate(p.valid_until, isAr) : "—"}</dd></div>
        {p.sent_at && <div><dt className="text-white/45">{t("Sent", "أُرسل")}</dt><dd className="text-white">{fmtDate(p.sent_at, isAr)}</dd></div>}
        {p.responded_at && <div><dt className="text-white/45">{t("Client answered", "رد العميل")}</dt><dd className="text-white">{fmtDate(p.responded_at, isAr)}</dd></div>}
      </dl>
      {p.notes && <p className="text-xs text-white/70 whitespace-pre-wrap">{p.notes}</p>}
      {confirmDelete && (
        <Modal title={t("Delete this proposal?", "حذف هذا العرض؟")} onClose={() => setConfirmDelete(false)}>
          <p className="text-xs text-white/60">{t(`${p.proposal_number} will be removed. This can’t be undone.`, `سيُحذف ${p.proposal_number} نهائيًا.`)}</p>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setConfirmDelete(false)}>{t("Keep it", "إبقاء")}</button><button className={btnDanger} disabled={busy} onClick={remove}>{t("Delete", "حذف")}</button></div>
        </Modal>
      )}
    </Drawer>
  );
};

// ── Page ────────────────────────────────────────────────────────────────────

export const ProposalsPage: React.FC = () => {
  const { t, isAr, money } = useCrm();
  const { canWrite } = useProposalRoles();
  const [filter, setFilter] = useState<ProposalStatus | "all">("all");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { const h = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(h); }, [q]);
  const list = useLoad(async () => {
    const r = await raqimoApi.listProposals({ status: filter === "all" ? undefined : filter, q: query || undefined, limit: 50 });
    if (!r.success) throw new Error(r.error || "Could not load proposals.");
    return { rows: (r.data ?? []) as Proposal[], total: r.pagination?.total ?? (r.data ?? []).length };
  }, [filter, query]);
  const [open, setOpen] = useState<Proposal | null>(null);
  const [editing, setEditing] = useState<Proposal | null | "new">(null);

  const rows = list.data?.rows ?? [];
  const onSaved = (p: Proposal) => { setEditing(null); setOpen(p); void list.reload(); };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      <PageHeader icon={<FileSignature className="w-5 h-5" />} breadcrumb={t("Proposals", "عروض الأسعار")} title={t("Proposals", "عروض الأسعار")}
        subtitle={t("Quote the work, track the client’s answer, and turn an accepted proposal into an invoice in one click.", "سعّر العمل، وتابع رد العميل، وحوّل العرض المقبول إلى فاتورة بضغطة واحدة.")}
        actions={canWrite ? <button className={btnPrimary} onClick={() => setEditing("new")}><Plus className="w-3.5 h-3.5" />{t("New proposal", "عرض سعر جديد")}</button> : undefined} />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Filter by status", "تصفية حسب الحالة")}>
          {FILTERS.map((s) => (
            <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${filter === s ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300" : "bg-white/5 border-white/10 text-white/60"}`}>
              {s === "all" ? t("All", "الكل") : t(STATUS[s].en, STATUS[s].ar)}
            </button>
          ))}
        </div>
        <label className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 text-muted-foreground z-10 pointer-events-none absolute top-1/2 -translate-y-1/2 start-3" />
          <input className={`${input} ps-8`} placeholder={t("Search by title", "ابحث بالعنوان")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("Search proposals", "ابحث في العروض")} />
        </label>
      </div>

      <section className={card}>
        {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
          <Empty icon={<FileSignature className="w-5 h-5" />}
            title={filter === "all" && !query ? t("No proposals yet", "لا عروض أسعار بعد") : t("Nothing matches", "لا نتائج مطابقة")}
            hint={filter === "all" && !query ? t("Send a client a priced proposal. When they accept, Raqimo turns it into an invoice with the same lines.", "أرسل لعميلك عرض سعر. عند موافقته يحوّله رقيمو إلى فاتورة بنفس البنود.") : undefined}
            action={filter === "all" && !query && canWrite ? <button className={btnPrimary + " mt-2"} onClick={() => setEditing("new")}><Plus className="w-3.5 h-3.5" />{t("New proposal", "عرض سعر جديد")}</button> : undefined} />
        ) : (
          <ul className="divide-y divide-white/5">
            {rows.map((p) => (
              <li key={p.id}>
                <button onClick={() => setOpen(p)} className="w-full flex items-center justify-between gap-3 py-3 text-start cursor-pointer group">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2"><b className="text-sm text-white truncate group-hover:text-cyan-300">{p.title}</b><StatusBadge s={p.status} /></span>
                    <span className="block text-[11px] text-white/45 truncate">
                      <span className="tabular-nums">{p.proposal_number}</span> · {p.customer?.name ?? t("No client", "بدون عميل")}
                      {p.valid_until && <> · {t("valid until", "صالح حتى")} {fmtDate(p.valid_until, isAr)}</>}
                    </span>
                  </span>
                  <span className="text-sm font-black text-white tabular-nums shrink-0">{money(p.total, p.currency)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {list.data && list.data.total > rows.length && <p className="pt-3 text-[11px] text-white/40">{t(`Showing the latest ${rows.length} of ${list.data.total}. Search to find older ones.`, `يُعرض أحدث ${rows.length} من ${list.data.total}. ابحث للعثور على الأقدم.`)}</p>}
      </section>

      {open && <ProposalDrawer key={open.id + open.status} proposal={open} onClose={() => setOpen(null)} onEdit={() => setEditing(open)}
        onChanged={(p) => { setOpen(p); void list.reload(); }} />}
      {editing && <ProposalForm initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
    </div>
  );
};
