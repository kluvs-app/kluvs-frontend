---
paths:
  - "api/**"
  - "src/types/**"
  - ".github/workflows/regenerate-api-types.yml"
---

# Generated API types

Wire types are generated from the canonical OpenAPI spec in `kluvs-api`. They are never hand-written.

## Files
- `api/openapi.json`: committed snapshot of the spec. Generated; never edit it.
- `src/types/api.gen.ts`: produced by `npm run api:generate` (openapi-typescript, types only). It is committed and excluded from ESLint. Never edit it; a PreToolUse hook blocks hand edits to both files.
- `src/types/index.ts`: the alias layer (`export type Club = Schemas['Club']`, plus response envelopes like `ClubUpdateResponse` and `ShelfListResponse`).
  - App code imports types from `src/types`, never from `api.gen.ts`.
  - Aliases keep the app's historical names where they differ from the spec (e.g. `SessionMember` maps to `SessionParticipantSummary`).
  - `Member` is `Omit<MemberGetResponse, 'clubs'> & { clubs?: MemberClub[] }` because openapi-typescript renders `allOf` overrides as intersections. Keep that pattern for other `allOf` redefinitions.
- UI-only types (props, form state, `SearchResult`, …) stay local to their components.

## Try an unreleased spec
To check the app against a spec before it merges, name a kluvs-api commit or branch:

```bash
API_SPEC_REF=<sha|branch> npm run api:generate
npm run type-check
```

`API_SPEC=<path|url>` takes any other copy of the spec (a local file, for example) and wins over `API_SPEC_REF`. Every run that uses an override prints a warning naming the spec.

**Never commit the generated result.** Restore it with `git restore src/types/api.gen.ts`; the regen PR brings the real update. CI and the regen workflow never set either variable.

## Changing the generator config
Changing how types are generated (the `openapi-typescript` options in `scripts/generate-api.mjs`) without changing the spec is not a hand-edit. Run `npm run api:generate` against the saved `api/openapi.json` (no `API_SPEC_REF`/`API_SPEC`) and commit the regenerated `src/types/api.gen.ts` in the same PR as the config change and any app code it breaks. One PR to `develop`, no bot regen PR, no stacking. The regen workflow runs from `develop`'s config, so later bot PRs produce the same output.

## When the spec is wrong
The spec is written by hand in `kluvs-api`. Fix it there with a spec PR editing `openapi.json` (track it with `/task-create`), and let the fix flow through the pipeline. Don't patch the types here.

## The pipeline
This covers spec changes from `kluvs-api` arriving through the bot's regen PR. A generator config change made in this repo follows "Changing the generator config" above instead.

1. API changes start as a spec PR in `kluvs-api`. When it merges to `main` there, `notify-consumers.yml` dispatches `api-spec-updated` to this repo (and to the backend and mobile).
2. `.github/workflows/regenerate-api-types.yml` fetches the spec at that SHA, runs `api:generate`, and opens a PR to `develop` from `chore/regenerate-api-types`.
   - That branch is a CI force-push target. Never commit manual work there.
   - The PR is opened by the `kluvs-spec-bot` GitHub App, so regular CI (lint, type-check, tests, build) runs on it automatically.
3. A human reviews and merges it. If type-check fails, the app code needs changing in a separate PR, **stacked on the regen PR**:
   - Cut the fix branch from `origin/chore/regenerate-api-types` and open it with `--base chore/regenerate-api-types`, so its diff shows only the app-code fixes.
   - Link the two into a GitHub stack, regen PR first: `gh stack link --base develop <regen PR> <fix PR>` (needs `gh extension install github/gh-stack`). CI then runs on the fix PR too.
     - Always pass `--base develop`: it defaults to `main`. Pass PR numbers, not branch names, because branch names also get pushed.
     - Don't use the extension's `rebase`, `sync`, `submit` or `merge`. We never rebase, and a human merges.
   - Merging: once the fix PR's checks pass, a human squash-merges the whole stack from the GitHub UI. The regen PR's own checks can stay red, because its fix is in the PR above. The spec update and its fixes land as two consecutive commits.
   - Don't cut the fix branch from `develop` and merge the regen branch into it. That hides the regen PR inside the fix PR.
4. Don't release app code that calls a new or changed operation until the backend release that implements it is in production.
