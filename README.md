# unofficial-xs-test-grid-generator

- Author: [Richard McQuiston](mailto:richard.mcquiston01@gmail.com)
- Website: https://richardmcquiston.com/

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

> **Disclaimer:** This is an unofficial, community-built library. It is not affiliated with, endorsed by, or sponsored by xTool or Makeblock.

## Table of Contents

| [Overview](#overview) | [Getting Started](#getting-started) | [Known Limitations](#known-limitations) | [Buy Me a Coffee](#buy-me-a-coffee) | [License](#license) | [Copyright](#copyright) |

## Overview

NPM package for generating a material test grid and exporting to xTool Studio format, which can be imported directly into xTool Studio. Uses @richardmcquiston01/unofficial-xcs-writer package for exporting to xTool Studio format.

- The user can choose the Machine(xTool F2, F2 Ultra UV, F2 Ultra MOPA, P2s, etc.) or leave it blank
- They can select Laser Type(if supported the machine supports multiple types, or machine left blank).
  - xTool X1
    - 55w C02
    - 20W Diode
    - 30W Fiber
    - 5W UV
    - 60W MOPA
  - P3
    - CO2 Module
    - 5W Module
  - F2 Ultra (Dual Laser)
    - Blue Light
    - MOPA IR
  - F2
    - Blue Light
    - Infrared Light
  - F1
    - Blue Light
    - IR

- They can also choose one of the materials(see @richardmcquiston01/unofficial-xcs-writer) or leave it blank
- For Engrave (Vector), Score, and Cut tests, user can select a Shape(square, circle, star, or X).
- For Bitmap Engraving, the user can upload a test image or we'll provide a test image to use.
- They then choose the output Grid Size(eg. 100mm x 100mm), Grid Spacing, and
  - Laser Type will affect these options available for the axes used for testing(e.g. Frequency is only available for UV, Fiber, and MOPA lasers).

- They will then specify the two axes for each grid:
  - Power
  - Speed
  - Pass
  - Frequency (UV, Fiber, MOPA only)
  - Lines per cm (Vector Engrave, and Bitmap Engrave on machines that use it, such as the P2S)
  - Dot Duration (Bitmap Engrave Only)
  - DPI (Bitmap Engrave Only)

- Users can add a third axis(e.g Frequency), which bascially means looping through and creating an array of the two axis grids where a third value is different between each group of Test Grids(e.g. Power & Speed).

- The user can choose how to output the Test Grids
  - One Canvas for All Test Grids
  - One Canvas per Third Axis grouping(e.g. If they are testing three Frequency values, there will be three Canvases outputted)
  - One Canvas for every Test Grid

- Export into xTool Studio(.xs) format

[Back to Top](#table-of-contents)

## Getting Started

### Prerequisites

- Node.js 19 or newer, or a current web browser.

### Installation

```bash
npm install @richardmcquiston01/unofficial-xs-test-grid-generator
```

### Usage

Call `generateTestGrid(config)`. It returns `{ ok: true, value }` or `{ ok: false, errors }`. Always check `ok`. On success, `value.bytes` is the `.xs` file, and `value.warnings` lists settings you should check in xTool Studio before running a job.

Supported today: vector engrave, score, cut, and bitmap engrave grids with two axes and an optional third axis.

For bitmap engrave, set `processType: 'bitmapEngrave'`. Pass your own PNG as `image` (a `Uint8Array`, up to 5 MB), or leave it out to use the built-in test image. The file stores one copy of the image. Set `bitmapMode` to `'grayscale'` (default, power is a range from 1 up to the power value) or `'jarvis'` (single power value).

The generated values are test ranges that you choose. They are not recommended settings. Check every value in xTool Studio before you run a job.

### Examples

```ts
import { generateTestGrid } from '@richardmcquiston01/unofficial-xs-test-grid-generator';

const result = generateTestGrid({
  machine: 'X1',
  laser: 'Fiber 30W',
  processType: 'cut',
  shape: 'square',
  gridWidthMm: 100,
  gridHeightMm: 100,
  spacingMm: 5,
  xAxis: { kind: 'power', start: 20, end: 100, steps: 5 },
  yAxis: { kind: 'speed', values: [5, 10, 15, 20] },
});

if (result.ok) {
  // Save result.value.bytes as test-grid.xs, then open it in xTool Studio.
  console.log(result.value.warnings);
} else {
  console.error(result.errors);
}
```

The grid size is the area covered by the cells. Axis labels are placed outside it.

Settings you do not vary are not written, so xTool Studio shows its defaults for them. Set them for every cell with `fixed`, for example `fixed: { power: 20, speed: 100 }`. A setting cannot be on an axis and fixed at once, and each value is checked like an axis value. These are values you choose, not recommended settings.

The labels have no settings unless you pass `labelSettings: { processType?, power, speed, pass? }`. With it, every label becomes an Engrave element (`processType: 'vectorEngrave'`, the default) or a Score element (`'score'`) with those values; without it, xTool Studio does not engrave the labels and the result warns about that. These are values you choose, not recommended settings.

#### Third axis and output modes

Add `zAxis` to make one grid for each third-axis value (for example, three frequencies give three grids). Each grid is titled with its value. Set `outputMode` to choose the layout:

| `outputMode`       | Result                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------- |
| `single` (default) | All grids on one canvas, stacked top to bottom                                          |
| `perGroup`         | One canvas per third-axis value                                                         |
| `perGrid`          | One canvas per grid (the same as `perGroup`, because each third-axis value is one grid) |

Without `zAxis`, every mode gives one canvas. The result reports `canvasCount`. Across all grids the limit is 2000 cells.

[Back to Top](#table-of-contents)

## Known Limitations

- Only `.xs` output. There is no `.xcs` export.
- Checked in xTool Studio so far: cut and score grids with power, speed, pass and frequency (on the F2 Ultra UV). Bitmap grids on the F2 Ultra UV (grayscale, power range, DPI) also open correctly. The P2S file layout was read from a file saved by Studio, but a generated P2S grid has not been opened yet. The result's `warnings` list says which ones apply to your grid.
- xTool Studio may change a value that is outside what the laser allows. For example, a frequency of 30 kHz showed as 40 kHz on the F2 Ultra UV. Check the values in Studio.
- Laser selection is only written to the file for the X1 Fiber 30W, MOPA 60W and UV 5W modules. For other lasers, choose the laser in xTool Studio.
- Settings that are not on an axis or in `fixed` (for example speed, when you test power and pass) are not written. Set them in xTool Studio.
- The DPI axis sets a value only. It does not resample the image.
- Speed, frequency and machine- or material-specific presets are not provided.

See [API.md](./API.md) for every option and [docs/writer-notes.md](./docs/writer-notes.md) for what is still unverified.

[Back to Top](#table-of-contents)

## Buy Me a Coffee

If this app, code, or repository has helped you or someone you know, please consider donating. I appreciate any help to offset the costs of development and/or AI Credits.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

[Back to Top](#table-of-contents)

## License

Apache 2

[Back to Top](#table-of-contents)

## Copyright

(c)2026 Richard McQuiston. All rights reserved.

xTool, xTool Studio, and xTool Creative Space are trademarks of Makeblock Co., Ltd. This project is not affiliated with, endorsed by, or sponsored by Makeblock Co., Ltd. or xTool.

[Back to Top](#table-of-contents)
