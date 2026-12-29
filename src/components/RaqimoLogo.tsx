import React from "react";

/**
 * The one Raqimo brand mark. Uses the real logo asset shipped in /public
 * (served statically, cached by the browser — not inlined into the JS bundle).
 * Reused everywhere from this single source so the brand stays consistent.
 */
export const RaqimoLogo: React.FC<{ className?: string; title?: string }> = ({
  className = "w-9 h-9",
  title = "Raqimo",
}) => (
  <img
    src="/raqimo-logo-192.webp"
    alt={title}
    className={`${className} rounded-xl object-contain shrink-0`}
    draggable={false}
  />
);
