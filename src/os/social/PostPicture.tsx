import React, { useEffect, useRef } from "react";
import { CARD_H, CARD_W, drawPostCard, type CardBrand, type PostCard } from "./postCard";

/** The picture as it will be saved, drawn live. */
export const PostPicture: React.FC<{ card: PostCard; brand: CardBrand; theme?: number; className?: string }> = ({ card, brand, theme = 0, className }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify([card, brand, theme]);
  useEffect(() => { if (ref.current) void drawPostCard(ref.current, card, brand, theme).catch(() => { /* the words are above it */ }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key]);
  return <canvas ref={ref} width={CARD_W} height={CARD_H} role="img" aria-label={[card.headline, ...card.rows.map((r) => r.join(": "))].join(". ")}
    className={className ?? "h-auto w-full max-w-64 rounded-xl border border-border"} data-testid="post-picture" />;
};
