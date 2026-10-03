import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "../../context/AppContext";
import { Plus, Trash2, Send, Save, Loader2, UserPlus, Sparkles, Package, Info } from "lucide-react";
import { formatCurrency, businessToday } from "../../utils/formatters";
import { CurrencyCode, InvoiceQuota } from "../../types";
import { raqimoApi } from "../../lib/api";

interface Line {
  key: string;
  name: string;
  quantity: string;
  price: string;
  cost: string;
  productId?: string;
}

const CURRENCIES: CurrencyCode[] = ["EGP", "USD", "SAR", "AED", "EUR"];
const newLine = (): Line => ({ key: `l-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: "", quantity: "1", price: "", cost: "" });
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Create an invoice. The preview below uses the same rounding as the database,
 * but the saved invoice's totals are always the ones Raqimo calculates.
 */
export const CreateInvoiceTab: React.FC = () => {
  const { customers, business, language, currency, addInvoice, addCustomer, setActiveTab, setShareModalInvoice, setDetailInvoiceId, draftInvoicePreFill, setDraftInvoicePreFill } = useApp();
  const isAr = language === "ar";
  const today = businessToday();

  const [customerId, setCustomerId] = useState(draftInvoicePreFill?.customerId ?? "");
  const [lines, setLines] = useState<Line[]>(() =>
    draftInvoicePreFill?.items?.length
      ? draftInvoicePreFill.items.map((it) => ({ ...newLine(), name: it.name, quantity: String(it.quantity), price: String(it.price) }))
      : [newLine()]
  );
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState<string>(draftInvoicePreFill?.dueDate ?? addDays(today, 15));
  const [cur, setCur] = useState<CurrencyCode>(currency);
  const [vatRate, setVatRate] = useState<string>(String(draftInvoicePreFill?.vatRate ?? business.defaultVatRate ?? 14));
  const [discount, setDiscount] = useState<string>(draftInvoicePreFill?.discount ? String(draftInvoicePreFill.discount) : "");
  const [notes, setNotes] = useState(draftInvoicePreFill?.notes ?? "");
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<InvoiceQuota | null>(null);
  const [products, setProducts] = useState<any[]>([]);

  // Quick-add customer
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [custBusy, setCustBusy] = useState(false);

  useEffect(() => { setCur(currency); }, [currency]);
  useEffect(() => {
    raqimoApi.getInvoiceQuota().then((r) => r.success && r.data && setQuota(r.data as InvoiceQuota));
    raqimoApi.listProducts({ limit: 100 }).then((r) => r.success && Array.isArray(r.data) && setProducts(r.data));
    return () => setDraftInvoicePreFill(null);
  }, []);

  const parsed = lines.map((l) => ({ ...l, q: Number(l.quantity), p: Number(l.price), c: Number(l.cost) }));
  const subtotal = round2(parsed.reduce((s, l) => s + (Number.isFinite(l.q) && Number.isFinite(l.p) ? round2(l.q * l.p) : 0), 0));
  const disc = Math.max(0, Number(discount) || 0);
  const rate = Math.min(100, Math.max(0, Number(vatRate) || 0));
  const taxable = Math.max(subtotal - disc, 0);
  const vat = round2((taxable * rate) / 100);
  const total = round2(taxable + vat);
  const money = (n: number) => formatCurrency(n, cur, isAr);

  const productByName = useMemo(() => new Map(products.map((p) => [String(p.name).toLowerCase(), p])), [products]);

  const update = (key: string, patch: Partial<Line>) =>
    setLines((prev) => prev.map((l) => {
      if (l.key !== key) return l;
      const next = { ...l, ...patch };
      // Picking a saved product fills its price (and private cost) once.
      if (patch.name !== undefined) {
        const p = productByName.get(patch.name.trim().toLowerCase());
        if (p) {
          next.productId = p.id;
          if (!l.price) next.price = String(p.unit_price ?? "");
          if (!l.cost && p.cost_price != null) next.cost = String(p.cost_price);
        } else {
          next.productId = undefined;
        }
      }
      return next;
    }));

  const quickAddCustomer = async () => {
    if (!newCustName.trim()) return;
    setCustBusy(true);
    const res = await addCustomer({ name: newCustName, phone: newCustPhone });
    setCustBusy(false);
    if (!res.ok) return setError(res.error);
    setCustomerId(res.data.id);
    setAddingCustomer(false);
    setNewCustName("");
    setNewCustPhone("");
  };

  const validate = (): string | null => {
    const good = parsed.filter((l) => l.name.trim());
    if (!good.length) return isAr ? "أضف بندًا واحدًا على الأقل." : "Add at least one item.";
    for (const l of good) {
      if (!(l.q > 0)) return isAr ? `الكمية في "${l.name}" يجب أن تكون أكبر من صفر.` : `Quantity for "${l.name}" must be more than zero.`;
      if (!(l.p >= 0) || l.price === "") return isAr ? `أدخل سعر "${l.name}".` : `Enter a price for "${l.name}".`;
    }
    if (total <= 0) return isAr ? "إجمالي الفاتورة يجب أن يكون أكبر من صفر." : "The invoice total must be more than zero.";
    if (disc > subtotal) return isAr ? "الخصم أكبر من المجموع." : "The discount is larger than the subtotal.";
    if (issueDate > today) return isAr ? "تاريخ الإصدار لا يمكن أن يكون في المستقبل." : "The issue date can't be in the future.";
    if (dueDate && dueDate < issueDate) return isAr ? "تاريخ الاستحقاق قبل تاريخ الإصدار." : "The due date is before the issue date.";
    return null;
  };

  const submit = async (mode: "draft" | "send") => {
    const problem = validate();
    if (problem) return setError(problem);
    setError(null);
    setBusy(mode);
    const res = await addInvoice({
      customerId: customerId || undefined,
      issueDate,
      dueDate: dueDate || null,
      currency: cur,
      discount: disc,
      vatRate: rate,
      notes: notes.trim() || undefined,
      status: mode === "draft" ? "draft" : "sent",
      items: parsed.filter((l) => l.name.trim()).map((l) => ({
        name: l.name.trim(),
        quantity: l.q,
        price: l.p,
        costPrice: l.c > 0 ? l.c : undefined,
        productId: l.productId,
      })),
    });
    setBusy(null);
    if (!res.ok) return setError(res.error);
    setDraftInvoicePreFill(null);
    setActiveTab("invoices");
    if (mode === "send") setShareModalInvoice(res.data);
    else setDetailInvoiceId(res.data.id);
  };

  const quotaLow = quota && quota.limit !== null && (quota.remaining ?? 0) <= 2;
  const quotaOut = quota && quota.limit !== null && (quota.remaining ?? 0) <= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white">{isAr ? "فاتورة جديدة" : "New invoice"}</h1>
          <p className="text-xs text-white/45 mt-0.5">{isAr ? "اختر العميل، أضف ما بعته، وأرسل الرابط." : "Pick the customer, add what you sold, send the link."}</p>
        </div>
        <button onClick={() => setActiveTab("ai")} className="px-3.5 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-white/80 flex items-center gap-1.5 hover:bg-white/10">
          <Sparkles className="w-4 h-4 text-emerald-400" aria-hidden="true" /> {isAr ? "اطلبها من رقيمو AI" : "Ask Raqimo AI to draft it"}
        </button>
      </div>

      {quota && quota.limit !== null && (
        <div className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${quotaOut ? "bg-rose-500/10 border-rose-500/25 text-rose-100" : quotaLow ? "bg-amber-500/10 border-amber-500/25 text-amber-100" : "bg-white/[0.03] border-white/10 text-white/70"}`}>
          <span>
            {isAr
              ? `استخدمت ${quota.used} من ${quota.limit} فواتير في الخطة المجانية هذا الشهر.`
              : `You've used ${quota.used} of ${quota.limit} Free-plan invoices this month.`}
            {quotaOut && (isAr ? ` يتجدد الرصيد في ${quota.resets_at.slice(0, 10)}.` : ` Your allowance renews on ${quota.resets_at.slice(0, 10)}.`)}
          </span>
        </div>
      )}

      {/* Customer */}
      <section className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
        <label htmlFor="inv-customer" className="text-[11px] font-bold text-white/60">{isAr ? "العميل" : "Customer"}</label>
        <div className="flex gap-2">
          <select id="inv-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}
            className="flex-1 bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500">
            <option value="">{isAr ? "— بدون عميل —" : "— No customer —"}</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ""}</option>)}
          </select>
          <button type="button" onClick={() => setAddingCustomer((v) => !v)} className="px-3 rounded-xl bg-white/5 border border-white/10 text-white/80 hover:bg-white/10" aria-label={isAr ? "عميل جديد" : "New customer"} title={isAr ? "عميل جديد" : "New customer"}>
            <UserPlus className="w-4 h-4" />
          </button>
        </div>
        {addingCustomer && (
          <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-2">
            <input aria-label={isAr ? "اسم العميل" : "Customer name"} placeholder={isAr ? "اسم العميل" : "Customer name"} value={newCustName} onChange={(e) => setNewCustName(e.target.value)}
              className="bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
            <input aria-label={isAr ? "رقم الهاتف" : "Phone"} placeholder={isAr ? "رقم الهاتف (لواتساب)" : "Phone (for WhatsApp)"} value={newCustPhone} onChange={(e) => setNewCustPhone(e.target.value)} dir="ltr"
              className="bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
            <button type="button" onClick={quickAddCustomer} disabled={custBusy || !newCustName.trim()} className="px-4 py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-black disabled:opacity-50">
              {custBusy ? "…" : isAr ? "إضافة" : "Add"}
            </button>
          </div>
        )}
      </section>

      {/* Items */}
      <section className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-bold text-white/60">{isAr ? "البنود" : "Items"}</h2>
          <span className="text-[10.5px] text-white/60 flex items-center gap-1"><Package className="w-3 h-3" />{products.length > 0 ? (isAr ? "اكتب بندًا جديدًا أو اختر منتجًا محفوظًا" : "Type a new item, or pick a saved one") : (isAr ? "اكتب ما بعته — يُحفظ تلقائيًا" : "Type what you sold — it's saved automatically")}</span>
        </div>
        <datalist id="product-names">{products.filter((p) => p.is_active !== false).map((p) => <option key={p.id} value={p.name} />)}</datalist>
        <div className="space-y-2">
          {lines.map((l, idx) => {
            const lineTotal = Number(l.quantity) * Number(l.price);
            return (
              <div key={l.key} className="grid grid-cols-12 gap-2 items-start">
                <input list="product-names" aria-label={isAr ? `البند ${idx + 1}` : `Item ${idx + 1}`} placeholder={isAr ? "ما الذي بعته؟" : "What did you sell?"} value={l.name} maxLength={300}
                  onChange={(e) => update(l.key, { name: e.target.value })}
                  className="col-span-12 sm:col-span-5 bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
                <input inputMode="decimal" aria-label={isAr ? "الكمية" : "Quantity"} placeholder={isAr ? "الكمية" : "Qty"} value={l.quantity}
                  onChange={(e) => update(l.key, { quantity: e.target.value.replace(/[^0-9.]/g, "") })}
                  className="col-span-3 sm:col-span-2 bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-500" />
                <input inputMode="decimal" aria-label={isAr ? "السعر" : "Price"} placeholder={isAr ? "السعر" : "Price"} value={l.price}
                  onChange={(e) => update(l.key, { price: e.target.value.replace(/[^0-9.]/g, "") })}
                  className="col-span-4 sm:col-span-2 bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-500" />
                <div className="col-span-4 sm:col-span-2 py-2.5 text-sm font-mono text-white/70 text-end truncate">{Number.isFinite(lineTotal) ? money(round2(lineTotal)) : "—"}</div>
                <button type="button" onClick={() => setLines((p) => (p.length > 1 ? p.filter((x) => x.key !== l.key) : [newLine()]))}
                  aria-label={isAr ? "حذف البند" : "Remove item"} className="col-span-1 p-2.5 rounded-xl text-white/60 hover:text-rose-300 hover:bg-rose-500/10 justify-self-end">
                  <Trash2 className="w-4 h-4" />
                </button>
                <details className="col-span-12 -mt-1">
                  <summary className="text-[10.5px] text-white/60 cursor-pointer select-none">{isAr ? "تكلفتك (خاصة — لا تظهر للعميل)" : "Your cost (private — never shown to the customer)"}</summary>
                  <input inputMode="decimal" aria-label={isAr ? "التكلفة" : "Cost"} placeholder={isAr ? "تكلفة الوحدة" : "Unit cost"} value={l.cost}
                    onChange={(e) => update(l.key, { cost: e.target.value.replace(/[^0-9.]/g, "") })}
                    className="mt-1.5 w-40 bg-[#141414] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-emerald-500" />
                </details>
              </div>
            );
          })}
        </div>
        <button type="button" onClick={() => setLines((p) => [...p, newLine()])} className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 hover:text-emerald-300">
          <Plus className="w-4 h-4" /> {isAr ? "إضافة بند" : "Add item"}
        </button>
      </section>

      {/* Terms */}
      <section className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="inv-issue" className="text-[11px] font-bold text-white/60">{isAr ? "تاريخ الإصدار" : "Issue date"}</label>
          <input id="inv-issue" type="date" max={today} value={issueDate} onChange={(e) => setIssueDate(e.target.value)}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label htmlFor="inv-due" className="text-[11px] font-bold text-white/60">{isAr ? "تاريخ الاستحقاق" : "Due date"}</label>
          <input id="inv-due" type="date" min={issueDate} value={dueDate} onChange={(e) => setDueDate(e.target.value)}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {[0, 7, 15, 30].map((n) => (
              <button type="button" key={n} onClick={() => setDueDate(addDays(issueDate, n))} className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-white/5 border border-white/10 hover:bg-white/10">
                {n === 0 ? (isAr ? "عند الاستلام" : "On receipt") : isAr ? `${n} يوم` : `${n} days`}
              </button>
            ))}
            <button type="button" onClick={() => setDueDate("")} className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-white/5 border border-white/10 hover:bg-white/10">
              {isAr ? "بدون" : "None"}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="inv-vat" className="text-[11px] font-bold text-white/60">{isAr ? "ضريبة القيمة المضافة %" : "VAT %"}</label>
          <div className="flex gap-2 mt-1.5">
            <input id="inv-vat" inputMode="decimal" value={vatRate} onChange={(e) => setVatRate(e.target.value.replace(/[^0-9.]/g, ""))}
              className="w-24 bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-500" />
            <button type="button" onClick={() => setVatRate("0")} className="px-3 rounded-xl bg-white/5 border border-white/10 text-[11px] font-bold hover:bg-white/10">{isAr ? "بدون ضريبة" : "No VAT"}</button>
          </div>
        </div>
        <div>
          <label htmlFor="inv-disc" className="text-[11px] font-bold text-white/60">{isAr ? "خصم (مبلغ)" : "Discount (amount)"}</label>
          <input id="inv-disc" inputMode="decimal" placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^0-9.]/g, ""))}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label htmlFor="inv-cur" className="text-[11px] font-bold text-white/60">{isAr ? "العملة" : "Currency"}</label>
          <select id="inv-cur" value={cur} onChange={(e) => setCur(e.target.value as CurrencyCode)}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500">
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="inv-notes" className="text-[11px] font-bold text-white/60">{isAr ? "ملاحظة للعميل (اختياري)" : "Note to customer (optional)"}</label>
          <textarea id="inv-notes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)}
            className="mt-1.5 w-full bg-[#141414] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
        </div>
      </section>

      {/* Summary + actions */}
      <section className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-1.5 font-mono text-sm">
        <div className="flex justify-between text-white/60"><span>{isAr ? "المجموع" : "Subtotal"}</span><span>{money(subtotal)}</span></div>
        {disc > 0 && <div className="flex justify-between text-white/60"><span>{isAr ? "الخصم" : "Discount"}</span><span>−{money(disc)}</span></div>}
        {rate > 0 && <div className="flex justify-between text-white/60"><span>{isAr ? `الضريبة ${rate}%` : `VAT ${rate}%`}</span><span>{money(vat)}</span></div>}
        <div className="flex justify-between text-white text-lg font-black pt-2 border-t border-white/5"><span>{isAr ? "الإجمالي" : "Total"}</span><span>{money(total)}</span></div>
        <p className="text-[10.5px] text-white/60 font-sans flex items-center gap-1 pt-1"><Info className="w-3 h-3" />{isAr ? "يحسب رقيمو الإجمالي النهائي عند الحفظ." : "Raqimo calculates the final totals when you save."}</p>
      </section>

      {error && <p role="alert" className="text-sm text-rose-200 bg-rose-500/10 border border-rose-500/25 rounded-2xl p-3.5">{error}</p>}

      <div className="flex flex-col sm:flex-row gap-3">
        <button onClick={() => submit("send")} disabled={!!busy || !!quotaOut}
          className="flex-1 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm disabled:opacity-50 flex items-center justify-center gap-2">
          {busy === "send" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {isAr ? "إنشاء ومشاركة" : "Create & share"}
        </button>
        <button onClick={() => submit("draft")} disabled={!!busy || !!quotaOut}
          className="sm:w-48 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2">
          {busy === "draft" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {isAr ? "حفظ كمسودة" : "Save as draft"}
        </button>
      </div>
      {quotaOut && (
        <button onClick={() => setActiveTab("settings")} className="text-xs text-emerald-400 font-bold underline">{isAr ? "عرض الخطط" : "See plans"}</button>
      )}
    </div>
  );
};
