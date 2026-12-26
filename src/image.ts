import { zlibSync } from 'fflate';

import { fail, gridError, ok, type Result } from './result.js';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Largest user image accepted; each grid cell embeds its own copy. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface PngSize {
  readonly widthPx: number;
  readonly heightPx: number;
}

/** Reads width and height from a PNG's IHDR chunk without decoding pixels. */
export function readPngSize(bytes: Uint8Array): Result<PngSize> {
  if (bytes.length > MAX_IMAGE_BYTES) {
    return fail([
      gridError(
        'invalid_image',
        `Image is ${(bytes.length / 1024 / 1024).toFixed(1)} MB; the maximum is ${MAX_IMAGE_BYTES / 1024 / 1024} MB because every grid cell embeds a copy. Use a smaller image.`,
        'image'
      ),
    ]);
  }
  const hasSignature =
    bytes.length >= 24 &&
    PNG_SIGNATURE.every((value, index) => bytes[index] === value);
  const hasIhdr =
    hasSignature && String.fromCharCode(...bytes.subarray(12, 16)) === 'IHDR';
  if (!hasIhdr) {
    return fail([
      gridError(
        'invalid_image',
        'Image is not a PNG file. Convert it to PNG (other formats are not supported).',
        'image'
      ),
    ]);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const widthPx = view.getUint32(16);
  const heightPx = view.getUint32(20);
  if (widthPx === 0 || heightPx === 0) {
    return fail([
      gridError('invalid_image', 'Image has a zero width or height.', 'image'),
    ]);
  }
  return ok({ widthPx, heightPx });
}

/** Standard base64 for bytes; works in browsers and Node without Buffer. */
export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let start = 0; start < bytes.length; start += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(start, start + chunkSize));
  }
  return btoa(binary);
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Encodes 8-bit grayscale pixels (row-major) as a PNG. */
export function encodeGrayscalePng(
  pixels: Uint8Array,
  widthPx: number,
  heightPx: number
): Uint8Array {
  const raw = new Uint8Array((widthPx + 1) * heightPx);
  for (let row = 0; row < heightPx; row++) {
    // Filter type 0 (none), then the row.
    raw.set(
      pixels.subarray(row * widthPx, (row + 1) * widthPx),
      row * (widthPx + 1) + 1
    );
  }
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, widthPx);
  view.setUint32(4, heightPx);
  header[8] = 8; // bit depth
  header[9] = 0; // grayscale
  const parts = [
    Uint8Array.from(PNG_SIGNATURE),
    chunk('IHDR', header),
    chunk('IDAT', zlibSync(raw)),
    chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export const DEFAULT_IMAGE_SIZE_PX = 128;

/**
 * Built-in test image, generated in code (no third-party artwork): a
 * horizontal tone ramp on top and concentric rings below, which shows both
 * smooth shading and fine detail at each setting.
 */
export function createDefaultTestImage(): Uint8Array {
  const size = DEFAULT_IMAGE_SIZE_PX;
  const pixels = new Uint8Array(size * size);
  const center = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let value: number;
      if (y < size / 2) {
        value = Math.round((x / (size - 1)) * 255);
      } else {
        const radius = Math.hypot(x - center, y - (size * 3) / 4);
        value = Math.floor(radius / 3) % 2 === 0 ? 0 : 255;
      }
      pixels[y * size + x] = value;
    }
  }
  return encodeGrayscalePng(pixels, size, size);
}
