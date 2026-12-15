import React, { useEffect, useState } from "react";
import { Package, TrendingUp, Percent, Clock, AlertCircle, Sparkles, BarChart3 } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { useApp } from "../../context/AppContext";
import { raqimoApi } from "../../lib/api";
import { formatCurrency } from "../../utils/formatters";

interface ProductRow {
  id?: string; name?: string; name_ar?: string;
  times_sold?: number; total_qty?: number; total_revenue?: number;
  last_sold_at?: string | null; unit_margin?: number; margin_pct?: number;
}
interface Insights {
  totals: { products: number; sold: number; revenue: number };
  bestSellers: ProductRow[]; marginLeaders: ProductRow[]; slowMovers: ProductRow[]; missingCost: ProductRow[];
}

/**
 * Products & Profit — auto-tracked from invoices (the user adds nothing). Plain
 * language, owner-only. margin_pct / unit_margin are internal and shown ONLY
 * here to the owner, never on any customer-facing surface.
 */
export const ProductsTab: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { language, currency } = useApp();
  const isAr = language === "ar";
  const [data, setData] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await raqimoApi.getProductInsights();
      if (!alive) return;
      if (res.success && res.data) setData(res.data as Insights);
      else setError(true);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  const money = (n?: number) => formatCurrency(n ?? 0, currency, isAr);
  const nm = (p: ProductRow) => (isAr ? p.name_ar || p.name : p.name) || (isAr ? "منتج" : "Product");

  const Header = embedded ? (
    <div>
      <h2 className="text-sm font-black text-white">{isAr ? "كيف تُباع" : "How they sell"}</h2>
      <p className="text-xs text-white/55">{isAr ? "من فواتيرك الصادرة — تتحدث تلقائيًا." : "From your issued invoices — updates on its own."}</p>
    </div>
  ) : (
    <div className="flex items-center gap-2.5">
      <span className="w-10 h-10 rounded-2xl bg-brand-subtle text-brand-teal border border-brand/20 flex items-center justify-center">
        <Package className="w-5 h-5" />
      </span>
      <div>
        <h2 className="text-xl font-black text-white">{isAr ? "المنتجات والأرباح" : "Products & Profit"}</h2>
        <p className="text-xs text-white/65">
          {isAr ? "تُحسب تلقائيًا من فواتيرك — لا حاجة لإضافة شيء." : "Tracked automatically from your invoices — you add nothing."}
        </p>
      </div>
    </div>
  );

  if (loading) {
    return <div className="space-y-6">{Header}<div className="h-40 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 animate-pulse" /></div>;
  }
  if (error || !data) {
    return (
      <div className="space-y-6">{Header}
        <div className="p-6 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
          {isAr ? "تعذّر تحميل تحليلات المنتجات الآن." : "Couldn't load product insights right now."}
        </div>
      </div>
    );
  }

  const empty = data.totals.products === 0;
  // In the catalog page, sales insights only appear once something has sold.
  if (embedded && !(data.totals.sold > 0)) return null;

  return (
    <div className="space-y-6">
      {Header}

      {/* Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label={isAr ? "منتجات مُتتبَّعة" : "Products tracked"} value={String(data.totals.products)} />
        <Stat label={isAr ? "وحدات مباعة" : "Units sold"} value={String(data.totals.sold)} />
        <Stat label={isAr ? "إجمالي الإيراد" : "Total revenue"} value={money(data.totals.revenue)} accent />
      </div>

      {empty ? (
        <div className="p-8 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 text-center">
          <Sparkles className="w-8 h-8 text-brand-teal mx-auto mb-3" />
          <p className="text-sm font-bold text-white">{isAr ? "لا توجد منتجات بعد" : "No products yet"}</p>
          <p className="text-xs text-white/65 mt-1 max-w-sm mx-auto">
            {isAr
              ? "أضف بنودًا إلى فواتيرك وسنبدأ تلقائيًا في تتبّع الأكثر مبيعًا والأعلى ربحًا."
              : "Add line items to your invoices and we'll automatically start tracking your best sellers and highest-margin products."}
          </p>
        </div>
      ) : (
        <>
        {data.bestSellers.length > 0 && (
          <div className="p-5 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 shadow-xl">
            <div className="flex items-center gap-2 text-sm font-bold text-white font-mono pb-4 border-b border-white/5">
              <BarChart3 className="w-4 h-4 text-brand-teal" />
              {isAr ? "أعلى المنتجات إيرادًا" : "Top products by revenue"}
            </div>
            <div className="h-56 mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.bestSellers.slice(0, 6).map((p) => ({ name: nm(p), revenue: Number(p.total_revenue) || 0 }))}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                >
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: "#8A94A6" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(38,128,235,0.06)" }}
                    contentStyle={{ background: "#0D0D0D", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }}
                    labelStyle={{ color: "#fff" }}
                    formatter={(v: any) => [money(Number(v)), isAr ? "الإيراد" : "Revenue"]}
                  />
                  <Bar dataKey="revenue" radius={[0, 6, 6, 0]} barSize={18}>
                    {data.bestSellers.slice(0, 6).map((_, i) => (
                      <Cell key={i} fill={["#2680EB", "#1FA6C9", "#12B3B0", "#10B981", "#3E9BEB", "#1FA6C9"][i % 6]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <List title={isAr ? "الأكثر مبيعًا" : "Your best sellers"} icon={<TrendingUp className="w-4 h-4 text-emerald-400" />}
            rows={data.bestSellers} nm={nm} render={(p) => `${p.times_sold ?? 0} ${isAr ? "مبيعة" : "sold"} · ${money(p.total_revenue)}`} />
          <List title={isAr ? "الأعلى ربحًا" : "Highest margin"} icon={<Percent className="w-4 h-4 text-brand-teal" />}
            rows={data.marginLeaders} nm={nm} render={(p) => `${p.margin_pct != null ? Math.round(p.margin_pct) + "%" : "—"} ${isAr ? "هامش" : "margin"} · ${money(p.unit_margin)}/${isAr ? "وحدة" : "unit"}`} />
          <List title={isAr ? "لا تُباع مؤخرًا" : "Not selling lately"} icon={<Clock className="w-4 h-4 text-amber-400" />}
            rows={data.slowMovers} nm={nm} render={(p) => (p.last_sold_at ? `${isAr ? "آخر بيع" : "last sold"} ${p.last_sold_at.split("T")[0]}` : isAr ? "لم تُبع بعد" : "never sold")} />
          {data.missingCost.length > 0 && (
            <div className="p-5 rounded-3xl rq-card bg-[#0F0F0F] border border-amber-500/20 shadow-xl">
              <div className="flex items-center gap-2 text-[11px] font-bold text-amber-400 uppercase tracking-widest font-mono">
                <AlertCircle className="w-4 h-4" /> {isAr ? "أضف تكلفتها لرؤية الربح الحقيقي" : "Add cost to see real profit"}
              </div>
              <div className="mt-3 space-y-1.5">
                {data.missingCost.slice(0, 6).map((p, i) => (
                  <div key={p.id || i} className="text-xs text-white/70 font-mono">{nm(p)}</div>
                ))}
              </div>
            </div>
          )}
        </div>
        </>
      )}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string; accent?: boolean }> = ({ label, value, accent }) => (
  <div className="p-5 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 shadow-xl">
    <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest font-mono">{label}</p>
    <p className={`text-2xl font-black mt-1 font-mono ${accent ? "text-emerald-400" : "text-white"}`}>{value}</p>
  </div>
);

const List: React.FC<{ title: string; icon: React.ReactNode; rows: ProductRow[]; nm: (p: ProductRow) => string; render: (p: ProductRow) => string }> = ({ title, icon, rows, nm, render }) => (
  <div className="p-5 rounded-3xl rq-card bg-[#0F0F0F] border border-white/5 shadow-xl">
    <div className="flex items-center gap-2 text-sm font-bold text-white font-mono pb-3 border-b border-white/5">
      {icon}{title}
    </div>
    <div className="mt-3 space-y-2.5">
      {rows.length === 0 && <p className="text-xs text-white/60">—</p>}
      {rows.slice(0, 5).map((p, i) => (
        <div key={p.id || i} className="flex items-center justify-between gap-3">
          <span className="text-sm text-white truncate">{nm(p)}</span>
          <span className="text-[11px] text-white/65 font-mono shrink-0">{render(p)}</span>
        </div>
      ))}
    </div>
  </div>
);
