# Changelog

All notable changes are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Project scaffold: TypeScript, tsup (ESM + CJS + types), vitest, ESLint, Prettier.
- Core model: `GridConfig` types, capability matrix (`src/capabilities.ts`), axis expansion, cell layout and `planGrid` validation returning `Result`.
- `generateTestGrid`: single two-axis vector engrave, score and cut grids exported as `.xs` (shapes: square, circle, star, X), with axis labels, per-cell processing profiles, X1 laser module and material selection, and warnings for unverified settings.
- Bitmap engrave grids: built-in generated test image or a user PNG (`image`), one bitmap per cell, power/speed/pass/frequency/dot duration/DPI axes.
- Third axis (`zAxis`): one grid per value, titled with its value, and `outputMode` (`single`, `perGroup`, `perGrid`) to choose one canvas for all grids or one canvas per grid. `canvasCount` on the result. 2000-cell cap across all grids.
- Typed errors: every failure is a `GridError` (`code`, `message`, optional `field`); `errorMessages` joins them. (Breaking while unreleased: errors were strings.)
- Plan warnings for very large grids and small cells, passed through to `generateTestGrid`.
- `AXIS_PRESETS`: generic power and pass ranges.
- `API.md`, README known limitations and non-affiliation notices, `sideEffects: false` for tree shaking.
- CI workflow and tag-triggered NPM publish workflow.
