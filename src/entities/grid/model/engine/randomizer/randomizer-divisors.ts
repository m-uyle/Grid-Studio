/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_EPSILON } from "../../core/constants";
import type { GridState, SpatialCadence } from "../../core/types";
import { calcUsableSpan } from "../solver/resolve-state";
import {
  COLUMN_POOL_CONFIG,
  DIVISOR_SCORE_WEIGHTS,
  GUTTER_POOL,
  type IntegerDivisorCandidate,
  MAX_RANDOM_SEARCH_COLUMNS,
  PRINT_MIN_COLUMN_WIDTH_MM,
  pickRandomItem,
  type RandomizerContext,
  STANDARD_DIVISOR_GUTTERS,
} from "./randomizer-config";

const isMultipleOf = (value: number, step: number): boolean => {
  if (step <= 0 || !Number.isFinite(value) || !Number.isFinite(step)) {
    return false;
  }
  const remainder = Math.abs(value % step);
  return remainder < GRID_EPSILON || Math.abs(step - remainder) < GRID_EPSILON;
};

const roundTenths = (value: number): number => {
  const rounded = Math.round(value * 10) / 10;
  return rounded === 0 ? 0 : rounded;
};

const selectFirstNonEmptyTier = <T>(
  items: readonly T[],
  predicates: ReadonlyArray<(item: T) => boolean>
): T[] => {
  for (const predicate of predicates) {
    const matched = items.filter(predicate);
    if (matched.length > 0) {
      return matched;
    }
  }
  return [...items];
};

const evaluateDivisorCandidate = (
  usableW: number,
  g: number,
  n: number,
  targetGutter: number,
  isPrint: boolean,
  minColW: number,
  colStep: number
): IntegerDivisorCandidate | null => {
  if (
    !Number.isFinite(usableW) ||
    usableW <= 0 ||
    !Number.isFinite(g) ||
    g < 0 ||
    !Number.isFinite(n) ||
    n <= 0 ||
    !Number.isFinite(colStep) ||
    colStep <= 0 ||
    !Number.isFinite(targetGutter)
  ) {
    return null;
  }
  // Single-column grids have no inter-column gutter; keep only targetGutter to avoid duplicate 1-col entries.
  if (n === 1 && g !== targetGutter) {
    return null;
  }
  // Avoid collapsing multi-column grids to zero gutter unless targetGutter itself is zero.
  if (n > 1 && g === 0 && targetGutter > 0) {
    return null;
  }
  const netW = usableW - (n - 1) * g;
  if (netW <= 0) {
    return null;
  }
  const colW = netW / n;
  const snappedColW = Math.round(colW / colStep) * colStep;
  if (Math.abs(colW - snappedColW) >= GRID_EPSILON) {
    return null;
  }
  const roundedColW = roundTenths(snappedColW);
  if (roundedColW < minColW) {
    return null;
  }
  return {
    columns: n,
    gutter: g,
    is8ptAligned:
      !isPrint &&
      isMultipleOf(roundedColW, COLUMN_POOL_CONFIG.cadence8ptStep) &&
      isMultipleOf(g, COLUMN_POOL_CONFIG.cadence8ptStep),
    deltaFromTargetGutter: Math.abs(g - targetGutter),
  };
};

const findIntegerDivisors = (
  ctx: RandomizerContext,
  usableW: number,
  currentCols: number,
  targetGutter: number
): IntegerDivisorCandidate[] => {
  const { isPrint, limits } = ctx;
  const results: IntegerDivisorCandidate[] = [];
  const standardGutters = isPrint
    ? STANDARD_DIVISOR_GUTTERS.print
    : STANDARD_DIVISOR_GUTTERS.web;
  const candidateGutters = Array.from(
    new Set([targetGutter, ...standardGutters])
  ).sort((a, b) => a - b);
  const minColW = isPrint ? PRINT_MIN_COLUMN_WIDTH_MM : limits.minCell;
  const colStep = limits.unitStep;
  const maxCols = Math.min(MAX_RANDOM_SEARCH_COLUMNS, limits.maxColumns);

  for (const g of candidateGutters) {
    if (g < 0) {
      continue;
    }
    for (let n = 1; n <= maxCols; n += 1) {
      const candidate = evaluateDivisorCandidate(
        usableW,
        g,
        n,
        targetGutter,
        isPrint,
        minColW,
        colStep
      );
      if (candidate) {
        results.push(candidate);
      }
    }
  }

  return results.sort((a, b) => {
    const colDiffA = Math.abs(a.columns - currentCols);
    const colDiffB = Math.abs(b.columns - currentCols);
    if (colDiffA !== colDiffB) {
      return colDiffA - colDiffB;
    }
    if (a.is8ptAligned !== b.is8ptAligned) {
      return a.is8ptAligned ? -1 : 1;
    }
    return a.deltaFromTargetGutter - b.deltaFromTargetGutter;
  });
};

const getWebColumnTier = (width: number) =>
  COLUMN_POOL_CONFIG.webTiers.find((tier) => width <= tier.maxWidth);

const getCandidateCols = (
  isPrint: boolean,
  width: number
): readonly number[] => {
  if (isPrint) {
    return COLUMN_POOL_CONFIG.printCandidates;
  }
  return (
    getWebColumnTier(width)?.candidates ?? COLUMN_POOL_CONFIG.webWideCandidates
  );
};

const getMaxRandomCols = (isPrint: boolean, width: number): number => {
  if (isPrint) {
    return COLUMN_POOL_CONFIG.printMaxRandomCols;
  }
  return (
    getWebColumnTier(width)?.maxRandomCols ??
    COLUMN_POOL_CONFIG.webWideMaxRandomCols
  );
};

const pickFromGutterPool = (
  ctx: RandomizerContext,
  effBStep: number,
  maxGutterBound: number
): number => {
  const { isPrint, cadence, rng } = ctx;
  const standardWebGutters =
    cadence === "8pt" ? GUTTER_POOL.web8pt : GUTTER_POOL.webDefault;
  const rawGutterPool = isPrint ? GUTTER_POOL.print : standardWebGutters;
  const gutterPool = selectFirstNonEmptyTier(rawGutterPool, [
    (g) => g >= effBStep - GRID_EPSILON && g <= maxGutterBound + GRID_EPSILON,
    (g) => g > 0 && g <= maxGutterBound + GRID_EPSILON,
  ]);
  const fallback = isPrint
    ? COLUMN_POOL_CONFIG.printGutterFallback
    : COLUMN_POOL_CONFIG.webGutterFallback;

  return pickRandomItem(gutterPool, rng, fallback);
};

const applyGutterBounds = (
  candidates: readonly IntegerDivisorCandidate[],
  isGutterXLocked: boolean,
  effBStep: number,
  maxGutterBound: number
): IntegerDivisorCandidate[] => {
  if (isGutterXLocked || candidates.length === 0) {
    return [...candidates];
  }
  return selectFirstNonEmptyTier(candidates, [
    (d) =>
      d.columns === 1 ||
      (d.gutter >= effBStep - GRID_EPSILON &&
        d.gutter <= maxGutterBound + GRID_EPSILON),
    (d) =>
      d.columns === 1 ||
      (d.gutter > 0 && d.gutter <= maxGutterBound + GRID_EPSILON),
    (d) => d.columns === 1 || d.gutter > 0,
  ]);
};

const scoreDivisorCandidate = (
  cand: IntegerDivisorCandidate,
  targetCols: number,
  cadence: SpatialCadence,
  isPrint: boolean,
  minAllMargin: number
): number => {
  let score = Math.max(
    0,
    DIVISOR_SCORE_WEIGHTS.baseColProximity - Math.abs(cand.columns - targetCols)
  );
  if (cand.is8ptAligned) {
    score +=
      cadence === "8pt"
        ? DIVISOR_SCORE_WEIGHTS.aligned8ptCadence8pt
        : DIVISOR_SCORE_WEIGHTS.alignedOther;
  } else if (
    !isPrint &&
    cadence === "4pt" &&
    isMultipleOf(cand.gutter, COLUMN_POOL_CONFIG.cadence4ptStep)
  ) {
    score += DIVISOR_SCORE_WEIGHTS.alignedOther;
  }
  // Favor gutters tighter than the smallest page margin to preserve visual hierarchy.
  if (cand.gutter < minAllMargin) {
    score += DIVISOR_SCORE_WEIGHTS.belowMinMarginBonus;
  }
  return score;
};

interface DivisorSelectionParams {
  effBStep: number;
  isGutterXLocked: boolean;
  maxGutterBound: number;
  minAllMargin: number;
  targetCols: number;
  targetGutter: number;
}

const getPoolDivisors = (
  divisors: readonly IntegerDivisorCandidate[],
  isGutterXLocked: boolean,
  isPrint: boolean,
  cadence: SpatialCadence,
  quantum: number,
  targetGutter: number
): readonly IntegerDivisorCandidate[] => {
  if (isGutterXLocked) {
    const locked = divisors.filter(
      (d) => Math.abs(d.gutter - targetGutter) < GRID_EPSILON
    );
    return locked.length > 0 ? locked : divisors;
  }
  if (!isPrint && cadence !== "free") {
    const cadenceMatched = divisors.filter((d) =>
      isMultipleOf(d.gutter, quantum)
    );
    if (cadenceMatched.length > 0) {
      return cadenceMatched;
    }
  }
  return divisors;
};

const pickRandomDivisor = (
  ctx: RandomizerContext,
  divisors: readonly IntegerDivisorCandidate[],
  params: DivisorSelectionParams
): IntegerDivisorCandidate | undefined => {
  const { isPrint, cadence, quantum, width, rng } = ctx;
  const {
    targetCols,
    targetGutter,
    isGutterXLocked,
    effBStep,
    maxGutterBound,
    minAllMargin,
  } = params;

  const maxRandomCols = getMaxRandomCols(isPrint, width);
  const rawActive = getPoolDivisors(
    divisors,
    isGutterXLocked,
    isPrint,
    cadence,
    quantum,
    targetGutter
  );
  const colsFiltered = rawActive.filter(
    (d) => d.columns >= (isPrint ? 1 : 2) && d.columns <= maxRandomCols
  );
  const activeDivisors = applyGutterBounds(
    colsFiltered.length > 0 ? colsFiltered : rawActive,
    isGutterXLocked,
    effBStep,
    maxGutterBound
  );
  const scored = activeDivisors
    .map((cand) => ({
      cand,
      score: scoreDivisorCandidate(
        cand,
        targetCols,
        cadence,
        isPrint,
        minAllMargin
      ),
    }))
    .sort((a, b) => b.score - a.score);

  const topSlice = scored.slice(0, DIVISOR_SCORE_WEIGHTS.topCandidateSlice);
  return pickRandomItem(topSlice, rng, topSlice[0])?.cand ?? activeDivisors[0];
};

const pickLockedColumnGutter = (
  divisors: readonly IntegerDivisorCandidate[],
  targetCols: number,
  targetGutter: number,
  cadence: SpatialCadence,
  isGutterXLocked: boolean,
  effBStep: number,
  maxGutterBound: number
): number => {
  if (isGutterXLocked) {
    return targetGutter;
  }
  const colMatches = divisors.filter(
    (d) =>
      d.columns === targetCols &&
      (cadence !== "8pt" ||
        isMultipleOf(d.gutter, COLUMN_POOL_CONFIG.cadence8ptStep))
  );
  const [match] = applyGutterBounds(
    colMatches,
    isGutterXLocked,
    effBStep,
    maxGutterBound
  );
  return match ? match.gutter : targetGutter;
};

const resolveDivisorChoice = (
  ctx: RandomizerContext,
  divisors: readonly IntegerDivisorCandidate[],
  params: DivisorSelectionParams,
  isColumnsLocked: boolean
): { chosenCols: number; chosenGutter: number } => {
  const {
    targetCols,
    targetGutter,
    isGutterXLocked,
    effBStep,
    maxGutterBound,
  } = params;
  if (divisors.length === 0) {
    return { chosenCols: targetCols, chosenGutter: targetGutter };
  }
  if (isColumnsLocked) {
    return {
      chosenCols: targetCols,
      chosenGutter: pickLockedColumnGutter(
        divisors,
        targetCols,
        targetGutter,
        ctx.cadence,
        isGutterXLocked,
        effBStep,
        maxGutterBound
      ),
    };
  }
  const selected = pickRandomDivisor(ctx, divisors, params);
  if (!selected) {
    return { chosenCols: targetCols, chosenGutter: targetGutter };
  }
  return {
    chosenCols: selected.columns,
    chosenGutter: isGutterXLocked ? targetGutter : selected.gutter,
  };
};

/** Solves randomized column count and horizontal gutter (`gutterX`) using integer divisors. */
export const solveColumnsAndGutterX = (
  ctx: RandomizerContext,
  patch: Partial<GridState>
): { chosenCols: number; chosenGutter: number } => {
  const { currentState, isPrint, width, rng } = ctx;
  const locks = currentState.lockedFields;
  const mL = patch.marginLeft ?? currentState.marginLeft;
  const mR = patch.marginRight ?? currentState.marginRight;
  const mT = patch.marginTop ?? currentState.marginTop;
  const mB = patch.marginBottom ?? currentState.marginBottom;
  const effBStep = patch.baselineStep ?? currentState.baselineStep;
  const usableW = calcUsableSpan(width, mL, mR, isPrint);
  const minMarginH = Math.min(mL, mR);
  const maxGutterBound = minMarginH > 0 ? minMarginH : Number.POSITIVE_INFINITY;

  const candidateCols = getCandidateCols(isPrint, width);
  const targetCols = locks.columns
    ? currentState.columns
    : pickRandomItem(
        candidateCols,
        rng,
        COLUMN_POOL_CONFIG.webDefaultColsFallback
      );

  const isGutterXLocked = Boolean(locks.gutter || locks.gutterX);
  const targetGutter = isGutterXLocked
    ? currentState.gutterX
    : pickFromGutterPool(ctx, effBStep, maxGutterBound);

  const divisors = findIntegerDivisors(ctx, usableW, targetCols, targetGutter);
  const { chosenCols, chosenGutter } = resolveDivisorChoice(
    ctx,
    divisors,
    {
      targetCols,
      targetGutter,
      isGutterXLocked,
      effBStep,
      maxGutterBound,
      minAllMargin: Math.min(mT, mR, mB, mL),
    },
    Boolean(locks.columns)
  );

  const finalGutter = !isGutterXLocked && chosenCols <= 1 ? 0 : chosenGutter;

  if (!locks.columns) {
    patch.columns = chosenCols;
  }
  if (!isGutterXLocked) {
    patch.gutterX = finalGutter;
  }
  return { chosenCols, chosenGutter: finalGutter };
};
