import React, { useMemo, useState } from "react";
import { Chips, PageHeader } from "../../../components/v2/ui";
import {
  BookOpen,
  Search,
  Rocket,
  ShieldCheck,
  Layers,
  MessageSquare,
  ArrowUpRight,
  Users,
  ShoppingBag,
  BarChart3,
  Briefcase,
  Sparkles,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { DOCS as SITE_DOCS, DOC_CATS as SITE_DOC_CATS } from "../../../site/v2";
import { NavSectionId } from "../../types/shared";

type DocsCategory = "all" | "quickstart" | "modules" | "admin" | "transparency" | "architecture";

interface DocArticle {
  id: string;
  category: Exclude<DocsCategory, "all">;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  stepsEn: string[];
  stepsAr: string[];
  targetSection?: NavSectionId;
  badgeEn: string;
  badgeAr: string;
}

const CAT_MAP: Record<string, Exclude<DocsCategory, "all">> = {
  start: "quickstart",
  sales: "modules",
  work: "modules",
  store: "modules",
  money: "modules",
  ai: "modules",
  account: "admin",
};
const SECTION_FOR_DOC: Record<string, NavSectionId> = {
  "command-center": "home", leads: "crm-leads", contacts: "crm-contacts", deals: "crm-deals", inbox: "social-inbox",
  "follow-ups": "crm-followups", tasks: "tasks-overview", team: "hr-employees", attendance: "hr-attendance",
  products: "products", inventory: "ops-inventory", orders: "ops-orders", delivery: "ops-deliveries",
  invoices: "invoices", expenses: "expenses", reports: "reports", ai: "ai", "language-theme": "settings-profile",
  security: "settings-security",
};
/** Same articles as the public docs at raqmio.com/docs (single source: src/site/v2.ts). */
const DOC_ARTICLES: DocArticle[] = SITE_DOCS.map((d) => {
  const cat = SITE_DOC_CATS.find(([k]) => k === d.cat)?.[1];
  return {
    id: d.id,
    category: CAT_MAP[d.cat] ?? "modules",
    titleEn: d.title.en,
    titleAr: d.title.ar,
    summaryEn: d.summary.en,
    summaryAr: d.summary.ar,
    stepsEn: d.steps.map((x) => x.en),
    stepsAr: d.steps.map((x) => x.ar),
    targetSection: SECTION_FOR_DOC[d.id],
    badgeEn: cat?.en ?? "",
    badgeAr: cat?.ar ?? "",
  };
});

export const RaqimoDocsPage: React.FC = () => {
  const { language, setActiveSection } = useWorkspace();
  const isAr = language === "ar";
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DocsCategory>("all");

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DOC_ARTICLES.filter((doc) => {
      if (category !== "all" && doc.category !== category) return false;
      if (!q) return true;
      return (
        doc.titleEn.toLowerCase().includes(q) ||
        doc.titleAr.toLowerCase().includes(q) ||
        doc.summaryEn.toLowerCase().includes(q) ||
        doc.summaryAr.toLowerCase().includes(q) ||
        doc.stepsEn.some((s) => s.toLowerCase().includes(q)) ||
        doc.stepsAr.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const categories: Array<{ id: DocsCategory; en: string; ar: string; icon: React.ReactNode }> = [
    { id: "all", en: "All Guides", ar: "كل الأدلة", icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: "quickstart", en: "Quick Start", ar: "البدء السريع", icon: <Rocket className="w-3.5 h-3.5" /> },
    { id: "modules", en: "Features", ar: "المميزات", icon: <Layers className="w-3.5 h-3.5" /> },
    { id: "admin", en: "Account & security", ar: "الحساب والأمان", icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  const moduleShortcuts: Array<{ id: NavSectionId; en: string; ar: string; icon: React.ReactNode }> = [
    { id: "social-inbox", en: "Social Inbox", ar: "صندوق الرسائل", icon: <MessageSquare className="w-4 h-4 text-emerald-400" /> },
    { id: "crm-leads", en: "CRM Leads & Deals", ar: "العملاء والصفقات", icon: <Users className="w-4 h-4 text-cyan-400" /> },
    { id: "ops-orders", en: "Orders & Fulfillment", ar: "الطلبات والشحن", icon: <ShoppingBag className="w-4 h-4 text-blue-400" /> },
    { id: "hr-employees", en: "Team", ar: "الفريق والموارد", icon: <Briefcase className="w-4 h-4 text-amber-400" /> },
    { id: "reports", en: "Live Reports", ar: "التقارير المالية", icon: <BarChart3 className="w-4 h-4 text-emerald-400" /> },
    { id: "ai", en: "Intelligence Hub", ar: "مركز الذكاء", icon: <Sparkles className="w-4 h-4 text-cyan-400" /> },
  ];

  return (
    <div className="space-y-6 pb-14">
      <PageHeader breadcrumb={isAr ? "المساعدة" : "Help"} title={isAr ? "أدلة رقيمو" : "Raqimo guides"} icon={<BookOpen />}
        subtitle={isAr ? "خطوات قصيرة لكل ما تريد إنجازه: الفواتير والعملاء والطلبات والفريق." : "Short steps for everything you want to get done: invoices, customers, orders and your team."} />
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <Chips value={category} onChange={(v) => setCategory(v as typeof category)} label={isAr ? "نوع الدليل" : "Guide type"} items={categories.map((c) => ({ id: c.id, label: isAr ? c.ar : c.en }))} />
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-muted-foreground z-10 pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={isAr ? "بحث في الأدلة" : "Search guides"}
            placeholder={isAr ? "ابحث: واتساب، فاتورة، إجازة…" : "Search: WhatsApp, invoice, leave…"}
            className="w-full ps-10 pe-4 py-2.5 rounded-2xl rq-inset border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none" />
        </div>
      </div>

      {/* Quick Module Deep-Links */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {moduleShortcuts.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActiveSection(m.id)}
            className="p-3.5 rounded-2xl rq-panel border border-white/10 hover:border-cyan-500/40 text-start flex items-center justify-between gap-2 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-2 min-w-0">
              {m.icon}
              <span className="text-xs font-bold text-white truncate">{isAr ? m.ar : m.en}</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-white/40 group-hover:text-cyan-400 shrink-0" />
          </button>
        ))}
      </section>

      {/* Operator & Admin Playbooks */}
      {(category === "all" || category === "quickstart" || category === "modules" || category === "admin") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-white">
              {isAr ? "خطوة بخطوة" : "Step by step"}
            </h2>
            <span className="text-[11px] font-mono text-white/50">
              {filteredArticles.length} {isAr ? "دليل" : "guides"}
            </span>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="p-8 rounded-3xl rq-panel border border-white/10 text-center text-xs text-white/50">
              {isAr ? "لا نتائج لبحثك. جرّب كلمة أخرى." : "Nothing found. Try another word."}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredArticles.map((art) => (
                <article
                  key={art.id}
                  className="p-5 rounded-3xl rq-panel border border-white/10 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-black text-white">{isAr ? art.titleAr : art.titleEn}</h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-[10px] font-bold shrink-0">
                        {isAr ? art.badgeAr : art.badgeEn}
                      </span>
                    </div>
                    <p className="text-xs text-white/70 leading-relaxed">
                      {isAr ? art.summaryAr : art.summaryEn}
                    </p>
                    <ol className="space-y-2 pt-1">
                      {(isAr ? art.stepsAr : art.stepsEn).map((step, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-white/80">
                          <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {art.targetSection && (
                    <div className="pt-2 border-t border-white/5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setActiveSection(art.targetSection!)}
                        className="rqx-chip"
                      >
                        <span>{isAr ? "افتح الصفحة" : "Open page"}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

    </div>
  );
};
