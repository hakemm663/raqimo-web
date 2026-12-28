import React from "react";
import { Armchair, BadgeCheck, Banknote, Boxes, ChefHat, FileSignature, FolderKanban, MessageCircle, PackageCheck, Truck } from "lucide-react";
import { arDigits } from "../../utils/digits";
import { NumberTicker } from "../../components/v2/NumberTicker";
import { SAY, type LivePlace, type Place } from "./model";

export const PLACE_ICON: Record<Place, React.ElementType> = { chat: MessageCircle, approval: BadgeCheck, stock: Boxes, packing: PackageCheck, kitchen: ChefHat, quote: FileSignature, workshop: Armchair, work: FolderKanban, delivery: Truck, money: Banknote };

/** The name of a place and what is there now. A real button, so the scene works by keyboard and screen reader too. */
export const PlaceTag: React.FC<{ place: LivePlace; isAr: boolean; small: boolean; colour?: string; onOpen: () => void; onHover?: (on: boolean) => void }> = ({ place: p, isAr, small, colour = "#19c3ff", onOpen, onHover }) => {
  const say = SAY[p.key], l = isAr ? 1 : 0, need = p.needsYou > 0; const Icon = PLACE_ICON[p.key];
  const n = need ? p.needsYou : p.count; const words = n ? (need ? say.need[l] : say.now[l]) : isAr ? "لا شيء الآن" : "Nothing now";
  const line = n ? `${isAr ? arDigits(String(n)) : n} ${words}` : words;
  return (
    <button type="button" onClick={onOpen} onPointerEnter={() => onHover?.(true)} onPointerLeave={() => onHover?.(false)} onFocus={() => onHover?.(true)} onBlur={() => onHover?.(false)} aria-label={`${say.name[l]}: ${line}`}
      className={`rq-live-tag flex min-h-12 cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border py-1.5 pe-3 ps-1.5 text-start leading-tight ${need ? "rq-live-tag-need" : ""}`} style={{ "--glow": need ? "#ffab2e" : colour } as React.CSSProperties}>
      <span className={`rq-live-tag-icon grid shrink-0 ${small ? "size-7" : "size-8"} place-items-center rounded-xl`} aria-hidden="true"><Icon className="size-4" /></span>
      <span className="min-w-0"><span className="block text-xs font-black rq-live-say">{say.name[l]}</span><span className={`flex items-center gap-1 text-[11px] leading-[1.15] tabular-nums ${need ? "rq-live-tag-line font-bold" : "rq-live-soft"}`}>{n > 0 && <NumberTicker value={n} locale="en-US" arabic={isAr} />}{words}</span></span>
    </button>
  );
};
