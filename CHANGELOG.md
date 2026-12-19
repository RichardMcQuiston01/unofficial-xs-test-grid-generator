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
- CI workflow and tag-triggered NPM publish workflow.
