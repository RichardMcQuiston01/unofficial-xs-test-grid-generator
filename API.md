# API Reference

All functions return a `Result<T>`: `{ ok: true, value }` or `{ ok: false, errors }`. Always check `ok`. The library does not throw for invalid input.

The generated values are test ranges that you choose. They are not recommended settings. Check every value in xTool Studio before you run a job.

## `generateTestGrid(config: GridConfig): Result<GeneratedGrid>`

Validates `config`, then builds the `.xs` file.

`GeneratedGrid`:

| Field         | Type         | Meaning                                 |
| ------------- | ------------ | --------------------------------------- |
| `bytes`       | `Uint8Array` | The `.xs` file.                         |
| `plan`        | `GridPlan`   | The validated plan (see `planGrid`).    |
| `canvasCount` | `number`     | Canvases in the file.                   |
| `warnings`    | `string[]`   | Things to check before you run the job. |

## `planGrid(config: GridConfig): Result<GridPlan>`

Validates `config` and works out axis values and cell positions, without building a file. Every problem is reported, not only the first.

`GridPlan` has `config` (with defaults filled in), `xValues`, `yValues`, `groups` (one per third-axis value, or one), `layout`, and `warnings`.

Plan warnings: more than `LARGE_GRID_CELLS` (500) cells in total, and cells with an edge shorter than `SMALL_CELL_MM` (3 mm).

## `GridConfig`

| Field                         | Required | Notes                                                                    |
| ----------------------------- | -------- | ------------------------------------------------------------------------ |
| `processType`                 | yes      | `vectorEngrave`, `score`, `cut`, or `bitmapEngrave`.                     |
| `gridWidthMm`, `gridHeightMm` | yes      | Area covered by the cells. Labels are outside it.                        |
| `spacingMm`                   | yes      | Gap between cells. Cells must be at least 1 mm.                          |
| `xAxis`, `yAxis`              | yes      | See `AxisSpec`. Columns and rows.                                        |
| `zAxis`                       | no       | One grid per value.                                                      |
| `machine`                     | no       | See `MACHINE_CAPABILITIES`. Without it, the file targets the P2S.        |
| `laser`                       | no       | A laser id from the machine. Needs `machine`.                            |
| `material`                    | no       | A material name from the xcs-writer.                                     |
| `shape`                       | no       | `square` (default), `circle`, `star`, `x`. Not for `bitmapEngrave`.      |
| `outputMode`                  | no       | `single` (default), `perGroup`, `perGrid`.                               |
| `image`                       | no       | PNG bytes for `bitmapEngrave`. Up to 5 MB. Built-in image when left out. |

At most 2000 cells in total (`MAX_TOTAL_CELLS`), and at most 100 values per axis (`MAX_AXIS_VALUES`).

### `AxisSpec`

- Range: `{ kind, start, end, steps }`. Evenly spaced, both ends included. One step gives `start`.
- List: `{ kind, values }`. Used in the order given.

Axis kinds and limits:

| Kind          | Unit     | Limit                                   |
| ------------- | -------- | --------------------------------------- |
| `power`       | %        | Above 0, at most 100                    |
| `speed`       | mm/s     | Above 0                                 |
| `pass`        |          | Whole number, at least 1                |
| `frequency`   | kHz      | Above 0. UV, fiber and MOPA lasers only |
| `linesPerCm`  | lines/cm | Above 0. Vector engrave only            |
| `dotDuration` | us       | Above 0. Bitmap engrave only            |
| `dpi`         | dpi      | Above 0. Bitmap engrave only            |

The units for `frequency` and `dotDuration` are assumptions. See [docs/writer-notes.md](./docs/writer-notes.md).

## Errors

`GridError` is `{ code, message, field? }`. `message` says what was wrong and what is allowed. `code` is for programs:

`invalid_machine`, `invalid_laser`, `laser_needs_machine`, `invalid_material`, `invalid_process_type`, `invalid_shape`, `shape_not_applicable`, `invalid_output_mode`, `invalid_image`, `image_not_applicable`, `invalid_label_settings`, `invalid_fixed_settings`, `invalid_axis_kind`, `duplicate_axis`, `axis_not_allowed`, `invalid_axis_values`, `invalid_grid_size`, `invalid_spacing`, `layout_overflow`, `too_many_cells`, `writer_failure`.

`errorMessages(errors)` joins the messages into one string.

## Other exports

- `axisValues(spec)`: expands one axis.
- `layoutGrid(input)`: splits an area into cells.
- `shapePath(shape, size)`: SVG path (`M`, `L`, `C`, `Z`) for a shape.
- `createDefaultTestImage()`: the built-in PNG, generated in code.
- `readPngSize(bytes)`: width and height from a PNG header.
- `MACHINE_CAPABILITIES`, `AXIS_DEFINITIONS`, `PROCESS_AXES`, `FREQUENCY_LASER_KINDS`, `findMachine`, `findLaser`, `allowedAxes`: the capability data.
- `AXIS_PRESETS`: generic power and pass ranges. There are no speed, frequency or machine-specific presets on purpose: this library has no verified data for them.
- `ok`, `fail`, `gridError`: helpers for building `Result` values.

## Output modes

| `outputMode` | Result                                                                            |
| ------------ | --------------------------------------------------------------------------------- |
| `single`     | All grids on one canvas, stacked top to bottom.                                   |
| `perGroup`   | One canvas per third-axis value.                                                  |
| `perGrid`    | One canvas per grid. Same as `perGroup`, since each third-axis value is one grid. |

Without `zAxis`, every mode gives one canvas.
