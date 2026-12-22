import React from "react";
import { AgentChat } from "./ai/agent/AgentChat";

/** Raqimo AI side panel on wide screens — same chat as the AI tab. */
export const AiCopilotPanel: React.FC = () => (
  <div className="ai-panel h-full">
    <AgentChat variant="full" />
  </div>
);
