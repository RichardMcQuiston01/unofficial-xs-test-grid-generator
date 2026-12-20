import { AXIS_DEFINITIONS } from './capabilities.js';
import { fail, gridError, ok, type GridError, type Result } from './result.js';
import type { AxisSpec } from './types.js';

export const MAX_AXIS_VALUES = 100;

const roundTo = (value: number) => Math.round(value * 1e6) / 1e6;

/** Expands an axis spec to its list of values, checking range and bounds. */
export function axisValues(spec: AxisSpec): Result<readonly number[]> {
  const definition = AXIS_DEFINITIONS[spec.kind];
  if (definition === undefined) {
    return fail([
      gridError('invalid_axis_kind', `Unknown axis "${String(spec.kind)}".`),
    ]);
  }
  const errors: GridError[] = [];
  let values: number[];

  if ('values' in spec) {
    values = [...spec.values];
    if (values.length === 0) {
      errors.push(
        gridError(
          'invalid_axis_values',
          `${definition.label} axis needs at least one value.`,
          spec.kind
        )
      );
    }
  } else {
    const { start, end, steps } = spec;
    if (!Number.isInteger(steps) || steps < 1) {
      errors.push(
        gridError(
          'invalid_axis_values',
          `${definition.label} axis steps must be a whole number of at least 1 (got ${steps}).`,
          spec.kind
        )
      );
      return fail(errors);
    }
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      errors.push(
        gridError(
          'invalid_axis_values',
          `${definition.label} axis start and end must be finite numbers.`,
          spec.kind
        )
      );
      return fail(errors);
    }
    values =
      steps === 1
        ? [start]
        : Array.from({ length: steps }, (_, index) =>
            roundTo(start + ((end - start) * index) / (steps - 1))
          );
  }

  if (values.length > MAX_AXIS_VALUES) {
    errors.push(
      gridError(
        'invalid_axis_values',
        `${definition.label} axis has ${values.length} values; the maximum is ${MAX_AXIS_VALUES}.`,
        spec.kind
      )
    );
  }

  values.forEach((value, index) => {
    if (!Number.isFinite(value)) {
      errors.push(
        gridError(
          'invalid_axis_values',
          `${definition.label} value ${index + 1} is not a finite number.`,
          spec.kind
        )
      );
      return;
    }
    const belowMin = definition.minInclusive
      ? value < definition.min
      : value <= definition.min;
    if (belowMin) {
      errors.push(
        gridError(
          'invalid_axis_values',
          `${definition.label} value ${value} must be ${definition.minInclusive ? 'at least' : 'greater than'} ${definition.min}${definition.unit ? ` ${definition.unit}` : ''}.`,
          spec.kind
        )
      );
    }
    if (definition.max !== undefined && value > definition.max) {
      errors.push(
        gridError(
          'invalid_axis_values',
          `${definition.label} value ${value} must be at most ${definition.max}${definition.unit ? ` ${definition.unit}` : ''}.`,
          spec.kind
        )
      );
    }
    if (definition.integer && !Number.isInteger(value)) {
      errors.push(
        gridError(
          'invalid_axis_values',
          `${definition.label} value ${value} must be a whole number.`,
          spec.kind
        )
      );
    }
  });

  return errors.length > 0 ? fail(errors) : ok(values);
}
