# unofficial-xcs-test-grid-generator

- Author: [Richard McQuiston](mailto:richard.mcquiston01@gmail.com)
- Website: https://richardmcquiston.com/

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

## Table of Contents

| [Overview](#overview) | [Getting Started](#getting-started) | [Buy Me a Coffee](#buy-me-a-coffee) | [License](#license) | [Copyright](#copyright) |

## Overview

NPM package for generating a material test grid and exporting to xTool Studio format, which can be imported directly into xTool Studio.  Uses @richardmcquiston01/unofficial-xcs-writer package for exporting to xTool Studio format.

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
  - Lines per cm (Vector Engrave Only)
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

### Installation

### Usage

### Examples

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

[Back to Top](#table-of-contents)
