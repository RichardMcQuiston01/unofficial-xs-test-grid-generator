# Changelog

All notable changes are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- CI and publish workflows use `actions/checkout@v7`, `actions/setup-node@v7`
  and `pnpm/action-setup@v6`, which run on Node 24.

## [1.0.0] - 2026-12-20

First release. Builds material test grids and exports them as xTool Studio
`.xs` files. The generated values are test ranges you choose; they are not
recommended settings. Unofficial project, not affiliated with xTool or
Makeblock.

### Added

- `generateTestGrid` and `planGrid`: two-axis grids with an optional third axis
  (`zAxis`), returning a `Result` the caller checks. Shapes: square, circle,
  star, X. Output modes `single`, `perGroup` and `perGrid`; `canvasCount` on
  the result. Limits: 100 values per axis and 2000 cells in total.
- Process types: vector engrave, score, cut and bitmap engrave (built-in test
  image or your own PNG through `image`; `bitmapMode` `grayscale` or `jarvis`).
- Axes: power, speed, pass, frequency, lines per cm, dot duration and DPI, as
  a range or a list, limited by what each process, machine and laser supports
  (`src/capabilities.ts`).
- `fixed`: constant values for settings that are not on an axis.
- `labelSettings`: gives the labels Engrave (default) or Score settings so they
  are elements in xTool Studio.
- Warnings, returned with the result: large grids, small cells, settings not
  written to the file, and values outside the ranges xTool Studio accepts.
  Ranges are recorded for the F2 Ultra UV (frequency 40-150 kHz, dot duration
  150-3000 us, DPI 1-2000, pass 1-1000, speed by process) and the P2S (speed
  1-600 mm/s).
- Machines list settings Studio has no control for, by process. The P2S has no
  frequency and uses lines per cm, not DPI and dot duration, for images; the F2
  Ultra UV rejects lines per cm for images.
- Typed errors: every failure is a `GridError` with a `code`, a `message` that
  says what was wrong and what is allowed, and an optional `field`;
  `errorMessages` joins them.
- `AXIS_PRESETS` (generic power and pass ranges), `API.md`, and
  non-affiliation notices.
- ESM and CJS builds with types, `sideEffects: false`, a CI workflow and a
  tag-triggered NPM publish workflow.

### Checked in xTool Studio

Files from this version were opened in xTool Studio. On the F2 Ultra UV: cut,
score, and grayscale bitmaps with a third axis. On the P2S: vector engrave and
bitmap. Settings, labels and images matched what the file says, and Studio
changed values outside its ranges as the warnings say. A Jarvis bitmap file on
the F2 Ultra UV opens, but its settings were not recorded. Other machines and
lasers are not checked, and nothing has been run on real hardware. See
`docs/verification.md`.
