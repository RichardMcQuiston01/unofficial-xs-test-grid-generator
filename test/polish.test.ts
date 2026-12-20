import { describe, expect, it } from 'vitest';

import {
  AXIS_PRESETS,
  axisValues,
  generateTestGrid,
  LARGE_GRID_CELLS,
  planGrid,
  type GridConfig,
} from '../src/index.js';

const config: GridConfig = {
  processType: 'cut',
  gridWidthMm: 100,
  gridHeightMm: 100,
  spacingMm: 2,
  xAxis: AXIS_PRESETS.powerFiveSteps,
  yAxis: { kind: 'speed', values: [5, 10, 15] },
};

describe('plan warnings', () => {
  it('has none for a normal grid', () => {
    const result = planGrid(config);
    expect(result.ok && result.value.warnings).toEqual([]);
  });

  it('warns about very many cells', () => {
    const many = Array.from({ length: 30 }, (_, index) => index + 1);
    const result = planGrid({
      ...config,
      gridWidthMm: 600,
      gridHeightMm: 600,
      xAxis: { kind: 'power', values: many },
      yAxis: { kind: 'speed', values: many },
    });
    if (!result.ok) throw new Error('unexpected failure');
    expect(900).toBeGreaterThan(LARGE_GRID_CELLS);
    expect(result.value.warnings.join(' ')).toContain('900 cells in total');
  });

  it('warns about small cells', () => {
    const result = planGrid({ ...config, gridWidthMm: 20, gridHeightMm: 20 });
    if (!result.ok) throw new Error('unexpected failure');
    expect(result.value.warnings.join(' ')).toContain('hard to read');
  });

  it('passes plan warnings through to the generated result', () => {
    const generated = generateTestGrid({
      ...config,
      gridWidthMm: 20,
      gridHeightMm: 20,
    });
    if (!generated.ok) throw new Error('unexpected failure');
    expect(generated.value.warnings.join(' ')).toContain('hard to read');
  });
});

describe('axis presets', () => {
  it('expand to valid values', () => {
    for (const preset of Object.values(AXIS_PRESETS)) {
      expect(axisValues(preset).ok).toBe(true);
    }
    expect(axisValues(AXIS_PRESETS.powerTenSteps)).toEqual({
      ok: true,
      value: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
    });
  });

  it('only cover units that are the same on every machine', () => {
    const kinds = new Set(Object.values(AXIS_PRESETS).map((p) => p.kind));
    expect(kinds).toEqual(new Set(['power', 'pass']));
  });
});
