import {
  Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import type { HomeReport } from "../../types";

type Props = {
  report: HomeReport;
  formatMoney: (amount: number, currency: string) => string;
  language?: "en" | "ar";
};

export function FinancialTrendChart({ report, formatMoney, language = "en" }: Props) {
  const data = report.trend || [];
  const isAr = language === "ar";

  if (!data.length) {
    return (
      <div className="rq-empty">
        <div>
          <p className="text-sm font-bold">{isAr ? "لا توجد بيانات للفترة المحددة" : "No trend data for this period"}</p>
          <p className="mt-2 text-xs rq-muted">{isAr ? "ستظهر البيانات هنا عند توفر نشاط مالي." : "Financial activity will appear here when available."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[280px] w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="rq-income-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity={0.26} />
              <stop offset="100%" stopColor="#10B981" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="rq-expense-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F05252" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#F05252" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false} />
          <XAxis dataKey="date" tick={{ fill: "#879397", fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis tick={{ fill: "#879397", fontSize: 10 }} axisLine={false} tickLine={false} width={48}
            tickFormatter={(value: number) => new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en", { notation: "compact", maximumFractionDigits: 1 }).format(value)} />
          <Tooltip
            contentStyle={{ background: "#111719", border: "1px solid rgba(255,255,255,.14)", borderRadius: 12 }}
            labelStyle={{ color: "#dce4e5", fontSize: 11 }}
            formatter={(value, name) => [formatMoney(Number(value ?? 0), report.currency_code), name === "income" ? (isAr ? "المتحصلات" : "Money received") : (isAr ? "المصروفات" : "Expenses")]}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: "#aeb9bc" }} formatter={(value) => value === "income" ? (isAr ? "المتحصلات" : "Money received") : (isAr ? "المصروفات" : "Expenses")} />
          <Area type="monotone" dataKey="income" name="income" stroke="#10B981" strokeWidth={2.5} fill="url(#rq-income-fill)" />
          <Area type="monotone" dataKey="expenses" name="expenses" stroke="#F05252" strokeWidth={2.2} fill="url(#rq-expense-fill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
