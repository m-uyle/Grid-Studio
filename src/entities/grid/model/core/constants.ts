/**
 * @license
 * SPDX-License-Identifier: MIT
 */

/** Millimeters per typographic point (1 pt = 1/72 in). */
export const MM_PER_PT = 25.4 / 72;

/** Millimeters per CSS reference pixel at 96 DPI (1 px = 1/96 in). */
export const MM_PER_PX_96 = 25.4 / 96;

/** Floating-point comparison tolerance for grid geometry and lattice snapping. */
export const GRID_EPSILON = 1e-6;

/** Sub-pixel tolerance for column remainder and usable-span comparisons. */
export const SUBPIXEL_TOLERANCE = 1e-4;

/** Tolerance for checking whether a module height or gutter is an integer multiple of the baseline step. */
export const BASELINE_ALIGNMENT_TOLERANCE = 1e-3;

/** Default baseline grid step per domain (mm for print, px for web). */
export const DEFAULT_BASELINE_STEP = { print: 3, web: 8 } as const;

/** Tiny bias applied before `Math.floor` to prevent IEEE-754 under-stepping on exact multiples. */
export const STEP_FLOOR_EPSILON = 1e-9;

/** Minimum baseline step divisor used to prevent division by zero or near-zero baseline steps. */
export const MIN_BASELINE_DIVISOR = 0.1;

const roundToPrecision = (value: number, factor: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const rounded = Math.round(value * factor) / factor;
  // Normalize -0 to +0 for consistent serialization and UI display.
  return rounded === 0 ? 0 : rounded;
};

/** Rounds a finite number to 2 decimal places (normalizes -0 and non-finite inputs to 0). */
export const r2 = (value: number): number => roundToPrecision(value, 100);

/** Rounds a finite number to 3 decimal places (normalizes -0 and non-finite inputs to 0). */
export const r3 = (value: number): number => roundToPrecision(value, 1000);

/**
 * Converts typographic points (`pt`) to millimeters (`mm`) rounded to 3 decimals.
 * Preserves sub-0.5mm precision for typographic leading even when manual UI steps use `unitStep` (0.5mm).
 */
export const ptToMm = (value: number): number => r3(value * MM_PER_PT);

/** Rounds a finite number to the nearest 0.5 step (used for print mm and pt snapping). */
export const roundHalfStep = (value: number): number =>
  roundToPrecision(value, 2);

export const FALLBACK_FORMAT_DIMENSIONS = {
  web: { width: 1440, height: 810 },
  print: { width: 210, height: 297 },
} as const;

/** Domain-specific geometric bounds and step increments (px for web, mm for print). */
export interface DomainGridLimits {
  readonly maxBaseline: number;
  readonly maxColumns: number;
  readonly maxFormatDim: number;
  readonly maxGutter: number;
  readonly maxGutterUi: number;
  readonly maxMargin: number;
  readonly maxRows: number;
  readonly minBaseline: number;
  readonly minCell: number;
  readonly minFormatDim: number;
  readonly minUsable: number;
  readonly unitStep: number;
}

const SHARED_GRID_LIMITS = {
  maxColumns: 32,
  maxRows: 24,
  minFormatDim: 10,
  maxBaseline: 48,
} as const;

const GRID_LIMITS = {
  web: {
    ...SHARED_GRID_LIMITS,
    minUsable: 24,
    minCell: 8,
    maxMargin: 2000,
    maxGutter: 500,
    maxGutterUi: 240,
    maxFormatDim: 7680,
    minBaseline: 1,
    unitStep: 1,
  },
  print: {
    ...SHARED_GRID_LIMITS,
    minUsable: 10,
    minCell: 2,
    maxMargin: 1000,
    maxGutter: 200,
    maxGutterUi: 50,
    maxFormatDim: 2000,
    minBaseline: 0.5,
    unitStep: 0.5,
  },
} as const satisfies Record<"web" | "print", DomainGridLimits>;

/** Returns domain limits for print (mm) or web (px). */
export const getGridLimits = (isPrint: boolean): DomainGridLimits =>
  isPrint ? GRID_LIMITS.print : GRID_LIMITS.web;
