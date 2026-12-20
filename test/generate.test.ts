import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import {
  generateTestGrid,
  shapePath,
  type GridConfig,
  errorMessages,
} from '../src/index.js';

const config: GridConfig = {
  processType: 'cut',
  shape: 'star',
  machine: 'X1',
  laser: 'Fiber 30W',
  material: '1/8"(3mm) Birch Plywood',
  gridWidthMm: 60,
  gridHeightMm: 40,
  spacingMm: 4,
  xAxis: { kind: 'power', values: [50, 100] },
  yAxis: { kind: 'speed', values: [5, 10, 15] },
};

interface Display {
  type: string;
  text?: string;
  x: number;
  isFill: boolean;
}

interface Profile {
  processingType: string;
  values: Record<string, unknown>;
}

function generate(input: GridConfig) {
  const result = generateTestGrid(input);
  if (!result.ok) throw new Error(errorMessages(result.errors));
  const files = unzipSync(result.value.bytes);
  const read = (path: string) => JSON.parse(strFromU8(files[path]!));
  const displayPath = Object.keys(files).find((name) =>
    name.endsWith('displays-0.json')
  )!;
  const displays: Display[] = read(displayPath).displays;
  const profiles: Profile[] = Object.values(read('profiles.json').profiles);
  return { result: result.value, files, displays, profiles, read };
}

describe('generateTestGrid', () => {
  it('writes one profile and one path per cell with the axis values', () => {
    const { displays, profiles } = generate(config);
    expect(displays.filter((display) => display.type === 'PATH')).toHaveLength(
      6
    );
    const combos = profiles.map(
      (profile) => `${profile.values.power}/${profile.values.speed}`
    );
    expect(combos.sort()).toEqual([
      '100/10',
      '100/15',
      '100/5',
      '50/10',
      '50/15',
      '50/5',
    ]);
    expect(
      profiles.every((profile) => profile.processingType === 'VECTOR_CUTTING')
    ).toBe(true);
  });

  it('adds a title and one label per axis value', () => {
    const { displays } = generate(config);
    const texts = displays
      .filter((display) => display.type === 'TEXT')
      .map((display) => display.text);
    expect(texts).toEqual(
      expect.arrayContaining([
        'X: Power (%)   Y: Speed (mm/s)',
        '50',
        '100',
        '5',
        '10',
        '15',
      ])
    );
    expect(texts).toHaveLength(6);
  });

  it('places cells on the computed layout inside the label margins', () => {
    const { displays, result } = generate(config);
    const paths = displays.filter((display) => display.type === 'PATH');
    const xs = paths.map((display) => display.x as number);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(22);
    expect(result.plan.layout.cells).toHaveLength(6);
  });

  it('selects the X1 laser module and material, and draws cuts unfilled', () => {
    const { profiles, displays, files } = generate(config);
    expect(profiles.every((profile) => profile.values.laser === '30@red')).toBe(
      true
    );
    expect(
      displays.filter((d) => d.type === 'PATH').every((d) => d.isFill === false)
    ).toBe(true);
    const device = JSON.parse(strFromU8(files['devices/device-X1.json']!));
    expect(JSON.stringify(device)).toContain('"material":1137');
  });

  it('fills shapes for vector engrave', () => {
    const { displays, profiles } = generate({
      ...config,
      processType: 'vectorEngrave',
      shape: 'square',
    });
    expect(
      displays.filter((d) => d.type === 'PATH').every((d) => d.isFill === true)
    ).toBe(true);
    expect(profiles[0]!.processingType).toBe('FILL_VECTOR_ENGRAVING');
  });

  it('produces valid output for every shape', () => {
    for (const shape of ['square', 'circle', 'star', 'x'] as const) {
      expect(generate({ ...config, shape }).displays.length).toBeGreaterThan(6);
    }
  });

  it('has no warnings for fully verified settings', () => {
    expect(
      generate({ ...config, labelSettings: { power: 10, speed: 100 } }).result
        .warnings
    ).toEqual([]);
  });

  it('does not warn about keys confirmed in xTool Studio', () => {
    const { result } = generate({
      ...config,
      machine: 'F2 Ultra UV',
      laser: 'UV',
      processType: 'score',
      xAxis: { kind: 'pass', values: [1, 2] },
      yAxis: { kind: 'frequency', values: [30, 60] },
      zAxis: { kind: 'power', values: [20, 40] },
    });
    expect(result.warnings.join('\n')).not.toContain('unverified');
  });

  it('warns about unverified keys, unset settings and unmapped lasers', () => {
    const { result } = generate({
      ...config,
      machine: 'F2 Ultra',
      laser: 'MOPA IR',
      processType: 'vectorEngrave',
      xAxis: { kind: 'linesPerCm', values: [100, 200] },
      yAxis: { kind: 'frequency', values: [30, 60] },
    });
    const text = result.warnings.join('\n');
    expect(text).toContain('Lines per cm ("density") is unverified');
    expect(text).not.toContain('Frequency ("frequency") is unverified');
    expect(text).toContain('power and speed not on an axis');
    expect(text).toContain('MOPA IR laser on F2 Ultra is not written');
  });

  it('warns when no machine is chosen', () => {
    const noMachine: GridConfig = {
      ...config,
      machine: undefined,
      laser: undefined,
    };
    expect(generate(noMachine).result.warnings.join(' ')).toContain(
      'targets the P2S'
    );
  });

  it('warns for X1 lasers the file cannot select', () => {
    const { result } = generate({
      ...config,
      laser: '20W Diode',
      zAxis: undefined,
    });
    expect(result.warnings.join(' ')).toContain(
      'cannot be selected by the file'
    );
  });

  it('returns validation errors instead of throwing', () => {
    const result = generateTestGrid({ ...config, machine: 'Nope' });
    expect(result.ok).toBe(false);
  });
});

describe('shapePath', () => {
  it('returns a closed path using only M, L, C and Z', () => {
    for (const shape of ['square', 'circle', 'star', 'x'] as const) {
      const path = shapePath(shape, 10);
      expect(path.endsWith('Z')).toBe(true);
      expect(path.replace(/[0-9.\- ]/g, '')).toMatch(/^M[LC]*Z$/);
    }
  });

  it('keeps every coordinate inside the box', () => {
    for (const shape of ['square', 'circle', 'star', 'x'] as const) {
      const numbers = shapePath(shape, 10)
        .match(/-?\d+(\.\d+)?/g)!
        .map(Number);
      expect(Math.min(...numbers)).toBeGreaterThanOrEqual(-0.001);
      expect(Math.max(...numbers)).toBeLessThanOrEqual(10.001);
    }
  });
});
