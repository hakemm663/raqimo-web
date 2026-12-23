import { SelectField } from "@/src/components/ui/select-field";
import { useTerms } from "../../features/verticals/useTerms";
import { WhatsAppChatLink } from "../../features/whatsapp/WhatsAppChatLink";
import React, { useEffect, useMemo, useState } from "react";
import { useApp, NewCustomerInput } from "../../context/AppContext";
import { PageHeader, LoadError } from "../v2/ui";
import {
  Search, UserPlus, Building2, Phone, Mail, Send, Plus, X, Pencil, Trash2, AlertCircle, Loader2, Users, MapPin,
} from "lucide-react";
import { formatCurrency, formatDate, getStatusBadge } from "../../utils/formatters";
import { Customer } from "../../types";

type SortKey = "owed" | "invoiced" | "name" | "recent";

/**
 * Customers — who you sell to, what they've been invoiced, what they've paid
 * and what they still owe. All balances come from the backend
 * (customer_balances): issued invoices only, drafts and voids excluded.
 */
export const CustomersTab: React.FC = () => {
  const {
    customers, invoices, language, currency, setActiveTab, setDraftInvoicePreFill, setDetailInvoiceId,
    addCustomer, updateCustomer, removeCustomer, business, dataError, retryDataLoad } = useApp();
  const isAr = language === "ar";
  const terms = useTerms();
  const one = isAr ? terms.customer.ar : terms.customer.en.toLowerCase();
  const many = isAr ? terms.customers.ar : terms.customers.en;

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("owed");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<{ mode: "add" | "edit"; customer?: Customer } | null>(null);

  const selected = customers.find((c) => c.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = customers.filter((c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.nameAr || "").includes(query.trim()) ||
      c.code.toLowerCase().includes(q) ||
      (c.phone || "").replace(/\s/g, "").includes(q.replace(/\s/g, "")) ||
      (c.email || "").toLowerCase().includes(q) ||
      (c.company || "").toLowerCase().includes(q)
    );
    const by: Record<SortKey, (a: Customer, b: Customer) => number> = {
      owed: (a, b) => b.outstandingBalance - a.outstandingBalance || b.totalInvoiced - a.totalInvoiced,
      invoiced: (a, b) => b.totalInvoiced - a.totalInvoiced,
      name: (a, b) => a.name.localeCompare(b.name),
      recent: (a, b) => (b.lastInvoiceDate || "").localeCompare(a.lastInvoiceDate || ""),
    };
    return list.slice().sort(by[sort]);
  }, [customers, query, sort]);

  const totals = useMemo(() => ({
    owed: customers.reduce((s, c) => s + c.outstandingBalance, 0),
    owing: customers.filter((c) => c.outstandingBalance > 0).length,
    overdue: customers.filter((c) => c.overdueInvoices > 0).length,
  }), [customers]);

  const name = (c: Customer) => (isAr && c.nameAr ? c.nameAr : c.name);

  const invoiceFor = (c: Customer) => {
    setDraftInvoicePreFill({ customerId: c.id });
    setSelectedId(null);
    setActiveTab("create");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Users />}
        breadcrumb={many}
        title={many}
        subtitle={`${customers.length} ${isAr ? terms.customer.ar : customers.length === 1 ? one : many.toLowerCase()}`}
        actions={
          <button onClick={() => setForm({ mode: "add" })} className="rqx-btn">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{isAr ? `إضافة ${one}` : `Add ${one}`}</span>
          </button>
        }
      />

      {customers.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Stat label={isAr ? "مستحق لك" : "Owed to you"} value={formatCurrency(totals.owed, currency, isAr)} tone="rose" />
          <Stat label={isAr ? `${many} عليهم مبالغ` : `${many} who owe`} value={String(totals.owing)} />
          <Stat label={isAr ? "لديهم فواتير متأخرة" : "With overdue invoices"} value={String(totals.overdue)} tone={totals.overdue ? "amber" : undefined} />
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-white/60 absolute start-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            aria-label={isAr ? "بحث في العملاء" : "Search customers"}
            placeholder={isAr ? "بحث بالاسم أو الهاتف أو البريد…" : "Search by name, phone or email…"}
            className="w-full ps-10 pe-4 py-2.5 rqx-glass text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/20" />
        </div>
        <SelectField value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label={isAr ? "ترتيب" : "Sort"}
          className="px-3 py-2.5 rqx-glass text-xs text-white focus:outline-none">
          <option value="owed">{isAr ? "الأكثر مديونية" : "Owes the most"}</option>
          <option value="invoiced">{isAr ? "الأكثر مبيعات" : "Most invoiced"}</option>
          <option value="recent">{isAr ? "آخر فاتورة" : "Latest invoice"}</option>
          <option value="name">{isAr ? "الاسم" : "Name"}</option>
        </SelectField>
      </div>

      {dataError && customers.length === 0 ? (
        <LoadError isAr={isAr} onRetry={retryDataLoad} />
      ) : customers.length === 0 ? (
        <div className="p-8 rqx-glass text-center space-y-3">
          <Users className="w-8 h-8 text-white/60 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-white">{isAr ? "لا يوجد عملاء بعد" : "No customers yet"}</p>
          <p className="text-xs text-white/60">
            {isAr ? "أضف عميلك الأول لتصدر له فاتورة وتتابع ما يدين لك به." : `Add your first ${one} to invoice them and track what they owe you.`}
          </p>
          <button onClick={() => setForm({ mode: "add" })} className="rqx-btn">
            {isAr ? `إضافة ${one}` : `Add ${one}`}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-white/60 text-center py-8">{isAr ? "لا توجد نتائج مطابقة." : "No customers match your search."}</p>
      ) : (
        <ul className="space-y-3">
          {filtered.map((c) => {
            const owes = c.outstandingBalance > 0;
            return (
              <li key={c.id}>
                <button onClick={() => setSelectedId(c.id)}
                  className="w-full p-4 rqx-glass flex items-center justify-between gap-3 rqx-interactive text-start">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-600/80 text-white flex items-center justify-center font-black shrink-0" aria-hidden="true">
                      {(name(c) || "?").trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs text-white truncate">{name(c)}</h4>
                      <div className="flex items-center gap-2 text-[10px] text-white/60 mt-1 truncate">
                        {c.company && <span className="truncate">{c.company}</span>}
                        {c.company && c.phone && <span>•</span>}
                        {c.phone && <span dir="ltr">{c.phone}</span>}
                        {!c.company && !c.phone && <span>{c.code}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className={`font-bold text-xs ${owes ? "text-rose-300" : "text-white"}`}>
                      {formatCurrency(owes ? c.outstandingBalance : c.totalInvoiced, currency, isAr)}
                    </div>
                    <span className={`text-[10px] font-bold ${c.overdueInvoices ? "text-amber-400" : owes ? "text-rose-400" : c.totalInvoiced ? "text-emerald-400" : "text-white/60"}`}>
                      {c.overdueInvoices
                        ? isAr ? `${c.overdueInvoices} متأخرة` : `${c.overdueInvoices} overdue`
                        : owes
                        ? isAr ? "مستحق" : "Owes you"
                        : c.totalInvoiced
                        ? isAr ? "مسدد بالكامل" : "All paid"
                        : isAr ? "لا فواتير بعد" : "No invoices yet"}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <CustomerSheet
          customer={selected}
          invoices={invoices.filter((i) => i.customerId === selected.id)}
          isAr={isAr}
          currency={currency}
          businessName={(isAr ? business.businessNameAr || business.businessName : business.businessName) || ""}
          onClose={() => setSelectedId(null)}
          onEdit={() => setForm({ mode: "edit", customer: selected })}
          onInvoice={() => invoiceFor(selected)}
          onOpenInvoice={(id) => setDetailInvoiceId(id)}
          onDelete={async () => {
            const r = await removeCustomer(selected.id);
            if (r.ok) setSelectedId(null);
            return r.ok ? null : r.error;
          }}
        />
      )}

      {form && (
        <CustomerFormModal
          isAr={isAr}
          initial={form.customer}
          onClose={() => setForm(null)}
          onSave={async (input) => {
            const r = form.mode === "edit" && form.customer ? await updateCustomer(form.customer.id, input) : await addCustomer(input);
            if (!r.ok) return r.error;
            setForm(null);
            setSelectedId(r.data.id);
            return null;
          }}
        />
      )}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string; tone?: "rose" | "amber" }> = ({ label, value, tone }) => (
  <div className="p-3.5 rqx-glass">
    <div className="text-[10px] text-white/60 font-semibold">{label}</div>
    <div className={`mt-1 text-sm font-extrabold ${tone === "rose" ? "text-rose-300" : tone === "amber" ? "text-amber-300" : "text-white"}`}>{value}</div>
  </div>
);

// ── Customer sheet ─────────────────────────────────────────────────────────────

const CustomerSheet: React.FC<{
  customer: Customer;
  invoices: import("../../types").Invoice[];
  isAr: boolean;
  currency: import("../../types").CurrencyCode;
  businessName: string;
  onClose: () => void;
  onEdit: () => void;
  onInvoice: () => void;
  onOpenInvoice: (id: string) => void;
  onDelete: () => Promise<string | null>;
}> = ({ customer: c, invoices, isAr, currency, businessName, onClose, onEdit, onInvoice, onOpenInvoice, onDelete }) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const nm = isAr && c.nameAr ? c.nameAr : c.name;
  const sorted = invoices.slice().sort((a, b) => (b.issueDate || "").localeCompare(a.issueDate || ""));
  const reminder = isAr
    ? `مرحبًا ${nm}، نذكّرك بأن المبلغ المستحق لدينا هو ${formatCurrency(c.outstandingBalance, currency, true)}. شكرًا لك — ${businessName}`
    : `Hi ${nm}, a friendly reminder that ${formatCurrency(c.outstandingBalance, currency, false)} is currently outstanding. Thank you — ${businessName}`;

  return (
    <div className="rq-overlay rq-modal rq-scrim fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="cust-title" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0A0A0A] rounded-3xl p-6 shadow-2xl border border-white/10 text-white space-y-5 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-white/5 gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/80 flex items-center justify-center shrink-0" aria-hidden="true"><Building2 className="w-5 h-5" /></div>
            <div className="min-w-0">
              <h3 id="cust-title" className="font-bold text-sm truncate">{nm}</h3>
              <span className="text-xs text-white/60 font-mono">{c.code}{c.company ? ` · ${c.company}` : ""}</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={onEdit} aria-label={isAr ? "تعديل" : "Edit"} className="p-2 rounded-full text-white/65 hover:text-white hover:bg-white/5"><Pencil className="w-4 h-4" /></button>
            <button onClick={onClose} aria-label={isAr ? "إغلاق" : "Close"} className="p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {(c.phone || c.email || c.address) && (
          <div className="space-y-1.5 text-xs text-white/60">
            {c.phone && <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5" aria-hidden="true" /><span dir="ltr">{c.phone}</span></div>}
            {c.email && <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5" aria-hidden="true" /><span>{c.email}</span></div>}
            {c.address && <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5" aria-hidden="true" /><span>{c.address}</span></div>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 text-xs">
          {c.phone ? (
            <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="p-3.5 rounded-2xl bg-white/5 font-bold flex items-center justify-center gap-2 hover:bg-white/10">
              <Phone className="w-4 h-4 text-emerald-400" aria-hidden="true" /> {isAr ? "اتصال" : "Call"}
            </a>
          ) : c.email ? (
            <a href={`mailto:${c.email}`} className="p-3.5 rounded-2xl bg-white/5 font-bold flex items-center justify-center gap-2 hover:bg-white/10">
              <Mail className="w-4 h-4 text-emerald-400" aria-hidden="true" /> {isAr ? "بريد" : "Email"}
            </a>
          ) : (
            <button onClick={onEdit} className="p-3.5 rounded-2xl bg-white/5 font-bold flex items-center justify-center gap-2 hover:bg-white/10 text-white/60">
              <Plus className="w-4 h-4" aria-hidden="true" /> {isAr ? "أضف رقم هاتف" : "Add a phone"}
            </button>
          )}
          {c.phone ? (
            // Social Inbox chat when WhatsApp is connected in Raqimo; the person's own WhatsApp (wa.me) otherwise.
            <WhatsAppChatLink phone={c.phone} customerId={c.id} isAr={isAr} text={c.outstandingBalance > 0 ? reminder : isAr ? `مرحبًا ${nm}` : `Hi ${nm}`}
              className="p-3.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold flex items-center justify-center gap-2 hover:bg-emerald-500/20">
              {(mode) => (<><Send className="w-4 h-4" aria-hidden="true" /> {mode === "inbox" ? (isAr ? "فتح المحادثة" : "Open chat") : c.outstandingBalance > 0 ? (isAr ? "تذكير واتساب" : "WhatsApp reminder") : "WhatsApp"}</>)}
            </WhatsAppChatLink>
          ) : (
            <span aria-disabled className="p-3.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold flex items-center justify-center gap-2 opacity-40">
              <Send className="w-4 h-4" aria-hidden="true" /> WhatsApp
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 p-4 rqx-glass text-xs">
          <div>
            <div className="text-[10px] text-white/60 font-semibold">{isAr ? "إجمالي الفواتير" : "Invoiced"}</div>
            <div className="font-extrabold mt-1">{formatCurrency(c.totalInvoiced, currency, isAr)}</div>
          </div>
          <div>
            <div className="text-[10px] text-white/60 font-semibold">{isAr ? "المدفوع" : "Paid"}</div>
            <div className="font-extrabold mt-1 text-emerald-300">{formatCurrency(c.totalPaid, currency, isAr)}</div>
          </div>
          <div>
            <div className="text-[10px] text-white/60 font-semibold">{isAr ? "المتبقي" : "Owes"}</div>
            <div className={`font-extrabold mt-1 ${c.outstandingBalance > 0 ? "text-rose-300" : ""}`}>{formatCurrency(c.outstandingBalance, currency, isAr)}</div>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold text-white/60 uppercase tracking-widest">{isAr ? "الفواتير" : "Invoices"}</h4>
          {sorted.length === 0 ? (
            <p className="text-xs text-white/60">{isAr ? "لا فواتير لهذا العميل بعد." : "No invoices for this customer yet."}</p>
          ) : (
            <ul className="space-y-2">
              {sorted.map((inv) => {
                const badge = getStatusBadge(inv.status, isAr);
                return (
                  <li key={inv.id}>
                    <button onClick={() => onOpenInvoice(inv.id)}
                      className="w-full p-3.5 rqx-glass rqx-interactive flex items-center justify-between text-xs text-start">
                      <div>
                        <div className="font-bold font-mono">{inv.invoiceNumber}</div>
                        <div className="text-[10px] text-white/60">{formatDate(inv.issueDate, isAr)}</div>
                      </div>
                      <div className="text-end">
                        <div className="font-bold">{formatCurrency(inv.total, inv.currency, isAr)}</div>
                        <span className={`text-[10px] font-bold ${badge.bg} px-2 py-0.5 rounded-full mt-1 inline-block`}>{badge.label}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {error && <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />{error}</p>}

        <button onClick={onInvoice}
          className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2">
          <Plus className="w-4 h-4 stroke-[3]" aria-hidden="true" /> {isAr ? "فاتورة جديدة لهذا العميل" : "New invoice for this customer"}
        </button>

        {invoices.length === 0 && (
          confirmDelete ? (
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(false)} className="flex-1 py-2.5 rounded-2xl bg-white/5 text-xs font-bold">{isAr ? "إلغاء" : "Cancel"}</button>
              <button disabled={deleting} onClick={async () => { setDeleting(true); setError(await onDelete()); setDeleting(false); }}
                className="flex-1 py-2.5 rounded-2xl bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {isAr ? "تأكيد الحذف" : "Delete customer"}
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="w-full py-2.5 rounded-2xl text-rose-300/80 hover:bg-rose-500/10 text-xs font-bold flex items-center justify-center gap-2">
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> {isAr ? "حذف العميل" : "Delete customer"}
            </button>
          )
        )}
      </div>
    </div>
  );
};

// ── Add / edit form ───────────────────────────────────────────────────────────

const CustomerFormModal: React.FC<{
  isAr: boolean;
  initial?: Customer;
  onClose: () => void;
  onSave: (input: NewCustomerInput) => Promise<string | null>;
}> = ({ isAr, initial, onClose, onSave }) => {
  const [f, setF] = useState<NewCustomerInput>({
    name: initial?.name ?? "", nameAr: initial?.nameAr ?? "", phone: initial?.phone ?? "",
    email: initial?.email ?? "", company: initial?.company ?? "", address: initial?.address ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof NewCustomerInput) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) { setError(isAr ? "اسم العميل مطلوب." : "Customer name is required."); return; }
    setBusy(true);
    setError(null);
    // On edit, send cleared fields as empty strings so they are actually cleared.
    const input: NewCustomerInput = initial
      ? { name: f.name.trim(), nameAr: f.nameAr?.trim() ?? "", phone: f.phone?.trim() ?? "", email: f.email?.trim() || undefined, company: f.company?.trim() ?? "", address: f.address?.trim() ?? "" }
      : f;
    const err = await onSave(input);
    setBusy(false);
    if (err) setError(err);
  };

  const field = "w-full px-3.5 py-2.5 rounded-2xl bg-[#0F0F0F] border border-white/10 text-white placeholder:text-white/60 focus:outline-none focus:border-emerald-500/50";
  const label = "block text-[11px] font-bold text-white/65 mb-1";

  return (
    <div className="rq-overlay rq-modal rq-scrim fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="cust-form-title" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0A0A0A] rounded-3xl p-6 shadow-2xl border border-white/10 text-white space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20"><UserPlus className="w-5 h-5" aria-hidden="true" /></div>
            <h3 id="cust-form-title" className="font-bold text-sm">{initial ? (isAr ? "تعديل العميل" : "Edit customer") : isAr ? "عميل جديد" : "New customer"}</h3>
          </div>
          <button onClick={onClose} aria-label={isAr ? "إغلاق" : "Close"} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 text-white/60"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={submit} className="space-y-3 text-xs" noValidate>
          <div>
            <label className={label} htmlFor="cf-name">{isAr ? "الاسم *" : "Name *"}</label>
            <input id="cf-name" required maxLength={160} value={f.name} onChange={set("name")} className={field} autoFocus />
          </div>
          <div>
            <label className={label} htmlFor="cf-name-ar">{isAr ? "الاسم بالعربية (اختياري)" : "Arabic name (optional)"}</label>
            <input id="cf-name-ar" dir="rtl" maxLength={160} value={f.nameAr} onChange={set("nameAr")} className={field} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="cf-phone">{isAr ? "الهاتف / واتساب" : "Phone / WhatsApp"}</label>
              <input id="cf-phone" type="tel" dir="ltr" maxLength={40} placeholder="+20 1…" value={f.phone} onChange={set("phone")} className={field} />
            </div>
            <div>
              <label className={label} htmlFor="cf-email">{isAr ? "البريد الإلكتروني" : "Email"}</label>
              <input id="cf-email" type="email" dir="ltr" value={f.email} onChange={set("email")} className={field} />
            </div>
          </div>
          <div>
            <label className={label} htmlFor="cf-company">{isAr ? "الشركة" : "Company"}</label>
            <input id="cf-company" maxLength={160} value={f.company} onChange={set("company")} className={field} />
          </div>
          <div>
            <label className={label} htmlFor="cf-address">{isAr ? "العنوان" : "Address"}</label>
            <input id="cf-address" maxLength={400} value={f.address} onChange={set("address")} className={field} />
          </div>

          {error && <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white/60 font-bold">{isAr ? "إلغاء" : "Cancel"}</button>
            <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold disabled:opacity-50 flex items-center gap-2">
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {isAr ? "حفظ" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

