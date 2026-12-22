# Branch protection — `main` and `development`

Branch protection is a **GitHub repository setting**, not code: a repo admin
applies it in the GitHub UI or with `gh api`. This file is the source of truth
for what it should be.

- **`main`** — production (Vercel production deploy). Updated only by a reviewed
  PR from `development`.
- **`development`** — default/integration branch. Feature branches PR into it.

## The one required check: `ci-passed`

`.github/workflows/web-ci.yml` ends in an aggregate job **`ci-passed`** that
`needs` every other job (secret scan, typecheck/unit/build, Node 22 build,
Playwright smoke, dependency review, npm audit) and fails if any of them failed
or was cancelled. Require **only `ci-passed`**: adding or renaming a job then
never needs a settings change, and a skipped job (dependency review runs on PRs
only) never blocks a merge.

> `ci-passed` appears in the status-check picker only after the workflow ran
> once on the repo (push this branch / open the PR first).

## Recommended settings

| Setting | `main` | `development` |
|---|---|---|
| Require a pull request before merging | yes | yes |
| Required approvals | 1 (0 while solo — GitHub forbids approving your own PR) | 0 |
| Dismiss stale approvals on new commits | yes | yes |
| Require review from Code Owners | yes once a second maintainer exists | no |
| Require conversation resolution | yes | yes |
| Require status checks: **`ci-passed`** | yes | yes |
| Require branches to be up to date | yes | yes |
| Block force pushes and deletions | yes | yes |
| Enforce for administrators | yes | no (allows a hotfix) |

## Apply with `gh` (repo admin)

```bash
gh api -X PUT repos/hakemm663/raqimo-web/branches/main/protection \
  -H "Accept: application/vnd.github+json" --input - <<'JSON'
{
  "required_status_checks": { "strict": true, "checks": [ { "context": "ci-passed" } ] },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0, "dismiss_stale_reviews": true },
  "required_conversation_resolution": true,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "restrictions": null
}
JSON

gh api -X PUT repos/hakemm663/raqimo-web/branches/development/protection \
  -H "Accept: application/vnd.github+json" --input - <<'JSON'
{
  "required_status_checks": { "strict": true, "checks": [ { "context": "ci-passed" } ] },
  "enforce_admins": false,
  "required_pull_request_reviews": { "required_approving_review_count": 0, "dismiss_stale_reviews": true },
  "required_conversation_resolution": true,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "restrictions": null
}
JSON

# Check:
gh api repos/hakemm663/raqimo-web/branches/main/protection -q '.required_status_checks.checks'
```

Raise `required_approving_review_count` to 1 on `main` when a second maintainer joins.

## Code security settings (Settings → Code security)

- Dependency graph: on (default for public repos; the dependency-review job needs it).
- Dependabot alerts: on. Dependabot security updates: on.
- Secret scanning: on. **Push protection: on** (blocks a push that contains a known secret format).
- Private vulnerability reporting: on (the "Report a vulnerability" link in the issue chooser uses it).
