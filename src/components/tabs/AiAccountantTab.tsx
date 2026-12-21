import React from "react";
import { AgentChat } from "../ai/agent/AgentChat";

/** The full Raqimo AI page — the same agent chat as the floating assistant. */
export const AiAccountantTab: React.FC = () => <AgentChat variant="full" />;
