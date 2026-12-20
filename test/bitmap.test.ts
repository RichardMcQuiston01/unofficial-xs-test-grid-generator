import { strFromU8, unzipSync, unzlibSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import {
  createDefaultTestImage,
  generateTestGrid,
  MAX_IMAGE_BYTES,
  planGrid,
  readPngSize,
  type GridConfig,
  errorMessages,
} from '../src/index.js';

const bitmapConfig: GridConfig = {
  processType: 'bitmapEngrave',
  machine: 'F2 Ultra UV',
  laser: 'UV',
  gridWidthMm: 80,
  gridHeightMm: 60,
  spacingMm: 4,
  xAxis: { kind: 'power', values: [20, 40, 60] },
  yAxis: { kind: 'dpi', values: [254, 508] },
};

interface Display {
  type: string;
  width: number;
  height: number;
  x: number;
  y: number;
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
  const profiles: Array<{
    processingType: string;
    values: Record<string, unknown>;
  }> = Object.values(read('profiles.json').profiles);
  return { result: result.value, displays, profiles };
}

describe('default test image', () => {
  it('is a valid 128x128 grayscale PNG that decodes', () => {
    const png = createDefaultTestImage();
    expect(readPngSize(png)).toEqual({
      ok: true,
      value: { widthPx: 128, heightPx: 128 },
    });
    expect(png.length).toBeLessThan(20 * 1024);
    // IDAT inflates to (128 + 1 filter byte) * 128 rows.
    const view = new DataView(png.buffer, png.byteOffset);
    const idatLength = view.getUint32(33);
    expect(String.fromCharCode(...png.subarray(37, 41))).toBe('IDAT');
    const raw = unzlibSync(png.subarray(41, 41 + idatLength));
    expect(raw.length).toBe(129 * 128);
  });

  it('is deterministic', () => {
    expect(createDefaultTestImage()).toEqual(createDefaultTestImage());
  });
});

describe('readPngSize', () => {
  it('rejects non-PNG data, truncated files and oversized files', () => {
    expect(readPngSize(new Uint8Array([1, 2, 3])).ok).toBe(false);
    const jpegLike = new Uint8Array(40).fill(0xff);
    expect(readPngSize(jpegLike).ok).toBe(false);
    expect(readPngSize(new Uint8Array(MAX_IMAGE_BYTES + 1)).ok).toBe(false);
  });
});

describe('bitmap engrave grids', () => {
  it('writes one bitmap per cell with power and dpi profiles', () => {
    const { displays, profiles, result } = generate(bitmapConfig);
    expect(
      displays.filter((display) => display.type === 'BITMAP')
    ).toHaveLength(6);
    expect(profiles).toHaveLength(6);
    const combos = profiles.map(
      (profile) => `${profile.values.power}/${profile.values.dpi}`
    );
    expect(combos.sort()).toEqual([
      '20/254',
      '20/508',
      '40/254',
      '40/508',
      '60/254',
      '60/508',
    ]);
    expect(
      profiles.every((profile) => profile.processingType === 'BITMAP_ENGRAVING')
    ).toBe(true);
    expect(result.warnings.join(' ')).toContain(
      'DPI axis sets a processing value only'
    );
    expect(result.warnings.join(' ')).not.toContain('unverified');
  });

  it('keeps the image aspect ratio and fits inside each cell', () => {
    const { displays, result } = generate(bitmapConfig);
    const { cellWidthMm, cellHeightMm } = result.plan.layout;
    for (const bitmap of displays.filter((d) => d.type === 'BITMAP')) {
      expect(bitmap.width).toBeLessThanOrEqual(cellWidthMm);
      expect(bitmap.height).toBeLessThanOrEqual(cellHeightMm);
      expect(bitmap.width / bitmap.height).toBeCloseTo(1);
    }
  });

  it('uses a supplied PNG and its proportions', () => {
    // 2:1 image built from the default one's header is not decodable, so craft
    // a minimal valid-looking header; only IHDR is read.
    const png = new Uint8Array(33);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    png.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
    new DataView(png.buffer).setUint32(16, 200);
    new DataView(png.buffer).setUint32(20, 100);
    const { displays } = generate({ ...bitmapConfig, image: png });
    const bitmap = displays.find((display) => display.type === 'BITMAP')!;
    expect(bitmap.width / bitmap.height).toBeCloseTo(2);
  });

  it('rejects an image for non-bitmap processes and invalid images', () => {
    const image = createDefaultTestImage();
    const vector = planGrid({
      processType: 'cut',
      gridWidthMm: 50,
      gridHeightMm: 50,
      spacingMm: 2,
      xAxis: { kind: 'power', values: [50] },
      yAxis: { kind: 'speed', values: [5] },
      image,
    });
    expect(vector.ok === false && vector.errors[0]?.message).toContain(
      'bitmap engrave only'
    );
    const bad = generateTestGrid({
      ...bitmapConfig,
      image: new Uint8Array([1, 2, 3]),
    });
    expect(bad.ok === false && bad.errors[0]?.message).toContain('not a PNG');
  });

  it('accepts dot duration and frequency axes on a UV laser', () => {
    const result = generateTestGrid({
      ...bitmapConfig,
      xAxis: { kind: 'dotDuration', values: [10, 20] },
      yAxis: { kind: 'frequency', values: [40, 80] },
    });
    expect(result.ok).toBe(true);
  });

  it('rejects vector-only axes and shape for bitmap', () => {
    const lines = planGrid({
      ...bitmapConfig,
      xAxis: { kind: 'linesPerCm', values: [100] },
    });
    expect(lines.ok).toBe(false);
    const shaped = planGrid({ ...bitmapConfig, shape: 'circle' });
    expect(shaped.ok).toBe(false);
  });
});

describe('bitmap resources and settings', () => {
  it('stores one PNG file under resources/ and no data URLs', async () => {
    const result = generateTestGrid(bitmapConfig);
    if (!result.ok) throw new Error(errorMessages(result.errors));
    const files = unzipSync(result.value.bytes);
    const pngPaths = Object.keys(files).filter(
      (name) => name.startsWith('resources/') && name.endsWith('.png')
    );
    const imagePaths = pngPaths.filter(
      (name) => !name.includes('project-cover')
    );
    expect(imagePaths).toHaveLength(1);
    const displays = JSON.parse(
      strFromU8(
        files[Object.keys(files).find((n) => n.endsWith('displays-0.json'))!]!
      )
    ).displays.filter((d: { type: string }) => d.type === 'BITMAP');
    expect(displays).toHaveLength(6);
    for (const display of displays) {
      expect(display.resourcePath).toBe(imagePaths[0]);
      expect(display.url).toBeUndefined();
      expect(display.currentUrl).toBe('');
    }
    expect(files[`${imagePaths[0]}.meta.json`]).toBeDefined();
    // The file name is the SHA-256 of the PNG bytes.
    const { sha256Hex } = await import('../src/resources.js');
    expect(imagePaths[0]).toBe(
      `resources/${sha256Hex(files[imagePaths[0]!]!)}.png`
    );
  });

  it('computes SHA-256 correctly', async () => {
    const { sha256Hex } = await import('../src/resources.js');
    expect(sha256Hex(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(sha256Hex(new Uint8Array(0))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
  });

  it('writes a power range in grayscale mode and a single power in Jarvis', () => {
    const grayscale = generate(bitmapConfig).profiles[0]!.values;
    expect(grayscale.bitmapMode).toBe('grayscale');
    expect(grayscale.powerMinMaxRange).toEqual([1, grayscale.power]);
    const jarvis = generate({ ...bitmapConfig, bitmapMode: 'jarvis' })
      .profiles[0]!.values;
    expect(jarvis.bitmapMode).toBe('Jarvis');
    expect(jarvis.powerMinMaxRange).toBeUndefined();
  });
});
