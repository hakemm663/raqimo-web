import React, { useEffect, useRef, useState } from "react";
import { Search, UserPlus, X } from "lucide-react";
import { apiRequest } from "../../../lib/api";
import { ActionError, GhostButton, inputCls, useAction, useLang } from "../shared";

export type TillCustomer = { id: string; name: string; phone?: string | null };

/**
 * Who the sale is for at the till: walk-in by default, or find a customer by
 * name or phone (searched on the server, so any size of customer list works),
 * or add a new one with just a name and phone.
 */
export const CustomerPicker: React.FC<{ value: TillCustomer | null; onChange: (c: TillCustomer | null) => void; required?: boolean }> = ({ value, onChange, required }) => {
  const { t } = useLang();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<TillCustomer[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const act = useAction();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    const timer = window.setTimeout(async () => {
      const r = await apiRequest<TillCustomer[]>(`/customers?limit=8${term ? `&search=${encodeURIComponent(term)}` : "&sort=recent"}`);
      setHits(r.success && Array.isArray(r.data) ? r.data : []);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [q, open]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const pick = (c: TillCustomer | null) => { onChange(c); setOpen(false); setQ(""); };
  const startAdd = () => {
    const term = q.trim();
    setAdding(true); setOpen(false);
    if (/^[\d+\s-]+$/.test(term)) { setPhone(term); setName(""); } else { setName(term); setPhone(""); }
  };
  const save = async () => {
    if (!name.trim()) return;
    const r = await act.run(() => apiRequest<TillCustomer>("/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim(), phone: phone.trim() || undefined }) }));
    if (r.success && r.data) { pick({ id: r.data.id, name: r.data.name, phone: r.data.phone }); setAdding(false); setName(""); setPhone(""); }
  };

  if (adding) {
    return (
      <div className="space-y-2 rounded-xl border border-white/10 p-2">
        <p className="text-xs rqx-sub">{t("New customer", "عميل جديد")}</p>
        <input className={inputCls} value={name} autoFocus maxLength={160} onChange={(e) => setName(e.target.value)} placeholder={t("Name", "الاسم")} aria-label={t("Name", "الاسم")} />
        <input className={inputCls} value={phone} inputMode="tel" maxLength={40} onChange={(e) => setPhone(e.target.value)} placeholder={t("Phone (optional)", "الهاتف (اختياري)")} aria-label={t("Phone", "الهاتف")} />
        <ActionError error={act.error} />
        <div className="flex gap-2 justify-end">
          <GhostButton onClick={() => setAdding(false)}>{t("Cancel", "إلغاء")}</GhostButton>
          <button className="rqx-btn" disabled={!name.trim() || act.busy} onClick={() => void save()}>{t("Add and use", "إضافة واختيار")}</button>
        </div>
      </div>
    );
  }

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/5 px-3 py-2">
        <div className="flex-1 min-w-0">
          <p className="rqx-strong text-sm truncate">{value.name}</p>
          {value.phone && <p className="rqx-sub text-xs" dir="ltr">{value.phone}</p>}
        </div>
        <button aria-label={t("Remove customer", "إزالة العميل")} onClick={() => pick(null)}><X className="w-4 h-4 rqx-sub hover:text-rose-400" /></button>
      </div>
    );
  }

  return (
    <div className="relative" ref={box}>
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute top-3 start-3 rqx-sub" aria-hidden="true" />
          <input className={`${inputCls} ps-9`} value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }}
            onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
            placeholder={required ? t("Find a customer by name or phone", "ابحث عن العميل بالاسم أو الهاتف") : t("Walk-in · or find by name or phone", "عميل بدون اسم · أو ابحث بالاسم أو الهاتف")}
            aria-label={t("Customer", "العميل")} role="combobox" aria-expanded={open} aria-controls="till-customers" />
        </div>
        <GhostButton aria-label={t("New customer", "عميل جديد")} onClick={startAdd} className="!px-2.5"><UserPlus className="w-4 h-4" /></GhostButton>
      </div>
      {open && (
        <ul id="till-customers" role="listbox" className="rqx-menu absolute z-20 mt-1 w-full max-h-64 overflow-y-auto">
          {hits.map((c) => (
            <li key={c.id}>
              <button role="option" aria-selected={false} className="w-full text-start px-3 py-2 hover:bg-white/5" onClick={() => pick(c)}>
                <span className="rqx-strong text-sm">{c.name}</span>
                {c.phone && <span className="rqx-sub text-xs ms-2" dir="ltr">{c.phone}</span>}
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-2 rqx-sub text-sm">{q.trim() ? t("No customer matches.", "لا يوجد عميل مطابق.") : t("No customers yet.", "لا يوجد عملاء بعد.")}</li>}
          <li className="border-t border-white/10">
            <button className="w-full text-start px-3 py-2 text-sm text-cyan-400 hover:bg-white/5 flex items-center gap-2" onClick={startAdd}>
              <UserPlus className="w-4 h-4" />{q.trim() ? t(`Add “${q.trim()}” as a new customer`, `إضافة «${q.trim()}» كعميل جديد`) : t("Add a new customer", "إضافة عميل جديد")}
            </button>
          </li>
        </ul>
      )}
    </div>
  );
};
