import { describe, expect, it } from 'vitest';

import { layoutGrid, errorMessages } from '../src/index.js';

const base = { gridWidthMm: 100, gridHeightMm: 50, spacingMm: 5 };

describe('layoutGrid', () => {
  it('splits the area into cells with spacing between them', () => {
    const result = layoutGrid({
      ...base,
      xValues: [1, 2, 3],
      yValues: [10, 20],
    });
    if (!result.ok) throw new Error(errorMessages(result.errors));
    const { columns, rows, cellWidthMm, cellHeightMm, cells } = result.value;
    expect([columns, rows]).toEqual([3, 2]);
    expect(cellWidthMm).toBeCloseTo(30);
    expect(cellHeightMm).toBeCloseTo(22.5);
    expect(cells).toHaveLength(6);
    // Last cell ends exactly at the grid edge.
    const last = cells[5]!;
    expect(last.xMm + cellWidthMm).toBeCloseTo(100);
    expect(last.yMm + cellHeightMm).toBeCloseTo(50);
    expect(last).toMatchObject({ row: 1, column: 2, xValue: 3, yValue: 20 });
  });

  it('puts the first cell at the origin and rows top to bottom', () => {
    const result = layoutGrid({ ...base, xValues: [1, 2], yValues: [1, 2] });
    if (!result.ok) throw new Error('unexpected failure');
    expect(result.value.cells[0]).toMatchObject({ xMm: 0, yMm: 0 });
    expect(result.value.cells[2]!.yMm).toBeGreaterThan(0);
  });

  it('works with zero spacing and a single cell', () => {
    const result = layoutGrid({
      gridWidthMm: 10,
      gridHeightMm: 10,
      spacingMm: 0,
      xValues: [1],
      yValues: [1],
    });
    expect(result.ok && result.value.cellWidthMm).toBe(10);
  });

  it('reports overflow with a fix suggestion', () => {
    const result = layoutGrid({
      gridWidthMm: 20,
      gridHeightMm: 100,
      spacingMm: 5,
      xValues: [1, 2, 3, 4, 5],
      yValues: [1],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.message).toContain('5 columns');
      expect(result.errors[0]?.message).toContain('Increase the width');
    }
  });

  it('rejects invalid dimensions', () => {
    const result = layoutGrid({
      gridWidthMm: 0,
      gridHeightMm: -1,
      spacingMm: -2,
      xValues: [1],
      yValues: [1],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toHaveLength(3);
  });
});
