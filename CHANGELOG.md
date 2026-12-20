# Changelog

All notable changes are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- Bitmap images now show in xTool Studio: they are stored as files under `resources/` instead of data URLs, one file per unique image.

### Added

- `fixed` option: constant values for settings that are not on an axis (for example power and speed). They are validated, checked against the machine's ranges, and written to every cell.
- Lines per cm axis for bitmap engrave on machines that use it (P2S); the P2S now writes the Jarvis image profile Studio saves and rejects frequency. Unsupported settings are now listed per process, and the F2 Ultra UV rejects lines per cm for images.
- `labelSettings` option: gives the text labels Engrave (default) or Score settings so they are an Engrave or Score element in xTool Studio. Without it the result warns that the labels have no settings.
- Machines can list settings Studio has no control for; the P2S rejects dot duration and DPI axes for bitmaps.
- `bitmapMode` option (`grayscale` or `jarvis`) and the bitmap settings Studio stores (`bitmapScanMode`, `bitmapEngraveMode`, `powerMinMaxRange`).
- Warning when a frequency (40-150 kHz) dot duration (150-3000 us) DPI (1-2000) or pass (1-1000) value, speed (1-600 mm/s) on the P2S, and speed by process on the F2 Ultra UV (score 2-15000, engrave 8-15000, cut 16-15000 mm/s) is outside the range xTool Studio accepts on the F2 Ultra UV.
- Project scaffold: TypeScript, tsup (ESM + CJS + types), vitest, ESLint, Prettier.
- Core model: `GridConfig` types, capability matrix (`src/capabilities.ts`), axis expansion, cell layout and `planGrid` validation returning `Result`.
- `generateTestGrid`: single two-axis vector engrave, score and cut grids exported as `.xs` (shapes: square, circle, star, X), with axis labels, per-cell processing profiles, X1 laser module and material selection, and warnings for unverified settings.
- Bitmap engrave grids: built-in generated test image or a user PNG (`image`), one bitmap per cell, power/speed/pass/frequency/dot duration/DPI axes.
- Third axis (`zAxis`): one grid per value, titled with its value, and `outputMode` (`single`, `perGroup`, `perGrid`) to choose one canvas for all grids or one canvas per grid. `canvasCount` on the result. 2000-cell cap across all grids.
- Typed errors: every failure is a `GridError` (`code`, `message`, optional `field`); `errorMessages` joins them. (Breaking while unreleased: errors were strings.)
- Plan warnings for very large grids and small cells, passed through to `generateTestGrid`.
- `AXIS_PRESETS`: generic power and pass ranges.
- `API.md`, README known limitations and non-affiliation notices, `sideEffects: false` for tree shaking.
- Labels and grids now sit inside a 5 mm border, so xTool Studio does not place them over the canvas edge. Label font sizes are written in points, as the xcs-writer expects.
- Confirmed in xTool Studio: score process type and the `repeat` (pass) and `frequency` keys; their warnings are removed.
- No "choose the laser" warning for machines with a single laser.
- CI workflow and tag-triggered NPM publish workflow.
