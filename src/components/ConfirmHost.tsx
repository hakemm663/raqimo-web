import React, { useEffect, useState } from "react";

/**
 * Promise-based Raqimo confirm (shadcn AlertDialog) — replaces the browser's window.confirm (grey, unstyled, blocks the page).
 *   if (!(await confirmDialog({ title: "Delete this message?", description: "…", tone: "danger" }))) return;
 * The window itself is downloaded the first time it is needed. <ConfirmHost /> is mounted once in App; labels follow <html lang> (AppContext sets it).
 */
export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger: red action + trash icon (deletes, removals). warning: amber icon (archive, cancel). */
  tone?: "danger" | "warning" | "default";
};

export type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };
let listener: ((p: Pending) => void) | null = null;

const browserConfirm = (o: ConfirmOptions) => window.confirm(o.description ? `${o.title}\n\n${o.description}` : o.title);

export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  // No host mounted (tests, a page outside App): fall back to the browser so the action is never silently skipped.
  if (!listener) return Promise.resolve(browserConfirm(opts));
  return new Promise((resolve) => listener!({ ...opts, resolve }));
}

type Dialog = React.FC<{ next: Pending; opener: HTMLElement | null }>;

export const ConfirmHost: React.FC = () => {
  const [view, setView] = useState<{ Dialog: Dialog; next: Pending; opener: HTMLElement | null } | null>(null);
  useEffect(() => {
    listener = (next) => {
      // Remember what opened it now: focus may move while the window downloads.
      const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      import("./ConfirmWindow").then(
        ({ ConfirmWindow }) => setView({ Dialog: ConfirmWindow, next, opener }),
        () => next.resolve(browserConfirm(next)), // could not be downloaded: still ask
      );
    };
    return () => { listener = null; };
  }, []);
  return view && <view.Dialog next={view.next} opener={view.opener} />;
};
