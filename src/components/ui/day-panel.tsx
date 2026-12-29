import * as React from "react";
import { arEG, enGB } from "date-fns/locale";
import { Calendar } from "./calendar";

export interface DayPanelProps { day?: Date; start?: Date; today?: Date; from?: Date; to?: Date; ar: boolean; onPick: (d: Date) => void }

/** The month grid inside DateField. */
export const DayPanel: React.FC<DayPanelProps> = ({ day, start, today, from, to, ar, onPick }) => (
  <Calendar mode="single" autoFocus selected={day} defaultMonth={start} today={today}
    onSelect={(d) => d && onPick(d)} weekStartsOn={6} locale={ar ? arEG : enGB} dir={ar ? "rtl" : "ltr"}
    formatters={ar ? { formatWeekdayName: (d) => ["ح", "ن", "ث", "ر", "خ", "ج", "س"][d.getDay()] } : undefined} numerals={ar ? "arab" : "latn"}
    disabled={[...(from ? [{ before: from }] : []), ...(to ? [{ after: to }] : [])]} />
);
