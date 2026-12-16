import React, { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { AiChat } from "./AiChat";

/**
 * Raqimo AI on every page: a floating launcher that opens the same chat in a
 * glass panel. ⌘/Ctrl+J toggles it; anything can open it by dispatching
 * `raqimo:ai:open`. Hidden on the full AI page itself.
 */
export const AiDock: React.FC<{ isAr: boolean; hidden?: boolean; onExpand: () => void }> = ({ isAr, hidden, onExpand }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("raqimo:ai:open", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("raqimo:ai:open", onOpen);
    };
  }, []);

  useEffect(() => {
    if (hidden) setOpen(false);
  }, [hidden]);

  if (hidden) return null;
  const label = isAr ? "رقيمو AI" : "Raqimo AI";
  return (
    <>
      {open && (
        <div className="rq-ai-dock" role="dialog" aria-label={label}>
          <AiChat variant="dock" onClose={() => setOpen(false)} onExpand={() => { setOpen(false); onExpand(); }} />
        </div>
      )}
      <button type="button" className="rq-ai-fab" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        aria-label={open ? (isAr ? "إغلاق رقيمو AI" : "Close Raqimo AI") : (isAr ? "افتح رقيمو AI" : "Open Raqimo AI")}
        title={`${label} (Ctrl/⌘ J)`}>
        {open ? <X aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
      </button>
    </>
  );
};
