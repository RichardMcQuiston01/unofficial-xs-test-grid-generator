import type { AxisSpec } from './types.js';

/**
 * Generic axis ranges that need no machine, laser or material knowledge: they
 * only use units that mean the same everywhere (percent power, pass count).
 *
 * These are convenient starting shapes for a test grid, not recommended
 * settings. Speed, frequency, lines per cm, dot duration and DPI are left out
 * on purpose: sensible values depend on the machine, laser and material, and
 * this library has no verified data for them. Choose those yourself.
 */
export const AXIS_PRESETS = {
  /** Power from 10 % to 100 % in ten steps. */
  powerTenSteps: { kind: 'power', start: 10, end: 100, steps: 10 },
  /** Power from 20 % to 100 % in five steps. */
  powerFiveSteps: { kind: 'power', start: 20, end: 100, steps: 5 },
  /** One to five passes. */
  passOneToFive: { kind: 'pass', start: 1, end: 5, steps: 5 },
} as const satisfies Record<string, AxisSpec>;

export type AxisPresetName = keyof typeof AXIS_PRESETS;
