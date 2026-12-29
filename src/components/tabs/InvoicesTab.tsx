import { Avatar } from "../v2/Avatar";
import { useCrm } from "../../os/crm/shared";
import React, { useMemo, useState } from "react";
import { useApp } from "../../context/AppContext";
import { PageHeader, LoadError } from "../v2/ui";
import {
  FileText, Wallet, Search, Plus, Scan, FileSpreadsheet, Trash2, Paperclip, Receipt, ChevronRight, Loader2, Pencil,
} from "lucide-react";
import { formatCurrency, formatDate, getStatusBadge, exportInvoices, exportExpenses, type ExportFormat } from "../../utils/formatters";
import { Expense, InvoiceStatus } from "../../types";
import { ReceiptViewerModal } from "../modals/ReceiptViewerModal";
import { FixedCosts } from "../../features/finance/FixedCosts";
import { AR_CATEGORY, ExpenseFormModal } from "../expenses/ExpenseFormModal";

type InvoiceFilter = "all" | "open" | InvoiceStatus;

const INVOICE_FILTERS: Array<{ id: InvoiceFilter; en: string; ar: string }> = [
  { id: "all", en: "All", ar: "الكل" },
  { id: "open", en: "Awaiting money", ar: "بانتظار الدفع" },
  { id: "overdue", en: "Overdue", ar: "متأخرة" },
  { id: "partial", en: "Partly paid", ar: "مدفوعة جزئيًا" },
  { id: "paid", en: "Paid", ar: "مدفوعة" },
  { id: "draft", en: "Drafts", ar: "مسودات" },
  { id: "void", en: "Void", ar: "ملغاة" },
];

export const InvoicesTab: React.FC<{ mode?: "invoices" | "expenses" }> = ({ mode = "invoices" }) => {
  const {
    invoices, expenses, business, language, listTotals, isDataLoading, dataError, retryDataLoad,
    setActiveTab, setDetailInvoiceId, setIsReceiptScanModalOpen, deleteExpense, refreshData,
  } = useApp();
  const isAr = language === "ar";
  const { role } = useCrm();
  const canRecord = role === "owner" || role === "admin" || role === "accountant"; // others may read, never change
  const [filter, setFilter] = useState<InvoiceFilter>("all");
  const [addingExpense, setAddingExpense] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [receiptFor, setReceiptFor] = useState<Expense | null>(null);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const q = query.trim().toLowerCase();

  const filteredInvoices = useMemo(() => invoices.filter((inv) => {
    const okStatus =
      filter === "all" ? inv.status !== "void"
      : filter === "open" ? ["sent", "partial", "overdue"].includes(inv.status)
      : inv.status === filter;
    const okQuery = !q ||
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.customerName.toLowerCase().includes(q) ||
      (inv.customerNameAr ?? "").includes(query.trim()) ||
      inv.items.some((it) => it.name.toLowerCase().includes(q));
    return okStatus && okQuery;
  }), [invoices, filter, q, query]);

  const catLabel = (c: string) => (isAr ? AR_CATEGORY[c] ?? c : c);
  const categories = useMemo(() => Array.from(new Set(expenses.map((e) => e.category))).sort(), [expenses]);
  const filteredExpenses = useMemo(() => expenses.filter((e) =>
    (category === "all" || e.category === category) &&
    (!q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
  ), [expenses, category, q]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0, open: 0 };
    for (const inv of invoices) {
      if (inv.status !== "void") c.all++;
      if (["sent", "partial", "overdue"].includes(inv.status)) c.open++;
      c[inv.status] = (c[inv.status] ?? 0) + 1;
    }
    return c;
  }, [invoices]);

  const onDelete = async (id: string) => {
    setDeleting(id);
    setError(null);
    const res = await deleteExpense(id);
    setDeleting(null);
    setConfirmDelete(null);
    if (!res.ok) setError(res.error);
  };

  const truncated = mode === "invoices" ? listTotals.invoices > invoices.length : listTotals.expenses > expenses.length;

  return (
    <div className="space-y-5">
      <PageHeader
        icon={mode === "invoices" ? <FileText /> : <Wallet />}
        breadcrumb={isAr ? "المالية" : "Finance"}
        title={mode === "invoices" ? (isAr ? "الفواتير" : "Invoices") : isAr ? "المصروفات" : "Expenses"}
        subtitle={mode === "invoices"
          ? (isAr ? "كل فاتورة، ما دُفع منها وما بقي." : "Every invoice — what's been paid and what's still due.")
          : isAr ? "كل ما صرفته على العمل، مع الإيصالات." : "Everything you've spent on the business, with receipts."}
        actions={
        <div className="flex items-center gap-2 flex-wrap">
          {(["xlsx", "csv"] as ExportFormat[]).map((format) => (
            <button key={format}
              onClick={() => (mode === "invoices" ? exportInvoices(filteredInvoices, format, isAr, business.businessName) : exportExpenses(filteredExpenses, format, isAr, business.businessName, catLabel))}
              disabled={mode === "invoices" ? !filteredInvoices.length : !filteredExpenses.length}
              className="rqx-chip h-11 disabled:opacity-40"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" /> {format === "xlsx" ? "Excel" : "CSV"}
            </button>
          ))}
          {canRecord && mode === "expenses" && (
            <button onClick={() => setIsReceiptScanModalOpen(true)}
              className="rqx-chip h-11">
              <Scan className="w-4 h-4" aria-hidden="true" /> {isAr ? "مسح إيصال" : "Scan receipt"}
            </button>
          )}
          {canRecord && <button
            onClick={() => (mode === "invoices" ? setActiveTab("create") : setAddingExpense(true))}
            className="rqx-btn"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> {mode === "invoices" ? (isAr ? "فاتورة جديدة" : "New invoice") : isAr ? "مصروف جديد" : "New expense"}
          </button>}
        </div>
        }
      />

      {mode === "expenses" && <FixedCosts onChanged={refreshData} />}

      <div className="relative">
        <Search className="w-4 h-4 text-white/60 absolute start-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="search"
          aria-label={isAr ? "بحث" : "Search"}
          placeholder={mode === "invoices" ? (isAr ? "ابحث برقم الفاتورة أو العميل أو البند…" : "Search by number, customer or item…") : isAr ? "ابحث في المصروفات…" : "Search expenses…"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full ps-10 pe-4 h-12 rqx-glass text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-white/20"
        />
      </div>

      {error && <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">{error}</p>}
      {truncated && (
        <p className="text-[11px] text-white/60">
          {isAr ? "تُعرض أحدث السجلات فقط. استخدم البحث للعثور على الأقدم." : "Showing your most recent records. Use search to find older ones."}
        </p>
      )}

      {mode === "invoices" ? (
        <>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={isAr ? "تصفية الفواتير" : "Filter invoices"}>
            {INVOICE_FILTERS.map((f) => (
              <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}
                className={`rqx-chip ${filter === f.id ? "is-on" : ""}`}>
                {isAr ? f.ar : f.en}{counts[f.id] ? <span className="rqx-count">{counts[f.id]}</span> : null}
              </button>
            ))}
          </div>

          {isDataLoading && !invoices.length ? (
            <div className="p-10 flex items-center justify-center text-sm text-white/65 gap-2"><Loader2 className="w-4 h-4 animate-spin" />{isAr ? "جارٍ التحميل…" : "Loading…"}</div>
          ) : dataError && !invoices.length ? (
            <LoadError isAr={isAr} onRetry={retryDataLoad} />
          ) : filteredInvoices.length === 0 ? (
            <div className="p-10 rqx-glass text-center">
              <FileText className="w-8 h-8 text-white/60 mx-auto" aria-hidden="true" />
              <p className="text-sm text-white/60 mt-3">
                {invoices.length === 0
                  ? (isAr ? "لم تُنشئ أي فاتورة بعد." : "You haven't created an invoice yet.")
                  : isAr ? "لا توجد فواتير تطابق هذا البحث." : "No invoices match this view."}
              </p>
              {invoices.length === 0 && (
                <button onClick={() => setActiveTab("create")} className="rqx-btn mt-5">
                  {isAr ? "أنشئ أول فاتورة" : "Create your first invoice"}
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {filteredInvoices.map((inv) => {
                const badge = getStatusBadge(inv.status, isAr);
                return (
                  <li key={inv.id}>
                    <button onClick={() => setDetailInvoiceId(inv.id)}
                      className="w-full text-start p-4 rqx-glass rqx-interactive flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={inv.customerName || "#"} size={44} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span dir="auto" className="font-bold text-sm text-white truncate">{inv.customerName || (isAr ? "بدون عميل" : "No customer")}</span>
                          <span className="text-[10px] text-white/60 font-mono shrink-0">{inv.invoiceNumber}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.bg}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />{badge.label}
                          </span>
                          <span className="text-[11px] text-white/60">
                            {inv.dueDate ? `${isAr ? "الاستحقاق" : "Due"} ${formatDate(inv.dueDate, isAr)}` : `${isAr ? "أُصدرت" : "Issued"} ${formatDate(inv.issueDate, isAr)}`}
                          </span>
                        </div>
                      </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-end">
                          <div className={`font-bold text-sm font-mono ${inv.status === "void" ? "text-white/60 line-through" : "text-white"}`}>{formatCurrency(inv.total, inv.currency, isAr)}</div>
                          {inv.status !== "void" && inv.balanceDue > 0 && inv.amountPaid > 0 && (
                            <div className="text-[10.5px] text-amber-300 font-mono">{isAr ? "متبقي" : "Due"} {formatCurrency(inv.balanceDue, inv.currency, isAr)}</div>
                          )}
                        </div>
                        <ChevronRight className={`w-4 h-4 text-white/60 ${isAr ? "rotate-180" : ""}`} aria-hidden="true" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <>
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={isAr ? "التصنيف" : "Category"}>
              {["all", ...categories].map((c) => (
                <button key={c} role="tab" aria-selected={category === c} onClick={() => setCategory(c)}
                  className={`rqx-chip ${category === c ? "is-on" : ""}`}>
                  {c === "all" ? (isAr ? "الكل" : "All") : catLabel(c)}
                </button>
              ))}
            </div>
          )}

          {filteredExpenses.length > 0 && (
            <div className="p-5 rqx-glass flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-white/45">{isAr ? "إجمالي المعروض" : "Total shown"}</div>
                <div className="text-2xl font-bold font-mono text-rose-400 mt-1">
                  {/* Sum is per currency; mixed currencies are listed separately. */}
                  {Object.entries(filteredExpenses.reduce<Record<string, number>>((acc, e) => { acc[e.currency] = (acc[e.currency] ?? 0) + e.amount; return acc; }, {}))
                    .map(([c, v]) => formatCurrency(v, c as any, isAr)).join(" · ")}
                </div>
              </div>
              <div className="text-[11px] text-white/60">{filteredExpenses.length} {isAr ? "مصروف" : filteredExpenses.length === 1 ? "expense" : "expenses"}</div>
            </div>
          )}

          {isDataLoading && !expenses.length ? (
            <div className="p-10 flex items-center justify-center text-sm text-white/65 gap-2"><Loader2 className="w-4 h-4 animate-spin" />{isAr ? "جارٍ التحميل…" : "Loading…"}</div>
          ) : dataError && !expenses.length ? (
            <LoadError isAr={isAr} onRetry={retryDataLoad} />
          ) : filteredExpenses.length === 0 ? (
            <div className="p-10 rqx-glass text-center">
              <Receipt className="w-8 h-8 text-white/60 mx-auto" aria-hidden="true" />
              <p className="text-sm text-white/60 mt-3">
                {expenses.length === 0 ? (isAr ? "لم تسجّل أي مصروفات بعد." : "You haven't recorded any expenses yet.") : isAr ? "لا توجد مصروفات تطابق هذا البحث." : "No expenses match this view."}
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {filteredExpenses.map((exp) => (
                <li key={exp.id} className="p-4 rounded-2xl rq-card rq-panel border border-white/5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center shrink-0"><Receipt className="w-5 h-5" aria-hidden="true" /></div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">{exp.title}</div>
                      <div className="flex items-center gap-2 text-[11px] text-white/45 mt-1">
                        <span className="px-2 py-0.5 rounded-md bg-white/5 text-white/70">{catLabel(exp.category)}</span>
                        <span>{formatDate(exp.date, isAr)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <div className="font-bold text-sm text-rose-400 font-mono me-2">-{formatCurrency(exp.amount, exp.currency, isAr)}</div>
                    <button onClick={() => setReceiptFor(exp)} aria-label={exp.hasReceipt ? (isAr ? "عرض الإيصال" : "View receipt") : isAr ? "إرفاق إيصال" : "Attach receipt"}
                      title={exp.hasReceipt ? (isAr ? "عرض الإيصال" : "View receipt") : isAr ? "إرفاق إيصال" : "Attach receipt"}
                      className={`p-2 rounded-xl hover:bg-white/5 ${exp.hasReceipt ? "text-emerald-400" : "text-white/60 hover:text-white"}`}>
                      <Paperclip className="w-4 h-4" />
                    </button>
                    {canRecord && <><button onClick={() => setEditing(exp)} aria-label={isAr ? "تعديل" : "Edit"} className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/5">
                      <Pencil className="w-4 h-4" />
                    </button>
                    {confirmDelete === exp.id ? (
                      <span className="flex items-center gap-1">
                        <button onClick={() => onDelete(exp.id)} disabled={deleting === exp.id} className="px-2.5 py-1.5 rounded-lg bg-rose-500 text-white text-[11px] font-bold disabled:opacity-50">
                          {deleting === exp.id ? "…" : isAr ? "حذف" : "Delete"}
                        </button>
                        <button onClick={() => setConfirmDelete(null)} className="px-2.5 py-1.5 rounded-lg bg-white/5 text-[11px] font-bold">{isAr ? "إلغاء" : "Cancel"}</button>
                      </span>
                    ) : (
                      <button onClick={() => setConfirmDelete(exp.id)} aria-label={isAr ? "حذف" : "Delete"} className="p-2 rounded-xl text-white/60 hover:text-rose-300 hover:bg-rose-500/10">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}</>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ReceiptViewerModal isOpen={Boolean(receiptFor)} expense={receiptFor} onClose={() => setReceiptFor(null)} />
      <ExpenseFormModal expense={editing} open={Boolean(editing)} onClose={() => setEditing(null)} />
      <ExpenseFormModal open={addingExpense} onClose={() => setAddingExpense(false)} />
    </div>
  );
};
