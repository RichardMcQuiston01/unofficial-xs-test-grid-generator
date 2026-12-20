# Roadmap

Plan for `unofficial-xs-test-grid-generator`: a TypeScript NPM library that builds
material test grids and exports them as xTool Studio `.xs` files. Export uses
[`@richardmcquiston01/unofficial-xcs-writer`](https://www.npmjs.com/package/@richardmcquiston01/unofficial-xcs-writer)
(v0.11.0 at time of writing).

## Goals

- Pure library: no DOM, no Node-only APIs, so it runs in browsers and Node 19+.
- Input is a typed config object. Output is `Uint8Array` (`.xs` bytes).
- Deterministic output so golden-file tests are stable.
- Later: a thin Vite single-page app on top of the library (separate milestone).

## What the writer gives us (and what it does not)

| Need                | Writer support                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Machines            | `createXCS(name)`: P2S, P3, S1, M2, M1 Ultra, F1, F1 Lite, F1 Ultra, F2, F2 Ultra, F2 Ultra (Single), F2 Ultra UV, X1, MetalFab |
| X1 laser module     | `createXCS('X1', { laserModule })`: `Fiber 30W`, `MOPA 60W`, `UV 5W`                                                            |
| Materials           | `.setMaterial(name, thickness?)`: 11 named materials, `.xs` only. Label only, no recommended settings                           |
| Per-object settings | `processing: { processingType, values }` on `addPath` / `addText` / `addBitmap`, `.xs` only                                     |
| Multiple canvases   | `.addCanvas()`                                                                                                                  |
| Shapes              | `.addPath(svgPath, x, y, w, h, opts)` (we generate square, circle, star, X paths)                                               |
| Bitmap              | `.addBitmap(pngBase64, x, y, wMm, hMm, wPx, hPx, opts)`                                                                         |
| Labels              | `.addText()` with a glyph `layout` from `layoutGlyphText`                                                                       |
| Validation          | None. The writer does not check processing values                                                                               |

### Gaps to resolve early (Milestone 0)

The README lists more machines, lasers, and axes than the writer exposes. Each
gap needs a decision before the matching feature is built.

1. **Laser types.** Only X1 has a `laserModule` option. P3 (CO2 / 5W modules),
   F2 Ultra (blue / MOPA IR), F2 and F1 (blue / IR) have no module switch. The
   F2 Ultra and F2 Ultra UV are separate machine entries, so laser type may map
   to machine choice. Inspect `XTOOL_MACHINES` and decide per machine.
2. **Processing `values` keys.** The key names for power, speed, pass,
   frequency, lines per cm, dot duration, and DPI are not documented in
   `API.md`. Capture real `.xs` exports from xTool Studio (or read the writer
   source / tests) and record the exact keys and units per `processingType`.
3. **Processing types.** Confirm names for vector engrave, score, cut, and
   bitmap engrave (known examples: `VECTOR_CUTTING`, `FILL_VECTOR_ENGRAVING`).
4. **Material coverage.** The writer lists 11 materials. If more are needed,
   request them upstream (same author) or pass a `MaterialProfile`.
5. **Package name.** The README title says `xcs`; the repo is `xs`. Pick the
   published name (suggested: `@richardmcquiston01/unofficial-xs-test-grid-generator`)
   and fix the README title.

Output of this milestone: `docs/writer-notes.md` plus a capability matrix
(machine x laser x process x axes) encoded as data in `src/capabilities.ts`.

## Milestones

### M0: Foundation and research

- [x] Resolve the gaps above and write `docs/writer-notes.md`.
- [x] `package.json`: name, `type: module`, `exports` (ESM + CJS + types),
      `files`, `publishConfig.access: public`, `engines.node >=19`.
- [x] Toolchain: TypeScript (strict), tsup, vitest, Prettier (config exists),
      ESLint. Dependency on the writer as a normal `dependency`.
- [x] CI (`.github/workflows/ci.yml`): typecheck, lint, test, build on PRs to
      `dev` and `main`.
- [x] Fix `.github/rulesets/*.json`: they still point at `html-to-lvgl` and its
      status-check names. Update source and required checks to this repo.
- [x] Set up `CHANGELOG` conventions (Keep a Changelog, SemVer).

### M1: Core model and grid math

- [x] Types: `GridConfig`, `Axis`, `AxisKind`, `ProcessType`, `Shape`,
      `OutputMode`, `GridResult`.
- [x] Capability matrix lookup: which axes and lasers a machine/process allows
      (e.g. frequency only for UV, Fiber, MOPA; lines per cm for vector engrave
      only; dot duration and DPI for bitmap only).
- [x] Config validation returning `{ ok: true, value } | { ok: false, errors }`
      with descriptive messages (no throwing for user input).
- [x] Axis value generation from `{ start, end, steps }` or an explicit list.
- [x] Cell layout: grid size (mm), spacing, cell size, row/column labels,
      overflow detection ("grid too small for N x M cells").
- [x] Unit tests for all of the above.

### M2: Single-grid export (MVP, release 0.1.0)

- [x] Shapes as SVG paths: square, circle, star, X.
- [x] Vector engrave, score, and cut grids via `addPath` with per-cell
      `processing` values for the two chosen axes.
- [x] Axis labels via `addText` (power/speed values along edges).
- [x] Machine and laser module selection; optional material.
- [x] `generateTestGrid(config): Result<Uint8Array>` returning `.xs` bytes.
- [x] Golden-file tests: decode the `.xs` (via the writer) and assert on
      object counts, geometry, and processing profiles.
- [ ] Manual check: import an example into xTool Studio and record results in
      `docs/verification.md`.

### M3: Bitmap engraving

- [x] Bundled default test image (PNG, base64, small and licensed to ship).
- [x] User-supplied image (PNG bytes in, `Uint8Array`); decode dimensions, scale
      to cell size.
- [x] Bitmap axes: DPI and dot duration, plus the shared power/speed/pass.

### M4: Third axis and output layouts

- [x] Third axis: one two-axis grid per third-axis value.
- [x] Output modes: one canvas for everything, one canvas per third-axis group,
      one canvas per grid (`.addCanvas()`).
- [x] Group titles/labels showing the third-axis value.
- [x] Tests for each mode and canvas count.

### M5: Polish and API stability

- [x] Presets: generic power and pass ranges only (`AXIS_PRESETS`). Per-machine
      and per-material presets are deliberately not included: there is no
      verified data, and invented laser settings would be unsafe. Revisit
      when verified values or user-supplied preset files exist.
- [x] Warnings channel (non-fatal): huge cell counts and small cells. "Power
      over machine max" does not apply: power is a percent and out-of-range
      values are errors.
- [x] Public API review: `API.md`, typed errors (`GridError` with a code),
      tree-shakeable exports (`sideEffects: false`).
- [x] README: Getting Started filled in, disclaimer, trademark notice and
      known limitations.
- [x] Verify in xTool Studio: `docs/verification.md` is filled in and every
      setting key is confirmed. Real hardware runs are still not done.
- [ ] Release 1.0.0 (version and changelog are in the release PR; tag on
      `main` after it is promoted; see Release process).

### M6: Web UI (optional)

- [ ] Vite + Tailwind single-page app consuming the library.
- [ ] Form driven by the capability matrix, live preview, download `.xs`.

## Release process

- Branching (see `CLAUDE.md`): `feature/<name>` off `dev`, PR into `dev`;
  `dev` promotes to `main` by PR.
- Publishing is triggered by a SemVer tag on `main` (`v1.2.3` or `1.2.3`).
- Workflow `.github/workflows/publish.yml` (built in M0):
  1. Trigger on `push` tags `v*.*.*`.
  2. Verify the tagged commit is on `main` and the tag matches
     `package.json` `version`.
  3. `install`, `typecheck`, `lint`, `test`, `build`.
  4. `npm publish --provenance --access public` using the `NPM_TOKEN` repo
     secret (already configured) and `id-token: write` permission.
- Update `CHANGELOG.md` in the PR that bumps the version.
- Tags are protected by `.github/rulesets/protect-tags.json`.

## Risks

- Writer processing keys and laser handling are thinly documented; may need
  upstream changes. Pin the writer with a caret range and track its changelog.
- `.xs` output validity can only be fully confirmed in xTool Studio. Keep a
  manual verification log per release.
- Laser parameters can be unsafe on real machines: the library must not imply
  settings are recommended, and docs must say so.
