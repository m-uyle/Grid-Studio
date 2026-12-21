/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type DomainGridLimits,
  getGridLimits,
  MM_PER_PT,
  r3,
} from "../../core/constants";
import type { GridState, SpatialCadence } from "../../core/types";
import { getFormat } from "../../presets/resolve-format";
import { getSpacingCadenceStep } from "../optimizers/cadence";

export type RngFn = () => number;

export interface HarmonicRandomizerResult {
  readonly patch: Partial<GridState>;
  readonly summary: string;
}

export interface IntegerDivisorCandidate {
  readonly columns: number;
  readonly deltaFromTargetGutter: number;
  readonly gutter: number;
  readonly is8ptAligned: boolean;
}

export interface RandomizerContext {
  readonly cadence: SpatialCadence;
  readonly currentState: GridState;
  readonly height: number;
  readonly isPrint: boolean;
  readonly limits: DomainGridLimits;
  readonly quantum: number;
  readonly rng: RngFn;
  readonly width: number;
}

/** Print randomizer enforces a 4mm floor (above `limits.minCell` 2mm) so generated columns remain practical. */
export const PRINT_MIN_COLUMN_WIDTH_MM = 4;

/** Upper bound on column count explored during random integer-divisor search. */
export const MAX_RANDOM_SEARCH_COLUMNS = 24;

const PRINT_RANDOMIZER_QUANTUM_MM = 2;
const WEB_FREE_RANDOMIZER_QUANTUM_PX = 2;
const DEFAULT_PRINT_BASELINE_PT = 12;
const WEB_FREE_BASELINE_STEPS = [4, 8] as const;
const DEFAULT_WEB_BASELINE_PX = 8;

const PRINT_PT_BASELINE_STEPS = [10, 11, 12, 13, 14, 15, 16] as const;

export const STANDARD_DIVISOR_GUTTERS = {
  print: [0, 2, 3, 4, 5, 6, 8, 10, 12],
  web: [0, 8, 12, 16, 20, 24, 32, 40, 48],
} as const;

export const GUTTER_POOL = {
  print: [3, 4, 5, 6, 8, 10],
  web8pt: [8, 16, 24, 32],
  webDefault: [8, 12, 16, 20, 24, 32],
} as const;

export const MARGIN_RANDOM_CONFIG = {
  printMinRatio: 0.05,
  printSpreadRatio: 0.04,
  webMinRatio: 0.025,
  webSpreadRatio: 0.035,
  webMinFloorPx: 12,
  printMinFloorMm: 4,
  maxViewportRatio: 0.22,
  bottomBoostThreshold: 0.6,
  bottomBoostFactor: 1.25,
} as const;

export const COLUMN_POOL_CONFIG = {
  printCandidates: [1, 2, 3, 4, 6] as const,
  printMaxRandomCols: 8,
  printGutterFallback: 5,
  webGutterFallback: 24,
  webDefaultColsFallback: 12,
  webTiers: [
    { maxWidth: 480, candidates: [1, 2, 4, 6] as const, maxRandomCols: 6 },
    { maxWidth: 840, candidates: [4, 6, 8] as const, maxRandomCols: 12 },
    {
      maxWidth: 1440,
      candidates: [6, 8, 12] as const,
      maxRandomCols: MAX_RANDOM_SEARCH_COLUMNS,
    },
  ],
  webWideCandidates: [8, 12, 16, 24] as const,
  webWideMaxRandomCols: MAX_RANDOM_SEARCH_COLUMNS,
  cadence8ptStep: 8,
  cadence4ptStep: 4,
} as const;

export const DIVISOR_SCORE_WEIGHTS = {
  baseColProximity: 10,
  aligned8ptCadence8pt: 12,
  alignedOther: 6,
  belowMinMarginBonus: 4,
  topCandidateSlice: 3,
} as const;

export const ROW_POOL_CONFIG = {
  denseTotalLinesThreshold: 55,
  dense: [3, 4, 5, 6, 8, 10],
  standard: [3, 4, 5, 6, 8],
  maxFallbackRows: 8,
  gutterYPrintSingleColCap: 6,
  gutterYWebSingleColCap: 16,
  printSnapGutterLineMultipliers: [1, 2],
  printGutterGapPenalty: 0.25,
  scoreJitter: 0.15,
  printOneLineGutterProb: 0.7,
  topCandidateSlice: 3,
} as const;

/** Clamps an RNG sample to the finite half-open unit interval `[0, 1)`. */
export const safeUnitRng = (rng: RngFn): number => {
  const raw = rng();
  if (!Number.isFinite(raw) || raw <= 0) {
    return 0;
  }
  return raw >= 1 ? 1 - Number.EPSILON : raw;
};

/** Picks a random element from a readonly array using `rng`, falling back to `fallback` if empty. */
export const pickRandomItem = <T>(
  items: readonly T[],
  rng: RngFn,
  fallback: T
): T => {
  if (items.length === 0) {
    return fallback;
  }
  const safeRoll = safeUnitRng(rng);
  const index = Math.min(
    items.length - 1,
    Math.max(0, Math.floor(safeRoll * items.length))
  );
  return items[index] ?? fallback;
};

/** Returns the spatial quantum (in format units) used by the randomizer for margins and gutters. */
const getRandomizerQuantum = (
  isPrint: boolean,
  cadence: SpatialCadence
): number => {
  // Print randomizer snaps margins to 2mm steps for clean typographic proportions.
  if (isPrint) {
    return PRINT_RANDOMIZER_QUANTUM_MM;
  }
  if (cadence === "free") {
    return WEB_FREE_RANDOMIZER_QUANTUM_PX;
  }
  return getSpacingCadenceStep(cadence, false);
};

/** Picks a domain-appropriate baseline step respecting active spatial cadence. */
export const pickBaselineStep = (
  isPrint: boolean,
  cadence: SpatialCadence,
  rng: RngFn
): number => {
  if (isPrint) {
    const chosenPt = pickRandomItem(
      PRINT_PT_BASELINE_STEPS,
      rng,
      DEFAULT_PRINT_BASELINE_PT
    );
    return r3(chosenPt * MM_PER_PT);
  }
  if (cadence === "free") {
    return pickRandomItem(
      WEB_FREE_BASELINE_STEPS,
      rng,
      DEFAULT_WEB_BASELINE_PX
    );
  }
  return getSpacingCadenceStep(cadence, false);
};

/** Builds the immutable context shared across all randomizer solver stages. */
export const createRandomizerContext = (
  currentState: GridState,
  rng: RngFn = Math.random
): RandomizerContext => {
  const isPrint = currentState.domain === "print";
  const format = getFormat(currentState);
  const cadence: SpatialCadence = isPrint
    ? "free"
    : currentState.spatialCadence;

  return {
    currentState,
    isPrint,
    cadence,
    quantum: getRandomizerQuantum(isPrint, cadence),
    limits: getGridLimits(isPrint),
    width: format.width,
    height: format.height,
    rng,
  };
};
