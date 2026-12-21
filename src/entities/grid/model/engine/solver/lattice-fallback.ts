/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_EPSILON, getGridLimits, r3 } from "../../core/constants";
import { quantizeToStep } from "../../core/quantize";
import { allocateMargins } from "./lattice-scoring";
import {
  type LatticeCandidate,
  type SolveParams,
  sanitizeNonNegative,
} from "./lattice-types";

interface FallbackAxisFit {
  cell: number;
  grid: number;
  gutter: number;
}

const FALLBACK_MIN_CELL = {
  print: 1,
  web: 2,
} as const;

const R3_PRECISION_FACTOR = 1000;

const floorToR3 = (value: number): number => {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  const floored = Math.floor(value * R3_PRECISION_FACTOR) / R3_PRECISION_FACTOR;
  return floored === 0 ? 0 : floored;
};

const fitFallbackAxis = (
  avail: number,
  count: number,
  targetGutter: number,
  step: number,
  isPrint: boolean
): FallbackAxisFit => {
  const safeAvail = sanitizeNonNegative(avail);
  const safeCount = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1;
  if (safeCount <= 1) {
    const cell = floorToR3(safeAvail);
    return { cell, gutter: 0, grid: cell };
  }

  const safeTargetGutter = sanitizeNonNegative(targetGutter);
  const minCellDomain = isPrint
    ? FALLBACK_MIN_CELL.print
    : FALLBACK_MIN_CELL.web;
  const minCellFloor = Math.min(safeAvail / safeCount, minCellDomain);
  const maxGutterForMinCell = Math.max(
    0,
    (safeAvail - safeCount * minCellFloor) / (safeCount - 1)
  );
  let gutter = Math.max(0, Math.min(safeTargetGutter, maxGutterForMinCell));
  if (gutter < safeTargetGutter && maxGutterForMinCell >= step) {
    gutter = quantizeToStep(maxGutterForMinCell, step, "floor");
  }
  gutter = r3(gutter);

  let cell = floorToR3((safeAvail - (safeCount - 1) * gutter) / safeCount);
  let grid = r3(safeCount * cell + (safeCount - 1) * gutter);
  if (grid > safeAvail + GRID_EPSILON && grid > 0) {
    const scale = safeAvail / grid;
    cell = floorToR3(cell * scale);
    gutter = floorToR3(gutter * scale);
    grid = r3(safeCount * cell + (safeCount - 1) * gutter);
  }
  return { cell, gutter, grid };
};

/** Guaranteed non-overflowing fallback layout when discrete lattice search finds no feasible candidate. */
export const fallbackFit = (p: SolveParams): LatticeCandidate => {
  const {
    usableW,
    usableH,
    colsCount,
    rowsCount,
    gutterXTarget,
    gutterYTarget,
    W,
    H,
    marginTarget,
    isPrint,
    marginLock,
    lockY,
    bStep,
  } = p;
  const safeW = sanitizeNonNegative(W);
  const safeH = sanitizeNonNegative(H);
  const boundedW = Math.min(safeW, sanitizeNonNegative(usableW));
  const boundedH = Math.min(safeH, sanitizeNonNegative(usableH));
  const step = getGridLimits(isPrint).unitStep;

  const fitX = fitFallbackAxis(
    boundedW,
    colsCount,
    gutterXTarget,
    step,
    isPrint
  );
  const fitY = fitFallbackAxis(
    boundedH,
    rowsCount,
    gutterYTarget,
    step,
    isPrint
  );
  const actualGridW = r3(Math.min(safeW, fitX.grid));
  const actualGridH = r3(Math.min(safeH, fitY.grid));

  const margins = allocateMargins({
    actualGridW,
    actualGridH,
    W: safeW,
    H: safeH,
    marginTarget,
    mx: step,
    my: step,
    marginLock,
  });

  const resolvedUnit =
    lockY && Number.isFinite(bStep) && bStep > 0 ? bStep : step;

  return {
    cellW: fitX.cell,
    cellH: fitY.cell,
    gutterX: fitX.gutter,
    gutterY: fitY.gutter,
    actualGridW,
    actualGridH,
    m: resolvedUnit,
    ...margins,
    score: {
      marginPenalty: 1,
      gutterPenalty: 1,
      wastePenalty: 1,
      total: Number.POSITIVE_INFINITY,
      fallback: true,
    },
  };
};
