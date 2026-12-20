import { fontSizePoints } from '@richardmcquiston01/unofficial-xcs-writer';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { generateTestGrid, type GridConfig } from '../src/index.js';

const config: GridConfig = {
  processType: 'score',
  shape: 'circle',
  machine: 'F2 Ultra UV',
  laser: 'UV',
  gridWidthMm: 80,
  gridHeightMm: 60,
  spacingMm: 4,
  xAxis: { kind: 'pass', values: [1, 2, 3] },
  yAxis: { kind: 'frequency', values: [30, 60] },
  zAxis: { kind: 'power', values: [20, 40] },
};

interface Display {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  style?: { fontSize: number };
}

function canvases(input: GridConfig) {
  const result = generateTestGrid(input);
  if (!result.ok) throw new Error('unexpected failure');
  const files = unzipSync(result.value.bytes);
  const lists = Object.keys(files)
    .filter((name) => name.endsWith('displays-0.json'))
    .map((name): Display[] => JSON.parse(strFromU8(files[name]!)).displays);
  return { lists, warnings: result.value.warnings };
}

describe('placement', () => {
  it('keeps every object, text included, off the canvas edge', () => {
    for (const outputMode of ['single', 'perGroup'] as const) {
      const { lists } = canvases({ ...config, outputMode });
      for (const display of lists.flat()) {
        expect(display.x).toBeGreaterThanOrEqual(4.99);
        expect(display.y).toBeGreaterThanOrEqual(4.99);
      }
    }
  });

  it('writes text sizes in points, as the xcs-writer expects', () => {
    const { lists } = canvases(config);
    const sizes = new Set(
      lists
        .flat()
        .filter((display) => display.type === 'TEXT')
        .map((display) => display.style!.fontSize)
    );
    expect(sizes).toEqual(new Set([fontSizePoints(3.5), fontSizePoints(3)]));
  });
});

describe('laser warnings', () => {
  it('does not ask to choose a laser on a machine that has only one', () => {
    const { warnings } = canvases(config);
    expect(warnings.join(' ')).not.toContain('is not written to the file');
  });

  it('still warns when the machine has several lasers', () => {
    const { warnings } = canvases({
      ...config,
      machine: 'F2 Ultra',
      laser: 'MOPA IR',
    });
    expect(warnings.join(' ')).toContain(
      'The MOPA IR laser on F2 Ultra is not written to the file'
    );
  });
});

describe('out-of-range value warnings', () => {
  it('warns when frequency is outside the F2 Ultra UV range', () => {
    const result = generateTestGrid({
      machine: 'F2 Ultra UV',
      laser: 'UV',
      processType: 'score',
      shape: 'circle',
      gridWidthMm: 60,
      gridHeightMm: 40,
      spacingMm: 4,
      xAxis: { kind: 'pass', values: [1, 2] },
      yAxis: { kind: 'frequency', values: [30, 60, 200] },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join('\n')).toContain(
      'Frequency values 30, 200 kHz are outside 40-150 kHz'
    );
  });
});

describe('dot duration range warning', () => {
  it('warns when dot duration is outside 150-3000 us on the F2 Ultra UV', () => {
    const result = generateTestGrid({
      machine: 'F2 Ultra UV',
      laser: 'UV',
      processType: 'bitmapEngrave',
      gridWidthMm: 60,
      gridHeightMm: 40,
      spacingMm: 4,
      xAxis: { kind: 'power', values: [20, 40] },
      yAxis: { kind: 'dotDuration', values: [10, 150, 4000] },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join('\n')).toContain(
      'Dot duration values 10, 4000 us are outside 150-3000 us'
    );
  });
});

describe('dpi range warning', () => {
  it('warns when DPI is outside 1-2000 on the F2 Ultra UV', () => {
    const result = generateTestGrid({
      machine: 'F2 Ultra UV',
      laser: 'UV',
      processType: 'bitmapEngrave',
      gridWidthMm: 60,
      gridHeightMm: 40,
      spacingMm: 4,
      xAxis: { kind: 'power', values: [20, 40] },
      yAxis: { kind: 'dpi', values: [254, 2500] },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join('\n')).toContain(
      'DPI values 2500 dpi are outside 1-2000 dpi'
    );
  });
});

describe('pass range warning', () => {
  it('warns when pass is above 1000 on the F2 Ultra UV', () => {
    const result = generateTestGrid({
      machine: 'F2 Ultra UV',
      laser: 'UV',
      processType: 'cut',
      shape: 'square',
      gridWidthMm: 60,
      gridHeightMm: 40,
      spacingMm: 4,
      xAxis: { kind: 'pass', values: [1, 1500] },
      yAxis: { kind: 'power', values: [20, 40] },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join('\n')).toContain(
      'Pass values 1500 are outside 1-1000'
    );
  });
});

describe('machine range warning', () => {
  it('warns when speed is above 600 on the P2S, with no laser chosen', () => {
    const result = generateTestGrid({
      machine: 'P2S',
      processType: 'cut',
      shape: 'square',
      gridWidthMm: 60,
      gridHeightMm: 40,
      spacingMm: 4,
      xAxis: { kind: 'power', values: [20, 40] },
      yAxis: { kind: 'speed', values: [100, 700] },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join('\n')).toContain(
      'Speed values 700 mm/s are outside 1-600 mm/s, which xTool Studio allows for the P2S'
    );
  });
});

describe('P2S bitmap axes', () => {
  const base = {
    machine: 'P2S',
    processType: 'bitmapEngrave',
    gridWidthMm: 60,
    gridHeightMm: 40,
    spacingMm: 4,
  } as const;

  it('rejects dot duration and DPI axes', () => {
    const result = generateTestGrid({
      ...base,
      xAxis: { kind: 'power', values: [20, 40] },
      yAxis: { kind: 'dpi', values: [254, 508] },
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]?.code).toBe('axis_not_allowed');
  });

  it('accepts power x speed and writes only those settings', () => {
    const result = generateTestGrid({
      ...base,
      xAxis: { kind: 'power', values: [20, 40] },
      yAxis: { kind: 'speed', values: [100, 200] },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join('\n')).toContain(
      'Bitmap settings for the P2S have not been checked'
    );
    const files = unzipSync(result.value.bytes);
    const profiles = JSON.parse(strFromU8(files['profiles.json']!)).profiles;
    for (const profile of Object.values<{ values: Record<string, unknown> }>(
      profiles
    )) {
      expect(profile.values.bitmapMode).toBeUndefined();
    }
  });
});
