import React, { useEffect, useState } from "react";
import { SelectField } from "@/src/components/ui/select-field";
import { reportsApi, type Pick } from "./reports";

const NONE: Pick = { accounts: [], centers: [], suppliers: [] };
/** What can be chosen, or nothing at all: an older server or a role without the books keeps the simple form. */
export function usePick(open: boolean): Pick {
  const [p, setP] = useState<Pick>(NONE);
  useEffect(() => { if (!open) return; let on = true; reportsApi.pick().then((d) => on && setP(d)).catch(() => undefined); return () => { on = false; }; }, [open]);
  return p;
}
const CODE: Record<string, string> = { cash: "1010", bank: "1020", bank_transfer: "1020", instapay: "1020", cheque: "1020", wallet: "1030", mobile_wallet: "1030", card: "1040" };

/** Shown only when there is something to choose, so a small business keeps a small form. */
export const PickField: React.FC<{ id: string; label: string; none: string; value: string; onChange: (v: string) => void; options: { id: string; name: string }[]; hint?: string }> = ({ id, label, none, value, onChange, options, hint }) =>
  options.length === 0 ? null : <div>
    <label htmlFor={id} className="block text-[11px] font-bold text-white/60">{label}</label>
    <SelectField id={id} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1.5 w-full rq-inset border border-white/10 rounded-xl px-3 py-2.5 text-sm">
      <option value="">{none}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </SelectField>{hint && <p className="mt-1 text-[11px] text-white/60">{hint}</p>}</div>;

/** InstaPay can arrive in a bank or in a wallet, so for it every account is offered. */
export const accountsFor = (p: Pick, method: string) => p.accounts.filter((a) => method === "instapay" ? ["1020", "1030"].includes(a.code) : a.code === (CODE[method] ?? "1050")).map((a) => ({ id: a.id, name: a.last_digits ? `${a.name} (${a.last_digits})` : a.name }));
