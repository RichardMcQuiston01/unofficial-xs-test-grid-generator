# Verification log

Record each manual check of generated `.xs` files in xTool Studio. Automated
tests only confirm the file structure; they cannot confirm xTool Studio accepts
the file or reads the settings as intended.

| Date       | Version        | Machine / laser | Sample                                                                                                     | Result                                                                                                                                                                                                                                       |
| ---------- | -------------- | --------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | M5 branch      | F2 Ultra UV     | `cut-power-speed` (cut, square, power x speed)                                                             | Opens; machine shows as F2 Ultra UV; 1 canvas; each square is Cut with the right power and speed. Labels sat on the canvas edge (fixed afterwards by a 5 mm border).                                                                         |
| 2026-12-20 | M5 branch      | F2 Ultra UV     | `score-pass-frequency` (score, circle, pass x frequency)                                                   | Opens; each circle is Score; pass values correct (1, 2, 3); frequency 60 correct, but 30 showed as 40 (see below). Power and speed were not set, so Studio showed its defaults (1 %, 20 mm/s). Labels on the canvas edge (fixed afterwards). |
|            |                |                 | `bitmap-third-axis` (bitmap, power x dot duration, DPI as third axis)                                      | Re-run with the resources fix: 2 canvases ("Canvas1", "DPI 508"); images show on both; labels inside the canvas; Image > Engrave, Grayscale bitmap mode, power range 1-20 and DPI 508 correct. Dot duration 10 showed as 150 (see Open).     |
| 2026-12-20 | dev (after #9) | P2S             | `p2s-bitmap-lines` (bitmap, power x lines per cm, speed and label settings fixed)                          | Opens; labels are Score with the label settings; images are Jarvis with the right power and lines per cm in every cell; speed 300 on all cells.                                                                                              |
| 2026-12-20 | dev (after #9) | P2S             | `p2s-engrave-power-speed` (vector engrave, power x speed, labels Score)                                    | Opens and works; the 700 mm/s row clamps to 600, the P2S maximum, as the library's warning says.                                                                                                                                             |
| 2026-12-20 | dev (after #9) | F2 Ultra UV     | `cut-power-speed` (cut, power x speed, pass fixed, labels Score)                                           | Opens and works.                                                                                                                                                                                                                             |
| 2026-12-20 | dev (after #9) | F2 Ultra UV     | `score-pass-frequency` (score, pass x frequency, power and speed fixed, labels Engrave)                    | Opens and works.                                                                                                                                                                                                                             |
| 2026-12-20 | dev (after #9) | F2 Ultra UV     | `bitmap-third-axis` (grayscale bitmap, power x dot duration, DPI as third axis, speed fixed, labels Score) | Opens with 2 canvases and looks right.                                                                                                                                                                                                       |
| 2026-12-20 | dev (after #9) | F2 Ultra UV     | `bitmap-jarvis` (Jarvis bitmap, power x dot duration, speed and DPI fixed)                                 | Opens with 1 canvas; Jarvis power and settings not reported yet.                                                                                                                                                                             |

## Confirmed

- `processingType` `VECTOR_CUTTING` shows as **Cut**.
- `processingType` `VECTOR_ENGRAVING` shows as **Score**.
- `values` keys `power`, `speed`, `repeat` (pass) and `frequency` are read correctly.
- Machine `F2 Ultra UV` is recognized.
- Generated bitmap grids show their images, with Grayscale mode, a power range and DPI (checked 2026-12-20).
- Frequency field on the F2 Ultra UV accepts 40-150 kHz; dot duration accepts 150-3000 us (a 10 us value showed as 150); DPI accepts 1-2000; pass accepts 1-1000. Speed depends on the machine: the P2S accepts 1-600 mm/s (on the F2 Ultra UV it depends on the process: score 2-15000, engrave 8-15000, cut 16-15000; bitmap engrave not recorded). The P2S has no dot duration or DPI control for images; they only use power and speed. The library warns about values outside these ranges.
- From a `.xs` saved by Studio 1.11.9 with two images (read, not generated by this library):
  - Bitmaps use `processingType` `BITMAP_ENGRAVING` with `values` `power`, `speed`, `repeat`, `dpi`, `dotDuration`, `frequency`, `bitmapMode` (`grayscale` or `Jarvis`), `bitmapScanMode` (`zMode`), `bitmapEngraveMode` (`dot`), `imageCorrection` and `powerMinMaxRange`.
  - Grayscale mode has a power range (`powerMinMaxRange`, 1 up to the power value); Jarvis mode has a single power value.
  - Images are files under `resources/` (named by SHA-256 of the file, with a `.meta.json`), and a BITMAP display points to one with `resourcePath`, `format` and `customData.from.xtool_trace_id`. Its `url` and `currentUrl` are empty.

- From a P2S `.xs` saved by Studio (score, engrave, cut and an image):
  - Profiles: `VECTOR_ENGRAVING` (score), `FILL_VECTOR_ENGRAVING` (engrave, has `density`), `VECTOR_CUTTING`, `BITMAP_ENGRAVING`.
  - The P2S has no frequency. Its image profile has `bitmapMode` (`Jarvis`), `density` (lines per cm), `bitmapScanMode`, `imageCorrection`, `power`, `speed`, `repeat`, and no DPI or dot duration.

## Open

- Frequency 30 kHz showed as 40 kHz on the F2 Ultra UV. The file contains 30
  (checked in the tests), so Studio most likely limits the value to the laser's
  minimum. Confirm by typing 30 into Studio's frequency field.
- An orange "Modify parameters" warning appeared on the first settings entry.
  Cause not yet known. It may be because power was not set.
- Not yet checked: the Jarvis power and settings of `bitmap-jarvis`, and the laser for machines other than the UV one.
- The Studio version used was not recorded; add it to new rows.

- Frequency on the F2 Ultra UV: Studio's field accepts 40-150 kHz, so a 30 kHz value shows as 40. The library now warns about values outside that range.

- Frequency on the F2 Ultra UV: Studio's field accepts 40-150 kHz, so a 30 kHz value shows as 40. The library now warns about values outside that range.

- Labels had no settings in Studio (not Engrave, Cut or Score). `labelSettings` now binds them to `FILL_VECTOR_ENGRAVING`; whether Studio shows them as Engrave elements is not yet checked.
