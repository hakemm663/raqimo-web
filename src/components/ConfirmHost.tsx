import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle,
} from "@/src/components/ui/alert-dialog";

/**
 * Promise-based Raqimo confirm (shadcn AlertDialog) — replaces the browser's window.confirm (grey, unstyled, blocks the page).
 *   if (!(await confirmDialog({ title: "Delete this message?", description: "…", tone: "danger" }))) return;
 * <ConfirmHost /> is mounted once in App; labels follow <html lang> (AppContext sets it).
 */
export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger: red action + trash icon (deletes, removals). warning: amber icon (archive, cancel). */
  tone?: "danger" | "warning" | "default";
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };
let listener: ((p: Pending) => void) | null = null;

export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  // No host mounted (tests, a page outside App): fall back to the browser so the action is never silently skipped.
  if (!listener) return Promise.resolve(window.confirm(opts.description ? `${opts.title}\n\n${opts.description}` : opts.title));
  return new Promise((resolve) => listener!({ ...opts, resolve }));
}

export const ConfirmHost: React.FC = () => {
  const [p, setP] = useState<Pending | null>(null);
  const [open, setOpen] = useState(false);
  // Focus: Cancel first (the safe choice, never the destructive action), and back to
  // whatever opened the dialog when it closes (WCAG 2.4.3) — there is no Trigger here.
  const cancelRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    listener = (next) => {
      opener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      setP(next);
      setOpen(true);
    };
    return () => { listener = null; };
  }, []);
  const ar = typeof document !== "undefined" && document.documentElement.lang === "ar";
  const done = (ok: boolean) => { p?.resolve(ok); setOpen(false); };
  const tone = p?.tone ?? "default";
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) done(false); }}>
      <AlertDialogContent
        dir={ar ? "rtl" : "ltr"}
        className="border border-border"
        initialFocus={cancelRef}
        finalFocus={() => (opener.current?.isConnected ? opener.current : true)}
      >
        <AlertDialogHeader>
          {tone !== "default" && (
            <AlertDialogMedia className={tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-500"}>
              {tone === "danger" ? <Trash2 /> : <AlertTriangle />}
            </AlertDialogMedia>
          )}
          <AlertDialogTitle className="font-bold">{p?.title}</AlertDialogTitle>
          {p?.description && <AlertDialogDescription>{p.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} onClick={() => done(false)}>{p?.cancelLabel ?? (ar ? "إلغاء" : "Cancel")}</AlertDialogCancel>
          <AlertDialogAction variant={tone === "danger" ? "destructive" : "default"} onClick={() => done(true)}>
            {p?.confirmLabel ?? (ar ? "تأكيد" : "Confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
