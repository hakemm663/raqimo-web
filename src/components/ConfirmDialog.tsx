import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";

/**
 * Accessible confirm dialog for destructive / important actions (e.g. sign out).
 * One click opens it; the confirm button is styled per `danger`. Focus is moved
 * to the cancel button on open, Esc and backdrop cancel, and the dialog traps
 * focus between its two actions. All copy is passed in (bilingual by the caller).
 */
export const ConfirmDialog: React.FC<{
  isOpen: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ isOpen, title, message, confirmLabel, cancelLabel, danger = true, onConfirm, onCancel }) => {
  const reduceMotion = useReducedMotion();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    // Move focus into the dialog (cancel is the safe default).
    const t = setTimeout(() => cancelRef.current?.focus(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onCancel(); return; }
      if (e.key === "Tab") {
        // Trap focus between the two buttons.
        const first = cancelRef.current;
        const last = confirmRef.current;
        if (!first || !last) return;
        const active = document.activeElement;
        if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
  }, [isOpen, onCancel]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.15 }}
        >
          {/* Backdrop */}
          <div className="rq-scrim absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCancel} aria-hidden="true" />

          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby={message ? "confirm-dialog-message" : undefined}
            className="relative w-full max-w-sm rounded-3xl bg-[#0F0F0F] border border-white/10 shadow-2xl p-6"
            initial={{ scale: reduceMotion ? 1 : 0.96, opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: reduceMotion ? 1 : 0.96, opacity: 0, y: reduceMotion ? 0 : 8 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
          >
            <button
              onClick={onCancel}
              aria-label={cancelLabel}
              className="absolute top-4 end-4 p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-4 ${danger ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"}`}>
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>

            <h2 id="confirm-dialog-title" className="text-base font-bold text-white">{title}</h2>
            {message && (
              <p id="confirm-dialog-message" className="mt-1.5 text-sm text-white/60 leading-relaxed">{message}</p>
            )}

            <div className="mt-6 flex items-center gap-3">
              <button
                ref={cancelRef}
                onClick={onCancel}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white/80 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                {cancelLabel}
              </button>
              <button
                ref={confirmRef}
                onClick={onConfirm}
                className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 ${
                  danger
                    ? "bg-rose-500 text-white hover:bg-rose-600 focus-visible:ring-rose-300"
                    : "bg-emerald-500 text-black hover:bg-emerald-400 focus-visible:ring-emerald-300"
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
