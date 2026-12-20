import type { AxisKind, ProcessType } from './types.js';

/**
 * Single source of truth for which machine, laser, process and axis
 * combinations are allowed. `verified: false` means the entry comes from the
 * README/spec, not a real xTool Studio export (see docs/writer-notes.md).
 */

export type LaserKind =
  'co2' | 'diode' | 'blue' | 'ir' | 'fiber' | 'uv' | 'mopa';

export type AxisRanges = Partial<
  Record<AxisKind, { readonly min: number; readonly max: number }>
>;

export interface LaserCapability {
  readonly id: string;
  readonly label: string;
  readonly kind: LaserKind;
  readonly verified: boolean;
  /** Value ranges xTool Studio accepts for this laser, where known. */
  readonly axisRanges?: AxisRanges;
  /** Ranges that apply to one process only; these override `axisRanges`. */
  readonly processRanges?: Partial<Record<ProcessType, AxisRanges>>;
}

export interface MachineCapability {
  readonly name: string;
  /** Empty when the library cannot choose a laser for this machine. */
  readonly lasers: readonly LaserCapability[];
  /** Value ranges xTool Studio accepts on this machine, where known. */
  readonly axisRanges?: AxisRanges;
  /** Settings xTool Studio has no control for on this machine, by process. */
  readonly unsupportedAxes?: Partial<Record<ProcessType, readonly AxisKind[]>>;
}

export interface AxisDefinition {
  readonly kind: AxisKind;
  readonly label: string;
  readonly unit: string;
  readonly integer: boolean;
  /** Exclusive lower bound when `minInclusive` is false. */
  readonly min: number;
  readonly minInclusive: boolean;
  readonly max?: number;
}

const laser = (
  id: string,
  label: string,
  kind: LaserKind,
  verified = false
): LaserCapability => ({ id, label, kind, verified });

/** Laser kinds that support the frequency axis. */
export const FREQUENCY_LASER_KINDS: ReadonlySet<LaserKind> = new Set([
  'uv',
  'fiber',
  'mopa',
]);

export const MACHINE_CAPABILITIES: readonly MachineCapability[] = [
  {
    name: 'X1',
    lasers: [
      laser('55W CO2', '55W CO2', 'co2'),
      laser('20W Diode', '20W Diode', 'diode'),
      laser('Fiber 30W', '30W Fiber', 'fiber', true),
      laser('UV 5W', '5W UV', 'uv', true),
      laser('MOPA 60W', '60W MOPA', 'mopa', true),
    ],
  },
  {
    name: 'P3',
    lasers: [
      laser('CO2 Module', 'CO2 Module', 'co2'),
      laser('5W Module', '5W Module', 'diode'),
    ],
  },
  {
    name: 'F2 Ultra',
    lasers: [
      laser('Blue Light', 'Blue Light', 'blue'),
      laser('MOPA IR', 'MOPA IR', 'mopa'),
    ],
  },
  {
    name: 'F2 Ultra UV',
    // Images use DPI and dot duration here, not lines per cm.
    unsupportedAxes: { bitmapEngrave: ['linesPerCm'] },
    lasers: [
      // Range read from the frequency field in xTool Studio.
      {
        ...laser('UV', 'UV', 'uv', true),
        axisRanges: {
          frequency: { min: 40, max: 150 },
          dotDuration: { min: 150, max: 3000 },
          dpi: { min: 1, max: 2000 },
          pass: { min: 1, max: 1000 },
        },
        // Speed limits differ by process. Bitmap engrave is not recorded.
        processRanges: {
          score: { speed: { min: 2, max: 15000 } },
          vectorEngrave: { speed: { min: 8, max: 15000 } },
          cut: { speed: { min: 16, max: 15000 } },
        },
      },
    ],
  },
  {
    name: 'F2',
    lasers: [
      laser('Blue Light', 'Blue Light', 'blue'),
      laser('Infrared Light', 'Infrared Light', 'ir'),
    ],
  },
  {
    name: 'F1',
    lasers: [
      laser('Blue Light', 'Blue Light', 'blue'),
      laser('IR', 'IR', 'ir'),
    ],
  },
  // Machines the writer supports where the spec does not list lasers.
  {
    name: 'P2S',
    lasers: [],
    axisRanges: { speed: { min: 1, max: 600 } },
    // Read from a P2S file saved by Studio: no frequency, and images use
    // lines per cm instead of DPI and dot duration.
    unsupportedAxes: {
      vectorEngrave: ['frequency'],
      score: ['frequency'],
      cut: ['frequency'],
      bitmapEngrave: ['frequency', 'dotDuration', 'dpi'],
    },
  },
  { name: 'S1', lasers: [] },
  { name: 'M2', lasers: [] },
  { name: 'M1 Ultra', lasers: [] },
  { name: 'F1 Lite', lasers: [] },
  { name: 'F1 Ultra', lasers: [] },
  { name: 'F2 Ultra (Single)', lasers: [] },
  { name: 'MetalFab', lasers: [] },
];

export const AXIS_DEFINITIONS: Readonly<Record<AxisKind, AxisDefinition>> = {
  power: {
    kind: 'power',
    label: 'Power',
    unit: '%',
    integer: false,
    min: 0,
    minInclusive: false,
    max: 100,
  },
  speed: {
    kind: 'speed',
    label: 'Speed',
    unit: 'mm/s',
    integer: false,
    min: 0,
    minInclusive: false,
  },
  pass: {
    kind: 'pass',
    label: 'Pass',
    unit: '',
    integer: true,
    min: 1,
    minInclusive: true,
  },
  frequency: {
    kind: 'frequency',
    label: 'Frequency',
    unit: 'kHz',
    integer: false,
    min: 0,
    minInclusive: false,
  },
  linesPerCm: {
    kind: 'linesPerCm',
    label: 'Lines per cm',
    unit: 'lines/cm',
    integer: false,
    min: 0,
    minInclusive: false,
  },
  dotDuration: {
    kind: 'dotDuration',
    label: 'Dot duration',
    unit: 'us',
    integer: false,
    min: 0,
    minInclusive: false,
  },
  dpi: {
    kind: 'dpi',
    label: 'DPI',
    unit: 'dpi',
    integer: false,
    min: 0,
    minInclusive: false,
  },
};

/** Axes a process can vary, before laser restrictions are applied. */
export const PROCESS_AXES: Readonly<Record<ProcessType, readonly AxisKind[]>> =
  {
    vectorEngrave: ['power', 'speed', 'pass', 'frequency', 'linesPerCm'],
    score: ['power', 'speed', 'pass', 'frequency'],
    cut: ['power', 'speed', 'pass', 'frequency'],
    bitmapEngrave: [
      'power',
      'speed',
      'pass',
      'frequency',
      'linesPerCm',
      'dotDuration',
      'dpi',
    ],
  };

export const PROCESSES_WITH_SHAPE: ReadonlySet<ProcessType> = new Set([
  'vectorEngrave',
  'score',
  'cut',
]);

export function findMachine(name: string): MachineCapability | undefined {
  return MACHINE_CAPABILITIES.find((machine) => machine.name === name);
}

export function findLaser(
  machine: MachineCapability,
  laserId: string
): LaserCapability | undefined {
  return machine.lasers.find((candidate) => candidate.id === laserId);
}

/**
 * Axes allowed for a process. Frequency is dropped when a laser is chosen and
 * its kind has no frequency control. With no laser chosen, frequency stays
 * allowed because the machine may have a frequency-capable laser. Settings
 * the machine has no control for are dropped too.
 */
export function allowedAxes(
  processType: ProcessType,
  laserKind?: LaserKind,
  machine?: MachineCapability
): readonly AxisKind[] {
  const unsupported = machine?.unsupportedAxes?.[processType] ?? [];
  const keepsFrequency =
    laserKind === undefined || FREQUENCY_LASER_KINDS.has(laserKind);
  return PROCESS_AXES[processType].filter(
    (kind) =>
      !unsupported.includes(kind) && (keepsFrequency || kind !== 'frequency')
  );
}
