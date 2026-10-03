import React from "react";
import { AiChat } from "./ai/AiChat";

/** Raqimo AI side panel on wide screens — same chat as the AI tab. */
export const AiCopilotPanel: React.FC = () => (
  <div className="ai-panel h-full">
    <AiChat variant="panel" />
  </div>
);
