import React from "react";
import { useOptionalWorkspace } from "../../os/context/WorkspaceContext";
import { SECTION_BY_ID } from "../../features/verticals/sections";

/**
 * Raqimo v2 UI kit (web). One visual language with the landing page, the
 * intro and the mobile app: glass surfaces, cyan hairlines, brand gradient
 * (blue → teal → green), pointer glow. Styles live in src/os/future.css
 * under the `rqx-` prefix (checked collision-free). Light + dark + RTL safe.
 *
 * Mobile twins live in raqimo-mobile/lib/core/widgets (same names).
 */

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

export const GlassCard: React.FC<React.HTMLAttributes<HTMLDivElement> & { as?: "div" | "section"; interactive?: boolean; pad?: boolean }> = ({
  as = "div", interactive, pad = true, className, children, ...rest
}) => React.createElement(as, { className: cx("rqx-glass", interactive && "rqx-interactive", pad && "p-5", className), ...rest }, children);

/** The page's own sidebar icon: every header gets the same icon tile, even when a page passes none. */
function useSectionIcon(): React.ComponentType<{ className?: string }> | undefined {
  const section = useOptionalWorkspace()?.activeSection;
  return section ? SECTION_BY_ID.get(section)?.icon : undefined;
}

export const PageHeader: React.FC<{ title: string; subtitle?: string; actions?: React.ReactNode; breadcrumb?: string; icon?: React.ReactNode }> = ({
  title, subtitle, actions, breadcrumb, icon,
}) => {
  const SectionIcon = useSectionIcon();
  const tile = icon ?? (SectionIcon ? <SectionIcon className="w-5 h-5" /> : null);
  return (
  <div className="rqx-header flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2" data-tour="page-header">
    <div className="flex items-start gap-3.5 min-w-0">
      {tile && <div className="rqx-icon-tile w-11 h-11 shrink-0 mt-0.5" aria-hidden="true">{tile}</div>}
      <div className="min-w-0">
        {breadcrumb && <p className="rqx-eyebrow mb-1.5 truncate">{breadcrumb}</p>}
        <h1 className="rqx-title line-clamp-2">{title}</h1>
        {subtitle && <p className="rqx-sub mt-1.5 max-w-2xl">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
  </div>
  );
};

export const StatCard: React.FC<{ label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "default" | "positive" | "negative" | "warning"; icon?: React.ReactNode }> = ({
  label, value, hint, tone = "default", icon,
}) => (
  <GlassCard interactive className="flex flex-col gap-2">
    <div className="flex items-center justify-between gap-2">
      <span className="rqx-label">{label}</span>
      {icon && <span className={cx("rqx-chip-icon", `rqx-${tone}`)} aria-hidden="true">{icon}</span>}
    </div>
    <div key={typeof value === "string" || typeof value === "number" ? value : undefined} className={cx("rqx-value rqx-tick", tone !== "default" && `rqx-${tone}`)}>{value}</div>
    {hint && <div className="rqx-sub">{hint}</div>}
  </GlassCard>
);

export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }> = ({ icon, title, body, action }) => (
  <GlassCard className="flex flex-col items-center text-center gap-3 py-12">
    {icon && <div className="rqx-icon-tile w-14 h-14" aria-hidden="true">{icon}</div>}
    <h3 className="text-base font-bold rqx-strong">{title}</h3>
    {body && <p className="rqx-sub max-w-md">{body}</p>}
    {action}
  </GlassCard>
);

export const GradientButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, ...p }) => (
  <button {...p} className={cx("rqx-btn", className)} />
);

export const Chips: React.FC<{ value: string; onChange: (v: string) => void; items: { id: string; label: string; count?: number }[]; label?: string }> = ({
  value, onChange, items, label,
}) => (
  <div className="flex flex-wrap gap-2" role="tablist" aria-label={label}>
    {items.map((i) => (
      <button key={i.id} role="tab" aria-selected={value === i.id} onClick={() => onChange(i.id)} className={cx("rqx-chip", value === i.id && "is-on")}>
        {i.label}{i.count !== undefined && <span className="rqx-count">{i.count}</span>}
      </button>
    ))}
  </div>
);

export const StatusBadge: React.FC<{ tone: "positive" | "negative" | "warning" | "info" | "muted"; children: React.ReactNode }> = ({ tone, children }) => (
  <span className={cx("rqx-badge", `rqx-${tone}`)}><span className="rqx-dot" aria-hidden="true" />{children}</span>
);

/**
 * Shown instead of an empty state when the data could not be loaded. An API
 * outage must never look like "you have no invoices".
 */
export const LoadError: React.FC<{ isAr: boolean; onRetry?: () => void; message?: string }> = ({ isAr, onRetry, message }) => (
  <GlassCard className="flex flex-col items-center text-center gap-3 py-10" role="alert">
    <div className="rqx-icon-tile w-12 h-12" aria-hidden="true">!</div>
    <h3 className="text-base font-bold rqx-strong">{isAr ? "تعذّر تحميل البيانات" : "We couldn't load this"}</h3>
    <p className="rqx-sub max-w-md">
      {message ?? (isAr ? "لا يمكن الوصول إلى خادم رقيمو الآن. بياناتك محفوظة — حاول مرة أخرى بعد لحظات." : "Raqimo's server can't be reached right now. Your data is safe — try again in a moment.")}
    </p>
    {onRetry && <button className="rqx-btn" onClick={onRetry}>{isAr ? "إعادة المحاولة" : "Try again"}</button>}
  </GlassCard>
);
