import { describe, expect, it } from 'vitest';

import {
  allowedAxes,
  planGrid,
  type GridConfig,
  errorMessages,
} from '../src/index.js';

const config: GridConfig = {
  processType: 'vectorEngrave',
  gridWidthMm: 100,
  gridHeightMm: 100,
  spacingMm: 5,
  xAxis: { kind: 'power', start: 20, end: 100, steps: 5 },
  yAxis: { kind: 'speed', values: [100, 200, 300] },
};

const errorsOf = (input: GridConfig) => {
  const result = planGrid(input);
  if (result.ok) throw new Error('expected failure');
  return result.errors.map((error) => error.message);
};

describe('planGrid', () => {
  it('plans a valid two-axis grid with defaults', () => {
    const result = planGrid(config);
    if (!result.ok) throw new Error(errorMessages(result.errors));
    expect(result.value.config).toMatchObject({
      shape: 'square',
      outputMode: 'single',
    });
    expect(result.value.layout.cells).toHaveLength(15);
    expect(result.value.groups).toEqual([{ zValue: undefined }]);
  });

  it('creates one group per third-axis value', () => {
    const result = planGrid({
      ...config,
      zAxis: { kind: 'pass', values: [1, 2, 3] },
    });
    if (!result.ok) throw new Error(errorMessages(result.errors));
    expect(result.value.groups.map((group) => group.zValue)).toEqual([1, 2, 3]);
  });

  it('allows frequency for a fiber laser and rejects it for a diode', () => {
    const withFrequency = {
      ...config,
      zAxis: { kind: 'frequency' as const, values: [30, 60] },
    };
    expect(
      planGrid({ ...withFrequency, machine: 'X1', laser: 'Fiber 30W' }).ok
    ).toBe(true);
    const errors = errorsOf({
      ...withFrequency,
      machine: 'X1',
      laser: '20W Diode',
    });
    expect(errors.join(' ')).toContain('"frequency" is not available');
  });

  it('allows frequency when no laser is chosen', () => {
    const result = planGrid({
      ...config,
      zAxis: { kind: 'frequency', values: [30] },
    });
    expect(result.ok).toBe(true);
  });

  it('restricts lines per cm to vector engrave and bitmap axes to bitmap engrave', () => {
    expect(allowedAxes('vectorEngrave')).toContain('linesPerCm');
    expect(allowedAxes('cut')).not.toContain('linesPerCm');
    expect(allowedAxes('vectorEngrave')).not.toContain('dpi');
    expect(allowedAxes('bitmapEngrave')).toEqual(
      expect.arrayContaining(['dpi', 'dotDuration'])
    );
    const errors = errorsOf({
      ...config,
      processType: 'cut',
      xAxis: { kind: 'linesPerCm', values: [100] },
    });
    expect(errors[0]).toContain('not available for cut');
  });

  it('rejects a repeated axis kind', () => {
    const errors = errorsOf({
      ...config,
      yAxis: { kind: 'power', values: [10] },
    });
    expect(errors.join(' ')).toContain('repeats "power"');
  });

  it('rejects shape on bitmap engrave', () => {
    const errors = errorsOf({
      ...config,
      processType: 'bitmapEngrave',
      shape: 'circle',
      xAxis: { kind: 'dpi', values: [254, 508] },
    });
    expect(errors.join(' ')).toContain(
      'Shape applies to vector engrave, score and cut only'
    );
  });

  it('validates machine, laser, material and enums', () => {
    expect(errorsOf({ ...config, machine: 'Nope' })[0]).toContain(
      'Machine "Nope" is not supported'
    );
    expect(errorsOf({ ...config, laser: 'Blue Light' })[0]).toContain(
      'Laser needs a machine'
    );
    expect(errorsOf({ ...config, machine: 'P2S', laser: 'x' })[0]).toContain(
      'no selectable lasers'
    );
    expect(errorsOf({ ...config, machine: 'F2', laser: 'IR' })[0]).toContain(
      'Blue Light, Infrared Light'
    );
    expect(errorsOf({ ...config, material: 'Unobtainium' })[0]).toContain(
      'Material "Unobtainium"'
    );
    expect(errorsOf({ ...config, shape: 'hexagon' as never })[0]).toContain(
      'Shape "hexagon"'
    );
    expect(errorsOf({ ...config, outputMode: 'x' as never })[0]).toContain(
      'Output mode'
    );
    expect(errorsOf({ ...config, processType: 'weld' as never })[0]).toContain(
      'Process type'
    );
  });

  it('accepts a known material', () => {
    expect(
      planGrid({ ...config, material: '1/8"(3mm) Birch Plywood' }).ok
    ).toBe(true);
  });

  it('collects several errors at once and prefixes axis errors', () => {
    const errors = errorsOf({
      ...config,
      machine: 'Nope',
      xAxis: { kind: 'power', values: [0] },
    });
    expect(errors.length).toBeGreaterThanOrEqual(2);
    expect(errors.some((message) => message.startsWith('x axis:'))).toBe(true);
  });

  it('reports layout overflow', () => {
    const errors = errorsOf({ ...config, gridWidthMm: 10 });
    expect(errors[0]).toContain('columns');
  });
});

describe('typed errors', () => {
  const codesOf = (input: GridConfig) => {
    const result = planGrid(input);
    if (result.ok) throw new Error('expected failure');
    return result.errors.map((error) => [error.code, error.field]);
  };

  it('reports a code and the related field', () => {
    expect(codesOf({ ...config, machine: 'Nope' })).toEqual([
      ['invalid_machine', 'machine'],
    ]);
    expect(codesOf({ ...config, laser: 'Blue Light' })).toEqual([
      ['laser_needs_machine', 'laser'],
    ]);
    expect(codesOf({ ...config, material: 'Unobtainium' })).toEqual([
      ['invalid_material', 'material'],
    ]);
    expect(codesOf({ ...config, shape: 'hexagon' as never })).toEqual([
      ['invalid_shape', 'shape'],
    ]);
    expect(codesOf({ ...config, gridWidthMm: 10 })).toEqual([
      ['layout_overflow', 'gridWidthMm'],
    ]);
  });

  it('keeps the axis name in nested value errors', () => {
    expect(
      codesOf({ ...config, xAxis: { kind: 'power', values: [0] } })
    ).toEqual([['invalid_axis_values', 'xAxis']]);
  });

  it('joins messages with errorMessages', () => {
    const result = planGrid({
      ...config,
      machine: 'Nope',
      shape: 'hex' as never,
    });
    if (result.ok) throw new Error('expected failure');
    expect(errorMessages(result.errors)).toContain('Shape "hex"');
    expect(errorMessages(result.errors)).toContain('Machine "Nope"');
  });
});
