export type AxisKind =
  | 'power'
  | 'speed'
  | 'pass'
  | 'frequency'
  | 'linesPerCm'
  | 'dotDuration'
  | 'dpi';

export type ProcessType = 'vectorEngrave' | 'score' | 'cut' | 'bitmapEngrave';

export type Shape = 'square' | 'circle' | 'star' | 'x';

/**
 * How test grids map to canvases:
 * - `single`: every grid on one canvas.
 * - `perGroup`: one canvas per third-axis value.
 * - `perGrid`: one canvas per grid (same as `perGroup` without a third axis,
 *   except each grid gets its own canvas).
 */
export type OutputMode = 'single' | 'perGroup' | 'perGrid';

/** Evenly spaced values from `start` to `end` inclusive. */
export interface RangeAxisSpec {
  readonly kind: AxisKind;
  readonly start: number;
  readonly end: number;
  readonly steps: number;
}

/** Explicit values, in the order they appear on the grid. */
export interface ListAxisSpec {
  readonly kind: AxisKind;
  readonly values: readonly number[];
}

export type AxisSpec = RangeAxisSpec | ListAxisSpec;

/**
 * User input. Grid size is the area covered by the cells; axis labels are
 * placed outside it. Lengths are in millimetres.
 */
export interface GridConfig {
  /** Machine name, e.g. `F2 Ultra`. Leave out for a machine-agnostic grid. */
  readonly machine?: string;
  /** Laser id from the machine's list. Requires `machine`. */
  readonly laser?: string;
  /** Material name known to the xcs-writer. */
  readonly material?: string;
  readonly processType: ProcessType;
  /** Used by vector engrave, score and cut. Defaults to `square`. */
  readonly shape?: Shape;
  readonly gridWidthMm: number;
  readonly gridHeightMm: number;
  readonly spacingMm: number;
  /** Varies across columns. */
  readonly xAxis: AxisSpec;
  /** Varies down rows. */
  readonly yAxis: AxisSpec;
  /** Optional: one grid is generated per value. */
  readonly zAxis?: AxisSpec;
  /** Defaults to `single`. */
  readonly outputMode?: OutputMode;
  /**
   * PNG file bytes for bitmap engrave. Leave out to use the built-in test
   * image. The file stores one copy of the image.
   */
  readonly image?: Uint8Array;
  /**
   * Bitmap engrave mode. `grayscale` (default) uses a power range, `jarvis`
   * a single power value.
   */
  readonly bitmapMode?: 'grayscale' | 'jarvis';
  /**
   * Engrave settings for the text labels. Leave out and the labels have no
   * settings, so xTool Studio does not engrave them.
   */
  readonly labelSettings?: LabelSettings;
  /**
   * Constant values for settings that are not on an axis, for example
   * `{ power: 20, speed: 100 }`. Every cell gets them. A setting cannot be on
   * an axis and fixed at once.
   */
  readonly fixed?: Partial<Record<AxisKind, number>>;
}

/** Settings that make the text labels an Engrave or Score element in xTool Studio. */
export interface LabelSettings {
  /** How the labels are processed. Defaults to `vectorEngrave`. */
  readonly processType?: 'vectorEngrave' | 'score';
  /** Percent, above 0 and up to 100. */
  readonly power: number;
  /** mm/s, above 0. */
  readonly speed: number;
  /** Whole number, 1 or more. Defaults to 1. */
  readonly pass?: number;
}

export interface GridConfigNormalized extends GridConfig {
  readonly shape: Shape;
  readonly outputMode: OutputMode;
}

export interface Cell {
  readonly row: number;
  readonly column: number;
  /** Top-left corner relative to the grid origin. */
  readonly xMm: number;
  readonly yMm: number;
  readonly xValue: number;
  readonly yValue: number;
}

export interface GridLayout {
  readonly columns: number;
  readonly rows: number;
  readonly cellWidthMm: number;
  readonly cellHeightMm: number;
  readonly cells: readonly Cell[];
}

export interface GridGroup {
  /** Third-axis value, or undefined when there is no third axis. */
  readonly zValue: number | undefined;
}

export interface GridPlan {
  readonly config: GridConfigNormalized;
  readonly xValues: readonly number[];
  readonly yValues: readonly number[];
  /** One entry per grid; a single entry without a third axis. */
  readonly groups: readonly GridGroup[];
  readonly layout: GridLayout;
  /** Non-fatal things to check before running the job. */
  readonly warnings: readonly string[];
}
