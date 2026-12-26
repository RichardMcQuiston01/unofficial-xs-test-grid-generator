# CLAUDE.md

TypeScript NPM library that generates material test grids and exports xTool
Studio `.xs` files via `@richardmcquiston01/unofficial-xcs-writer`. See
`README.md` for the feature spec and `ROADMAP.md` for the plan and status.

## Git workflow

- Long-lived branches: `main` (production), `dev` (integration).
- Work on `feature/<name>` off `dev`; open a PR into `dev`. Fixes use
  `hotfix/<name>` off the affected branch (a hotfix off `main` is also merged
  into `dev`).
- `dev` promotes to `main` by PR. Merge PRs with a merge commit (no squash or
  rebase). Do not delete branches after merging.
- Never commit directly to `dev` or `main`.
- Conventional Commits (`type(scope): summary`), summary <= 50 chars, blank
  line, body explains why.
- Open PRs as drafts. Full rules: `.claude/skills/git-workflow/SKILL.md`.

## Releases

- Publishing to NPM happens only from a SemVer tag (`vX.Y.Z`) created on
  `main`. The publish workflow uses the `NPM_TOKEN` repo secret. Never publish
  manually and never put tokens in files.
- Bump `package.json` version and `CHANGELOG.md` in a PR before tagging.
- Do not create or move tags unless asked.

## Stack and conventions

- TypeScript (strict), ESM with CJS build via tsup, vitest, Prettier
  (`.prettierrc.json`), ESLint. Use pnpm unless the repo says otherwise.
- Follow the Google TypeScript Style Guide: camelCase names, no type
  annotations where trivially inferred, no default exports.
- The library has no DOM and no Node-only APIs; keep it browser-safe.
- Functions return a value the caller checks (e.g.
  `{ ok: true, value } | { ok: false, errors }`). Do not throw for invalid
  user input. Error messages must say what was wrong and what is allowed.
- Catch errors at boundaries; continue if possible, otherwise fail with a
  descriptive message.
- Any JSON/API/DB design: JSON only; DB tables singular, snake_case columns,
  UUID keys, created/updated timestamps on non-join tables.

## Domain notes

- The writer's `processing` option and materials affect `.xs` output only.
  Do not generate `.xcs`.
- Capability rules (which laser/process allows which axis) live in one data
  file (`src/capabilities.ts`), not scattered `if`s.
- Laser settings can be dangerous. Never describe generated values as
  recommended or safe; they are test ranges chosen by the user.
- Unofficial project: keep the xTool/Makeblock non-affiliation notice in docs.

## Commands (once M0 lands)

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Before opening a PR

Typecheck, lint, test, and build pass; new behavior has tests (golden-file
tests for `.xs` output); README/ROADMAP/CHANGELOG updated when relevant.
