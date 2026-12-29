import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle,
} from "@/src/components/ui/alert-dialog";
import type { Pending } from "./ConfirmHost";

/** The window of confirmDialog(). Downloaded on first use, see ConfirmHost. */
export const ConfirmWindow: React.FC<{ next: Pending; opener: HTMLElement | null }> = ({ next: p, opener }) => {
  const [open, setOpen] = useState(true);
  // Focus: Cancel first (the safe choice, never the destructive action), and back to
  // whatever opened the dialog when it closes (WCAG 2.4.3) — there is no Trigger here.
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { setOpen(true); }, [p]);
  const ar = typeof document !== "undefined" && document.documentElement.lang === "ar";
  const done = (ok: boolean) => { p.resolve(ok); setOpen(false); };
  const tone = p.tone ?? "default";
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) done(false); }}>
      <AlertDialogContent
        dir={ar ? "rtl" : "ltr"}
        className="border border-border"
        initialFocus={cancelRef}
        finalFocus={() => (opener?.isConnected ? opener : true)}
      >
        <AlertDialogHeader>
          {tone !== "default" && (
            <AlertDialogMedia className={tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-500"}>
              {tone === "danger" ? <Trash2 /> : <AlertTriangle />}
            </AlertDialogMedia>
          )}
          <AlertDialogTitle className="font-bold">{p.title}</AlertDialogTitle>
          {p.description && <AlertDialogDescription>{p.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} onClick={() => done(false)}>{p.cancelLabel ?? (ar ? "إلغاء" : "Cancel")}</AlertDialogCancel>
          <AlertDialogAction variant={tone === "danger" ? "destructive" : "default"} onClick={() => done(true)}>
            {p.confirmLabel ?? (ar ? "تأكيد" : "Confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
