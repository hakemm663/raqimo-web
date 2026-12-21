import React from "react";
import ReactMarkdown from "react-markdown";
import { cn } from "@/src/lib/utils";
import { ALL_SECTIONS } from "../../../features/verticals/sections";
import type { NavSectionId } from "../../../os/types/shared";

/** An in-app path the assistant may link to ("/app/expenses") → its workspace section, else null. */
export function sectionForHref(href: string): NavSectionId | null {
  if (!href.startsWith("/app")) return null;
  const seg = href.replace(/^\/app\/?/, "").split(/[/?#]/)[0];
  if (!seg) return "home";
  return (ALL_SECTIONS as string[]).includes(seg) ? (seg as NavSectionId) : null;
}

/**
 * The assistant's answer as markdown. react-markdown renders React nodes (no
 * innerHTML), so it is XSS-safe and CSP-clean. Colours come from the theme
 * tokens, so it reads the same in light and dark. `dir="auto"` lets an English
 * answer read left-to-right inside the Arabic UI and the other way round.
 * Links to Raqimo pages switch the workspace section instead of reloading.
 */
export const AgentMarkdown: React.FC<{ text: string; onNavigate?: (section: NavSectionId) => void; className?: string }> = ({ text, onNavigate, className }) => (
  <div
    dir="auto"
    className={cn(
      "min-w-0 text-start text-sm leading-7 text-foreground wrap-break-word",
      "[&_p]:my-0 [&>*+*]:mt-2.5 [&_strong]:font-semibold [&_strong]:text-foreground [&_em]:italic",
      "[&_h1]:text-base [&_h1]:font-bold [&_h2]:text-sm [&_h2]:font-bold [&_h3]:text-sm [&_h3]:font-semibold",
      "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:ps-5 [&_ol]:ps-5 [&_li]:my-0.5 [&_li]:marker:text-muted-foreground",
      "[&_blockquote]:border-s-2 [&_blockquote]:border-border [&_blockquote]:ps-3 [&_blockquote]:text-muted-foreground",
      "[&_table]:w-full [&_table]:text-xs [&_th]:text-start [&_th]:font-semibold [&_td]:py-1 [&_th]:py-1 [&_tr]:border-b [&_tr]:border-border",
      className
    )}
  >
    <ReactMarkdown
      components={{
        a: ({ node: _node, href = "", children, ...p }) => {
          const section = sectionForHref(href);
          if (section && onNavigate) {
            return (
              <a {...p} href={href} className="font-medium text-primary underline underline-offset-3"
                onClick={(e) => { e.preventDefault(); onNavigate(section); }}>{children}</a>
            );
          }
          if (/^https?:\/\//.test(href)) {
            return <a {...p} href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-3">{children}</a>;
          }
          return <span className="font-medium">{children}</span>;
        },
        code: ({ node: _node, ...p }) => <code className="rounded-md bg-muted px-1 py-0.5 font-mono text-[0.85em]" {...p} />,
        pre: ({ node: _node, ...p }) => <pre dir="ltr" className="overflow-x-auto rounded-xl bg-muted p-3 font-mono text-xs" {...p} />,
        table: ({ node: _node, ...p }) => <div className="overflow-x-auto"><table {...p} /></div>,
      }}
    >
      {text}
    </ReactMarkdown>
  </div>
);
