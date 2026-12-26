import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { generateTestGrid, type GridConfig } from '../src/index.js';

const base: GridConfig = {
  machine: 'F2 Ultra UV',
  laser: 'UV',
  processType: 'score',
  shape: 'circle',
  gridWidthMm: 60,
  gridHeightMm: 40,
  spacingMm: 4,
  xAxis: { kind: 'pass', values: [1, 2] },
  yAxis: { kind: 'frequency', values: [40, 60] },
};

function profilesOf(bytes: Uint8Array) {
  const files = unzipSync(bytes);
  return Object.values<{ values: Record<string, unknown> }>(
    JSON.parse(strFromU8(files['profiles.json']!)).profiles
  );
}

describe('fixed settings', () => {
  it('writes the fixed values into every profile and drops the warning', () => {
    const result = generateTestGrid({
      ...base,
      fixed: { power: 20, speed: 100 },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const profiles = profilesOf(result.value.bytes);
    expect(profiles).toHaveLength(4);
    for (const { values } of profiles) {
      expect(values.power).toBe(20);
      expect(values.speed).toBe(100);
    }
    expect(result.value.warnings.join('\n')).not.toContain('not on an axis');
  });

  it('lets a fixed value be overridden by nothing and warns when out of range', () => {
    const result = generateTestGrid({
      ...base,
      fixed: { power: 20, speed: 1 },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join('\n')).toContain(
      'Speed values 1 mm/s are outside 2-15000 mm/s'
    );
  });

  it('rejects a setting that is on an axis', () => {
    const result = generateTestGrid({ ...base, fixed: { pass: 3 } });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]?.code).toBe('invalid_fixed_settings');
    expect(result.errors[0]?.message).toContain('on an axis');
  });

  it('rejects invalid values, unknown settings and unsupported settings', () => {
    const result = generateTestGrid({
      ...base,
      fixed: { power: 150, speed: 0, dpi: 300 },
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const text = result.errors.map((error) => error.message).join('\n');
    expect(
      result.errors.every((e) => e.code === 'invalid_fixed_settings')
    ).toBe(true);
    expect(text).toContain('at most 100');
    expect(text).toContain('greater than 0');
    expect(text).toContain('"dpi" cannot be set for score');
    const unknown = generateTestGrid({
      ...base,
      fixed: { color: 1 } as unknown as GridConfig['fixed'],
    });
    expect(unknown.ok).toBe(false);
  });

  it('fixes the power of a grayscale bitmap and keeps the power range', () => {
    const result = generateTestGrid({
      machine: 'F2 Ultra UV',
      laser: 'UV',
      processType: 'bitmapEngrave',
      gridWidthMm: 60,
      gridHeightMm: 40,
      spacingMm: 4,
      xAxis: { kind: 'dpi', values: [254, 508] },
      yAxis: { kind: 'dotDuration', values: [150, 300] },
      fixed: { power: 30, speed: 80 },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const { values } of profilesOf(result.value.bytes)) {
      expect(values.power).toBe(30);
      expect(values.powerMinMaxRange).toEqual([1, 30]);
    }
  });
});
