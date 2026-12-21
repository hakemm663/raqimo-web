# Contributing to raqimo-web

Raqimo's web dashboard and public site (Vite + React 19 + Tailwind 4 + shadcn on
Base UI). Read [CLAUDE.md](CLAUDE.md) for the architecture and its rules, and
[.claude/rules/](.claude/rules/) for one note per feature area (Claude Code loads
a note when an agent touches its files; they are the best map for people too).

- **Bugs and ideas:** open an issue with a template. The repo is public: no
  customer data, tokens or `.env` values in issues, PRs or screenshots.
- **Security problems:** never a public issue. See [SECURITY.md](SECURITY.md).
- **API changes:** the web app only calls the `raqimo-backend` REST API. A new or
  changed endpoint is built and merged there first.

## Set up

```bash
npm ci                       # exact lockfile install
cp .env.example .env.local   # public config only: API URL, Supabase URL + publishable key
PORT=4000 npm run dev         # tsx server.ts (Vite middleware); PORT defaults to 3000
```

## Branches

Branch from `development` (the default branch) and open the PR against it.
`main` is production and only receives PRs from `development`.

| Prefix | For |
|---|---|
| `feat/` | a new capability for users |
| `fix/` | a bug fix |
| `chore/` | tooling, dependencies, repo hygiene |
| `docs/` | documentation only |
| `test/` | tests only |
| `perf/` | a performance improvement |
| `ops/` | CI/CD, deploy, infrastructure |
| `compliance/` | legal, privacy, policy pages, audit evidence |

Name it `<prefix><area>-<short-description>`, e.g. `feat/social-inbox-voice-notes`.

## Commits: Conventional Commits

```
<type>(<scope>): <imperative summary, ≤ 72 chars>

<body: WHY the change was made, what it affects, how it was checked>
```

Types: `feat`, `fix`, `chore`, `docs`, `test`, `perf`, `refactor`, `style`,
`build`, `ci`, `ops`, `compliance`, `revert`. Scope is the area (`social`, `ai`,
`invoices`, `hr`, `auth`, `ui`, `deps`…). Breaking changes: `feat(api)!: …` and a
`BREAKING CHANGE:` footer. Keep commits small and reviewable; one topic per PR.

Optional local hooks check the message format and block `.env` files and
obvious secrets before they are committed:

```bash
npm run hooks:install        # sets core.hooksPath=.githooks for this clone (opt-in)
git config --unset core.hooksPath   # to turn them off again
```

## Gates — "done" means all of these pass

The full definition is [docs/QUALITY_GATES.md](docs/QUALITY_GATES.md). Before you
ask for review:

| Gate | Command | Pass = |
|---|---|---|
| Typecheck | `npm run lint` | 0 errors |
| Unit tests | `npm test` | all green |
| Build | `npm run build` | clean (vite build + prerender + server bundle) |
| UI audit (UI changes) | `AUDIT_URL=http://localhost:<port> RAQIMO_AUDIT_EMAIL=… RAQIMO_AUDIT_PASSWORD=… AUDIT_ONLY=<sections> npm run ui:audit` | 0 problems for every touched page |
| Screenshots (UI changes) | open `ui-audit/` | reviewed in dark + light, EN + AR, mobile 390px |

Paste the real tail of each command's output into the PR (the template asks for
it). UI work uses a **test** account only, never a real customer's.

## CI

`.github/workflows/web-ci.yml` runs on every PR and on pushes to `main`,
`development` and `feat/**`:

- **Secret scan (gitleaks)** over the full history (`.gitleaks.toml` holds the
  reviewed allowlist of public-by-design values).
- **Lint · Typecheck · Unit · Build** (Node 24) and **Build (Node 22)**.
- **Playwright e2e smoke** (unauthenticated pages + axe).
- **Dependency review** (PRs): blocks a PR that adds a dependency with a known
  high/critical advisory.
- **npm audit** of production dependencies: non-blocking warning for now.
- **`ci-passed`**: the aggregate of all of the above and the **only required
  status check** ([.github/BRANCH_PROTECTION.md](.github/BRANCH_PROTECTION.md)).

## Dependencies (supply chain)

- Prefer what is already installed. A new dependency needs a reason in the PR.
- Pin an **exact** version (`.npmrc` sets `save-exact=true`).
- Only versions published **at least 3 days ago**. `.npmrc` sets
  `min-release-age=3`, which npm ≥ 11.10 enforces when it resolves versions; on an
  older npm check by hand with `npm view <pkg> time`.
- Commit `package-lock.json` with the change; CI installs with `npm ci`.
- Dependabot opens grouped minor/patch PRs weekly with the same 3-day cooldown;
  majors arrive one by one and need a changelog read.
- GitHub Actions are pinned to a full commit SHA with a `# vX.Y.Z` comment.
  Never use a tag or branch ref.

## Review rules

- Every PR is reviewed by someone other than its author (or, for agent-written
  work, by the lead/QA reviewer) before merge. Do not approve your own work.
- Reviewers check the evidence, not only the diff: gate output, screenshots,
  risk and rollback.
- Changes to `.github/`, `.gitleaks.toml`, `.npmrc`, `package*.json`,
  `vercel.json`, auth or the API client need the code owner
  ([.github/CODEOWNERS](.github/CODEOWNERS)).
- PRs are squash-merged; the squash title is a Conventional Commit.

## No secrets in this repo

The browser bundle is public. Only `VITE_API_URL`, `VITE_SUPABASE_URL` and the
Supabase **publishable/anon** key may reach it (plus the public Firebase web
config and VAPID public key). Service-role keys, Paymob/ETA/Meta/Groq secrets
live only in `raqimo-backend`. A secret that was ever committed is rotated at its
provider first; history is not rewritten.
