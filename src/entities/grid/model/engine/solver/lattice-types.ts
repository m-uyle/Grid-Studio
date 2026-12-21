/**
 * @license
 * SPDX-License-Identifier: MIT
 */

/** Target outer margins (top, right, bottom, left) in domain units. */
export interface MarginTarget {
  readonly b: number;
  readonly l: number;
  readonly r: number;
  readonly t: number;
}

/** Input parameters for solving a 2D quantized modular grid lattice. */
export interface SolveParams {
  readonly bStep: number;
  readonly colsCount: number;
  readonly gutterXTarget: number;
  readonly gutterYTarget: number;
  readonly H: number;
  readonly isPrint: boolean;
  readonly lockY?: boolean;
  readonly marginLock?: {
    readonly top?: boolean;
    readonly right?: boolean;
    readonly bottom?: boolean;
    readonly left?: boolean;
  };
  readonly marginTarget: MarginTarget;
  readonly rowsCount: number;
  readonly usableH: number;
  readonly usableW: number;
  readonly W: number;
}

/** Penalty breakdown for a solved lattice candidate. */
export interface LatticeScore {
  fallback?: boolean;
  gutterPenalty: number;
  marginPenalty: number;
  total: number;
  wastePenalty: number;
}

/** Solved geometry and score for a single lattice candidate. */
export interface LatticeCandidate {
  actualGridH: number;
  actualGridW: number;
  cellH: number;
  cellW: number;
  gutterX: number;
  gutterY: number;
  lockedAxisAdjusted?: {
    horizontal: boolean;
    vertical: boolean;
  };
  m: number;
  mB: number;
  mL: number;
  mR: number;
  mT: number;
  score: LatticeScore;
}

export interface AxisMarginAllocation {
  adjusted: boolean;
  end: number;
  start: number;
}

export interface AxisSearchContext {
  actualGridW: number;
  cellW: number;
  exactGutterX: number;
  gutterX: number;
  m: number;
  minCell: number;
  mx: number;
  params: SolveParams;
}

export const sanitizeNonNegative = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, value) : 0;
