/**
 * F-05: a section whose module is outside the business's plan stays open —
 * the owner's existing records are never hidden — and this prompt sits on top
 * of it. What the plan includes comes from one place: raqimo-backend
 * plan-entitlements.ts, via /workspace/context → planModules.
 */
import React from "react";
import { Lock } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/src/components/ui/item";
import { SECTION_BY_ID } from "../verticals/sections";
import { isPlanLocked } from "../verticals/nav";
import type { NavSectionId } from "../../os/types/shared";

export const PlanLockBanner: React.FC<{
  section: NavSectionId;
  planModules: readonly string[] | null;
  isAr: boolean;
  onUpgrade: () => void;
}> = ({ section, planModules, isAr, onUpgrade }) => {
  const def = SECTION_BY_ID.get(section);
  if (!isPlanLocked(def, planModules)) return null;
  const t = (en: string, ar: string) => (isAr ? ar : en);
  return (
    <Item variant="outline" data-testid="plan-lock-banner" role="note" className="mb-4 rounded-3xl bg-card">
      <ItemMedia variant="icon"><Lock /></ItemMedia>
      <ItemContent>
        <ItemTitle>{t(`${def?.en ?? "This page"} is part of a higher plan`, `${def?.ar ?? "هذه الصفحة"} ضمن باقة أعلى`)}</ItemTitle>
        <ItemDescription className="line-clamp-none">
          {t("Everything you already added stays here and you can still open it. Upgrade to keep adding and using it.",
             "كل ما أضفته موجود وتقدر تفتحه. رقِّ باقتك لتواصل الإضافة والاستخدام.")}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button size="sm" onClick={onUpgrade}>{t("See plans", "عرض الباقات")}</Button>
      </ItemActions>
    </Item>
  );
};
