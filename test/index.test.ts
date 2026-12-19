import { createXCS } from '@richardmcquiston01/unofficial-xcs-writer';
import { describe, expect, it } from 'vitest';

import { packageName } from '../src/index.js';

describe('package', () => {
  it('exposes its name', () => {
    expect(packageName).toContain('test-grid-generator');
  });

  it('can reach the xcs-writer dependency', () => {
    const bytes = createXCS('P2S')
      .addPath('M0 0L10 0L10 10L0 10Z', 0, 0, 10, 10)
      .toXsBytes();
    expect(bytes.byteLength).toBeGreaterThan(0);
  });
});
