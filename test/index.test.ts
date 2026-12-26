import {
  createXCS,
  XTOOL_MACHINES,
} from '@richardmcquiston01/unofficial-xcs-writer';
import { describe, expect, it } from 'vitest';

import { MACHINE_CAPABILITIES } from '../src/index.js';

describe('writer integration', () => {
  it('can build a .xs file with the xcs-writer dependency', () => {
    const bytes = createXCS('P2S')
      .addPath('M0 0L10 0L10 10L0 10Z', 0, 0, 10, 10)
      .toXsBytes();
    expect(bytes.byteLength).toBeGreaterThan(0);
  });

  it('only lists machines the writer supports, and all of them', () => {
    const ours = MACHINE_CAPABILITIES.map((machine) => machine.name).sort();
    expect(ours).toEqual(Object.keys(XTOOL_MACHINES).sort());
  });
});
