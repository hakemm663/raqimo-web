/** An app's logo as inline SVG: sharp at any size and loaded with the page. Shapes and credits: src/lib/brandLogos.ts. */
import React from "react";
import { cn } from "@/src/lib/utils";
import { LOGOS } from "../lib/brandLogos";

export type BrandId = keyof typeof LOGOS;
export const isBrand = (id: string): id is BrandId => id in LOGOS;

export const BrandIcon: React.FC<{ id: BrandId; className?: string }> = ({ id, className }) => {
  const logo: { d: string; color?: string } = LOGOS[id];
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-5 shrink-0", className)} fill={logo.color ?? "currentColor"}><path d={logo.d} /></svg>;
};

/** The logo on a small tile, the way cards and dialogs show an app. */
export const BrandTile: React.FC<{ id: BrandId; className?: string }> = ({ id, className }) => (
  <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl border border-border bg-background text-foreground", className)}><BrandIcon id={id} /></span>
);
