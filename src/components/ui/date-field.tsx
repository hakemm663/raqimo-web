import * as React from "react";
import { CalendarIcon, X } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { SelectField } from "./select-field";

/* A calendar day is text ("2026-12-23"), never an instant: no time zone may move it. */
export const toDay = (iso?: string): Date | undefined => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
};
export const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const cairoToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
const inArabic = () => typeof document !== "undefined" && document.documentElement.dir === "rtl";

/** The calendar and its dates library are downloaded when a date is first opened (or about to be). */
const loadPanel = () => import("./day-panel").then((m) => ({ default: m.DayPanel }));
const DayPanel = React.lazy(loadPanel);
const warmPanel = () => { void loadPanel().catch(() => undefined); };

type Change = (e: React.ChangeEvent<HTMLInputElement>) => void;
const emit = (onChange: Change | undefined, value: string) =>
  onChange?.({ target: { value }, currentTarget: { value } } as unknown as React.ChangeEvent<HTMLInputElement>);

interface DateFieldProps {
  value?: string; onChange?: Change; min?: string; max?: string; id?: string; className?: string; disabled?: boolean; required?: boolean;
  "aria-label"?: string;
}

/**
 * The app's date input: a shadcn calendar in a popover, written like
 * <input type="date"> (YYYY-MM-DD in and out). Weeks start on Saturday.
 */
export const DateField: React.FC<DateFieldProps> = ({ value, onChange, min, max, id, className, disabled, required, ...rest }) => {
  const [open, setOpen] = React.useState(false);
  const ar = inArabic();
  const day = toDay(value);
  const today = cairoToday();
  const from = toDay(min), to = toDay(max);
  const todayAllowed = (!min || today >= min) && (!max || today <= max);
  const choose = (v: string) => { emit(onChange, v); setOpen(false); };
  const text = day?.toLocaleDateString(ar ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger id={id} type="button" disabled={disabled} onPointerEnter={warmPanel} onFocus={warmPanel} aria-label={rest["aria-label"] ? `${rest["aria-label"]}${text ? `: ${text}` : ""}` : undefined}
        className={cn("flex min-h-9 items-center justify-between gap-2 text-start tabular-nums disabled:opacity-50", !day && "opacity-70", className)}>
        <span className="truncate">{text ?? (ar ? "اختر تاريخًا" : "Pick a date")}</span>
        <CalendarIcon className="size-4 shrink-0 opacity-60" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto gap-2 rounded-2xl p-2" onKeyDown={(e) => { if (e.key === "Escape") e.nativeEvent.stopPropagation(); }}>
        <React.Suspense fallback={<div className="h-[17.5rem] w-[15.75rem]" aria-busy="true" />}>
          <DayPanel day={day} start={day ?? (to && today > (max ?? "") ? to : toDay(today))} today={toDay(today)} from={from} to={to} ar={ar} onPick={(d) => choose(toIso(d))} />
        </React.Suspense>
        <div className="flex items-center justify-between px-1 pb-1 text-xs font-semibold">
          {!required && value
            ? <button type="button" className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-muted-foreground hover:bg-muted" onClick={() => choose("")}><X className="size-3.5" />{ar ? "مسح" : "Clear"}</button>
            : <span />}
          {todayAllowed && <button type="button" className="min-h-8 cursor-pointer rounded-lg px-2 text-primary hover:bg-muted dark:text-sky-300" onClick={() => choose(today)}>{ar ? "اليوم" : "Today"}</button>}
        </div>
      </PopoverContent>
    </Popover>
  );
};

/** Like <input type="datetime-local">: "YYYY-MM-DDTHH:mm" in and out. A day picked first gets 10:00. */
export const DateTimeField: React.FC<DateFieldProps> = ({ value = "", onChange, className, ...p }) => {
  const [d, time = ""] = value.split("T");
  return (
    <span className="flex gap-2">
      <DateField {...p} value={d} className={cn(className, "min-w-0 flex-1")} onChange={(e) => emit(onChange, e.target.value ? `${e.target.value}T${time || "10:00"}` : "")} />
      <input type="time" aria-label={inArabic() ? "الوقت" : "Time"} className={cn(className, "w-28! shrink-0")} value={time.slice(0, 5)} disabled={p.disabled}
        onChange={(e) => emit(onChange, `${d || cairoToday()}T${e.target.value || "10:00"}`)} />
    </span>
  );
};

/** Like <input type="month">: the last 24 months up to `max`, newest first. */
export const MonthField: React.FC<DateFieldProps> = ({ value, onChange, max, className, ...p }) => {
  const [y, m] = (max ?? cairoToday()).split("-").map(Number);
  const months = Array.from({ length: 24 }, (_, i) => new Date(y, m - 1 - i, 1));
  return (
    <SelectField value={value} className={className} aria-label={p["aria-label"] ?? (inArabic() ? "الشهر" : "Month")} onChange={(e) => emit(onChange, e.target.value)}>
      {months.map((d) => <option key={toIso(d)} value={toIso(d).slice(0, 7)}>{d.toLocaleDateString(inArabic() ? "ar-EG" : "en-GB", { month: "long", year: "numeric" })}</option>)}
    </SelectField>
  );
};
