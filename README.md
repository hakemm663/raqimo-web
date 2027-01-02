<div align="center">

<img src="public/icon-192.png" width="88" alt="Raqimo logo">

# Raqimo | رقيمو

**Close the shop. Know where you stand.**

One app for a small business: chats, sales, stock, invoices, team and an AI that reads your real numbers.<br>
In Arabic and English, on web and mobile.

[![Web CI](https://github.com/hakemm663/raqimo-web/actions/workflows/web-ci.yml/badge.svg?branch=main)](https://github.com/hakemm663/raqimo-web/actions/workflows/web-ci.yml)
![React 19](https://img.shields.io/badge/React-19-149eca)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Arabic and English](https://img.shields.io/badge/UI-Arabic%20%2B%20English-0f7f86)

[**Open Raqimo**](https://www.raqmio.com/en) · [**Watch the film with sound**](https://www.raqmio.com/en) · [Backend and AI](https://github.com/hakemm663/raqimo-backend) · [Architecture](#how-it-works) · [Run it](#run-it)

<a href="https://www.raqmio.com/en"><img src="docs/readme/raqimo-film.gif" width="800" alt="Raqimo film: chats, cashier, stock, invoices and the AI assistant in one app"></a>

<sub>50-second product film. The preview is silent: open the site and press <b>Watch with sound</b>, or get the <a href="public/media/raqimo-film.mp4">MP4</a>. The shop in it is invented.</sub>

</div>

## The problem

It's 11 p.m. The shop is closed, and the owner still doesn't know if they made money today. Orders are buried in WhatsApp, stock lives in a notebook, and someone still owes them.

Big ERP systems answer this with accounting screens. Raqimo answers it in plain words: what came in, what went out, and what needs you tomorrow.

## What it does

| | |
|---|---|
| <img src="docs/readme/inbox.webp" alt="Social inbox"> | **Every chat, one inbox.** WhatsApp, Instagram and Messenger together. A new chat becomes a lead, and the AI can draft the reply. |
| <img src="docs/readme/cashier.webp" alt="Cashier screen"> | **Sell in a few taps.** Barcode or photo, cash, card, InstaPay or wallet. Stock moves with the sale, down to batch and expiry date. |
| <img src="docs/readme/ai.webp" alt="Raqimo AI"> | **Just ask.** "Who owes me money?" gets an answer from the real invoices. Any action it suggests waits for the owner's OK. |
| <img src="docs/readme/overview.webp" alt="Business overview"> | **Know every night.** Money in, money out, what's late and what to do first. |

It also covers invoices with PDF and share links, expenses and receipt scanning, deals, deliveries with live tracking, tasks and projects, attendance, leave and roles. The menu and wording change to fit the type of business.

## How it works

```
 raqimo-web (React)      ─┐
                          ├─►  raqimo-backend (NestJS)  ─►  Postgres + row-level security
 raqimo-mobile (Flutter) ─┘          │        ▲
                                     ▼        │ same API, same user, same permissions
                               Raqimo AI (Python)
```

The web is a client only. It holds no secrets and makes no money calculations: totals, permissions and business rules live in the backend and the database, so web, mobile and AI always agree.

**Decisions worth reading**

- **One source of truth.** CRM, stock, orders, HR and work screens read the API. The browser keeps only a cache of the last task list so it opens fast. Task links load live in [`linkedRecords.ts`](src/features/work/linkedRecords.ts).
- **One broken page never takes the app down.** Each page has its own [recovery screen](src/components/ErrorBoundary.tsx), and [crash reports](src/lib/errorReporting.ts) are stripped of personal data before they leave the browser.
- **Arabic is not a translation layer.** Right-to-left layout, Arabic fonts and wording are part of every page.
- **The marketing site is static HTML** in both languages, so it is fast and searchable without loading the app.

```
src/os/         the workspace: shell, CRM, inbox, tasks, team, settings
src/features/   catalog, cashier, proposals, billing, onboarding, work
src/components/ invoices, AI chat and shared UI
src/site/       the public site, prerendered in Arabic and English
```

## Run it

```bash
cp .env.example .env.local   # public values only: API URL + Supabase public key
npm ci
npm run dev                  # http://localhost:3000, needs raqimo-backend on :3001
```

| Command | What it does |
|---|---|
| `npm run build` | Production build of the app and the public site |
| `npm run lint` | Strict TypeScript; unused code fails the check |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests, including accessibility |
| `npm run ui:audit` | Every page × dark, light, Arabic and phone: contrast, overflow and errors |
| `npm run plugins:build` | Checks the [Claude](plugins/raqimo) and [ChatGPT](plugins/raqimo-chatgpt) plugins and writes their ZIP files |

**Release flow:** `feat/*` → `development` → `main`. Every pull request runs types, tests, build, browser tests, secret scan and dependency review. `main` deploys to [app.raqmio.com](https://app.raqmio.com) on Vercel.

More: [quality gates](docs/QUALITY_GATES.md) · [security](SECURITY.md) · [contributing](CONTRIBUTING.md)

## Who built it

Designed and built by **Mohamed Hakem**, full-stack engineer in Cairo, working with AI coding agents: product, web, backend, AI service and the Flutter app. [Portfolio](https://hakem-portfolio.vercel.app) · [GitHub](https://github.com/hakemm663)

## License

Proprietary. The source is visible for review; see [LICENSE](LICENSE).
