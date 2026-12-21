/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  GRID_EPSILON,
  getGridLimits,
  MM_PER_PT,
  r3,
  roundHalfStep,
} from "../core/constants";
import { quantizeToStep } from "../core/quantize";
import type { GridScene, GridState } from "../core/types";
import {
  computeMaxSteppedGutter,
  getBaselineCadenceStep,
  getSpacingCadenceStep,
} from "../engine/optimizers/cadence";

/** Dynamic bounds and step values for margin UI controls. */
export interface MarginFieldLimits {
  maxBottom: number;
  maxLeft: number;
  maxRight: number;
  maxSymH: number;
  maxSymV: number;
  maxTop: number;
  stepVal: number;
  unit: "px" | "mm";
}

/** Dynamic bounds and step values for gutter UI controls. */
export interface GutterFieldLimits {
  effMaxGutterX: number;
  effMaxGutterY: number;
  isPrintSnap: boolean;
  maxGutterX: number;
  maxGutterY: number;
  maxLinkedGutter: number;
  maxRowLines: number;
  rowStepVal: number;
  stepVal: number;
  unit: "px" | "mm";
}

/** Dynamic bounds, step, and display values for baseline UI controls. */
export interface BaselineFieldLimits {
  displayValue: number;
  isPrint: boolean;
  maxBaseline: number;
  minBaseline: number;
  solvedDisplayValue: number;
  stepVal: number;
  unit: "pt" | "px";
}

const snapMarginFloor = (
  span: number,
  stepVal: number,
  maxMargin: number
): number => {
  if (!Number.isFinite(span)) {
    return 0;
  }
  return Math.min(
    maxMargin,
    Math.max(0, quantizeToStep(span, stepVal, "floor"))
  );
};

const computeAxisMarginBounds = (params: {
  canvasDim: number;
  isLinked: boolean;
  maxMargin: number;
  maxSym: number;
  minUsable: number;
  oppositeMargin: number;
  startMargin: number;
  stepVal: number;
}): [number, number] => {
  if (params.isLinked) {
    return [params.maxSym, params.maxSym];
  }
  const safeStart = Number.isFinite(params.startMargin)
    ? Math.max(0, params.startMargin)
    : 0;
  const safeOpposite = Number.isFinite(params.oppositeMargin)
    ? Math.max(0, params.oppositeMargin)
    : 0;
  return [
    snapMarginFloor(
      params.canvasDim - safeOpposite - params.minUsable,
      params.stepVal,
      params.maxMargin
    ),
    snapMarginFloor(
      params.canvasDim - safeStart - params.minUsable,
      params.stepVal,
      params.maxMargin
    ),
  ];
};

const computeUsableSpan = (
  formatDim: number,
  marginStart: number,
  marginEnd: number,
  minCell: number
): number => {
  const raw = formatDim - (marginStart + marginEnd);
  return Number.isFinite(raw) ? Math.max(minCell, raw) : minCell;
};

const resolveRowGutterStep = (
  isSnap: boolean,
  isMm: boolean,
  minBaseline: number,
  baselineStep: number,
  spacingStep: number
): number => {
  if (!isSnap) {
    return spacingStep;
  }
  const safeBaseline =
    Number.isFinite(baselineStep) && baselineStep > 0
      ? baselineStep
      : minBaseline;
  if (isMm) {
    return Math.max(minBaseline, safeBaseline);
  }
  return Math.max(minBaseline, Math.round(safeBaseline));
};

/**
 * Computes maximum allowed margin values and step increments for the current artboard.
 */
export const computeMarginFieldLimits = (
  state: GridState,
  sc: GridScene
): MarginFieldLimits => {
  const isMm = sc.format.unit === "mm";
  const { maxMargin, minUsable } = getGridLimits(isMm);
  const stepVal = getSpacingCadenceStep(state.spatialCadence, isMm);
  const locks = state.lockedFields;

  const symV =
    state.marginLinkV &&
    !locks.margin &&
    !locks.marginTop &&
    !locks.marginBottom;
  const symH =
    state.marginLinkH &&
    !locks.margin &&
    !locks.marginLeft &&
    !locks.marginRight;

  const maxSymV = snapMarginFloor(
    (sc.format.height - minUsable) / 2,
    stepVal,
    maxMargin
  );
  const maxSymH = snapMarginFloor(
    (sc.format.width - minUsable) / 2,
    stepVal,
    maxMargin
  );

  // Use raw state margins (rather than solved sc.margins) so unlinked controls
  // bound against the user's configured opposite margin before remainder absorption.
  const [maxTop, maxBottom] = computeAxisMarginBounds({
    canvasDim: sc.format.height,
    isLinked: symV,
    maxMargin,
    maxSym: maxSymV,
    minUsable,
    oppositeMargin: state.marginBottom,
    startMargin: state.marginTop,
    stepVal,
  });
  const [maxLeft, maxRight] = computeAxisMarginBounds({
    canvasDim: sc.format.width,
    isLinked: symH,
    maxMargin,
    maxSym: maxSymH,
    minUsable,
    oppositeMargin: state.marginRight,
    startMargin: state.marginLeft,
    stepVal,
  });

  return {
    unit: sc.format.unit,
    stepVal,
    maxTop,
    maxBottom,
    maxLeft,
    maxRight,
    maxSymV,
    maxSymH,
  };
};

/**
 * Computes maximum allowed gutter sizes, baseline row-line limits, and step increments.
 */
export const computeGutterFieldLimits = (
  state: GridState,
  sc: GridScene
): GutterFieldLimits => {
  const isMm = sc.format.unit === "mm";
  const isSnap = state.engineMode !== "strict";
  const isPrintSnap = isMm && isSnap;
  const { minCell, minBaseline, maxGutterUi } = getGridLimits(isMm);
  const stepVal = getSpacingCadenceStep(state.spatialCadence, isMm);
  const rowStepVal = resolveRowGutterStep(
    isSnap,
    isMm,
    minBaseline,
    sc.baseline.step,
    stepVal
  );

  const locks = state.lockedFields;
  const usableW = computeUsableSpan(
    sc.format.width,
    sc.margins.left,
    sc.margins.right,
    minCell
  );
  const usableH = computeUsableSpan(
    sc.format.height,
    sc.margins.top,
    sc.margins.bottom,
    minCell
  );
  const numCols = Math.max(1, sc.columns.length);
  const numRows = Math.max(1, sc.rows.length);

  const minCellH = isSnap
    ? Math.max(rowStepVal, quantizeToStep(minCell, rowStepVal, "ceil"))
    : minCell;

  const maxGutterX = computeMaxSteppedGutter(
    usableW,
    numCols,
    minCell,
    maxGutterUi,
    stepVal
  );
  const maxGutterY = computeMaxSteppedGutter(
    usableH,
    numRows,
    minCellH,
    maxGutterUi,
    rowStepVal
  );
  const maxRowLines = isPrintSnap
    ? Math.max(0, Math.floor(maxGutterY / rowStepVal + GRID_EPSILON))
    : 0;
  const maxLinkedGutter = Math.min(maxGutterX, maxGutterY);
  const useLinkedCap =
    !isPrintSnap &&
    state.guttersLinked &&
    !locks.gutter &&
    !locks.gutterX &&
    !locks.gutterY;

  return {
    isPrintSnap,
    unit: sc.format.unit,
    stepVal,
    rowStepVal,
    maxGutterX,
    maxGutterY,
    maxLinkedGutter,
    maxRowLines,
    effMaxGutterX: useLinkedCap ? maxLinkedGutter : maxGutterX,
    effMaxGutterY: useLinkedCap ? maxLinkedGutter : maxGutterY,
  };
};

/** Converts a vertical gutter value in format units to integer baseline line count. */
export const gutterYToBaselineLines = (
  gutterY: number,
  baselineStep: number
): number => {
  if (!(Number.isFinite(baselineStep) && baselineStep > 0)) {
    return 0;
  }
  return Math.max(0, Math.round(gutterY / baselineStep));
};

/** Converts an integer baseline line count to a quantized vertical gutter value. */
export const baselineLinesToGutterY = (
  lines: number,
  baselineStep: number
): number => {
  if (
    !(
      Number.isFinite(lines) &&
      Number.isFinite(baselineStep) &&
      baselineStep > 0
    )
  ) {
    return 0;
  }
  // Store at 3-decimal precision so mm baseline steps round-trip cleanly back to lines.
  return r3(Math.max(0, lines) * baselineStep);
};

const PRINT_PT_STEP = 0.5;

/** Computes domain-aware limits and display values (`pt` for print, `px` for web) for baseline controls. */
export const computeBaselineFieldLimits = (
  state: GridState,
  sc: GridScene
): BaselineFieldLimits => {
  const isPrint = sc.format.unit === "mm";
  const unit: "pt" | "px" = isPrint ? "pt" : "px";
  const limits = getGridLimits(isPrint);
  const stepVal = isPrint
    ? PRINT_PT_STEP
    : getBaselineCadenceStep(state.spatialCadence, isPrint);

  const minBaseline = isPrint
    ? Math.ceil((limits.minBaseline / MM_PER_PT) * 2) / 2
    : stepVal;
  const maxBaseline = isPrint
    ? Math.floor((limits.maxBaseline / MM_PER_PT) * 2) / 2
    : limits.maxBaseline;

  const displayValue = isPrint
    ? roundHalfStep(state.baselineStep / MM_PER_PT)
    : state.baselineStep;
  const solvedDisplayValue = isPrint
    ? roundHalfStep(sc.baseline.step / MM_PER_PT)
    : sc.baseline.step;

  return {
    isPrint,
    unit,
    stepVal,
    minBaseline,
    maxBaseline,
    displayValue,
    solvedDisplayValue,
  };
};
