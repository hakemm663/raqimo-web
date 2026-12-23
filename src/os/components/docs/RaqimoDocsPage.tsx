import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Search,
  Rocket,
  ShieldCheck,
  Layers,
  Cpu,
  MessageSquare,
  Database,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Users,
  ShoppingBag,
  BarChart3,
  Briefcase,
  Sparkles,
  Server,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { DOCS as SITE_DOCS, DOC_CATS as SITE_DOC_CATS } from "../../../site/v2";
import { NavSectionId } from "../../types/shared";
import { META_CHANNEL_SPECS, META_WEBHOOK_SPEC, NESTJS_POSTGRES_CONTRACT } from "../../services/metaIntegrationContract";
import { AI_PROVIDER_DESCRIPTORS, DEFAULT_AI_RETRY_POLICY } from "../../services/aiProviderContracts";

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
    <div className="space-y-6 max-w-7xl mx-auto pb-14">
      {/* Odoo-Docs style Hero Banner with live search */}
      <section className="p-6 sm:p-8 rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {isAr ? "توثيق رقيمو الرسمي (Raqimo Docs)" : "Raqimo Documentation & Architecture"}
              </h1>
              <p className="text-xs text-white/60 mt-0.5">
                {isAr
                  ? "أدلة التشغيل للمستخدمين، قواعد المالية والمخزون، جاهزية Meta، وبوابة الذكاء متعددة المزودين"
                  : "Operator playbooks, financial integrity rules, Meta Cloud API readiness, and NestJS + PostgreSQL backend contracts"}
              </p>
            </div>
          </div>

          <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold font-mono">
            {isAr ? "مرجع النظام التفاعلي v2" : "Interactive OS Reference v2"}
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-muted-foreground z-10 pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? "ابحث في الأدلة: واتساب، الفواتير، الطلبات، الإجازات، RBAC، PostgreSQL..."
                : "Search documentation: WhatsApp 24h window, orders, stock reservations, RBAC, NestJS, OpenAI..."
            }
            aria-label={isAr ? "بحث في توثيق رقيمو" : "Search Raqimo Docs"}
            className="w-full ps-10 pe-4 py-3 rounded-2xl bg-[#0A0A0A] border border-white/10 text-xs sm:text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-500/50"
          />
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  active
                    ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-400"
                    : "bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10"
                }`}
              >
                {cat.icon}
                <span>{isAr ? cat.ar : cat.en}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Module Deep-Links */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {moduleShortcuts.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActiveSection(m.id)}
            className="p-3.5 rounded-2xl bg-[#0F0F0F] border border-white/10 hover:border-cyan-500/40 text-start flex items-center justify-between gap-2 transition-colors cursor-pointer group"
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
              {isAr ? "أدلة التشغيل والعمليات خطوة بخطوة" : "Operator & Admin Playbooks"}
            </h2>
            <span className="text-[11px] font-mono text-white/50">
              {filteredArticles.length} {isAr ? "موضوع" : "guide(s)"}
            </span>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="p-8 rounded-3xl bg-[#0F0F0F] border border-white/10 text-center text-xs text-white/50">
              {isAr ? "لا توجد نتائج مطابقة لبحثك." : "No matching documentation articles for your search."}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredArticles.map((art) => (
                <article
                  key={art.id}
                  className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/10 flex flex-col justify-between gap-4"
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
                        className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-500/40 text-xs font-bold text-cyan-400 flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{isAr ? "فتح الوحدة" : "Open Module"}</span>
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

      {/* Demo vs. Production Transparency Matrix */}
      {category === "transparency" && (
        <section className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="text-base font-black text-white">
                {isAr ? "حدود البيانات الحية مقابل التكاملات المحاكاة" : "Live Workspace Persistence vs. Sandbox Integration Boundaries"}
              </h2>
              <p className="text-xs text-white/60">
                {isAr
                  ? "توضيح شفاف لما يعمل بالكامل في المتصفح وما يتطلب خادم NestJS وPostgreSQL في الإنتاج."
                  : "Honest engineering disclosure of what runs end-to-end locally vs. what requires server-side credentials in production."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-2xl bg-[#0A0A0A] border border-emerald-500/20 space-y-2">
              <div className="font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{isAr ? "يعمل بالكامل ويُحفظ محلياً (Persistent State)" : "Fully Functional & Reload-Persistent"}</span>
              </div>
              <ul className="space-y-1.5 text-white/75 list-disc ps-4">
                <li>{isAr ? "CRM بالكامل (العملاء، الجهات، الصفقات، المتابعات المرتبطة بالمهام)" : "Full CRM pipeline, duplicate detection, lead conversion & synced Tasks"}</li>
                <li>{isAr ? "حجز المخزون، انتقال حالات الطلبات، الفواتير، السداد، وتحديث التقارير فوراً" : "Inventory reservations, order transitions, invoice payments & live Reports recalculation"}</li>
                <li>{isAr ? "الموارد البشرية، الحضور والانصراف، الإجازات، وكشف تعارض المهام" : "HR profiles, geofence math, leave balances & task leave conflict warnings"}</li>
                <li>{isAr ? "صلاحيات RBAC وسجل التدقيق غير القابل للتعديل" : "RBAC permission enforcement in mutations & append-only audit trail"}</li>
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-[#0A0A0A] border border-amber-500/20 space-y-2">
              <div className="font-bold text-amber-400 flex items-center gap-1.5">
                <Server className="w-4 h-4" />
                <span>{isAr ? "يتطلب خادم خلفي ومفاتيح سرية في الإنتاج" : "Requires Server-Side Secrets & Webhooks in Production"}</span>
              </div>
              <ul className="space-y-1.5 text-white/75 list-disc ps-4">
                <li>{isAr ? "مفاتيح Meta Cloud API وتوقيع HMAC للـ Webhook (WhatsApp/IG/Messenger)" : "Meta Graph API access tokens, App Review scopes & HMAC X-Hub-Signature-256 verification"}</li>
                <li>{isAr ? "مفاتيح OpenAI وAnthropic وGemini (لا تُخزن أبداً في المتصفح)" : "OpenAI, Anthropic Claude, and Google Gemini API keys (never stored in browser storage)"}</li>
                <li>{isAr ? "بوابات الدفع الإلكتروني وقاعدة بيانات PostgreSQL متعددة المستأجرين" : "Live payment gateway settlement & multi-tenant PostgreSQL persistence via NestJS"}</li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Developer & Production Architecture: Meta, AI Gateway & NestJS + PostgreSQL */}
      {category === "architecture" && (
        <section className="space-y-4">
          {/* Meta Cloud API Readiness */}
          <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <h2 className="text-base font-black text-white">
                  {isAr ? "جاهزية تكامل Meta (واتساب / إنستغرام / مسنجر)" : "Meta Platform Integration Readiness"}
                </h2>
                <p className="text-xs text-white/60">
                  Webhook: <span className="font-mono text-cyan-400">{META_WEBHOOK_SPEC.signatureHeader}</span> ({META_WEBHOOK_SPEC.signatureAlgorithm}) ·{" "}
                  Idempotency: <span className="font-mono text-white/80">{META_WEBHOOK_SPEC.idempotencyKeyPath}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {Object.values(META_CHANNEL_SPECS).map((spec) => (
                <div key={spec.channel} className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{spec.productName}</span>
                    <span className="text-[10px] font-mono text-cyan-400">{spec.apiVersion}</span>
                  </div>
                  <p className="text-white/65 leading-relaxed">
                    {isAr ? spec.messagingPolicyAr : spec.messagingPolicyEn}
                  </p>
                  <div className="text-[10px] font-mono text-white/50">
                    Scopes: {spec.requiredPermissions.slice(0, 2).join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Multi-Provider AI Gateway */}
          <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-5 h-5 text-cyan-400 shrink-0" />
              <div>
                <h2 className="text-base font-black text-white">
                  {isAr ? "بوابة الذكاء الاصطناعي المستقلة عن المزود" : "Provider-Independent AI Gateway Contract"}
                </h2>
                <p className="text-xs text-white/60">
                  Retry policy: {DEFAULT_AI_RETRY_POLICY.maxAttempts} attempts · {DEFAULT_AI_RETRY_POLICY.initialDelayMs}ms exponential backoff · Strict JSON Schema tool validation
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {Object.values(AI_PROVIDER_DESCRIPTORS).map((prov) => (
                <div key={prov.providerId} className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{prov.displayName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] font-mono text-cyan-400 shrink-0">
                      {prov.serverEnvSecretName}
                    </span>
                  </div>
                  <div className="text-[11px] text-white/65">
                    Models: <span className="font-mono text-white/80">{prov.supportedModels.join(", ")}</span>
                  </div>
                  <div className="text-[10px] text-white/50">
                    Endpoint: <span className="font-mono">{prov.endpointHint}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* NestJS + PostgreSQL Backend Contract */}
          <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-blue-400 shrink-0" />
              <div>
                <h2 className="text-base font-black text-white">
                  {isAr ? "معمارية الخادم: NestJS + PostgreSQL" : "Production Backend Contract: NestJS + PostgreSQL"}
                </h2>
                <p className="text-xs text-white/60">
                  {isAr
                    ? "وحدات NestJS المقابلة والجداول الأساسية مع ضمان التكافؤ متعدد المستأجرين"
                    : "Mapped NestJS modules and normalized PostgreSQL schema with tenant_id isolation & ACID stock locking"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/10 space-y-2">
                <div className="font-bold text-cyan-400">NestJS Modules</div>
                <div className="flex flex-wrap gap-1.5">
                  {NESTJS_POSTGRES_CONTRACT.map((mod) => (
                    <span key={mod.moduleName} className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 font-mono text-[11px] text-white/80">
                      {mod.moduleName} ({mod.nestControllerPrefix})
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/10 space-y-2">
                <div className="font-bold text-emerald-400">PostgreSQL Core Tables</div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(new Set(NESTJS_POSTGRES_CONTRACT.flatMap((m) => m.postgresTables))).map((tbl) => (
                    <span key={tbl} className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 font-mono text-[11px] text-white/80">
                      {tbl}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
