/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_EPSILON, r3, SUBPIXEL_TOLERANCE } from "../../core/constants";
import { quantizeToStep, splitQuantizedPair } from "../../core/quantize";
import {
  type AxisMarginAllocation,
  type AxisSearchContext,
  type LatticeCandidate,
  type LatticeScore,
  type MarginTarget,
  type SolveParams,
  sanitizeNonNegative,
} from "./lattice-types";

const SCORE_WEIGHTS = {
  margin: 3,
  gutter: 2,
  waste: 4,
} as const;

const clampMargin = (free: number, value: number): number =>
  Math.min(free, Math.max(0, r3(value)));

const allocateAxisMargins = (
  free: number,
  targetStart: number,
  targetEnd: number,
  step: number,
  lockStart?: boolean,
  lockEnd?: boolean
): AxisMarginAllocation => {
  const safeFree = sanitizeNonNegative(free);
  const safeStart = sanitizeNonNegative(targetStart);
  const safeEnd = sanitizeNonNegative(targetEnd);

  if (safeStart + safeEnd <= safeFree + GRID_EPSILON) {
    const rem = Math.max(0, r3(safeFree - safeStart - safeEnd));
    if (lockStart && !lockEnd) {
      const start = clampMargin(safeFree, safeStart);
      return { start, end: Math.max(0, r3(safeFree - start)), adjusted: false };
    }
    if (lockEnd && !lockStart) {
      const end = clampMargin(safeFree, safeEnd);
      return { start: Math.max(0, r3(safeFree - end)), end, adjusted: false };
    }
    const [remStart] = splitQuantizedPair(rem, step);
    const start = clampMargin(safeFree, safeStart + remStart);
    const end = Math.max(0, r3(safeFree - start));
    const adjusted = Boolean(lockStart && lockEnd && rem > SUBPIXEL_TOLERANCE);
    return { start, end, adjusted };
  }

  if (lockStart && !lockEnd) {
    const start = clampMargin(safeFree, safeStart);
    return {
      start,
      end: Math.max(0, r3(safeFree - start)),
      adjusted: Math.abs(start - safeStart) > SUBPIXEL_TOLERANCE,
    };
  }

  if (lockEnd && !lockStart) {
    const end = clampMargin(safeFree, safeEnd);
    return {
      start: Math.max(0, r3(safeFree - end)),
      end,
      adjusted: Math.abs(end - safeEnd) > SUBPIXEL_TOLERANCE,
    };
  }

  const sum = safeStart + safeEnd;
  const start =
    sum > 0
      ? Math.min(
          safeFree,
          Math.max(
            0,
            quantizeToStep((safeFree * safeStart) / sum, step, "round")
          )
        )
      : 0;
  return {
    start,
    end: Math.max(0, r3(safeFree - start)),
    adjusted: Boolean(lockStart || lockEnd),
  };
};

/** Distributes remaining canvas space into quantized outer margins with optional side locks. */
export const allocateMargins = ({
  actualGridW,
  actualGridH,
  W,
  H,
  marginTarget,
  mx,
  my,
  marginLock,
}: {
  actualGridW: number;
  actualGridH: number;
  W: number;
  H: number;
  marginTarget: MarginTarget;
  mx: number;
  my: number;
  marginLock?: SolveParams["marginLock"];
}) => {
  const { t: targetT, r: targetR, b: targetB, l: targetL } = marginTarget;
  const freeW = Math.max(0, r3(sanitizeNonNegative(W) - actualGridW));
  const horiz = allocateAxisMargins(
    freeW,
    targetL,
    targetR,
    mx,
    marginLock?.left,
    marginLock?.right
  );

  const freeH = Math.max(0, r3(sanitizeNonNegative(H) - actualGridH));
  const vert = allocateAxisMargins(
    freeH,
    targetT,
    targetB,
    my,
    marginLock?.top,
    marginLock?.bottom
  );

  return {
    mT: vert.start,
    mR: horiz.end,
    mB: vert.end,
    mL: horiz.start,
    lockedAxisAdjusted: {
      horizontal: horiz.adjusted,
      vertical: vert.adjusted,
    },
  };
};

/** Scores a candidate by normalized margin deviation, gutter deviation, and unused usable span. */
export const scoreLatticeCandidate = ({
  gutterX,
  gutterY,
  gutterXTarget,
  gutterYTarget,
  usableW,
  usableH,
  actualGridW,
  actualGridH,
  margins,
  marginTarget,
}: {
  gutterX: number;
  gutterY: number;
  gutterXTarget: number;
  gutterYTarget: number;
  usableW: number;
  usableH: number;
  actualGridW: number;
  actualGridH: number;
  margins: { mT: number; mR: number; mB: number; mL: number };
  marginTarget: MarginTarget;
}): LatticeScore => {
  const safeT = sanitizeNonNegative(marginTarget.t);
  const safeR = sanitizeNonNegative(marginTarget.r);
  const safeB = sanitizeNonNegative(marginTarget.b);
  const safeL = sanitizeNonNegative(marginTarget.l);

  const marginDelta =
    Math.abs(margins.mT - safeT) +
    Math.abs(margins.mR - safeR) +
    Math.abs(margins.mB - safeB) +
    Math.abs(margins.mL - safeL);
  const marginScale = Math.max(1, safeT + safeR + safeB + safeL);
  const marginPenalty = marginDelta / marginScale;

  const safeGXTarget = sanitizeNonNegative(gutterXTarget);
  const safeGYTarget = sanitizeNonNegative(gutterYTarget);
  const gutterDelta =
    Math.abs(gutterX - safeGXTarget) + Math.abs(gutterY - safeGYTarget);
  const gutterScale = Math.max(1, safeGXTarget + safeGYTarget);
  const gutterPenalty = gutterDelta / gutterScale;

  const safeUsableW = sanitizeNonNegative(usableW);
  const safeUsableH = sanitizeNonNegative(usableH);
  const waste =
    Math.max(0, safeUsableW - actualGridW) +
    Math.max(0, safeUsableH - actualGridH);
  const wastePenalty = waste / Math.max(1, safeUsableW + safeUsableH);

  const total =
    marginPenalty * SCORE_WEIGHTS.margin +
    gutterPenalty * SCORE_WEIGHTS.gutter +
    wastePenalty * SCORE_WEIGHTS.waste;
  return { marginPenalty, gutterPenalty, wastePenalty, total };
};

export const pickBetterCandidate = (
  current: LatticeCandidate | null,
  next: LatticeCandidate
): LatticeCandidate => {
  if (!current || next.score.total < current.score.total) {
    return next;
  }
  return current;
};

export const evaluateCandidate = (
  ctx: AxisSearchContext,
  cellH: number,
  gutterY: number,
  actualGridH: number,
  gutterYTarget: number
): LatticeCandidate => {
  const { params, actualGridW, cellW, gutterX, exactGutterX, m, mx } = ctx;
  const margins = allocateMargins({
    actualGridW,
    actualGridH,
    W: params.W,
    H: params.H,
    marginTarget: params.marginTarget,
    mx,
    my: params.lockY ? m : mx,
    marginLock: params.marginLock,
  });
  const candidateScore = scoreLatticeCandidate({
    gutterX,
    gutterY,
    gutterXTarget: exactGutterX,
    gutterYTarget,
    usableW: params.usableW,
    usableH: params.usableH,
    actualGridW,
    actualGridH,
    margins,
    marginTarget: params.marginTarget,
  });
  return {
    cellW,
    cellH,
    gutterX,
    gutterY,
    actualGridW,
    actualGridH,
    m,
    ...margins,
    score: candidateScore,
  };
};
