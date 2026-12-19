import { XTOOL_MATERIALS } from '@richardmcquiston01/unofficial-xcs-writer';

import { axisValues } from './axis.js';
import {
  allowedAxes,
  AXIS_DEFINITIONS,
  findLaser,
  findMachine,
  MACHINE_CAPABILITIES,
  PROCESS_AXES,
  PROCESSES_WITH_SHAPE,
  type LaserKind,
} from './capabilities.js';
import { readPngSize } from './image.js';
import { layoutGrid } from './layout.js';
import { fail, ok, type Result } from './result.js';
import type { AxisSpec, GridConfig, GridPlan } from './types.js';

/** Upper bound on cells across all grids, to keep files and runs sane. */
export const MAX_TOTAL_CELLS = 2000;

const SHAPES = ['square', 'circle', 'star', 'x'];
const OUTPUT_MODES = ['single', 'perGroup', 'perGrid'];

/**
 * Validates the config and expands it into axis values and a cell layout.
 * Every problem found is reported, not just the first.
 */
export function planGrid(config: GridConfig): Result<GridPlan> {
  const errors: string[] = [];

  const shape = config.shape ?? 'square';
  const outputMode = config.outputMode ?? 'single';
  if (!SHAPES.includes(shape)) {
    errors.push(
      `Shape "${shape}" is not supported. Use one of: ${SHAPES.join(', ')}.`
    );
  }
  if (!OUTPUT_MODES.includes(outputMode)) {
    errors.push(
      `Output mode "${outputMode}" is not supported. Use one of: ${OUTPUT_MODES.join(', ')}.`
    );
  }
  if (
    config.shape !== undefined &&
    !PROCESSES_WITH_SHAPE.has(config.processType)
  ) {
    errors.push(
      'Shape applies to vector engrave, score and cut only; leave it out for bitmap engrave.'
    );
  }
  if (config.image !== undefined) {
    if (config.processType !== 'bitmapEngrave') {
      errors.push(
        'Image applies to bitmap engrave only; leave it out for other processes.'
      );
    } else {
      const size = readPngSize(config.image);
      if (!size.ok) errors.push(...size.errors);
    }
  }
  const processSupported = config.processType in PROCESS_AXES;
  if (!processSupported) {
    errors.push(
      `Process type "${String(config.processType)}" is not supported. Use one of: vectorEngrave, score, cut, bitmapEngrave.`
    );
  }

  let laserKind: LaserKind | undefined;
  if (config.machine !== undefined) {
    const machine = findMachine(config.machine);
    if (machine === undefined) {
      errors.push(
        `Machine "${config.machine}" is not supported. Use one of: ${MACHINE_CAPABILITIES.map((entry) => entry.name).join(', ')}.`
      );
    } else if (config.laser !== undefined) {
      const laser = findLaser(machine, config.laser);
      if (laser === undefined) {
        errors.push(
          machine.lasers.length === 0
            ? `Machine "${machine.name}" has no selectable lasers; leave laser out.`
            : `Laser "${config.laser}" is not available on ${machine.name}. Use one of: ${machine.lasers.map((entry) => entry.id).join(', ')}.`
        );
      } else {
        laserKind = laser.kind;
      }
    }
  } else if (config.laser !== undefined) {
    errors.push('Laser needs a machine. Set machine, or leave laser out.');
  }

  if (config.material !== undefined && !(config.material in XTOOL_MATERIALS)) {
    errors.push(
      `Material "${config.material}" is not known. Use one of: ${Object.keys(XTOOL_MATERIALS).join('; ')}.`
    );
  }

  const axes: ReadonlyArray<readonly [string, AxisSpec | undefined]> = [
    ['x', config.xAxis],
    ['y', config.yAxis],
    ['z', config.zAxis],
  ];
  const present = axes.filter(
    (entry): entry is readonly [string, AxisSpec] => entry[1] !== undefined
  );

  const kinds = new Set<string>();
  for (const [name, spec] of present) {
    if (kinds.has(spec.kind)) {
      errors.push(
        `The ${name} axis repeats "${spec.kind}". Each axis must vary a different setting.`
      );
    }
    kinds.add(spec.kind);
    if (!(spec.kind in AXIS_DEFINITIONS)) {
      errors.push(
        `The ${name} axis "${String(spec.kind)}" is not supported. Use one of: ${Object.keys(AXIS_DEFINITIONS).join(', ')}.`
      );
    } else if (processSupported) {
      const allowed = allowedAxes(config.processType, laserKind);
      if (!allowed.includes(spec.kind)) {
        errors.push(
          `The ${name} axis "${spec.kind}" is not available for ${config.processType}${laserKind ? ` with a ${laserKind} laser` : ''}. Use one of: ${allowed.join(', ')}.`
        );
      }
    }
  }

  const resolved = new Map<string, readonly number[]>();
  for (const [name, spec] of present) {
    const values = axisValues(spec);
    if (values.ok) {
      resolved.set(name, values.value);
    } else {
      errors.push(
        ...values.errors.map((message) => `${name} axis: ${message}`)
      );
    }
  }

  const xValues = resolved.get('x');
  const yValues = resolved.get('y');
  const zCount = resolved.get('z')?.length ?? 1;
  if (xValues !== undefined && yValues !== undefined) {
    const total = xValues.length * yValues.length * zCount;
    if (total > MAX_TOTAL_CELLS) {
      errors.push(
        `The grids would have ${total} cells; the maximum is ${MAX_TOTAL_CELLS}. Use fewer values on one or more axes.`
      );
    }
  }
  if (errors.length > 0 || xValues === undefined || yValues === undefined) {
    return fail(errors);
  }

  const layout = layoutGrid({
    gridWidthMm: config.gridWidthMm,
    gridHeightMm: config.gridHeightMm,
    spacingMm: config.spacingMm,
    xValues,
    yValues,
  });
  if (!layout.ok) return fail(layout.errors);

  const zValues = resolved.get('z');
  return ok({
    config: { ...config, shape, outputMode },
    xValues,
    yValues,
    groups: (zValues ?? [undefined]).map((zValue) => ({ zValue })),
    layout: layout.value,
  });
}
