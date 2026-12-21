/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_EPSILON, r3 } from "../../core/constants";
import { quantizeToStep } from "../../core/quantize";
import type { GridState, SpatialCadence } from "../../core/types";
import { getSpacingCadenceStep } from "../optimizers/cadence";
import { calcUsableSpan } from "../solver/resolve-state";
import {
  pickRandomItem,
  type RandomizerContext,
  type RngFn,
  ROW_POOL_CONFIG,
  safeUnitRng,
} from "./randomizer-config";

interface SnapRowsParams {
  effBStep: number;
  effGutterY: number;
  initialTargetSnapGY: number;
  isGutterYLocked: boolean;
  isPrintSnap: boolean;
  minCell: number;
  minCellH: number;
  usableH: number;
}

interface SnapRowsResult {
  rows?: number;
  targetSnapGY: number;
}

interface NextGutterYParams {
  chosenCols: number;
  chosenGutter: number;
  finalRows: number;
  gyStep: number;
  isGutterXLocked: boolean;
  isPrint: boolean;
  isSnap: boolean;
  minCellH: number;
  targetSnapGY: number;
  usableH: number;
}

const areGuttersEqual = (a: number, b: number): boolean =>
  Math.abs(a - b) < GRID_EPSILON;

const calcMaxFeasibleRows = (
  usableH: number,
  minCellH: number,
  effGutterY: number
): number => {
  const denom = Math.max(GRID_EPSILON, minCellH + effGutterY);
  const raw = Math.floor((usableH + effGutterY + GRID_EPSILON) / denom);
  const maxFeasible = Number.isFinite(raw) ? Math.max(1, raw) : 1;
  return Math.min(ROW_POOL_CONFIG.maxFallbackRows, maxFeasible);
};

// `rows` modules plus `rows - 1` gutters fit in `totalLines` iff `(M + g) * rows - g <= totalLines`,
// giving a max module height in baseline lines of `floor((totalLines + g) / rows) - g`.
const isSnapRowFeasible = (
  totalLines: number,
  rows: number,
  gutterLines: number,
  minLinesPerMod: number
): boolean =>
  rows > 0 &&
  Math.floor((totalLines + gutterLines) / rows) - gutterLines >= minLinesPerMod;

const scoreSnapRowPairs = (
  gCandidates: readonly number[],
  totalLines: number,
  minLinesPerMod: number,
  rng: RngFn
): Array<{ g: number; r: number; score: number }> => {
  const baseRowPool =
    totalLines >= ROW_POOL_CONFIG.denseTotalLinesThreshold
      ? ROW_POOL_CONFIG.dense
      : ROW_POOL_CONFIG.standard;
  const [preferredGutterLines] = ROW_POOL_CONFIG.printSnapGutterLineMultipliers;
  const scoredPairs: Array<{ g: number; r: number; score: number }> = [];

  for (const g of gCandidates) {
    for (const r of baseRowPool) {
      if (!isSnapRowFeasible(totalLines, r, g, minLinesPerMod)) {
        continue;
      }
      const wastedLines = (totalLines + g) % r;
      // Favor a 1-line print gutter to avoid overly sparse vertical rhythm.
      const gBias =
        g === preferredGutterLines ? 0 : ROW_POOL_CONFIG.printGutterGapPenalty;
      scoredPairs.push({
        r,
        g,
        score:
          wastedLines + gBias + safeUnitRng(rng) * ROW_POOL_CONFIG.scoreJitter,
      });
    }
  }
  return scoredPairs.sort((a, b) => a.score - b.score);
};

const solveSnapRowsAndGutterY = (
  ctx: RandomizerContext,
  params: SnapRowsParams
): SnapRowsResult => {
  const { currentState, rng } = ctx;
  const {
    usableH,
    effBStep,
    minCell,
    minCellH,
    initialTargetSnapGY,
    effGutterY,
    isPrintSnap,
    isGutterYLocked,
  } = params;

  const totalLines = Math.floor((usableH + GRID_EPSILON) / effBStep);
  const minLinesPerMod = Math.max(
    1,
    Math.ceil((minCell - GRID_EPSILON) / effBStep)
  );
  const gCandidates: readonly number[] =
    isPrintSnap && !isGutterYLocked
      ? ROW_POOL_CONFIG.printSnapGutterLineMultipliers
      : [Math.max(0, Math.round(effGutterY / effBStep))];

  if (!currentState.lockedFields.rows) {
    const scoredPairs = scoreSnapRowPairs(
      gCandidates,
      totalLines,
      minLinesPerMod,
      rng
    );
    if (scoredPairs.length > 0) {
      const topSlice = scoredPairs.slice(0, ROW_POOL_CONFIG.topCandidateSlice);
      const picked = pickRandomItem(topSlice, rng, scoredPairs[0]);
      if (picked) {
        return {
          rows: picked.r,
          targetSnapGY:
            isPrintSnap && !isGutterYLocked
              ? r3(picked.g * effBStep)
              : initialTargetSnapGY,
        };
      }
      return { targetSnapGY: initialTargetSnapGY };
    }
    return {
      rows: calcMaxFeasibleRows(usableH, minCellH, effGutterY),
      targetSnapGY: initialTargetSnapGY,
    };
  }

  if (isPrintSnap && !isGutterYLocked && currentState.rows > 1) {
    const r = currentState.rows;
    const [bestG] = gCandidates
      .filter((g) => isSnapRowFeasible(totalLines, r, g, minLinesPerMod))
      .sort((a, b) => {
        const diff = ((totalLines + a) % r) - ((totalLines + b) % r);
        return diff === 0 ? a - b : diff;
      });
    if (bestG !== undefined) {
      return { targetSnapGY: r3(bestG * effBStep) };
    }
  }
  return { targetSnapGY: initialTargetSnapGY };
};

const getGutterYStep = (
  isSnap: boolean,
  isPrint: boolean,
  effBStep: number,
  cadence: SpatialCadence
): number => {
  if (isSnap && effBStep > 0) {
    return effBStep;
  }
  return getSpacingCadenceStep(cadence, isPrint);
};

const resolveNextGutterY = (
  currentState: GridState,
  params: NextGutterYParams
): number => {
  const {
    isSnap,
    isPrint,
    isGutterXLocked,
    chosenCols,
    chosenGutter,
    targetSnapGY,
    finalRows,
    minCellH,
    usableH,
    gyStep,
  } = params;

  if (finalRows <= 1) {
    return 0;
  }
  let nextGY =
    chosenCols > 1
      ? chosenGutter
      : Math.min(
          chosenGutter,
          isPrint
            ? ROW_POOL_CONFIG.gutterYPrintSingleColCap
            : ROW_POOL_CONFIG.gutterYWebSingleColCap
        );
  if (isSnap) {
    nextGY = targetSnapGY;
  } else if (isGutterXLocked && currentState.guttersLinked) {
    nextGY = currentState.gutterX;
  }

  if (finalRows * minCellH + (finalRows - 1) * nextGY > usableH) {
    const rawMaxGY = Math.max(
      0,
      (usableH - finalRows * minCellH) / (finalRows - 1)
    );
    const maxGY = quantizeToStep(rawMaxGY, gyStep, "floor");
    return Math.max(0, Math.min(nextGY, maxGY));
  }
  return nextGY;
};

const resolveGuttersLinked = (
  currentState: GridState,
  patch: Partial<GridState>,
  isPrintSnap: boolean,
  isGutterXLocked: boolean,
  isGutterYLocked: boolean,
  chosenGutter: number
): void => {
  if (isPrintSnap) {
    patch.guttersLinked = false;
    return;
  }
  if (!(isGutterXLocked || isGutterYLocked)) {
    patch.guttersLinked = areGuttersEqual(
      patch.gutterX ?? chosenGutter,
      patch.gutterY ?? chosenGutter
    );
    return;
  }
  if (currentState.guttersLinked) {
    const finalGX = patch.gutterX ?? currentState.gutterX;
    const finalGY = patch.gutterY ?? currentState.gutterY;
    if (!areGuttersEqual(finalGX, finalGY)) {
      patch.guttersLinked = false;
    }
  }
};

const computeInitialTargetSnapGY = (
  chosenGutter: number,
  isPrintSnap: boolean,
  isSnap: boolean,
  effBStep: number,
  rng: RngFn
): number => {
  if (isPrintSnap) {
    const [oneLineMult, twoLineMult] =
      ROW_POOL_CONFIG.printSnapGutterLineMultipliers;
    const lineMult =
      safeUnitRng(rng) < ROW_POOL_CONFIG.printOneLineGutterProb
        ? oneLineMult
        : twoLineMult;
    return r3(lineMult * effBStep);
  }
  if (isSnap && effBStep > 0) {
    return Math.max(effBStep, quantizeToStep(chosenGutter, effBStep, "round"));
  }
  return chosenGutter;
};

const pickStrictRows = (
  usableH: number,
  minCellH: number,
  effGutterY: number,
  rng: RngFn
): number => {
  const feasibleRows = ROW_POOL_CONFIG.standard.filter(
    (r) => r * minCellH + (r - 1) * effGutterY <= usableH + GRID_EPSILON
  );
  if (feasibleRows.length > 0) {
    return pickRandomItem(feasibleRows, rng, feasibleRows[0]);
  }
  return calcMaxFeasibleRows(usableH, minCellH, effGutterY);
};

/** Solves randomized row count, vertical gutter (`gutterY`), and `guttersLinked` state. */
export const solveRowsAndGutterY = (
  ctx: RandomizerContext,
  patch: Partial<GridState>,
  chosenCols: number,
  chosenGutter: number
): void => {
  const { currentState, isPrint, cadence, limits, height, rng } = ctx;
  const locks = currentState.lockedFields;
  const mT = patch.marginTop ?? currentState.marginTop;
  const mB = patch.marginBottom ?? currentState.marginBottom;
  const effBStep = patch.baselineStep ?? currentState.baselineStep;
  const usableH = calcUsableSpan(height, mT, mB, isPrint);
  const isSnap = currentState.engineMode !== "strict";
  const isPrintSnap = isPrint && isSnap;
  const isGutterXLocked = Boolean(locks.gutter || locks.gutterX);
  const isGutterYLocked = Boolean(locks.gutter || locks.gutterY);
  const minCellH =
    isSnap && effBStep > 0
      ? Math.max(1, Math.ceil((limits.minCell - GRID_EPSILON) / effBStep)) *
        effBStep
      : limits.minCell;

  let targetSnapGY = computeInitialTargetSnapGY(
    chosenGutter,
    isPrintSnap,
    isSnap,
    effBStep,
    rng
  );
  const effGutterY = isGutterYLocked ? currentState.gutterY : targetSnapGY;

  if (isSnap && effBStep > 0) {
    const { rows: snappedRows, targetSnapGY: nextSnapGY } =
      solveSnapRowsAndGutterY(ctx, {
        usableH,
        effBStep,
        minCell: limits.minCell,
        minCellH,
        initialTargetSnapGY: targetSnapGY,
        effGutterY,
        isPrintSnap,
        isGutterYLocked,
      });
    if (snappedRows !== undefined) {
      patch.rows = snappedRows;
    }
    targetSnapGY = nextSnapGY;
  } else if (!locks.rows) {
    // Also serves as safe fallback when snap mode receives a non-positive baselineStep.
    patch.rows = pickStrictRows(usableH, minCellH, effGutterY, rng);
  }

  const finalRows = patch.rows ?? currentState.rows;
  if (!isGutterYLocked) {
    const gyStep = getGutterYStep(isSnap, isPrint, effBStep, cadence);
    patch.gutterY = r3(
      resolveNextGutterY(currentState, {
        isSnap,
        isPrint,
        isGutterXLocked,
        chosenCols,
        chosenGutter,
        targetSnapGY,
        finalRows,
        minCellH,
        usableH,
        gyStep,
      })
    );
  }

  resolveGuttersLinked(
    currentState,
    patch,
    isPrintSnap,
    isGutterXLocked,
    isGutterYLocked,
    chosenGutter
  );
};
