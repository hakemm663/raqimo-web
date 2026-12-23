import React from "react";

/** Two letters: first and last word, whatever the script. Symbols and phone signs are skipped. */
export function avatarInitials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "·";
  const first = [...words[0]][0], last = words.length > 1 ? [...words[words.length - 1]][0] : "";
  return (first + last).toUpperCase();
}
/** Same name, same tint, always inside Raqimo's green → teal → blue range (158°–226°). */
export function avatarHue(name: string): number {
  let h = 0;
  for (const c of name.trim().toLowerCase()) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return 158 + (h % 69);
}

/** The one default picture for a person (round) or a company (soft square). */
export const Avatar: React.FC<{ name: string; kind?: "person" | "company"; size?: number; className?: string }> = ({ name, kind = "company", size = 40, className = "" }) => (
  <span aria-hidden="true" className={`rqx-avatar ${kind === "person" ? "is-person" : ""} ${className}`}
    style={{ width: size, height: size, fontSize: Math.round(size * 0.36), ["--h" as string]: avatarHue(name) }}>{avatarInitials(name)}</span>
);
