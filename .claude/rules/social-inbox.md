---
paths:
  - "src/os/social/**"
  - "src/components/ui/message.tsx"
  - "src/components/ui/message-scroller.tsx"
  - "src/components/ui/bubble.tsx"
  - "src/components/ui/marker.tsx"
---

Social Inbox (sections `social-inbox`, `social-publishing`, `social-channels`, `social-usage` in `src/features/verticals/sections.ts`, module `crm`; channels and usage are `managerOnly`). One inbox for WhatsApp, Messenger and Instagram chats, plus publishing/ads and Meta usage pricing. The backend owns Meta (tokens, webhooks, Graph calls): see raqimo-backend `.claude/rules/social-meta.md`.

- Key files: `socialApi.ts` (every call and the types: `Channel`, `Conversation`, `Message`, `Template`, `Post`, `Usage`), `SocialInboxPage.tsx` (list + thread, built on the shadcn `Message`/`Bubble`/`Marker`/`MessageScroller` parts in `src/components/ui/`), `SocialChannelsPage.tsx` (connect, AI mode per channel), `whatsappSignup.ts` (WhatsApp Embedded Signup via Meta's JS SDK), `live.ts` (`useInboxLive`), `QuickReplies.tsx`, `PublishingAdsPage.tsx`, `UsagePricingPage.tsx`.
- Data goes through the API only (`/social/...` via `apiRequest`). `live.ts` is the one Supabase data touch: a Realtime `postgres_changes` subscription on `social_messages` / `social_conversations` filtered by `business_id` (RLS-scoped) that carries no data; the page re-reads through the API. It also chimes once per inbound message (`chimed` set).
- Each `useInboxLive` gets its own channel topic (`inbox-<business>-<seq>`): supabase-js reuses a channel with an existing topic, so two hooks on one page (list + thread) must not share one.
- Reply windows: WhatsApp outside the 24h window (`!window_open`) is template-only (`templates`/`sendTemplate`); Messenger/Instagram after 24h can reply only while `human_agent_until` is in the future (HUMAN_AGENT tag), else the composer is closed. Keep the three states (`waClosed`, `humanOnly`, `closedAll`) in step with the backend.
- AI replies: a channel's `ai_mode` is `off | suggest | auto`. In `suggest`, drafts arrive as messages with `status: "pending_approval"`; the agent approves (optionally edited) via `approve(messageId, text)` or `discard`. `aiDraft(id)` asks for a draft on demand; `ai_paused` per chat stops the AI.
- WhatsApp Embedded Signup: only public ids reach the browser (`appId`, `configId` from `/social/status` → `embeddedSignup`). `runWhatsAppSignup` must forward the dialog's exact `redirect_uri` (captured by wrapping `window.open`) with the `code`; the backend exchange fails without it. Messages are accepted only from `*.facebook.com` origins.
- Attachments: `sendFile` gets a signed upload URL, PUTs the file to storage, then posts the `storagePath`; never send file bytes through the API.
- Destructive actions (delete-for-me, disconnect) confirm with `confirmDialog` from `src/components/ConfirmHost.tsx`, never `window.confirm`.
- Gotchas: `conversations()` normalises a non-array to `[]` (the client already unwraps `{ data, pagination }`). Meta error codes are mapped to friendly text server-side; show `error` from the API, do not parse Graph errors here.
- Test: `npm run build`, `npm test`; UI changes `AUDIT_ONLY=social-inbox,social-channels npm run ui:audit` and review the dark/light, EN/AR, 390px shots. Live Meta flows need a connected test channel; WhatsApp test numbers only reach registered test recipients until App Review.
