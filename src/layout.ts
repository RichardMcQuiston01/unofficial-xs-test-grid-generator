import { fail, gridError, ok, type GridError, type Result } from './result.js';
import type { Cell, GridLayout } from './types.js';

/** Smallest cell edge the layout accepts, in millimetres. */
export const MIN_CELL_SIZE_MM = 1;

export interface LayoutInput {
  readonly gridWidthMm: number;
  readonly gridHeightMm: number;
  readonly spacingMm: number;
  readonly xValues: readonly number[];
  readonly yValues: readonly number[];
}

/**
 * Splits the grid area into equal cells separated by `spacingMm`. Columns
 * follow `xValues` left to right; rows follow `yValues` top to bottom.
 */
export function layoutGrid(input: LayoutInput): Result<GridLayout> {
  const { gridWidthMm, gridHeightMm, spacingMm, xValues, yValues } = input;
  const errors: GridError[] = [];

  if (!Number.isFinite(gridWidthMm) || gridWidthMm <= 0) {
    errors.push(
      gridError(
        'invalid_grid_size',
        `Grid width must be greater than 0 mm (got ${gridWidthMm}).`,
        'gridWidthMm'
      )
    );
  }
  if (!Number.isFinite(gridHeightMm) || gridHeightMm <= 0) {
    errors.push(
      gridError(
        'invalid_grid_size',
        `Grid height must be greater than 0 mm (got ${gridHeightMm}).`,
        'gridHeightMm'
      )
    );
  }
  if (!Number.isFinite(spacingMm) || spacingMm < 0) {
    errors.push(
      gridError(
        'invalid_spacing',
        `Grid spacing must be 0 mm or more (got ${spacingMm}).`,
        'spacingMm'
      )
    );
  }
  if (errors.length > 0) return fail(errors);

  const columns = xValues.length;
  const rows = yValues.length;
  const cellWidthMm = (gridWidthMm - spacingMm * (columns - 1)) / columns;
  const cellHeightMm = (gridHeightMm - spacingMm * (rows - 1)) / rows;

  if (cellWidthMm < MIN_CELL_SIZE_MM) {
    errors.push(
      gridError(
        'layout_overflow',
        `${columns} columns with ${spacingMm} mm spacing leave ${cellWidthMm.toFixed(2)} mm per cell in a ${gridWidthMm} mm wide grid; cells must be at least ${MIN_CELL_SIZE_MM} mm. Increase the width, reduce spacing, or use fewer x values.`,
        'gridWidthMm'
      )
    );
  }
  if (cellHeightMm < MIN_CELL_SIZE_MM) {
    errors.push(
      gridError(
        'layout_overflow',
        `${rows} rows with ${spacingMm} mm spacing leave ${cellHeightMm.toFixed(2)} mm per cell in a ${gridHeightMm} mm tall grid; cells must be at least ${MIN_CELL_SIZE_MM} mm. Increase the height, reduce spacing, or use fewer y values.`,
        'gridHeightMm'
      )
    );
  }
  if (errors.length > 0) return fail(errors);

  const cells: Cell[] = [];
  yValues.forEach((yValue, row) => {
    xValues.forEach((xValue, column) => {
      cells.push({
        row,
        column,
        xMm: column * (cellWidthMm + spacingMm),
        yMm: row * (cellHeightMm + spacingMm),
        xValue,
        yValue,
      });
    });
  });

  return ok({ columns, rows, cellWidthMm, cellHeightMm, cells });
}
