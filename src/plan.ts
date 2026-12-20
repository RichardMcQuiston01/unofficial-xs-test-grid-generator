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
import { fail, gridError, ok, type GridError, type Result } from './result.js';
import type { AxisKind, AxisSpec, GridConfig, GridPlan } from './types.js';

/** Upper bound on cells across all grids, to keep files and runs sane. */
export const MAX_TOTAL_CELLS = 2000;

const SHAPES = ['square', 'circle', 'star', 'x'];
const OUTPUT_MODES = ['single', 'perGroup', 'perGrid'];

/**
 * Validates the config and expands it into axis values and a cell layout.
 * Every problem found is reported, not just the first.
 */
export function planGrid(config: GridConfig): Result<GridPlan> {
  const errors: GridError[] = [];

  const shape = config.shape ?? 'square';
  const outputMode = config.outputMode ?? 'single';
  if (!SHAPES.includes(shape)) {
    errors.push(
      gridError(
        'invalid_shape',
        `Shape "${shape}" is not supported. Use one of: ${SHAPES.join(', ')}.`,
        'shape'
      )
    );
  }
  if (!OUTPUT_MODES.includes(outputMode)) {
    errors.push(
      gridError(
        'invalid_output_mode',
        `Output mode "${outputMode}" is not supported. Use one of: ${OUTPUT_MODES.join(', ')}.`,
        'outputMode'
      )
    );
  }
  if (
    config.shape !== undefined &&
    !PROCESSES_WITH_SHAPE.has(config.processType)
  ) {
    errors.push(
      gridError(
        'shape_not_applicable',
        'Shape applies to vector engrave, score and cut only; leave it out for bitmap engrave.',
        'shape'
      )
    );
  }
  if (config.image !== undefined) {
    if (config.processType !== 'bitmapEngrave') {
      errors.push(
        gridError(
          'image_not_applicable',
          'Image applies to bitmap engrave only; leave it out for other processes.',
          'image'
        )
      );
    } else {
      const size = readPngSize(config.image);
      if (!size.ok) errors.push(...size.errors);
    }
  }
  if (config.labelSettings !== undefined) {
    const {
      processType: labelProcessType = 'vectorEngrave',
      power,
      speed,
      pass = 1,
    } = config.labelSettings;
    if (labelProcessType !== 'vectorEngrave' && labelProcessType !== 'score') {
      errors.push(
        gridError(
          'invalid_label_settings',
          `Label process type "${String(labelProcessType)}" is not supported. Use vectorEngrave or score.`,
          'labelSettings'
        )
      );
    }
    if (!(power > 0 && power <= 100)) {
      errors.push(
        gridError(
          'invalid_label_settings',
          `Label power must be above 0 and at most 100 (got ${String(power)}).`,
          'labelSettings'
        )
      );
    }
    if (!(speed > 0)) {
      errors.push(
        gridError(
          'invalid_label_settings',
          `Label speed must be above 0 (got ${String(speed)}).`,
          'labelSettings'
        )
      );
    }
    if (!Number.isInteger(pass) || pass < 1) {
      errors.push(
        gridError(
          'invalid_label_settings',
          `Label pass must be a whole number of at least 1 (got ${String(pass)}).`,
          'labelSettings'
        )
      );
    }
  }
  const processSupported = config.processType in PROCESS_AXES;
  if (!processSupported) {
    errors.push(
      gridError(
        'invalid_process_type',
        `Process type "${String(config.processType)}" is not supported. Use one of: vectorEngrave, score, cut, bitmapEngrave.`,
        'processType'
      )
    );
  }

  let laserKind: LaserKind | undefined;
  if (config.machine !== undefined) {
    const machine = findMachine(config.machine);
    if (machine === undefined) {
      errors.push(
        gridError(
          'invalid_machine',
          `Machine "${config.machine}" is not supported. Use one of: ${MACHINE_CAPABILITIES.map((entry) => entry.name).join(', ')}.`,
          'machine'
        )
      );
    } else if (config.laser !== undefined) {
      const laser = findLaser(machine, config.laser);
      if (laser === undefined) {
        errors.push(
          gridError(
            'invalid_machine',
            machine.lasers.length === 0
              ? `Machine "${machine.name}" has no selectable lasers; leave laser out.`
              : `Laser "${config.laser}" is not available on ${machine.name}. Use one of: ${machine.lasers.map((entry) => entry.id).join(', ')}.`,
            'machine'
          )
        );
      } else {
        laserKind = laser.kind;
      }
    }
  } else if (config.laser !== undefined) {
    errors.push(
      gridError(
        'laser_needs_machine',
        'Laser needs a machine. Set machine, or leave laser out.',
        'laser'
      )
    );
  }

  if (config.material !== undefined && !(config.material in XTOOL_MATERIALS)) {
    errors.push(
      gridError(
        'invalid_material',
        `Material "${config.material}" is not known. Use one of: ${Object.keys(XTOOL_MATERIALS).join('; ')}.`,
        'material'
      )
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
        gridError(
          'duplicate_axis',
          `The ${name} axis repeats "${spec.kind}". Each axis must vary a different setting.`,
          'axes'
        )
      );
    }
    kinds.add(spec.kind);
    if (!(spec.kind in AXIS_DEFINITIONS)) {
      errors.push(
        gridError(
          'invalid_axis_kind',
          `The ${name} axis "${String(spec.kind)}" is not supported. Use one of: ${Object.keys(AXIS_DEFINITIONS).join(', ')}.`,
          'axes'
        )
      );
    } else if (processSupported) {
      const allowed = allowedAxes(
        config.processType,
        laserKind,
        config.machine === undefined ? undefined : findMachine(config.machine)
      );
      if (!allowed.includes(spec.kind)) {
        errors.push(
          gridError(
            'axis_not_allowed',
            `The ${name} axis "${spec.kind}" is not available for ${config.processType}${laserKind ? ` with a ${laserKind} laser` : ''}. Use one of: ${allowed.join(', ')}.`,
            'axes'
          )
        );
      }
    }
  }

  if (config.fixed !== undefined) {
    const allowed = processSupported
      ? allowedAxes(
          config.processType,
          laserKind,
          config.machine === undefined ? undefined : findMachine(config.machine)
        )
      : [];
    for (const [kind, value] of Object.entries(config.fixed)) {
      const field = `fixed.${kind}`;
      if (!(kind in AXIS_DEFINITIONS)) {
        errors.push(
          gridError(
            'invalid_fixed_settings',
            `Fixed setting "${kind}" is not supported. Use one of: ${Object.keys(AXIS_DEFINITIONS).join(', ')}.`,
            field
          )
        );
        continue;
      }
      if (kinds.has(kind)) {
        errors.push(
          gridError(
            'invalid_fixed_settings',
            `"${kind}" is on an axis, so it cannot also be fixed. Remove it from fixed or from the axes.`,
            field
          )
        );
        continue;
      }
      if (processSupported && !allowed.includes(kind as AxisKind)) {
        errors.push(
          gridError(
            'invalid_fixed_settings',
            `"${kind}" cannot be set for ${config.processType}${config.machine === undefined ? '' : ` on ${config.machine}`}. Use one of: ${allowed.join(', ')}.`,
            field
          )
        );
        continue;
      }
      const checked = axisValues({ kind: kind as AxisKind, values: [value] });
      if (!checked.ok) {
        for (const error of checked.errors) {
          errors.push(
            gridError('invalid_fixed_settings', `Fixed ${error.message}`, field)
          );
        }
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
        ...values.errors.map((error) =>
          gridError(error.code, `${name} axis: ${error.message}`, `${name}Axis`)
        )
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
        gridError(
          'too_many_cells',
          `The grids would have ${total} cells; the maximum is ${MAX_TOTAL_CELLS}. Use fewer values on one or more axes.`,
          'axes'
        )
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
  const warnings = planWarnings(
    xValues.length * yValues.length * zCount,
    layout.value.cellWidthMm,
    layout.value.cellHeightMm
  );
  return ok({
    config: { ...config, shape, outputMode },
    xValues,
    yValues,
    groups: (zValues ?? [undefined]).map((zValue) => ({ zValue })),
    layout: layout.value,
    warnings,
  });
}

/** Cell counts above this get a warning about run time and file size. */
export const LARGE_GRID_CELLS = 500;
/** Cells with a shorter edge than this (mm) get a readability warning. */
export const SMALL_CELL_MM = 3;

function planWarnings(
  totalCells: number,
  cellWidthMm: number,
  cellHeightMm: number
): string[] {
  const warnings: string[] = [];
  if (totalCells > LARGE_GRID_CELLS) {
    warnings.push(
      `The grids have ${totalCells} cells in total; the job may take a long time to run and the file may open slowly in xTool Studio.`
    );
  }
  const smallest = Math.min(cellWidthMm, cellHeightMm);
  if (smallest < SMALL_CELL_MM) {
    warnings.push(
      `Cells are only ${smallest.toFixed(1)} mm across; small cells are hard to read once burned. Use a larger grid or fewer values.`
    );
  }
  return warnings;
}
