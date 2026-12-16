import type { LucideIcon } from "lucide-react";

export function MetricCard({
  label, value, hint, icon: Icon, accent = "blue",
}: {
  label: string; value: string; hint?: string; icon: LucideIcon;
  accent?: "blue" | "green" | "cyan" | "red";
}) {
  const colors = {
    blue: "text-[#66aaff] bg-[#2680eb]/10 border-[#2680eb]/20",
    cyan: "text-[#5ed5e8] bg-[#1fa6c9]/10 border-[#1fa6c9]/20",
    green: "text-[#42d6a0] bg-[#10b981]/10 border-[#10b981]/20",
    red: "text-[#ff7777] bg-[#f05252]/10 border-[#f05252]/20",
  };
  return (
    <article className="rq-surface rq-kpi">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#9aa5a8]">{label}</p>
          <p className="rq-kpi-value mt-3 break-words">{value}</p>
          {hint && <p className="mt-2 text-[11px] text-[#879397]">{hint}</p>}
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${colors[accent]}`}>
          <Icon size={18} />
        </span>
      </div>
    </article>
  );
}
