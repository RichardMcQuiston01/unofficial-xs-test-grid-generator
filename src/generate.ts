import {
  createXCS,
  fontSizePoints,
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
import { moveBitmapsToResources } from './resources.js';
import { errorMessages, fail, gridError, ok, type Result } from './result.js';
import { shapePath } from './shapes.js';
import type { AxisKind, GridConfig, GridPlan } from './types.js';

/**
 * Empty border around everything on a canvas. xTool Studio places text a
 * little differently from the glyph outlines, so content touching the canvas
 * edge can end up partly outside it.
 */
const PADDING_MM = 5;
/** Space left of and above the cells for axis labels, in millimetres. */
const LABEL_MARGIN_LEFT_MM = 22;
const LABEL_MARGIN_TOP_MM = 18;
const LABEL_SIZE_MM = 3;
const TITLE_SIZE_MM = 3.5;
/** Gap between grids stacked on one canvas. */
const GROUP_GAP_MM = 12;
/** Shapes use this share of the smaller cell edge, leaving a gap. */
const SHAPE_FILL_RATIO = 0.9;
/** Warn when embedded image copies add up to more than this. */

export interface GeneratedGrid {
  /** `.xs` file bytes, ready to open in xTool Studio. */
  readonly bytes: Uint8Array;
  readonly plan: GridPlan;
  /** Number of canvases written to the file. */
  readonly canvasCount: number;
  /** Things the caller should check before cutting; never empty-by-accident. */
  readonly warnings: readonly string[];
}

const formatNumber = (value: number) =>
  String(Math.round(value * 10000) / 10000);

const axisTitle = (kind: AxisKind) => {
  const { label, unit } = AXIS_DEFINITIONS[kind];
  return unit === '' ? label : `${label} (${unit})`;
};

/**
 * Builds test grids as an `.xs` file. Each grid has two axes (columns and
 * rows); an optional third axis produces one grid per value. Cells are shapes
 * or bitmaps with their own power/speed/etc. profile, and axis values become
 * labels. The generated values are test ranges you chose, not recommended
 * settings.
 *
 * Output modes: `single` puts every grid on one canvas, stacked top to
 * bottom; `perGroup` and `perGrid` put each grid on its own canvas (with a
 * third axis, one grid is one third-axis value, so the two are the same).
 */
export function generateTestGrid(config: GridConfig): Result<GeneratedGrid> {
  const planned = planGrid(config);
  if (!planned.ok) return fail(planned.errors);
  try {
    return ok(buildGrid(planned.value));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return fail([
      gridError(
        'writer_failure',
        `The xcs-writer could not build the grid: ${reason}`
      ),
    ]);
  }
}

function collectWarnings(plan: GridPlan): string[] {
  const { config } = plan;
  const warnings: string[] = [...plan.warnings];
  const mapping = PROCESS_MAPPINGS[config.processType];
  const kinds = [config.xAxis.kind, config.yAxis.kind];
  if (config.zAxis !== undefined) kinds.push(config.zAxis.kind);

  if (!mapping.verified) {
    warnings.push(
      `Process type for ${config.processType} ("${mapping.processingType}") is unverified; check it in xTool Studio.`
    );
  }
  for (const kind of kinds) {
    if (!VALUE_KEYS[kind].verified) {
      warnings.push(
        `The setting key for ${AXIS_DEFINITIONS[kind].label} ("${VALUE_KEYS[kind].key}") is unverified; check the values in xTool Studio.`
      );
    }
  }
  warnOutOfRangeValues(plan, warnings);
  if (config.labelSettings === undefined) {
    warnings.push(
      'The labels have no settings, so xTool Studio will not engrave them. Pass labelSettings to make them an Engrave or Score element, or set them in xTool Studio.'
    );
  }
  const unvaried = ['power', 'speed'].filter(
    (kind) =>
      !kinds.includes(kind as AxisKind) &&
      config.fixed?.[kind as AxisKind] === undefined
  );
  if (unvaried.length > 0) {
    warnings.push(
      `${unvaried.join(' and ')} not on an axis or fixed, so not set by this file; set it in xTool Studio.`
    );
  }
  if (config.machine === undefined) {
    warnings.push(
      'No machine chosen, so the file targets the P2S; switch machine in xTool Studio.'
    );
  }
  return warnings;
}

/**
 * Settings xTool Studio stores with every bitmap engrave profile. In
 * grayscale mode power is a range (1 up to the power value); in Jarvis mode
 * it is a single value.
 */
function addBitmapSettings(
  values: Record<string, number | string | boolean | number[]>,
  bitmapMode: 'grayscale' | 'jarvis' | undefined,
  usesDotSettings: boolean
): void {
  values.imageCorrection = false;
  values.bitmapScanMode = 'zMode';
  if (!usesDotSettings) {
    // Lines-per-cm machines (P2S): Studio's own file used Jarvis.
    values.bitmapMode = bitmapMode === 'grayscale' ? 'grayscale' : 'Jarvis';
    return;
  }
  const grayscale = bitmapMode !== 'jarvis';
  values.bitmapMode = grayscale ? 'grayscale' : 'Jarvis';
  values.bitmapEngraveMode = 'dot';
  const power = values.power;
  if (grayscale && typeof power === 'number') {
    values.powerMinMaxRange = [Math.min(1, power), power];
  }
}

function warnOutOfRangeValues(plan: GridPlan, warnings: string[]): void {
  const { config } = plan;
  if (config.machine === undefined) return;
  const machine = findMachine(config.machine)!;
  const laser =
    config.laser === undefined ? undefined : findLaser(machine, config.laser);
  // Laser ranges refine the machine's.
  const ranges = {
    ...machine.axisRanges,
    ...laser?.axisRanges,
    ...laser?.processRanges?.[config.processType],
  };
  if (Object.keys(ranges).length === 0) return;
  const where =
    laser === undefined
      ? `the ${config.machine}`
      : `the ${laser.label} laser on ${config.machine}`;
  const axes: Array<[AxisKind, readonly number[]]> = [
    [config.xAxis.kind, plan.xValues],
    [config.yAxis.kind, plan.yValues],
  ];
  if (config.zAxis !== undefined) {
    axes.push([
      config.zAxis.kind,
      plan.groups.flatMap((group) =>
        group.zValue === undefined ? [] : [group.zValue]
      ),
    ]);
  }
  for (const [kind, value] of Object.entries(config.fixed ?? {})) {
    axes.push([kind as AxisKind, [value]]);
  }
  for (const [kind, values] of axes) {
    const range = ranges[kind];
    if (range === undefined) continue;
    const outside = values.filter(
      (value) => value < range.min || value > range.max
    );
    if (outside.length === 0) continue;
    const { label, unit } = AXIS_DEFINITIONS[kind];
    const unitText = unit === '' ? '' : ` ${unit}`;
    warnings.push(
      `${label} values ${outside.join(', ')}${unitText} are outside ${range.min}-${range.max}${unitText}, which xTool Studio allows for ${where}; Studio changes them to the nearest limit.`
    );
  }
}

function chooseLaserModule(
  plan: GridPlan,
  warnings: string[]
): string | undefined {
  const { config } = plan;
  if (config.machine === undefined || config.laser === undefined) {
    return undefined;
  }
  if (config.machine === 'X1' && X1_LASER_MODULES.has(config.laser)) {
    return config.laser;
  }
  if (config.machine === 'X1') {
    warnings.push(
      `X1 laser "${config.laser}" cannot be selected by the file; choose the module in xTool Studio.`
    );
    return undefined;
  }
  const machine = findMachine(config.machine)!;
  const laser = findLaser(machine, config.laser);
  // A machine with one laser has nothing to choose.
  if (laser !== undefined && machine.lasers.length > 1) {
    warnings.push(
      `The ${laser.label} laser on ${config.machine} is not written to the file; choose it in xTool Studio.`
    );
  }
  return undefined;
}

function buildGrid(plan: GridPlan): GeneratedGrid {
  const { config, layout, groups } = plan;
  const warnings = collectWarnings(plan);
  const mapping = PROCESS_MAPPINGS[config.processType];
  const xKind = config.xAxis.kind;
  const yKind = config.yAxis.kind;
  const zKind = config.zAxis?.kind;

  const laserModule = chooseLaserModule(plan, warnings);
  const generator: XCSGenerator = createXCS(
    config.machine ?? 'P2S',
    laserModule === undefined ? undefined : { laserModule }
  );

  const font = loadDefaultFont();
  const labelProcessing =
    config.labelSettings === undefined
      ? undefined
      : {
          processingType:
            PROCESS_MAPPINGS[
              config.labelSettings.processType ?? 'vectorEngrave'
            ].processingType,
          values: {
            power: config.labelSettings.power,
            speed: config.labelSettings.speed,
            repeat: config.labelSettings.pass ?? 1,
          },
        };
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
    const textLayout = layoutGlyphText(font, text, size, left, y);
    if (textLayout === null) return;
    generator.addText(text, textLayout.x, textLayout.y, {
      fontFamily: 'Arial',
      // The writer's fontSize is in points; ours is the em size in mm.
      fontSize: fontSizePoints(size),
      layout: textLayout,
      ...(labelProcessing === undefined ? {} : { processing: labelProcessing }),
    });
  };

  const shapeSize =
    Math.min(layout.cellWidthMm, layout.cellHeightMm) * SHAPE_FILL_RATIO;
  const path = shapePath(config.shape, shapeSize);

  let bitmap:
    | { base64: string; widthPx: number; heightPx: number; bytes: number }
    | undefined;
  if (config.processType === 'bitmapEngrave') {
    const png = config.image ?? createDefaultTestImage();
    const size = readPngSize(png);
    if (!size.ok) throw new Error(errorMessages(size.errors));
    bitmap = {
      base64: toBase64(png),
      widthPx: size.value.widthPx,
      heightPx: size.value.heightPx,
      bytes: png.length,
    };
  }

  // Machines without dot duration (the P2S) engrave images by lines per cm
  // and have no dot engrave or power range settings.
  const usesDotSettings = !(
    config.machine !== undefined &&
    findMachine(config.machine)?.unsupportedAxes?.bitmapEngrave?.includes(
      'dotDuration'
    )
  );
  if (
    bitmap !== undefined &&
    !usesDotSettings &&
    config.bitmapMode === 'grayscale'
  ) {
    warnings.push(
      `Grayscale bitmap mode on the ${config.machine} has not been checked in xTool Studio; the file it was checked against used Jarvis.`
    );
  }

  const fixedValues: Record<string, number> = {};
  for (const [kind, value] of Object.entries(config.fixed ?? {})) {
    fixedValues[VALUE_KEYS[kind as AxisKind].key] = value;
  }

  const separateCanvases = config.outputMode !== 'single';
  const blockHeightMm = LABEL_MARGIN_TOP_MM + config.gridHeightMm;

  groups.forEach((group, groupIndex) => {
    let offsetY = PADDING_MM;
    if (separateCanvases) {
      if (groupIndex > 0) {
        generator.addCanvas(
          group.zValue === undefined
            ? undefined
            : `${AXIS_DEFINITIONS[zKind!].label} ${formatNumber(group.zValue)}`
        );
      }
    } else {
      offsetY = PADDING_MM + groupIndex * (blockHeightMm + GROUP_GAP_MM);
    }
    // Material is per canvas, so set it on every canvas as it is started.
    if (
      config.material !== undefined &&
      (separateCanvases || groupIndex === 0)
    ) {
      generator.setMaterial(config.material);
    }

    const originX = PADDING_MM + LABEL_MARGIN_LEFT_MM;
    const originY = offsetY + LABEL_MARGIN_TOP_MM;

    addLabel(
      `X: ${axisTitle(xKind)}   Y: ${axisTitle(yKind)}`,
      PADDING_MM,
      offsetY,
      TITLE_SIZE_MM,
      false
    );
    if (zKind !== undefined && group.zValue !== undefined) {
      addLabel(
        `${axisTitle(zKind)}: ${formatNumber(group.zValue)}`,
        PADDING_MM,
        offsetY + 6,
        TITLE_SIZE_MM,
        false
      );
    }

    layout.cells.forEach((cell) => {
      const values: Record<string, number | string | boolean | number[]> = {
        ...fixedValues,
        [VALUE_KEYS[xKind].key]: cell.xValue,
        [VALUE_KEYS[yKind].key]: cell.yValue,
      };
      if (zKind !== undefined && group.zValue !== undefined) {
        values[VALUE_KEYS[zKind].key] = group.zValue;
      }
      if (bitmap !== undefined) {
        addBitmapSettings(values, config.bitmapMode, usesDotSettings);
      }
      const processing = {
        processingType: mapping.processingType,
        values,
      };
      const cellLeft = originX + cell.xMm;
      const cellTop = originY + cell.yMm;

      if (bitmap !== undefined) {
        const scale = shapeSize / Math.max(bitmap.widthPx, bitmap.heightPx);
        const widthMm = bitmap.widthPx * scale;
        const heightMm = bitmap.heightPx * scale;
        generator.addBitmap(
          bitmap.base64,
          cellLeft + (layout.cellWidthMm - widthMm) / 2,
          cellTop + (layout.cellHeightMm - heightMm) / 2,
          widthMm,
          heightMm,
          bitmap.widthPx,
          bitmap.heightPx,
          { processing }
        );
      } else {
        generator.addPath(
          path,
          cellLeft + (layout.cellWidthMm - shapeSize) / 2,
          cellTop + (layout.cellHeightMm - shapeSize) / 2,
          shapeSize,
          shapeSize,
          { isFill: mapping.isFill, processing }
        );
      }
    });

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
        PADDING_MM,
        originY +
          layout.cells[row * layout.columns]!.yMm +
          layout.cellHeightMm / 2 -
          LABEL_SIZE_MM / 2,
        LABEL_SIZE_MM,
        false
      );
    });
  });

  if (bitmap !== undefined) {
    if (xKind === 'dpi' || yKind === 'dpi' || zKind === 'dpi') {
      warnings.push(
        'The DPI axis sets a processing value only; the image pixels are not resampled. Check the result in xTool Studio.'
      );
    }
  }

  return {
    bytes: moveBitmapsToResources(generator.toXsBytes()),
    plan,
    canvasCount: separateCanvases ? groups.length : 1,
    warnings,
  };
}
