/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type DomainGridLimits,
  GRID_EPSILON,
  getGridLimits,
  MIN_BASELINE_DIVISOR,
  r3,
  STEP_FLOOR_EPSILON,
} from "../../core/constants";
import type { GridScene, GridState } from "../../core/types";
import { LatticeSolver } from "../solver/lattice-solver";
import {
  buildMarginLock,
  calcUsableSpan,
  isMarginAxisSynced,
  normMargin,
  resolveTargetGutterY,
} from "../solver/resolve-state";
import { solveScene } from "../solver/solve-scene";
import { getSpacingCadenceStep, isOnLattice } from "./cadence";

/** Maximum |cellW / cellH - 1| deviation still treated as an exact 1:1 square module. */
export const SQUARE_EXACT_TOLERANCE = 0.02;

/** Returns true when a cell's aspect ratio is within the 1:1 square tolerance. */
export const isSquareModule = (cellW: number, cellH: number): boolean => {
  if (!(Number.isFinite(cellW) && Number.isFinite(cellH))) {
    return false;
  }
  if (cellW <= 0 || cellH <= 0) {
    return false;
  }
  return Math.abs(cellW / cellH - 1) <= SQUARE_EXACT_TOLERANCE;
};

/** Bucket width for aspect error comparisons to ensure transitive candidate ranking. */
const SQUARE_ASPECT_TIE_EPSILON = 0.005;

/** Bucket width for normalized vertical margin drift comparisons. */
const SQUARE_DRIFT_TIE_EPSILON = 0.03;

/** Tie-breaker weight per row delta when falling back to row-only search. */
const SQUARE_FALLBACK_ROW_DRIFT_WEIGHT = 0.001;

export type SquareModuleBlockedReason = "ROWS_LOCKED";

export interface SquareModuleFitResult {
  blockedReason?: SquareModuleBlockedReason;
  exact: boolean;
  marginsAdjusted: boolean;
  patch: Partial<GridState>;
}

interface Candidate {
  aspectErr: number;
  exact: boolean;
  marginDrift: number;
  marginsAdjusted: boolean;
  offCadencePenalty: number;
  patch: Partial<GridState>;
}

interface EvalContext {
  bStep: number;
  colsCount: number;
  effGY: number;
  gutterXTarget: number;
  H: number;
  isPrint: boolean;
  isSnap: boolean;
  marginLeft: number;
  marginLock: ReturnType<typeof buildMarginLock>;
  marginRight: number;
  usableW: number;
  W: number;
}

/**
 * Compares two candidates using quantized buckets so ranking remains transitive
 * and independent of row iteration order.
 */
const pickBetterCandidate = (a: Candidate | null, b: Candidate): Candidate => {
  if (!a) {
    return b;
  }

  // Never allow an out-of-tolerance candidate to beat an exact 1:1 candidate at a bucket boundary.
  if (b.exact !== a.exact) {
    return b.exact ? b : a;
  }

  const aspectBucketA = Math.round(a.aspectErr / SQUARE_ASPECT_TIE_EPSILON);
  const aspectBucketB = Math.round(b.aspectErr / SQUARE_ASPECT_TIE_EPSILON);
  if (aspectBucketB !== aspectBucketA) {
    return aspectBucketB < aspectBucketA ? b : a;
  }

  const driftBucketA = Math.round(a.marginDrift / SQUARE_DRIFT_TIE_EPSILON);
  const driftBucketB = Math.round(b.marginDrift / SQUARE_DRIFT_TIE_EPSILON);
  if (driftBucketB !== driftBucketA) {
    return driftBucketB < driftBucketA ? b : a;
  }

  if (b.offCadencePenalty !== a.offCadencePenalty) {
    return b.offCadencePenalty < a.offCadencePenalty ? b : a;
  }

  if (b.marginDrift !== a.marginDrift) {
    return b.marginDrift < a.marginDrift ? b : a;
  }

  return b.aspectErr < a.aspectErr ? b : a;
};

const createCandidate = (
  aspectErr: number,
  marginDrift: number,
  marginsAdjusted: boolean,
  offCadencePenalty: number,
  patch: Omit<Partial<GridState>, "activeArchetype">
): Candidate => ({
  aspectErr,
  exact: aspectErr <= SQUARE_EXACT_TOLERANCE,
  marginDrift,
  marginsAdjusted,
  offCadencePenalty,
  patch: {
    ...patch,
    activeArchetype: "custom",
  },
});

const computeVerticalMarginsForFreeSpace = (
  safeFreeH: number,
  curMT: number,
  curMB: number,
  lockTop: boolean,
  lockBottom: boolean,
  marginLinkV: boolean,
  limits: DomainGridLimits
): { nextMB: number; nextMT: number } | null => {
  if (!Number.isFinite(safeFreeH) || safeFreeH < 0) {
    return null;
  }
  const step = limits.unitStep;
  const maxSteps = Math.floor(safeFreeH / step + STEP_FLOOR_EPSILON);
  const maxQuantFree = r3(maxSteps * step);

  let nextMT: number;
  let nextMB: number;
  if (lockTop) {
    if (curMT > maxQuantFree + GRID_EPSILON) {
      return null;
    }
    nextMT = curMT;
    nextMB = r3(
      Math.max(
        0,
        Math.floor((safeFreeH - nextMT) / step + STEP_FLOOR_EPSILON)
      ) * step
    );
  } else if (lockBottom) {
    if (curMB > maxQuantFree + GRID_EPSILON) {
      return null;
    }
    nextMB = curMB;
    nextMT = r3(
      Math.max(
        0,
        Math.floor((safeFreeH - nextMB) / step + STEP_FLOOR_EPSILON)
      ) * step
    );
  } else if (marginLinkV) {
    const halfSteps = Math.floor(maxSteps / 2);
    nextMT = r3(halfSteps * step);
    nextMB = r3((maxSteps - halfSteps) * step);
  } else {
    const sumTB = curMT + curMB;
    const rawT = sumTB > 0 ? (maxQuantFree * curMT) / sumTB : maxQuantFree / 2;
    const tSteps = Math.max(0, Math.min(maxSteps, Math.round(rawT / step)));
    nextMT = r3(tSteps * step);
    nextMB = r3((maxSteps - tSteps) * step);
  }

  if (
    nextMT < 0 ||
    nextMB < 0 ||
    nextMT > limits.maxMargin ||
    nextMB > limits.maxMargin
  ) {
    return null;
  }

  return { nextMT, nextMB };
};

const buildEvalContext = (
  sc: GridScene,
  effGY: number,
  safeBStep: number,
  isPrint: boolean,
  isSnap: boolean
): EvalContext => {
  const { width: W, height: H } = sc.format;
  return {
    W,
    H,
    usableW: calcUsableSpan(W, sc.margins.left, sc.margins.right, isPrint),
    colsCount: Math.max(1, sc.columns.length),
    gutterXTarget: sc.gutterX,
    effGY,
    marginLeft: sc.margins.left,
    marginRight: sc.margins.right,
    bStep: safeBStep,
    isPrint,
    isSnap,
    marginLock: buildMarginLock(sc.resolvedState.lockedFields),
  };
};

const evaluateCandidateAspect = (
  ctx: EvalContext,
  rowsCount: number,
  nextMT: number,
  nextMB: number
): number | null => {
  const usableH = calcUsableSpan(ctx.H, nextMT, nextMB, ctx.isPrint);

  const lattice = LatticeSolver.solve({
    usableW: ctx.usableW,
    usableH,
    W: ctx.W,
    H: ctx.H,
    colsCount: ctx.colsCount,
    rowsCount,
    gutterXTarget: ctx.gutterXTarget,
    gutterYTarget: ctx.effGY,
    marginTarget: {
      t: nextMT,
      r: ctx.marginRight,
      b: nextMB,
      l: ctx.marginLeft,
    },
    bStep: ctx.bStep,
    isPrint: ctx.isPrint,
    lockY: ctx.isSnap,
    marginLock: ctx.marginLock,
  });

  const candCellH = r3(lattice.cellH);
  if (candCellH <= 0) {
    return null;
  }
  return Math.abs(r3(lattice.cellW) / candCellH - 1);
};

const computeTargetCellHeights = (
  cellW: number,
  safeBStep: number,
  isSnap: boolean,
  limits: DomainGridLimits
): number[] => {
  const step = isSnap ? safeBStep : limits.unitStep;
  const minCellH = isSnap
    ? r3(
        Math.max(1, Math.ceil((limits.minCell - GRID_EPSILON) / safeBStep)) *
          safeBStep
      )
    : limits.minCell;

  const safeCellW = Number.isFinite(cellW) && cellW > 0 ? cellW : minCellH;
  const floorSteps = Math.max(
    1,
    Math.floor(safeCellW / step + STEP_FLOOR_EPSILON)
  );
  const ceilSteps = Math.max(
    1,
    Math.ceil(safeCellW / step - STEP_FLOOR_EPSILON)
  );

  const floorH = Math.max(minCellH, r3(floorSteps * step));
  const ceilH = Math.max(minCellH, r3(ceilSteps * step));
  return floorH === ceilH ? [floorH] : [floorH, ceilH];
};

interface MarginAdjustedSearchParams {
  cadenceStep: number;
  ctx: EvalContext;
  curMB: number;
  curMT: number;
  limits: DomainGridLimits;
  lockBottom: boolean;
  lockTop: boolean;
  marginLinkV: boolean;
}

type MarginRowEval =
  | { status: "overflow" }
  | { status: "skip" }
  | { candidate: Candidate; status: "ok" };

const evaluateMarginAdjustedRow = (
  params: MarginAdjustedSearchParams,
  rowsCount: number,
  targetCellH: number
): MarginRowEval => {
  const {
    cadenceStep,
    ctx,
    curMB,
    curMT,
    limits,
    lockBottom,
    lockTop,
    marginLinkV,
  } = params;
  const rowGap = rowsCount > 1 ? ctx.effGY : 0;
  const gridH = r3(rowsCount * targetCellH + (rowsCount - 1) * rowGap);
  const freeH = r3(ctx.H - gridH);
  if (freeH < -GRID_EPSILON) {
    return { status: "overflow" };
  }
  if (gridH < limits.minUsable - GRID_EPSILON) {
    return { status: "skip" };
  }

  const nextMargins = computeVerticalMarginsForFreeSpace(
    Math.max(0, freeH),
    curMT,
    curMB,
    lockTop,
    lockBottom,
    marginLinkV,
    limits
  );
  if (!nextMargins) {
    return { status: "skip" };
  }

  const { nextMT, nextMB } = nextMargins;
  const aspectErr = evaluateCandidateAspect(ctx, rowsCount, nextMT, nextMB);
  if (aspectErr === null) {
    return { status: "skip" };
  }

  const marginDrift =
    (Math.abs(nextMT - curMT) + Math.abs(nextMB - curMB)) / Math.max(1, ctx.H);
  const offCadencePenalty =
    cadenceStep > 0 &&
    !(isOnLattice(nextMT, cadenceStep) && isOnLattice(nextMB, cadenceStep))
      ? 1
      : 0;

  return {
    status: "ok",
    candidate: createCandidate(
      aspectErr,
      marginDrift,
      nextMT !== curMT || nextMB !== curMB,
      offCadencePenalty,
      {
        rows: rowsCount,
        marginTop: nextMT,
        marginBottom: nextMB,
        marginLinkV: Boolean(marginLinkV && nextMT === nextMB),
      }
    ),
  };
};

const searchMarginAdjustedSquare = (
  sc: GridScene,
  ctx: EvalContext,
  curMT: number,
  curMB: number,
  targetCellHeights: readonly number[],
  cadenceStep: number,
  limits: DomainGridLimits
): Candidate | null => {
  const resolved = sc.resolvedState;
  const locks = resolved.lockedFields;
  const params: MarginAdjustedSearchParams = {
    cadenceStep,
    ctx,
    curMB,
    curMT,
    limits,
    lockBottom: Boolean(locks.margin || locks.marginBottom),
    lockTop: Boolean(locks.margin || locks.marginTop),
    marginLinkV: resolved.marginLinkV,
  };

  let best: Candidate | null = null;
  for (const targetCellH of targetCellHeights) {
    for (let r = 1; r <= limits.maxRows; r += 1) {
      const result = evaluateMarginAdjustedRow(params, r, targetCellH);
      if (result.status === "overflow") {
        // gridH increases monotonically with r, so larger row counts cannot fit.
        break;
      }
      if (result.status === "ok") {
        best = pickBetterCandidate(best, result.candidate);
      }
    }
  }

  return best;
};

const searchRowsOnlySquare = (
  ctx: EvalContext,
  currentRows: number,
  curMT: number,
  curMB: number,
  maxRows: number
): Candidate | null => {
  let best: Candidate | null = null;
  for (let r = 1; r <= maxRows; r += 1) {
    const aspectErr = evaluateCandidateAspect(ctx, r, curMT, curMB);
    if (aspectErr === null) {
      continue;
    }

    best = pickBetterCandidate(
      best,
      createCandidate(
        aspectErr,
        Math.abs(r - currentRows) * SQUARE_FALLBACK_ROW_DRIFT_WEIGHT,
        false,
        0,
        { rows: r }
      )
    );
  }
  return best;
};

/** Searches row counts and vertical margins for the closest 1:1 square module layout. */
export const fitSquareModule = (state: GridState): SquareModuleFitResult => {
  if (state.lockedFields.rows) {
    return {
      patch: {},
      exact: false,
      marginsAdjusted: false,
      blockedReason: "ROWS_LOCKED",
    };
  }

  const sc = solveScene(state);
  const resolved = sc.resolvedState;
  const locks = resolved.lockedFields;
  const isPrint = resolved.domain === "print";
  const isSnap = resolved.engineMode !== "strict";
  const limits = getGridLimits(isPrint);
  const safeBStep = Number.isFinite(sc.baseline.step)
    ? Math.max(MIN_BASELINE_DIVISOR, sc.baseline.step)
    : MIN_BASELINE_DIVISOR;

  const curMT = normMargin(resolved.marginTop, isPrint);
  const curMB = isMarginAxisSynced(resolved, "v")
    ? curMT
    : normMargin(resolved.marginBottom, isPrint);
  const canAdjustMargins = !(
    Boolean(locks.margin || locks.marginTop) &&
    Boolean(locks.margin || locks.marginBottom)
  );

  const effGY = resolveTargetGutterY(resolved, isPrint, isPrint && isSnap);
  const ctx = buildEvalContext(sc, effGY, safeBStep, isPrint, isSnap);
  const targetCellHeights = computeTargetCellHeights(
    sc.cellW,
    safeBStep,
    isSnap,
    limits
  );

  const cadenceStep =
    isPrint || resolved.spatialCadence === "free"
      ? 0
      : getSpacingCadenceStep(resolved.spatialCadence, false);

  const best =
    (canAdjustMargins
      ? searchMarginAdjustedSquare(
          sc,
          ctx,
          curMT,
          curMB,
          targetCellHeights,
          cadenceStep,
          limits
        )
      : null) ??
    searchRowsOnlySquare(ctx, resolved.rows, curMT, curMB, limits.maxRows);

  if (!best) {
    return { patch: {}, exact: false, marginsAdjusted: false };
  }

  const changed =
    (best.patch.rows !== undefined && best.patch.rows !== resolved.rows) ||
    (best.patch.marginTop !== undefined && best.patch.marginTop !== curMT) ||
    (best.patch.marginBottom !== undefined &&
      best.patch.marginBottom !== curMB) ||
    (best.patch.marginLinkV !== undefined &&
      best.patch.marginLinkV !== resolved.marginLinkV);

  if (!changed) {
    return {
      patch: {},
      exact: best.exact,
      marginsAdjusted: false,
    };
  }

  return {
    patch: best.patch,
    exact: best.exact,
    marginsAdjusted: best.marginsAdjusted,
  };
};
