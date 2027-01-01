import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/src/components/ui/button";

export type T = (en: string, ar: string) => string;

/** One value to copy: label, the value, a copy button that says when it worked. */
export const CopyField: React.FC<{ label: string; value: string; t: T; code?: boolean }> = ({ label, value, t, code }) => {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* blocked: the value can still be selected */ }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted/50 py-1 ps-3 pe-1">
        {code ? <pre dir="ltr" className="max-h-48 min-w-0 flex-1 overflow-auto py-2 text-start font-mono text-xs text-foreground select-all">{value}</pre>
          : <code dir="ltr" className="min-w-0 flex-1 truncate text-start font-mono text-sm text-foreground select-all" title={value}>{value}</code>}
        <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 sm:size-9" onClick={() => void copy()} aria-label={done ? t("Copied", "تم النسخ") : t(`Copy ${label}`, `نسخ ${label}`)}>
          {done ? <Check className="text-emerald-600 dark:text-emerald-400" /> : <Copy />}
        </Button>
      </div>
    </div>
  );
};

export const SectionTitle: React.FC<{ title: string; hint: string; action?: React.ReactNode }> = ({ title, hint, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0 space-y-1"><h2 className="text-base font-bold text-foreground">{title}</h2><p className="max-w-2xl text-sm text-muted-foreground">{hint}</p></div>
    {action}
  </div>
);
