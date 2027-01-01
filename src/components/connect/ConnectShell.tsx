import React from "react";
import { RaqimoLogo } from "../RaqimoLogo";

/** The one-card page Claude, ChatGPT, Cursor, VS Code and Google lead to. */
export const ConnectShell: React.FC<{ children: React.ReactNode; icon?: React.ReactNode }> = ({ children, icon }) => (
  <main className="grid min-h-dvh place-items-center bg-background p-4 text-foreground">
    <div className="w-full max-w-md rounded-4xl border border-border bg-card p-6 shadow-xl sm:p-8">
      <div className="mb-5 flex items-center justify-center gap-3">
        <span className="grid size-14 place-items-center rounded-2xl border border-border bg-background"><RaqimoLogo className="size-9" /></span>
        {icon && <><span className="h-px w-8 bg-border" aria-hidden="true" />{icon}</>}
      </div>
      {children}
    </div>
  </main>
);
