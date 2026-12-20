import { describe, expect, it } from 'vitest';

import { axisValues, MAX_AXIS_VALUES } from '../src/index.js';

describe('axisValues', () => {
  it('expands a range inclusively', () => {
    const result = axisValues({ kind: 'power', start: 10, end: 50, steps: 5 });
    expect(result).toEqual({ ok: true, value: [10, 20, 30, 40, 50] });
  });

  it('avoids floating point noise', () => {
    const result = axisValues({
      kind: 'speed',
      start: 0.1,
      end: 0.4,
      steps: 4,
    });
    expect(result).toEqual({ ok: true, value: [0.1, 0.2, 0.3, 0.4] });
  });

  it('uses start for a single step', () => {
    expect(axisValues({ kind: 'power', start: 30, end: 90, steps: 1 })).toEqual(
      {
        ok: true,
        value: [30],
      }
    );
  });

  it('accepts an explicit list in order', () => {
    expect(axisValues({ kind: 'pass', values: [3, 1, 2] })).toEqual({
      ok: true,
      value: [3, 1, 2],
    });
  });

  it('rejects an empty list and bad steps', () => {
    expect(axisValues({ kind: 'power', values: [] }).ok).toBe(false);
    expect(axisValues({ kind: 'power', start: 1, end: 2, steps: 0 }).ok).toBe(
      false
    );
    expect(axisValues({ kind: 'power', start: 1, end: 2, steps: 2.5 }).ok).toBe(
      false
    );
  });

  it('enforces per-axis bounds with descriptive messages', () => {
    const power = axisValues({ kind: 'power', values: [0, 50, 120] });
    expect(power).toEqual({
      ok: false,
      errors: [
        {
          code: 'invalid_axis_values',
          field: 'power',
          message: 'Power value 0 must be greater than 0 %.',
        },
        {
          code: 'invalid_axis_values',
          field: 'power',
          message: 'Power value 120 must be at most 100 %.',
        },
      ],
    });
    const pass = axisValues({ kind: 'pass', values: [0, 1.5] });
    expect(pass.ok).toBe(false);
  });

  it('rejects non-finite values and too many values', () => {
    expect(axisValues({ kind: 'speed', values: [Number.NaN] }).ok).toBe(false);
    const tooMany = axisValues({
      kind: 'speed',
      start: 1,
      end: 500,
      steps: MAX_AXIS_VALUES + 1,
    });
    expect(tooMany.ok).toBe(false);
  });
});
