import React, { useState } from "react";
import { MapPin, Phone, UserRound } from "lucide-react";
import { useApp } from "../context/AppContext";
import { useWorkspace } from "../os/context/WorkspaceContext";

export const initialsOf = (name: string) => name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** The company's own logo, or its initials when there is none or it fails to load. Never Raqimo's. */
export const CompanyMark: React.FC<{ name: string; logoUrl?: string | null; className?: string }> = ({ name, logoUrl, className = "size-9" }) => {
  const [broken, setBroken] = useState(false);
  return logoUrl && !broken
    ? <img src={logoUrl} alt="" onError={() => setBroken(true)} className={`${className} shrink-0 rounded-xl bg-white object-contain`} />
    : <span aria-hidden="true" className={`${className} grid shrink-0 place-items-center rounded-xl bg-brand-gradient text-xs font-black text-white`}>{initialsOf(name)}</span>;
};

/** Who an employee works for: the company, how to reach it and who to ask. */
export const CompanyCard: React.FC<{ managerUserId?: string | null }> = ({ managerUserId }) => {
  const { business, language } = useApp();
  const { data } = useWorkspace();
  const isAr = language === "ar";
  const name = (isAr && business.businessNameAr) || business.businessName;
  const manager = managerUserId ? data.team.find((m) => m.id === managerUserId)?.name : undefined;
  const lines: [React.ElementType, string | undefined, string?][] = [
    [MapPin, business.address], [Phone, business.phone, business.phone ? `tel:${business.phone}` : undefined],
    [UserRound, manager && (isAr ? `مديرك: ${manager}` : `Your manager: ${manager}`)],
  ];
  return (
    <section aria-label={isAr ? "الشركة" : "Company"} className="rq-card flex flex-wrap items-center gap-4 rounded-3xl border border-white/5 bg-[#0F0F0F] p-5">
      <CompanyMark name={name} logoUrl={business.logoUrl} className="size-14" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-white/50">{isAr ? "تعمل لدى" : "You work at"}</p>
        <h2 className="break-words text-lg font-black text-white">{name}</h2>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/60">{lines.map(([Icon, text, href]) => text && (
          <span key={text} className="inline-flex items-center gap-1.5"><Icon className="size-3.5 text-cyan-400" aria-hidden="true" />{href ? <a href={href} dir="ltr" className="hover:text-white">{text}</a> : text}</span>
        ))}</p>
      </div>
    </section>
  );
};
