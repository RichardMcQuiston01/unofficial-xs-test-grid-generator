import type { AxisKind, ProcessType } from './types.js';

/**
 * Maps our process types and axes to the xTool Studio `processingType` and
 * `values` keys the xcs-writer writes. See docs/writer-notes.md: only
 * `power` and `speed` are confirmed by the writer's own examples; every other
 * entry is a best guess and is reported to the caller as a warning.
 */

export interface ProcessMapping {
  readonly processingType: string;
  /** Closed filled shape (fill engrave) or outline only (score, cut). */
  readonly isFill: boolean;
  readonly verified: boolean;
}

export const PROCESS_MAPPINGS: Readonly<Record<ProcessType, ProcessMapping>> = {
  vectorEngrave: {
    processingType: 'FILL_VECTOR_ENGRAVING',
    isFill: true,
    verified: true,
  },
  score: { processingType: 'VECTOR_ENGRAVING', isFill: false, verified: false },
  cut: { processingType: 'VECTOR_CUTTING', isFill: false, verified: true },
  bitmapEngrave: {
    processingType: 'BITMAP_ENGRAVING',
    isFill: true,
    verified: false,
  },
};

export interface ValueKey {
  readonly key: string;
  readonly verified: boolean;
}

export const VALUE_KEYS: Readonly<Record<AxisKind, ValueKey>> = {
  power: { key: 'power', verified: true },
  speed: { key: 'speed', verified: true },
  pass: { key: 'repeat', verified: false },
  frequency: { key: 'frequency', verified: false },
  linesPerCm: { key: 'density', verified: false },
  dotDuration: { key: 'dotDuration', verified: false },
  dpi: { key: 'dpi', verified: false },
};

/** X1 laser modules the xcs-writer can select, keyed by our laser id. */
export const X1_LASER_MODULES: ReadonlySet<string> = new Set([
  'Fiber 30W',
  'MOPA 60W',
  'UV 5W',
]);
