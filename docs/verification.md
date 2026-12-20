# Verification log

Record each manual check of generated `.xs` files in xTool Studio. Automated
tests only confirm the file structure; they cannot confirm xTool Studio accepts
the file or reads the settings as intended.

| Date       | Version   | Machine / laser | Sample                                                                | Result                                                                                                                                                                                                                                       |
| ---------- | --------- | --------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | M5 branch | F2 Ultra UV     | `cut-power-speed` (cut, square, power x speed)                        | Opens; machine shows as F2 Ultra UV; 1 canvas; each square is Cut with the right power and speed. Labels sat on the canvas edge (fixed afterwards by a 5 mm border).                                                                         |
| 2026-12-20 | M5 branch | F2 Ultra UV     | `score-pass-frequency` (score, circle, pass x frequency)              | Opens; each circle is Score; pass values correct (1, 2, 3); frequency 60 correct, but 30 showed as 40 (see below). Power and speed were not set, so Studio showed its defaults (1 %, 20 mm/s). Labels on the canvas edge (fixed afterwards). |
|            |           |                 | `bitmap-third-axis` (bitmap, power x dot duration, DPI as third axis) | **Fail:** imports with 2 canvases ("DPI 254", "DPI 508") and the right labels, but no bitmap images appear on either canvas. Cause unknown; see Open.                                                                                        |

## Confirmed

- `processingType` `VECTOR_CUTTING` shows as **Cut**.
- `processingType` `VECTOR_ENGRAVING` shows as **Score**.
- `values` keys `power`, `speed`, `repeat` (pass) and `frequency` are read correctly.
- Machine `F2 Ultra UV` is recognized.

## Open

- Frequency 30 kHz showed as 40 kHz on the F2 Ultra UV. The file contains 30
  (checked in the tests), so Studio most likely limits the value to the laser's
  minimum. Confirm by typing 30 into Studio's frequency field.
- An orange "Modify parameters" warning appeared on the first settings entry.
  Cause not yet known. It may be because power was not set.
- Bitmaps do not show in xTool Studio. The `.xs` contains BITMAP displays with a valid 128x128 PNG as a data URL (checked: it decodes and has real pixel data), so the writer's bitmap format probably differs from what Studio expects (for example, the image may need to be a file under `resources/`). A `.xs` saved from Studio with one imported image would settle it.
- Not yet checked: `BITMAP_ENGRAVING`, `dotDuration`, `dpi`, and `density`
  (lines per cm), and the laser for machines other than the UV one.
- The Studio version used was not recorded; add it to new rows.

- Frequency on the F2 Ultra UV: Studio's field accepts 40-150 kHz, so a 30 kHz value shows as 40. The library now warns about values outside that range.

- Frequency on the F2 Ultra UV: Studio's field accepts 40-150 kHz, so a 30 kHz value shows as 40. The library now warns about values outside that range.
