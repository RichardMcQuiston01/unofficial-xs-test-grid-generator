import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const SHA256_K = Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotateRight = (value: number, bits: number) =>
  (value >>> bits) | (value << (32 - bits));

/** SHA-256 as lowercase hex. Synchronous so the library stays browser-safe. */
export function sha256Hex(data: Uint8Array): string {
  const state = Uint32Array.from([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const paddedLength = (((data.length + 8) >> 6) + 1) << 6;
  const padded = new Uint8Array(paddedLength);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor((data.length * 8) / 2 ** 32));
  view.setUint32(paddedLength - 4, (data.length * 8) >>> 0);
  const w = new Uint32Array(64);
  const word = (array: Uint32Array, index: number) => array[index] ?? 0;
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const w15 = word(w, i - 15);
      const w2 = word(w, i - 2);
      const s0 = rotateRight(w15, 7) ^ rotateRight(w15, 18) ^ (w15 >>> 3);
      const s1 = rotateRight(w2, 17) ^ rotateRight(w2, 19) ^ (w2 >>> 10);
      w[i] = (word(w, i - 16) + s0 + word(w, i - 7) + s1) | 0;
    }
    let [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0]: number[] =
      Array.from(state);
    for (let i = 0; i < 64; i++) {
      const s1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choose = (e & f) ^ (~e & g);
      const t1 = (h + s1 + choose + word(SHA256_K, i) + word(w, i)) | 0;
      const s0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + majority) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    const next = [a, b, c, d, e, f, g, h];
    for (let i = 0; i < 8; i++) {
      state[i] = (word(state, i) + (next[i] ?? 0)) | 0;
    }
  }
  return Array.from(state, (word) =>
    (word >>> 0).toString(16).padStart(8, '0')
  ).join('');
}

const DATA_URL_PREFIX = 'data:image/png;base64,';

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

interface BitmapDisplayFile {
  displays?: Array<Record<string, unknown>>;
}

/**
 * xTool Studio keeps each image as a file under `resources/` and points to it
 * with `resourcePath`; it does not draw images stored as data URLs. The
 * xcs-writer writes data URLs, so this rewrites an `.xs` archive to the
 * Studio layout. Identical images share one file.
 */
export function moveBitmapsToResources(xsBytes: Uint8Array): Uint8Array {
  const files = unzipSync(xsBytes);
  const resources = new Map<string, Uint8Array<ArrayBuffer>>();
  let changed = false;

  for (const [name, content] of Object.entries(files)) {
    if (!/^canvases\/[^/]+\/displays-\d+\.json$/.test(name)) continue;
    const file = JSON.parse(strFromU8(content)) as BitmapDisplayFile;
    let fileChanged = false;
    for (const display of file.displays ?? []) {
      const url = display.url;
      if (
        display.type !== 'BITMAP' ||
        typeof url !== 'string' ||
        !url.startsWith(DATA_URL_PREFIX)
      ) {
        continue;
      }
      const png = base64ToBytes(url.slice(DATA_URL_PREFIX.length));
      const hash = sha256Hex(png);
      const resourcePath = `resources/${hash}.png`;
      resources.set(resourcePath, png);
      delete display.url;
      display.currentUrl = '';
      display.format = 'png';
      display.resourcePath = resourcePath;
      display.metaInfo = { bitDepth: 8 };
      display.customData = {
        ...(display.customData as Record<string, unknown> | undefined),
        from: { xtool_trace_id: `sha256:${hash}` },
      };
      fileChanged = true;
    }
    if (fileChanged) {
      files[name] = strToU8(JSON.stringify(file));
      changed = true;
    }
  }
  if (!changed) return xsBytes;

  for (const [resourcePath, png] of resources) {
    files[resourcePath] = png;
    files[`${resourcePath}.meta.json`] = strToU8(
      JSON.stringify({
        ref: resourcePath,
        metadata: {
          kind: 'image',
          source: {
            type: 'workspace',
            value: resourcePath.slice('resources/'.length),
          },
        },
      })
    );
  }
  return new Uint8Array(zipSync(files));
}
