---
paths:
  - "src/components/ai/**"
  - "src/components/AiCopilotPanel.tsx"
  - "src/os/ai/**"
  - "src/hooks/useSpeechInput.ts"
---

Raqimo AI chat: the full AI tab, the side panel and the dock (`AiChat` with `variant: "full" | "panel" | "dock"`), and the Agents Hub (`src/os/ai/AgentsHubPage.tsx`). The model never runs in the browser: the web calls the backend (`/ai/...`), which calls the Python agent. See raqimo-backend `.claude/rules/ai-agent.md`.

- Key files: `src/components/ai/AiChat.tsx` (chat UI, proposal cards), `AiDock.tsx` (mounted in `src/os/OsApp.tsx`), `src/os/ai/agentApi.ts` (`hub`, `ask`, `confirm`, `reject`, `latest`, `askRaqimo`, `ACTION_LABEL`), `src/lib/api.ts` (`sendAiMessage`, `getLatestAiConversation`, `confirmAiProposal`, `rejectAiProposal`, insights/audit), state in `src/context/AppContext.tsx` (`aiMessages`, `sendAiMessage`, `executeAiAction`, `rejectAiAction`, `clearAiChat`).
- Contract: `POST /ai/ask` with `{ question, history?, conversationId? }` returns `{ type: "answer", answer, conversationId }` or `{ type: "proposal", message, proposals, conversationId }`. Restore the last conversation (24h) with `GET /ai/conversations/latest`.
- Invariant: the AI only PROPOSES changes. Nothing is written until the person presses Confirm (`POST /ai/confirm/:id`); the backend re-checks the role and re-validates on confirm. A proposal with `problems` must keep Confirm disabled. Never add a path that writes business data from an `/ai/ask` answer.
- Labels for tools come from `ACTION_LABEL` (English/Arabic pairs); an unknown tool falls back to its name with spaces. Add a label when the backend adds an action.
- Language: the backend/agent answers in the person's language (decided in code by the agent, not by the UI language). Do not prepend language instructions to the question.
- Answers render with `react-markdown`; keep it to markdown (no raw HTML) so model output cannot inject markup.
- Voice input: `useSpeechInput(language, …)` sends the transcript as a voice message (`sendAiMessage(text, true)`).
- No AI SDK or model key in the client, ever (`@google/genai`, Groq keys): CLAUDE.md "No secrets in the browser bundle".
- Test: `npm test` (`test/unit/api-client.test.ts` covers the request layer), `npm run build`; for UI `AUDIT_ONLY=ai npm run ui:audit`. End-to-end needs a local backend (`:3001`) with `AI_AGENT_URL` pointing at a local agent; use the QA account only.
