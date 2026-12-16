import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";

type Tone = "good" | "warning" | "critical" | "neutral";

const config = {
  good: { className: "rq-status-good", Icon: CheckCircle2 },
  warning: { className: "rq-status-warning", Icon: TriangleAlert },
  critical: { className: "rq-status-critical", Icon: AlertCircle },
  neutral: { className: "rq-status-neutral", Icon: Info },
};

export function StatusFlag({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const { className, Icon } = config[tone];
  return <span className={`rq-status ${className}`}><Icon size={13} aria-hidden="true" />{children}</span>;
}

export function AlertFlag({
  tone, title, description,
}: { tone: "warning" | "critical"; title: string; description: string }) {
  const Icon = tone === "critical" ? AlertCircle : TriangleAlert;
  return (
    <div className={`rq-alert rq-alert-${tone}`} role="status">
      <Icon size={17} className={tone === "critical" ? "text-[#ff7777]" : "text-[#f5c542]"} />
      <div className="min-w-0">
        <p className="text-sm font-bold">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#aeb9bc]">{description}</p>
      </div>
    </div>
  );
}
