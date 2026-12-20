# Notes on `@richardmcquiston01/unofficial-xcs-writer` (v0.11.0)

Findings from reading the published package (`API.md`, `dist/index.js`,
`dist/index.d.ts`). Items marked **UNVERIFIED** need a real xTool Studio export
before M1 relies on them.

## Machines (`XTOOL_MACHINES` keys)

`P2S`, `F2 Ultra UV`, `S1`, `P3`, `M2`, `F2`, `F2 Ultra (Single)`, `F2 Ultra`,
`M1 Ultra`, `F1`, `F1 Lite`, `F1 Ultra`, `MetalFab`, `X1`.

## Laser types

- Only `X1` has `laserModules`: `Fiber 30W` -> `30@red`, `MOPA 60W` -> `60@red`,
  `UV 5W` -> `5@uv`. Chosen with `createXCS('X1', { laserModule })`; the value is
  written as `laser` on every processing profile.
- `X1`'s README-listed `55W CO2` and `20W Diode` have **no** module entry. The
  `powers` array is `[55, 20, 30, 5, 60, 0]`, so those modules likely map to
  other `laser` values. **UNVERIFIED**: needs an X1 export per module.
- `P3` (CO2 / 5W module), `F2`, `F1`: single entry, no module switch. The blue
  vs. IR choice is likely made per profile through a `values` key.
  **UNVERIFIED**.
- `F2 Ultra` (dual source, `power: [60, 40]`), `F2 Ultra (Single)` and
  `F2 Ultra UV` are separate machine entries, so for these, laser type is mostly
  a machine choice.

Decision for M1: model `laserType` as data in `src/capabilities.ts` per machine;
mark unverified entries so the UI/API can warn.

## Confirmed in xTool Studio

On 2026-12-20, files made with this library were opened in xTool Studio on the
F2 Ultra UV (see `docs/verification.md`):

- `VECTOR_CUTTING` shows as Cut; `VECTOR_ENGRAVING` shows as Score.
- `values` keys `power`, `speed`, `repeat` (pass) and `frequency` are read
  correctly.
- All setting keys are now confirmed from Studio-saved files. `density` is lines per cm; it is used by vector engrave and, on the P2S, by bitmap engrave.
- Bitmaps: `BITMAP_ENGRAVING`, `dotDuration` and `dpi` match a file saved by Studio. The writer (0.11.0) stores images as data URLs, which Studio does not draw, so this library moves them to `resources/` after writing (`src/resources.ts`). The better fix is in the writer.

## Processing

- `processing: { processingType: string, values: Record<string, unknown> }` on
  `addPath` / `addText` / `addBitmap`. `.xs` only. Identical settings share one
  profile (keyed by `JSON.stringify([type, values])`), so key order and number
  formatting must be deterministic.
- The writer does not validate either field.
- Known `processingType` strings from the docs: `VECTOR_ENGRAVING`,
  `VECTOR_CUTTING`, `FILL_VECTOR_ENGRAVING`. Names for score and bitmap
  engraving are **UNVERIFIED**.
- Known `values` keys: `power`, `speed` (README example). Keys for pass/repeat,
  frequency, lines per cm, dot duration and DPI are **UNVERIFIED**. The writer's
  docs point to `xs_samples/*.xs` `profiles.json` in its repo as the source of
  truth: read those from the writer repo or from our own exports.

## Bitmaps

`addBitmap(pngBase64, x, y, widthMm, heightMm, originWidthPx, originHeightPx,
options?)`. DPI is derived from the physical size and pixel size (`25.4 /
scale`), so a "DPI" axis for bitmaps may need to change the pixel size, not just
a `values` key. **UNVERIFIED**.

## Materials

11 names only (birch plywood, black and clear acrylic, PU leather, silicone,
denim, glass, rubber, cardstock, anodized aluminum, rock coaster). Label only:
no recommended settings are applied.

## Canvases

`.addCanvas(title?)` starts a new canvas; later `add*` calls target it. Needed
for the "one canvas per group / per grid" output modes.

## Next steps

1. Ask the writer author for (or read) `xs_samples` profiles to fill every
   **UNVERIFIED** item.
2. Encode results in `src/capabilities.ts` with a `verified: boolean` flag.
