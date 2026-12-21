/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  BASELINE_ALIGNMENT_TOLERANCE,
  DEFAULT_BASELINE_STEP,
  type DomainGridLimits,
  GRID_EPSILON,
  getGridLimits,
  r2,
  r3,
  SUBPIXEL_TOLERANCE,
} from "../../core/constants";
import type {
  GridColumn,
  GridDiagnosticReason,
  GridRow,
  GridScene,
  GridState,
  LockFieldKey,
  MathMetrics,
} from "../../core/types";
import { getFormat, resolveFormatId } from "../../presets/resolve-format";
import { LatticeSolver } from "./lattice-solver";
import {
  buildMarginLock,
  calcUsableSpan,
  getEffectiveState,
  isMarginAxisSynced,
  normMargin,
  resolveTargetGutterX,
  resolveTargetGutterY,
} from "./resolve-state";
import { withSceneCache } from "./scene-cache";

interface TargetMargins {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface ResolvedGridInputs {
  bStep: number;
  colsCount: number;
  effectiveGutterX: number;
  effectiveGutterY: number;
  isStrict: boolean;
  locks: Partial<Record<LockFieldKey, boolean>>;
  rowsCount: number;
  targetMargins: TargetMargins;
}

const clampCount = (raw: number, maxCount: number): number => {
  if (!Number.isFinite(raw)) {
    return 1;
  }
  return Math.max(1, Math.min(maxCount, Math.floor(raw)));
};

const resolveBaselineStep = (
  raw: number,
  isPrint: boolean,
  limits: DomainGridLimits
): number => {
  const defaultStep = isPrint
    ? DEFAULT_BASELINE_STEP.print
    : DEFAULT_BASELINE_STEP.web;
  const safe = Number.isFinite(raw) && raw > 0 ? raw : defaultStep;
  const snapped = isPrint ? r3(safe) : Math.round(safe);
  return Math.max(limits.minBaseline, Math.min(limits.maxBaseline, snapped));
};

const resolveGridInputs = (
  resolved: GridState,
  isPrint: boolean,
  limits: DomainGridLimits
): ResolvedGridInputs => {
  const isStrict = resolved.engineMode === "strict";
  const locks = resolved.lockedFields;
  const syncH = isMarginAxisSynced(resolved, "h");
  const syncV = isMarginAxisSynced(resolved, "v");

  const leftMargin = normMargin(resolved.marginLeft, isPrint);
  const topMargin = normMargin(resolved.marginTop, isPrint);
  const targetMargins: TargetMargins = {
    top: topMargin,
    right: syncH ? leftMargin : normMargin(resolved.marginRight, isPrint),
    bottom: syncV ? topMargin : normMargin(resolved.marginBottom, isPrint),
    left: leftMargin,
  };

  const colsCount = clampCount(resolved.columns, limits.maxColumns);
  const rowsCount = clampCount(resolved.rows, limits.maxRows);
  const bStep = resolveBaselineStep(resolved.baselineStep, isPrint, limits);

  const isPrintSnap = isPrint && !isStrict;
  const effectiveGutterX =
    colsCount > 1 ? resolveTargetGutterX(resolved, isPrint) : 0;
  const effectiveGutterY =
    rowsCount > 1 ? resolveTargetGutterY(resolved, isPrint, isPrintSnap) : 0;

  return {
    bStep,
    colsCount,
    effectiveGutterX,
    effectiveGutterY,
    isStrict,
    locks,
    rowsCount,
    targetMargins,
  };
};

const buildAxisTracks = (
  count: number,
  startPos: number,
  fixedCoord: number,
  cellSize: number,
  fixedSize: number,
  gutter: number,
  horizontal: boolean
): GridColumn[] => {
  const tracks: GridColumn[] = [];
  let cursor = startPos;
  for (let i = 0; i < count; i += 1) {
    tracks.push(
      horizontal
        ? { x: r3(cursor), y: fixedCoord, width: cellSize, height: fixedSize }
        : { x: fixedCoord, y: r3(cursor), width: fixedSize, height: cellSize }
    );
    cursor += cellSize + gutter;
  }
  return tracks;
};

const computeAlignedLineCount = (
  value: number,
  bStep: number,
  enabled: boolean,
  allowZero = false
): number | null => {
  if (!enabled || bStep <= 0) {
    return null;
  }
  const raw = value / bStep;
  const rounded = Math.round(raw);
  const validCount = allowZero ? rounded >= 0 : rounded > 0;
  // Uses BASELINE_ALIGNMENT_TOLERANCE (1e-3) rather than GRID_EPSILON because
  // module/gutter heights rounded via r3() can differ from exact multiples by ~5e-4.
  if (validCount && Math.abs(raw - rounded) < BASELINE_ALIGNMENT_TOLERANCE) {
    return rounded;
  }
  return null;
};

const buildDiagnostics = (
  cellW: number,
  cellH: number,
  minCell: number,
  unit: string,
  latticeFallback: boolean,
  lockedAxisAdjusted?: { horizontal: boolean; vertical: boolean }
): GridDiagnosticReason[] => {
  const reasons: GridDiagnosticReason[] = [];
  const hitWidth = cellW <= minCell + SUBPIXEL_TOLERANCE;
  const hitHeight = cellH <= minCell + SUBPIXEL_TOLERANCE;

  if (hitWidth || hitHeight) {
    reasons.push({
      severity: "degraded",
      code: "MODULE_FLOOR_CLAMP",
      params: { hitHeight, hitWidth, minCell, unit },
    });
  }

  if (latticeFallback) {
    reasons.push({
      severity: "degraded",
      code: "LATTICE_SEARCH_EXHAUSTED",
    });
  }

  if (lockedAxisAdjusted?.horizontal || lockedAxisAdjusted?.vertical) {
    reasons.push({
      severity: "info",
      code: "LOCKED_MARGIN_REMAINDER",
      params: {
        horizontal: Boolean(lockedAxisAdjusted.horizontal),
        vertical: Boolean(lockedAxisAdjusted.vertical),
      },
    });
  }

  return reasons;
};

const computeMathMetrics = (
  usableW: number,
  actualGridW: number,
  colsCount: number,
  cellW: number,
  activeGutterX: number,
  latticeFallback: boolean,
  unitStep: number
): MathMetrics => {
  const totalGutterW = (colsCount - 1) * activeGutterX;
  const netContentW = r3(usableW - totalGutterW);
  if (latticeFallback || netContentW <= 0) {
    return {
      remainder: r3(Math.max(0, usableW - actualGridW)),
      rawColumnWidth: cellW,
    };
  }

  const netSteps = netContentW / unitStep;
  const rawRemSteps = colsCount > 0 ? netSteps % colsCount : 0;
  const isZeroRem =
    Math.abs(rawRemSteps) < SUBPIXEL_TOLERANCE ||
    Math.abs(rawRemSteps - colsCount) < SUBPIXEL_TOLERANCE;
  const remSteps = isZeroRem ? 0 : rawRemSteps;

  return {
    remainder: r3(remSteps * unitStep),
    rawColumnWidth: r3(netContentW / colsCount),
  };
};

/**
 * Computes the complete `GridScene` geometry and diagnostics without caching.
 * Prefer this in optimizers and randomizers that probe ephemeral `GridState` patches.
 */
export const solveSceneUncached = (
  state: GridState,
  targetFormatId: string | null = null
): GridScene => {
  const fid = resolveFormatId(state, targetFormatId);
  const resolved = getEffectiveState(state, fid);
  const fmt = getFormat(state, fid);
  const { width: W, height: H, unit } = fmt;
  const isPrint = state.domain === "print";
  const limits = getGridLimits(isPrint);
  const { minCell, unitStep } = limits;

  const {
    bStep,
    colsCount,
    effectiveGutterX,
    effectiveGutterY,
    isStrict,
    locks,
    rowsCount,
    targetMargins,
  } = resolveGridInputs(resolved, isPrint, limits);

  const usableW = calcUsableSpan(
    W,
    targetMargins.left,
    targetMargins.right,
    isPrint
  );
  const usableH = calcUsableSpan(
    H,
    targetMargins.top,
    targetMargins.bottom,
    isPrint
  );

  const lattice = LatticeSolver.solve({
    usableW,
    usableH,
    W,
    H,
    colsCount,
    rowsCount,
    gutterXTarget: effectiveGutterX,
    gutterYTarget: effectiveGutterY,
    marginTarget: {
      t: targetMargins.top,
      r: targetMargins.right,
      b: targetMargins.bottom,
      l: targetMargins.left,
    },
    bStep,
    isPrint,
    // Strict mode bypasses vertical baseline-lattice snapping so rows fit freely.
    lockY: !isStrict,
    marginLock: buildMarginLock(locks),
  });

  const cellW = r3(lattice.cellW);
  const cellH = r3(lattice.cellH);
  const solvedGutterX = r3(lattice.gutterX);
  const solvedGutterY = r3(lattice.gutterY);
  const actualGridW = r3(lattice.actualGridW);
  const actualGridH = r3(lattice.actualGridH);
  const mL = r3(lattice.mL);
  const mR = r3(lattice.mR);
  const mT = r3(lattice.mT);
  const mB = r3(lattice.mB);
  const latticeFallback = Boolean(lattice.score.fallback);
  const innerBox = { x: mL, y: mT, width: actualGridW, height: actualGridH };

  const columns: GridColumn[] = buildAxisTracks(
    colsCount,
    innerBox.x,
    innerBox.y,
    cellW,
    innerBox.height,
    solvedGutterX,
    true
  );
  const rows: GridRow[] = buildAxisTracks(
    rowsCount,
    innerBox.y,
    innerBox.x,
    cellH,
    innerBox.width,
    solvedGutterY,
    false
  );

  const canSnapBaseline = !(isStrict || latticeFallback);
  // GRID_EPSILON prevents IEEE-754 under-stepping when actualGridH is an exact multiple of bStep.
  const baselineLinesCount = Math.floor((actualGridH + GRID_EPSILON) / bStep);
  const linesPerModule = computeAlignedLineCount(cellH, bStep, canSnapBaseline);
  const gutterLines = computeAlignedLineCount(
    solvedGutterY,
    bStep,
    rowsCount > 1 && canSnapBaseline,
    true
  );

  const modAspect = cellH > 0 ? r2(cellW / cellH) : 1;
  const reasons = buildDiagnostics(
    cellW,
    cellH,
    minCell,
    unit,
    latticeFallback,
    lattice.lockedAxisAdjusted
  );
  // In fallback mode, direct-fit may alter the horizontal gutter, so remainder is
  // measured against solvedGutterX rather than the user's target effectiveGutterX.
  const mathMetrics = computeMathMetrics(
    usableW,
    actualGridW,
    colsCount,
    cellW,
    latticeFallback ? solvedGutterX : effectiveGutterX,
    latticeFallback,
    unitStep
  );

  return {
    format: fmt,
    resolvedState: resolved,
    engineMode: resolved.engineMode,
    margins: { top: mT, right: mR, bottom: mB, left: mL, innerBox },
    diagnostics: { reasons },
    columns,
    rows,
    cellW,
    cellH,
    gutterX: solvedGutterX,
    gutterY: solvedGutterY,
    baseline: {
      step: bStep,
      totalLines: baselineLinesCount,
      linesPerModule,
      gutterLines,
    },
    modAspect,
    mathMetrics,
  };
};

/** Computes the complete, cached `GridScene` geometry and diagnostics for a state and format. */
export const solveScene = (
  state: GridState,
  targetFormatId: string | null = null
): GridScene => {
  const fid = resolveFormatId(state, targetFormatId);
  return withSceneCache(state, fid, () => solveSceneUncached(state, fid));
};
