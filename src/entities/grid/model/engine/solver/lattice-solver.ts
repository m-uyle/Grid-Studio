/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_EPSILON, getGridLimits, r3 } from "../../core/constants";
import { quantizeToStep } from "../../core/quantize";
import { fallbackFit } from "./lattice-fallback";
import {
  allocateMargins,
  evaluateCandidate,
  pickBetterCandidate,
  scoreLatticeCandidate,
} from "./lattice-scoring";
import {
  type AxisSearchContext,
  type LatticeCandidate,
  type SolveParams,
  sanitizeNonNegative,
} from "./lattice-types";

export type {
  LatticeCandidate,
  LatticeScore,
  MarginTarget,
  SolveParams,
} from "./lattice-types";

const SEARCH_RADIUS_X_STEPS = 2;
const SEARCH_RADIUS_Y_STEPS = 2;
const GY_SEARCH_LOWER_OFFSET = 2;
const GY_SEARCH_UPPER_OFFSET = 1;

const tryEvaluateVerticalCandidate = (
  ctx: AxisSearchContext,
  cellH: number,
  gutterY: number,
  gutterYTarget: number,
  currentBest: LatticeCandidate | null
): LatticeCandidate | null => {
  const { rowsCount, usableH } = ctx.params;
  if (cellH < ctx.minCell - GRID_EPSILON) {
    return currentBest;
  }
  const actualGridH = r3(rowsCount * cellH + (rowsCount - 1) * gutterY);
  if (actualGridH > usableH + GRID_EPSILON) {
    return currentBest;
  }
  const candidate = evaluateCandidate(
    ctx,
    cellH,
    gutterY,
    actualGridH,
    gutterYTarget
  );
  return pickBetterCandidate(currentBest, candidate);
};

const searchAtGy = (
  ctx: AxisSearchContext,
  gy: number,
  exactGutterY: number,
  currentBest: LatticeCandidate | null
): LatticeCandidate | null => {
  const { rowsCount, usableH } = ctx.params;
  const { m, minCell } = ctx;
  const gutterY = r3(gy * m);
  // `j` represents total vertical module pitch (cell + gutter) in baseline `m` units.
  const jMin = gy + Math.max(1, Math.ceil((minCell - GRID_EPSILON) / m));
  const jIdeal = Math.max(
    jMin,
    Math.floor((usableH + gy * m) / (rowsCount * m) + GRID_EPSILON)
  );

  let best = currentBest;
  const jEnd = Math.max(jMin, jIdeal + GY_SEARCH_UPPER_OFFSET);
  for (
    let j = Math.max(jMin, jIdeal - GY_SEARCH_LOWER_OFFSET);
    j <= jEnd;
    j += 1
  ) {
    const cellH = r3((j - gy) * m);
    best = tryEvaluateVerticalCandidate(
      ctx,
      cellH,
      gutterY,
      exactGutterY,
      best
    );
  }
  return best;
};

const searchLockedY = (
  ctx: AxisSearchContext,
  currentBest: LatticeCandidate | null
): LatticeCandidate | null => {
  const { rowsCount, gutterYTarget, usableH } = ctx.params;
  const { m, minCell } = ctx;
  const exactGutterY = rowsCount > 1 ? sanitizeNonNegative(gutterYTarget) : 0;
  const gy0 = rowsCount > 1 ? Math.max(0, Math.round(exactGutterY / m)) : 0;
  const minCellAligned =
    Math.max(1, Math.ceil((minCell - GRID_EPSILON) / m)) * m;
  const maxFeasibleGutter =
    rowsCount > 1
      ? Math.max(0, (usableH - rowsCount * minCellAligned) / (rowsCount - 1))
      : 0;
  const gyFeasibleMax =
    rowsCount > 1
      ? Math.max(0, Math.floor(maxFeasibleGutter / m + GRID_EPSILON))
      : 0;
  const gyAnchor = Math.min(gy0, gyFeasibleMax);

  // Respect user's requested empty-line count (gyAnchor) strictly; only fall back if infeasible
  let best = searchAtGy(ctx, gyAnchor, exactGutterY, currentBest);
  if (best === currentBest && rowsCount > 1) {
    for (let gy = gyFeasibleMax; gy >= 0; gy -= 1) {
      if (gy === gyAnchor) {
        continue;
      }
      best = searchAtGy(ctx, gy, exactGutterY, best);
    }
  }
  return best;
};

const searchFreeY = (
  ctx: AxisSearchContext,
  currentBest: LatticeCandidate | null
): LatticeCandidate | null => {
  const { rowsCount, gutterYTarget, usableH } = ctx.params;
  const { minCell, mx } = ctx;
  const gutterY = r3(rowsCount > 1 ? sanitizeNonNegative(gutterYTarget) : 0);
  const idealCellH =
    rowsCount > 1 ? (usableH - (rowsCount - 1) * gutterY) / rowsCount : usableH;
  const baseCellH = Math.max(minCell, quantizeToStep(idealCellH, mx, "floor"));

  let best = currentBest;
  for (let dy = -SEARCH_RADIUS_Y_STEPS; dy <= SEARCH_RADIUS_Y_STEPS; dy += 1) {
    const cellH = r3(baseCellH + dy * mx);
    best = tryEvaluateVerticalCandidate(ctx, cellH, gutterY, gutterY, best);
  }
  return best;
};

const isPositiveFinite = (value: number): boolean =>
  Number.isFinite(value) && value > 0;

/** Searches quantized cell/gutter candidates around the ideal analytical fit for a fixed vertical unit `m`. */
const searchAtUnit = (
  p: SolveParams & { m: number }
): LatticeCandidate | null => {
  const {
    usableW,
    usableH,
    W,
    H,
    colsCount,
    rowsCount,
    gutterXTarget,
    m,
    isPrint,
    lockY,
  } = p;
  const hasValidInputs =
    isPositiveFinite(usableW) &&
    isPositiveFinite(usableH) &&
    isPositiveFinite(W) &&
    isPositiveFinite(H) &&
    isPositiveFinite(colsCount) &&
    isPositiveFinite(rowsCount) &&
    (!lockY || isPositiveFinite(m));
  if (!hasValidInputs) {
    return null;
  }

  const { minCell, unitStep: mx } = getGridLimits(isPrint);
  const exactGutterX = colsCount > 1 ? sanitizeNonNegative(gutterXTarget) : 0;
  const idealCellW =
    colsCount > 1
      ? (usableW - (colsCount - 1) * exactGutterX) / colsCount
      : usableW;
  const baseCellW = Math.max(minCell, quantizeToStep(idealCellW, mx, "floor"));

  let best: LatticeCandidate | null = null;
  for (let dx = -SEARCH_RADIUS_X_STEPS; dx <= SEARCH_RADIUS_X_STEPS; dx += 1) {
    const cellW = r3(baseCellW + dx * mx);
    if (cellW < minCell - GRID_EPSILON) {
      continue;
    }
    const gutterX = r3(exactGutterX);
    const actualGridW = r3(colsCount * cellW + (colsCount - 1) * gutterX);
    if (actualGridW > usableW + GRID_EPSILON) {
      continue;
    }

    const ctx: AxisSearchContext = {
      params: p,
      actualGridW,
      cellW,
      gutterX,
      exactGutterX,
      m,
      minCell,
      mx,
    };
    best = lockY ? searchLockedY(ctx, best) : searchFreeY(ctx, best);
  }
  return best;
};

/** Solves the optimal modular grid lattice for `p`, falling back to `fallbackFit` if infeasible. */
const solve = (p: SolveParams): LatticeCandidate => {
  const unit = p.lockY ? p.bStep : getGridLimits(p.isPrint).unitStep;
  const result = searchAtUnit({ ...p, m: unit });
  return result ?? fallbackFit(p);
};

export const LatticeSolver = {
  allocateMargins,
  score: scoreLatticeCandidate,
  searchAtUnit,
  fallbackFit,
  solve,
} as const;
