import {
  createXCS,
  layoutGlyphText,
  loadDefaultFont,
  type XCSGenerator,
} from '@richardmcquiston01/unofficial-xcs-writer';

import { AXIS_DEFINITIONS, findLaser, findMachine } from './capabilities.js';
import { createDefaultTestImage, readPngSize, toBase64 } from './image.js';
import { planGrid } from './plan.js';
import {
  PROCESS_MAPPINGS,
  VALUE_KEYS,
  X1_LASER_MODULES,
} from './processing.js';
import { fail, ok, type Result } from './result.js';
import { shapePath } from './shapes.js';
import type { GridConfig, GridPlan } from './types.js';

/** Space left of and above the cells for axis labels, in millimetres. */
const LABEL_MARGIN_LEFT_MM = 22;
const LABEL_MARGIN_TOP_MM = 14;
const LABEL_SIZE_MM = 3;
const TITLE_SIZE_MM = 3.5;
/** Shapes use this share of the smaller cell edge, leaving a gap. */
const SHAPE_FILL_RATIO = 0.9;
/** Warn when embedded image copies add up to more than this. */
const MAX_EMBEDDED_MB = 25;

export interface GeneratedGrid {
  /** `.xs` file bytes, ready to open in xTool Studio. */
  readonly bytes: Uint8Array;
  readonly plan: GridPlan;
  /** Things the caller should check before cutting; never empty-by-accident. */
  readonly warnings: readonly string[];
}

const formatNumber = (value: number) =>
  String(Math.round(value * 10000) / 10000);

/**
 * Builds a single test grid (two axes) as an `.xs` file. Cells are shapes
 * with their own power/speed/etc. profile; values on the axes become labels.
 * The generated values are test ranges you chose, not recommended settings.
 */
export function generateTestGrid(config: GridConfig): Result<GeneratedGrid> {
  const planned = planGrid(config);
  if (!planned.ok) return fail(planned.errors);
  const plan = planned.value;

  if (config.zAxis !== undefined) {
    return fail([
      'Third-axis grids are not supported yet. Remove zAxis to generate a single grid.',
    ]);
  }
  try {
    return ok(buildGrid(plan));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return fail([`The xcs-writer could not build the grid: ${reason}`]);
  }
}

function buildGrid(plan: GridPlan): GeneratedGrid {
  const { config, layout } = plan;
  const warnings: string[] = [];
  const mapping = PROCESS_MAPPINGS[config.processType];
  const xKind = config.xAxis.kind;
  const yKind = config.yAxis.kind;

  if (!mapping.verified) {
    warnings.push(
      `Process type for ${config.processType} ("${mapping.processingType}") is unverified; check it in xTool Studio.`
    );
  }
  for (const kind of [xKind, yKind]) {
    if (!VALUE_KEYS[kind].verified) {
      warnings.push(
        `The setting key for ${AXIS_DEFINITIONS[kind].label} ("${VALUE_KEYS[kind].key}") is unverified; check the values in xTool Studio.`
      );
    }
  }
  const unvaried = ['power', 'speed'].filter(
    (kind) => kind !== xKind && kind !== yKind
  );
  if (unvaried.length > 0) {
    warnings.push(
      `${unvaried.join(' and ')} not on an axis, so not set by this file; set it in xTool Studio.`
    );
  }

  let laserModule: string | undefined;
  if (config.machine !== undefined && config.laser !== undefined) {
    const laser = findLaser(findMachine(config.machine)!, config.laser);
    if (config.machine === 'X1' && X1_LASER_MODULES.has(config.laser)) {
      laserModule = config.laser;
    } else if (config.machine === 'X1') {
      warnings.push(
        `X1 laser "${config.laser}" cannot be selected by the file; choose the module in xTool Studio.`
      );
    } else if (laser !== undefined) {
      warnings.push(
        `The ${laser.label} laser on ${config.machine} is not written to the file; choose it in xTool Studio.`
      );
    }
  }

  const generator: XCSGenerator = createXCS(
    config.machine ?? 'P2S',
    laserModule === undefined ? undefined : { laserModule }
  );
  if (config.material !== undefined) generator.setMaterial(config.material);
  if (config.machine === undefined) {
    warnings.push(
      'No machine chosen, so the file targets the P2S; switch machine in xTool Studio.'
    );
  }

  const font = loadDefaultFont();
  const addLabel = (
    text: string,
    x: number,
    y: number,
    size: number,
    center: boolean
  ) => {
    const measured = layoutGlyphText(font, text, size, 0, 0);
    if (measured === null) return;
    const left = center ? x - measured.width / 2 : x;
    const layout = layoutGlyphText(font, text, size, left, y);
    if (layout === null) return;
    generator.addText(text, layout.x, layout.y, {
      fontFamily: 'Arial',
      fontSize: size,
      layout,
    });
  };

  const originX = LABEL_MARGIN_LEFT_MM;
  const originY = LABEL_MARGIN_TOP_MM;
  const shapeSize =
    Math.min(layout.cellWidthMm, layout.cellHeightMm) * SHAPE_FILL_RATIO;
  const path = shapePath(config.shape, shapeSize);

  const xDefinition = AXIS_DEFINITIONS[xKind];
  const yDefinition = AXIS_DEFINITIONS[yKind];
  const unitSuffix = (unit: string) => (unit === '' ? '' : ` (${unit})`);
  addLabel(
    `X: ${xDefinition.label}${unitSuffix(xDefinition.unit)}   Y: ${yDefinition.label}${unitSuffix(yDefinition.unit)}`,
    0,
    0,
    TITLE_SIZE_MM,
    false
  );

  if (config.processType === 'bitmapEngrave') {
    const png = config.image ?? createDefaultTestImage();
    const size = readPngSize(png);
    if (!size.ok) throw new Error(size.errors.join(' '));
    const { widthPx, heightPx } = size.value;
    const base64 = toBase64(png);
    const scale =
      (Math.min(layout.cellWidthMm, layout.cellHeightMm) * SHAPE_FILL_RATIO) /
      Math.max(widthPx, heightPx);
    const widthMm = widthPx * scale;
    const heightMm = heightPx * scale;

    layout.cells.forEach((cell) => {
      generator.addBitmap(
        base64,
        originX + cell.xMm + (layout.cellWidthMm - widthMm) / 2,
        originY + cell.yMm + (layout.cellHeightMm - heightMm) / 2,
        widthMm,
        heightMm,
        widthPx,
        heightPx,
        {
          processing: {
            processingType: mapping.processingType,
            values: {
              [VALUE_KEYS[xKind].key]: cell.xValue,
              [VALUE_KEYS[yKind].key]: cell.yValue,
            },
          },
        }
      );
    });

    const totalMb = (png.length * layout.cells.length) / 1024 / 1024;
    if (totalMb > MAX_EMBEDDED_MB) {
      warnings.push(
        `The image is embedded once per cell (about ${totalMb.toFixed(0)} MB in total); xTool Studio may open the file slowly. Use a smaller image or fewer cells.`
      );
    }
    if (xKind === 'dpi' || yKind === 'dpi') {
      warnings.push(
        'The DPI axis sets a processing value only; the image pixels are not resampled. Check the result in xTool Studio.'
      );
    }
  } else {
    layout.cells.forEach((cell) => {
      const cellLeft = originX + cell.xMm;
      const cellTop = originY + cell.yMm;
      generator.addPath(
        path,
        cellLeft + (layout.cellWidthMm - shapeSize) / 2,
        cellTop + (layout.cellHeightMm - shapeSize) / 2,
        shapeSize,
        shapeSize,
        {
          isFill: mapping.isFill,
          processing: {
            processingType: mapping.processingType,
            values: {
              [VALUE_KEYS[xKind].key]: cell.xValue,
              [VALUE_KEYS[yKind].key]: cell.yValue,
            },
          },
        }
      );
    });
  }

  plan.xValues.forEach((value, column) => {
    addLabel(
      formatNumber(value),
      originX + layout.cells[column]!.xMm + layout.cellWidthMm / 2,
      originY - LABEL_SIZE_MM - 3,
      LABEL_SIZE_MM,
      true
    );
  });
  plan.yValues.forEach((value, row) => {
    addLabel(
      formatNumber(value),
      0,
      originY +
        layout.cells[row * layout.columns]!.yMm +
        layout.cellHeightMm / 2 -
        LABEL_SIZE_MM / 2,
      LABEL_SIZE_MM,
      false
    );
  });

  return { bytes: generator.toXsBytes(), plan, warnings };
}
