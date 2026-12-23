import { apiRequest } from "../../lib/api";

export type CostFrequency = "weekly" | "monthly" | "quarterly" | "yearly";
export interface RegularCost {
  id: string; name: string; category: string; amount: number | string; frequency: CostFrequency; start_date: string; end_date: string | null;
  next_run_date: string; remind_days: number; status: "active" | "paused" | "ended"; occurrences: number;
}
export interface PayrollLine {
  employeeId: string; fullName: string; jobTitle: string | null; baseSalary: number | null; gross: number | null; deductions: number | null;
  net: number | null; paidAt: string | null; payslipId: string | null;
}

async function ok<T>(p: Promise<{ success: boolean; data?: T; error?: string }>): Promise<T> {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not complete the request.");
  return r.data as T;
}
const send = (method: string, body?: unknown) => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const financeApi = {
  costs: () => ok(apiRequest<{ items: RegularCost[]; monthlyTotal: number }>("/recurring-expenses")),
  addCost: (b: Record<string, unknown>) => ok(apiRequest<RegularCost>("/recurring-expenses", send("POST", b))),
  editCost: (id: string, b: Record<string, unknown>) => ok(apiRequest<RegularCost>(`/recurring-expenses/${id}`, send("PATCH", b))),
  removeCost: (id: string) => ok(apiRequest(`/recurring-expenses/${id}`, send("DELETE"))),
  payroll: (month: string) => ok(apiRequest<PayrollLine[]>(`/hr/payroll/summary?month=${month}`)),
  payMonth: (b: { month: string; paidAt: string; lines: { employeeId: string; gross: number; deductions: number }[] }) =>
    ok(apiRequest<{ people: number; total: number }>("/hr/payroll/pay", send("POST", b))),
  undoMonth: (month: string) => ok(apiRequest(`/hr/payroll/${month}`, send("DELETE"))),
};
