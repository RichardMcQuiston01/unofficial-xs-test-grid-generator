import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import {
  generateTestGrid,
  MAX_TOTAL_CELLS,
  type GridConfig,
  errorMessages,
} from '../src/index.js';

const base: GridConfig = {
  processType: 'cut',
  shape: 'square',
  machine: 'X1',
  laser: 'Fiber 30W',
  material: '1/8"(3mm) Birch Plywood',
  gridWidthMm: 60,
  gridHeightMm: 40,
  spacingMm: 4,
  xAxis: { kind: 'power', values: [50, 100] },
  yAxis: { kind: 'speed', values: [5, 10, 15] },
  zAxis: { kind: 'frequency', values: [30, 60, 90] },
};

interface Display {
  type: string;
  text?: string;
  y: number;
}

function generate(input: GridConfig) {
  const result = generateTestGrid(input);
  if (!result.ok) throw new Error(errorMessages(result.errors));
  const files = unzipSync(result.value.bytes);
  const canvases = Object.keys(files)
    .filter((name) => name.endsWith('displays-0.json'))
    .map((name) => {
      const displays: Display[] = JSON.parse(strFromU8(files[name]!)).displays;
      return displays;
    });
  const profiles: Array<{ values: Record<string, unknown> }> = Object.values(
    JSON.parse(strFromU8(files['profiles.json']!)).profiles
  );
  const device = strFromU8(files['devices/device-X1.json']!);
  return { result: result.value, canvases, profiles, device };
}

const paths = (displays: Display[]) =>
  displays.filter((display) => display.type === 'PATH');
const texts = (displays: Display[]) =>
  displays.filter((display) => display.type === 'TEXT').map((d) => d.text);

describe('third axis', () => {
  it('single mode puts one grid per z value on one canvas', () => {
    const { result, canvases, profiles } = generate(base);
    expect(result.canvasCount).toBe(1);
    expect(canvases).toHaveLength(1);
    expect(paths(canvases[0]!)).toHaveLength(18);
    expect(profiles).toHaveLength(18);
    const frequencies = new Set(profiles.map((p) => p.values.frequency));
    expect(frequencies).toEqual(new Set([30, 60, 90]));
  });

  it('labels each group with its third-axis value', () => {
    const { canvases } = generate(base);
    expect(texts(canvases[0]!)).toEqual(
      expect.arrayContaining([
        'Frequency (kHz): 30',
        'Frequency (kHz): 60',
        'Frequency (kHz): 90',
      ])
    );
  });

  it('stacks grids on one canvas without overlap', () => {
    const { canvases } = generate(base);
    const ys = paths(canvases[0]!)
      .map((display) => display.y)
      .sort((a, b) => a - b);
    // 18 cells in 3 stacked blocks; blocks are separated by more than a cell.
    const blockStarts = [ys[0]!, ys[6]!, ys[12]!];
    expect(blockStarts[1]! - blockStarts[0]!).toBeGreaterThan(40);
    expect(blockStarts[2]! - blockStarts[1]!).toBeGreaterThan(40);
  });

  it.each(['perGroup', 'perGrid'] as const)(
    '%s mode writes one canvas per z value with the material on each',
    (outputMode) => {
      const { result, canvases, device } = generate({ ...base, outputMode });
      expect(result.canvasCount).toBe(3);
      expect(canvases).toHaveLength(3);
      for (const displays of canvases) {
        expect(paths(displays)).toHaveLength(6);
      }
      expect(device.match(/"material":1137/g)).toHaveLength(3);
    }
  );

  it('puts each z label on its own canvas', () => {
    const { canvases } = generate({ ...base, outputMode: 'perGroup' });
    const labels = canvases.map((displays) =>
      texts(displays).find((text) => text?.startsWith('Frequency'))
    );
    expect(new Set(labels).size).toBe(3);
  });

  it('uses one canvas without a third axis, whatever the output mode', () => {
    for (const outputMode of ['single', 'perGroup', 'perGrid'] as const) {
      const { result, canvases } = generate({
        ...base,
        zAxis: undefined,
        outputMode,
      });
      expect(result.canvasCount).toBe(1);
      expect(canvases).toHaveLength(1);
    }
  });

  it('warns about an unverified third-axis key and counts z as set', () => {
    const { result } = generate({
      ...base,
      processType: 'vectorEngrave',
      xAxis: { kind: 'power', values: [50, 100] },
      yAxis: { kind: 'speed', values: [5, 10] },
      zAxis: { kind: 'linesPerCm', values: [100, 200] },
    });
    const text = result.warnings.join('\n');
    expect(text).toContain('Lines per cm ("density") is unverified');
    expect(text).not.toContain('not on an axis');
  });

  it('supports a third axis for bitmap engrave', () => {
    const { canvases } = generate({
      ...base,
      processType: 'bitmapEngrave',
      shape: undefined,
      machine: 'F2 Ultra UV',
      laser: 'UV',
      xAxis: { kind: 'power', values: [20, 40] },
      yAxis: { kind: 'dotDuration', values: [10, 20] },
      zAxis: { kind: 'dpi', values: [254, 508] },
      outputMode: 'perGrid',
    });
    expect(canvases).toHaveLength(2);
    for (const displays of canvases) {
      expect(displays.filter((d) => d.type === 'BITMAP')).toHaveLength(4);
    }
  });

  it('caps the total number of cells across grids', () => {
    const many = Array.from({ length: 20 }, (_, index) => index + 1);
    const result = generateTestGrid({
      ...base,
      gridWidthMm: 400,
      gridHeightMm: 400,
      spacingMm: 1,
      xAxis: { kind: 'power', values: many },
      yAxis: { kind: 'speed', values: many },
      zAxis: { kind: 'pass', values: [1, 2, 3, 4, 5, 6] },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(errorMessages(result.errors)).toContain(
        `the maximum is ${MAX_TOTAL_CELLS}`
      );
    }
  });
});
