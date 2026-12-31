import React from "react";
import { CircleAlert, ExternalLink, Landmark, Lightbulb, TriangleAlert } from "lucide-react";
import { useCrm } from "../../os/crm/shared";
import { card, fmtDate, useLoad } from "../../os/hr/ui";
import type { Books } from "./model";
import { type Advice as Line, reportsApi } from "./reports";

const LOOK = { act: { Icon: CircleAlert, c: "text-rose-400" }, watch: { Icon: TriangleAlert, c: "text-amber-300" }, tip: { Icon: Lightbulb, c: "text-cyan-400" }, tax: { Icon: Landmark, c: "text-cyan-400" } };
/** What the accountant would say looking over your shoulder: this business's own numbers first, then habits for its kind of work. */
export const Advice: React.FC<{ books: Books; day: string; onOpen: (view: string) => void }> = ({ books, day, onOpen }) => {
  const { t, isAr, money } = useCrm(); const a = useLoad(() => reportsApi.advice(day), [day, books.entries]);
  // Advice is an extra: when it cannot be read, the numbers above still stand on their own.
  if (!a.data?.data.length) return null;
  const list = (rows: Line[]) => <ul className="divide-y divide-white/5">{rows.map((r) => { const { Icon, c } = LOOK[r.level] ?? LOOK.tip; return <li key={r.id} className="flex gap-3 py-3 text-sm"><Icon className={`mt-0.5 size-4 shrink-0 ${c}`} aria-hidden="true" /><div className="min-w-0 flex-1">{r.amount != null && <p className="font-black tabular-nums text-white"><bdi>{money(Number(r.amount))}</bdi></p>}<p className="text-white/85">{isAr ? r.ar : r.en}</p>
    {(r.view || r.source) && <p className="flex flex-wrap gap-x-4">{r.view && <button type="button" className="min-h-11 cursor-pointer text-xs font-bold text-cyan-400 underline-offset-4 hover:underline" onClick={() => onOpen(r.view!)}>{t("Open", "افتح")}</button>}{r.source && /^https:\/\//.test(r.source) && <a className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-cyan-400 underline-offset-4 hover:underline" href={r.source} target="_blank" rel="noopener noreferrer">{t("Source", "المصدر")}<ExternalLink className="size-3" aria-hidden="true" /></a>}</p>}</div></li>; })}</ul>;
  const now = a.data.data.filter((r) => r.level === "act" || r.level === "watch"), tips = a.data.data.filter((r) => r.level === "tip"), tax = a.data.data.filter((r) => r.level === "tax");
  return <div className="grid gap-4 lg:grid-cols-2">
    {now.length > 0 && <section className={`${card} lg:col-span-2`}><h2 className="text-base font-black text-white">{t("Look at this first", "ابدأ بهذا")}</h2>{list(now)}</section>}
    {tips.length > 0 && <section className={card}><h2 className="text-base font-black text-white">{t("Tips for your kind of business", "نصائح لنوع نشاطك")}</h2>{list(tips)}</section>}
    {tax.length > 0 && <section className={card}><h2 className="text-base font-black text-white">{t("Tax dates to know", "مواعيد ضريبية مهمة")}</h2>{list(tax)}<p className="mt-2 text-xs text-white/60">{t(`General information, read on ${fmtDate(a.data.readOn, isAr)}. Confirm with your accountant before you file.`, `معلومات عامة تمت قراءتها في ${fmtDate(a.data.readOn, isAr)}. راجع محاسبك قبل تقديم أي إقرار.`)}</p></section>}
  </div>;
};
