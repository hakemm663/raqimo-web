import { Building2, Mail, Phone, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import type { Customer } from "../../types";
import { BrandButton } from "../components/BrandButton";

export function CrmPage({
  customers,
  onCreateCustomer,
  language = "en",
  loading = false,
}: {
  customers: Customer[];
  onCreateCustomer?: () => void;
  language?: "en" | "ar";
  loading?: boolean;
}) {
  const isAr = language === "ar";
  const [query, setQuery] = useState("");
  const rows = useMemo(() => customers.filter((customer) =>
    [customer.name, customer.nameAr, customer.company, customer.email, customer.phone]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(query.toLowerCase()))
  ), [customers, query]);

  return (
    <section className="rq-page space-y-5" dir={isAr ? "rtl" : "ltr"}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[10px] font-black tracking-[.18em] rq-gradient-text">CUSTOMER RELATIONSHIPS</p><h1 className="mt-2 text-2xl font-black">{isAr ? "العملاء" : "CRM · Customers"}</h1><p className="mt-2 text-sm rq-muted">{isAr ? "جهات اتصال عملك وأرصدتهم من بيانات رقيمو." : "Your customer directory and balances from Raqimo records."}</p></div>
        <BrandButton onClick={onCreateCustomer} disabled={!onCreateCustomer}><Plus size={16} />{isAr ? "إضافة عميل" : "Add customer"}</BrandButton>
      </header>

      <div className="rq-surface p-4">
        <div className="relative max-w-md">
          <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-[#899497]" />
          <input className="rq-input ps-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isAr ? "ابحث بالاسم أو الشركة أو الهاتف" : "Search name, company or phone"} />
        </div>
      </div>

      <div className="rq-surface rq-table-wrap">
        {loading ? <div className="rq-empty text-sm rq-muted">{isAr ? "جارٍ تحميل العملاء…" : "Loading customers…"}</div> :
          rows.length === 0 ? <div className="rq-empty"><Users size={25} className="text-[#1fa6c9]" /><p className="mt-3 text-sm font-bold">{isAr ? "لا يوجد عملاء مطابقون" : "No matching customers"}</p><p className="mt-1 text-xs rq-muted">{isAr ? "جرّب تغيير كلمات البحث." : "Try changing your search."}</p></div> :
          <table className="rq-table">
            <thead><tr><th>{isAr ? "العميل" : "Customer"}</th><th>{isAr ? "التواصل" : "Contact"}</th><th>{isAr ? "الفواتير" : "Invoices"}</th><th>{isAr ? "المستحق" : "Outstanding"}</th><th>{isAr ? "الحالة" : "Status"}</th></tr></thead>
            <tbody>{rows.map((customer) => (
              <tr key={customer.id}>
                <td><div className="font-bold">{isAr ? customer.nameAr || customer.name : customer.name}</div><div className="mt-1 text-[11px] rq-muted">{customer.company || customer.code}</div></td>
                <td><div className="flex items-center gap-2 text-xs rq-muted">{customer.email ? <><Mail size={12} />{customer.email}</> : customer.phone ? <><Phone size={12} />{customer.phone}</> : "—"}</div></td>
                <td>{customer.openInvoices}</td>
                <td className="font-bold">{new Intl.NumberFormat(isAr ? "ar-EG" : "en", { style: "currency", currency: customer.currency, maximumFractionDigits: 0 }).format(customer.outstandingBalance)}</td>
                <td>{customer.overdueInvoices > 0 ? <span className="rq-status rq-status-critical">{isAr ? "متأخر" : "Overdue"}</span> : <span className="rq-status rq-status-good">{isAr ? "منتظم" : "On track"}</span>}</td>
              </tr>
            ))}</tbody>
          </table>}
      </div>
      {!onCreateCustomer && <p className="text-[11px] text-[#f5c542]">{isAr ? "إجراءات إدارة علاقات العملاء المتقدمة غير مفعّلة حتى ربط واجهاتها الخلفية." : "Advanced CRM actions remain disabled until their backend endpoints and permissions are integrated."}</p>}
    </section>
  );
}
