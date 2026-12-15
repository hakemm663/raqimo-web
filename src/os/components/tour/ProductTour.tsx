import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles, X } from "lucide-react";
import type { NavSectionId } from "../../types/shared";
import { useVerticalNav } from "../../../features/verticals/useVerticalNav";

/**
 * Raqimo v2 intro tour — glass "story" cards that point at real UI.
 *
 * - Everything except the highlighted element is blurred + dimmed.
 * - Steps can live on different pages: the tour navigates there first, waits for
 *   the target (`[data-tour="…"]`) to mount, then opens the card next to it.
 * - Bilingual and RTL-aware; keyboard: ←/→ (logical), Enter = next, Esc = close.
 * - Shown once per user after the upgrade; replay from the profile menu
 *   (dispatches `raqimo:tour:start`).
 */

export interface TourStep {
  section?: NavSectionId;
  target?: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    section: "home",
    titleEn: "Welcome to the new Raqimo",
    titleAr: "أهلاً بك في رقيمو الجديد",
    bodyEn: "Raqimo is now your whole business in one place: sales, customers, team, stock, deliveries and money. This short tour shows you where everything lives.",
    bodyAr: "رقيمو أصبح الآن نشاطك كله في مكان واحد: المبيعات والعملاء والفريق والمخزون والتوصيل والأموال. هذه الجولة القصيرة توضّح لك مكان كل شيء.",
  },
  {
    section: "home",
    target: "page-header",
    titleEn: "Your Command Center",
    titleAr: "مركز القيادة",
    bodyEn: "Start every day here. It shows money in and out, open deals, orders, team presence and what needs your attention now.",
    bodyAr: "ابدأ يومك من هنا. يعرض الأموال الداخلة والخارجة والصفقات المفتوحة والطلبات وحضور الفريق وما يحتاج انتباهك الآن.",
  },
  {
    section: "home",
    target: "netcash",
    titleEn: "Net cash, always visible",
    titleAr: "صافي النقد دائماً أمامك",
    bodyEn: "Money you received this month minus what you spent — from your real invoices, payments and expenses.",
    bodyAr: "الأموال التي حصّلتها هذا الشهر ناقص ما صرفته — من فواتيرك ومدفوعاتك ومصروفاتك الحقيقية.",
  },
  {
    target: "search",
    titleEn: "Find anything in a second",
    titleAr: "اعثر على أي شيء في ثانية",
    bodyEn: "Press ⌘K (or Ctrl K) to search customers, leads, tasks and pages, or jump anywhere in Raqimo.",
    bodyAr: "اضغط ⌘K (أو Ctrl K) للبحث في العملاء والعملاء المحتملين والمهام والصفحات، أو للانتقال لأي مكان في رقيمو.",
  },
  {
    target: "new",
    titleEn: "Create from anywhere",
    titleAr: "أنشئ من أي مكان",
    bodyEn: "Add a task, lead, contact, deal or follow-up without leaving the page you are on.",
    bodyAr: "أضف مهمة أو عميلاً محتملاً أو جهة اتصال أو صفقة أو متابعة دون مغادرة الصفحة الحالية.",
  },
  {
    section: "crm-leads",
    target: "page-header",
    titleEn: "Leads",
    titleAr: "العملاء المحتملون",
    bodyEn: "Everyone who might buy from you — from your website, social media, ads or referrals. Score them, follow up, and convert them into customers.",
    bodyAr: "كل من قد يشتري منك — من موقعك أو السوشيال ميديا أو الإعلانات أو الترشيحات. قيّمهم وتابعهم وحوّلهم إلى عملاء.",
  },
  {
    section: "crm-deals",
    target: "page-header",
    titleEn: "Deals & pipeline",
    titleAr: "الصفقات ومراحل البيع",
    bodyEn: "Drag deals between stages. When a deal is won, create its invoice in one click — it opens your real invoice form, ready to send.",
    bodyAr: "اسحب الصفقات بين المراحل. عند الفوز بصفقة أنشئ فاتورتها بنقرة — تُفتح فاتورتك الحقيقية جاهزة للإرسال.",
  },
  {
    section: "social-inbox",
    target: "page-header",
    titleEn: "One inbox for WhatsApp, Instagram and Messenger",
    titleAr: "صندوق واحد لواتساب وإنستجرام وماسنجر",
    bodyEn: "Reply to customers, link chats to leads and orders, and let Raqimo AI suggest answers from your products and prices.",
    bodyAr: "رُدّ على عملائك واربط المحادثات بالعملاء المحتملين والطلبات، ودع ذكاء رقيمو يقترح الردود من منتجاتك وأسعارك.",
  },
  {
    section: "tasks-overview",
    target: "page-header",
    titleEn: "Tasks & projects",
    titleAr: "المهام والمشاريع",
    bodyEn: "Plan the work: boards, calendar, timeline and team workload — linked to customers, deals and orders.",
    bodyAr: "خطّط العمل: لوحات وتقويم وخط زمني وعبء الفريق — مرتبطة بالعملاء والصفقات والطلبات.",
  },
  {
    section: "ops-orders",
    target: "page-header",
    titleEn: "Orders & stock",
    titleAr: "الطلبات والمخزون",
    bodyEn: "Confirm an order and Raqimo reserves the stock. Dispatch it, deliver it, and the stock and money stay in sync.",
    bodyAr: "أكّد الطلب ويحجز رقيمو المخزون. اشحنه وسلّمه، ويبقى المخزون والأموال متطابقين.",
  },
  {
    section: "ops-deliveries",
    target: "page-header",
    titleEn: "Deliveries & live tracking",
    titleAr: "التوصيل والتتبع المباشر",
    bodyEn: "Assign a courier and share a tracking link. Your customer follows the order from preparing to delivered.",
    bodyAr: "عيّن مندوب التوصيل وشارك رابط التتبع. يتابع عميلك الطلب من التجهيز حتى التسليم.",
  },
  {
    section: "hr-overview",
    target: "page-header",
    titleEn: "Your team",
    titleAr: "فريقك",
    bodyEn: "Add employees, give each one the right role, and manage shifts, attendance and leave. Each role sees only what it needs.",
    bodyAr: "أضف موظفيك وامنح كل واحد الدور المناسب، وأدِر الورديات والحضور والإجازات. كل دور يرى ما يحتاجه فقط.",
  },
  {
    section: "invoices",
    target: "nav-invoices",
    titleEn: "Invoices & money",
    titleAr: "الفواتير والأموال",
    bodyEn: "Your invoices, payments and expenses work exactly as before — same data, now inside the new workspace.",
    bodyAr: "فواتيرك ومدفوعاتك ومصروفاتك تعمل كما هي — نفس البيانات، الآن داخل مساحة العمل الجديدة.",
  },
  {
    section: "reports",
    target: "nav-reports",
    titleEn: "Reports in plain language",
    titleAr: "تقارير بلغة بسيطة",
    bodyEn: "See what you sold, what you collected, who owes you and where your money goes.",
    bodyAr: "اعرف ماذا بعت، وماذا حصّلت، ومن يدين لك، وأين تذهب أموالك.",
  },
  {
    section: "ai",
    target: "nav-ai",
    titleEn: "Ask Raqimo AI",
    titleAr: "اسأل ذكاء رقيمو",
    bodyEn: "Ask about your business in Arabic or English. Any action it suggests waits for your approval.",
    bodyAr: "اسأل عن نشاطك بالعربية أو الإنجليزية. أي إجراء يقترحه ينتظر موافقتك.",
  },
  {
    target: "docs",
    titleEn: "Raqimo Docs",
    titleAr: "دليل رقيمو",
    bodyEn: "Step-by-step guides for every feature, any time you need them.",
    bodyAr: "أدلة خطوة بخطوة لكل ميزة، في أي وقت تحتاجها.",
  },
  {
    target: "language",
    titleEn: "Arabic or English",
    titleAr: "العربية أو الإنجليزية",
    bodyEn: "Switch the whole workspace language and direction here. The theme button next to it switches dark and light.",
    bodyAr: "بدّل لغة واتجاه مساحة العمل بالكامل من هنا. زر المظهر بجانبه يبدّل بين الداكن والفاتح.",
  },
  {
    section: "home",
    target: "profile",
    titleEn: "You're all set",
    titleAr: "أنت جاهز",
    bodyEn: "You can replay this tour any time from your profile menu. Welcome aboard!",
    bodyAr: "يمكنك إعادة هذه الجولة في أي وقت من قائمة ملفك الشخصي. أهلاً بك!",
  },
];

const PAD = 8;
const CARD_W = 360;

type Rect = { top: number; left: number; width: number; height: number };

function findTarget(name?: string): HTMLElement | null {
  if (!name) return null;
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return all.find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0) || null;
}

export const ProductTour: React.FC<{
  open: boolean;
  isAr: boolean;
  section: NavSectionId;
  go: (s: NavSectionId) => void;
  onClose: (completed: boolean) => void;
}> = ({ open, isAr, section, go, onClose }) => {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [ready, setReady] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Only tour the pages this business type and role actually have.
  const { groups } = useVerticalNav();
  const steps = useMemo(() => {
    const visible = new Set<NavSectionId>(groups.flatMap((g) => g.items.map((i) => i.id)));
    return TOUR_STEPS.filter((s) => !s.section || visible.has(s.section));
  }, [groups]);
  const step = steps[index];
  const total = steps.length;

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  // Navigate to the step's page, then wait for its target to mount.
  useEffect(() => {
    if (!open || !step) return;
    setReady(false);
    if (step.section && step.section !== section) {
      go(step.section);
      return;
    }
    let raf = 0;
    const started = performance.now();
    const seek = () => {
      const el = findTarget(step.target);
      if (el || !step.target || performance.now() - started > 3000) {
        if (el) el.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
        raf = requestAnimationFrame(() => {
          const r = el?.getBoundingClientRect();
          setRect(r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
          setReady(true);
        });
        return;
      }
      raf = requestAnimationFrame(seek);
    };
    raf = requestAnimationFrame(seek);
    return () => cancelAnimationFrame(raf);
  }, [open, step, section, go]);

  // Keep the spotlight glued to the target.
  useLayoutEffect(() => {
    if (!open || !ready || !step?.target) return;
    const update = () => {
      const el = findTarget(step.target);
      const r = el?.getBoundingClientRect();
      setRect(r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
    };
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, ready, step]);

  useEffect(() => {
    if (open && ready) nextRef.current?.focus({ preventScroll: true });
  }, [open, ready, index]);

  const finish = useCallback((completed: boolean) => onClose(completed), [onClose]);
  const next = useCallback(() => (index >= total - 1 ? finish(true) : setIndex((i) => i + 1)), [index, total, finish]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(false);
      else if (e.key === (isAr ? "ArrowLeft" : "ArrowRight")) next();
      else if (e.key === (isAr ? "ArrowRight" : "ArrowLeft")) back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isAr, next, back, finish]);

  const hole = useMemo(() => {
    if (!rect) return null;
    return {
      top: Math.max(0, rect.top - PAD),
      left: Math.max(0, rect.left - PAD),
      width: rect.width + PAD * 2,
      height: rect.height + PAD * 2,
    };
  }, [rect]);

  const card = useMemo(() => {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const w = Math.min(CARD_W, vw - 24);
    if (!hole) return { top: vh / 2 - 130, left: vw / 2 - w / 2, w, placement: "center" as const };
    const below = vh - (hole.top + hole.height);
    const above = hole.top;
    const placement: "top" | "bottom" = below >= 240 || below >= above ? "bottom" : "top";
    const top = placement === "bottom" ? hole.top + hole.height + 14 : Math.max(12, hole.top - 14 - 230);
    const centerX = hole.left + hole.width / 2;
    const left = Math.min(Math.max(12, centerX - w / 2), vw - w - 12);
    return { top, left, w, placement, arrowX: Math.min(Math.max(20, centerX - left), w - 20) };
  }, [hole]);

  if (!open || !step) return null;

  const title = isAr ? step.titleAr : step.titleEn;
  const body = isAr ? step.bodyAr : step.bodyEn;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pane = "fixed bg-black/45 backdrop-blur-[6px] transition-all duration-300 motion-reduce:transition-none";

  return (
    <div className="fixed inset-0 z-[120]" dir={isAr ? "rtl" : "ltr"} aria-live="polite">
      {/* Blur everything except the spotlight. */}
      {hole ? (
        <>
          <div className={pane} style={{ top: 0, left: 0, width: vw, height: hole.top }} />
          <div className={pane} style={{ top: hole.top + hole.height, left: 0, width: vw, height: Math.max(0, vh - hole.top - hole.height) }} />
          <div className={pane} style={{ top: hole.top, left: 0, width: hole.left, height: hole.height }} />
          <div className={pane} style={{ top: hole.top, left: hole.left + hole.width, width: Math.max(0, vw - hole.left - hole.width), height: hole.height }} />
          <div
            className="fixed rounded-2xl pointer-events-none rq-tour-ring transition-all duration-300 motion-reduce:transition-none"
            style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
          />
        </>
      ) : (
        <div className={`${pane} inset-0`} />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rq-tour-title"
        aria-describedby="rq-tour-body"
        className={`fixed rq-glass-card rounded-3xl p-5 text-start shadow-2xl transition-[top,left,opacity] duration-300 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
        style={{ top: card.top, left: card.left, width: card.w }}
      >
        {card.placement !== "center" && "arrowX" in card && (
          <span
            aria-hidden="true"
            className="rq-tour-arrow"
            style={{
              left: card.arrowX - 7,
              [card.placement === "bottom" ? "top" : "bottom"]: -7,
            }}
          />
        )}
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-cyan-300">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {isAr ? `الخطوة ${index + 1} من ${total}` : `Step ${index + 1} of ${total}`}
          </span>
          <button
            onClick={() => finish(false)}
            className="p-1.5 -m-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label={isAr ? "إغلاق الجولة" : "Close tour"}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <h2 id="rq-tour-title" className="mt-2 text-lg font-extrabold text-white leading-snug">
          {title}
        </h2>
        <p id="rq-tour-body" className="mt-1.5 text-sm text-white/75 leading-relaxed">
          {body}
        </p>
        <div className="mt-4 h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
          <div className="h-full bg-brand-gradient transition-all duration-300" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={() => finish(false)} className="text-xs font-semibold text-white/60 hover:text-white cursor-pointer px-1 py-2">
            {isAr ? "تخطي الجولة" : "Skip tour"}
          </button>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button
                onClick={back}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center gap-1.5 cursor-pointer"
              >
                {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                {isAr ? "السابق" : "Back"}
              </button>
            )}
            <button
              ref={nextRef}
              onClick={next}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-brand-gradient text-white flex items-center gap-1.5 shadow-lg cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              {index >= total - 1 ? (isAr ? "ابدأ الآن" : "Get started") : isAr ? "التالي" : "Next"}
              {index < total - 1 && (isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
