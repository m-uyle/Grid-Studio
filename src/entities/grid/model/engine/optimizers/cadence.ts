/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type DomainGridLimits,
  GRID_EPSILON,
  getGridLimits,
  r3,
} from "../../core/constants";
import type {
  GridState,
  ResolvedFormat,
  SpatialCadence,
} from "../../core/types";
import { getFormat } from "../../presets/resolve-format";

export type CadenceArea = "margins" | "gutters" | "baseline";

export interface CadenceAudit {
  baselineOff: boolean;
  bStep: number;
  cadence: SpatialCadence;
  canAlignUnlocked: boolean;
  guttersOff: boolean;
  isAligned: boolean;
  isEnforced: boolean;
  lockedOffAreas: CadenceArea[];
  marginsOff: boolean;
  offAreas: CadenceArea[];
  step: number;
  unlockedOffAreas: CadenceArea[];
}

export interface CadenceSnapResult {
  changedAreas: CadenceArea[];
  lockedSkippedAreas: CadenceArea[];
  patch: Partial<GridState>;
}

interface CadenceContext {
  effGX: number;
  effGY: number;
  effMB: number;
  effML: number;
  effMR: number;
  effMT: number;
  lockBaseline: boolean;
  lockGX: boolean;
  lockGY: boolean;
  lockMB: boolean;
  lockML: boolean;
  lockMR: boolean;
  lockMT: boolean;
}

interface MarginSnapOutcome {
  changed: boolean;
  lockedOff: boolean;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  marginTop: number;
}

interface GutterSnapOutcome {
  changed: boolean;
  gutterX: number;
  gutterY: number;
  lockedOff: boolean;
}

const PRINT_CADENCE_STEP = 0.5;

const CADENCE_STEPS: Record<
  SpatialCadence,
  { baseline: number; spacing: number }
> = {
  free: { spacing: 1, baseline: 1 },
  "4pt": { spacing: 4, baseline: 2 },
  "8pt": { spacing: 8, baseline: 4 },
};

export const isOnLattice = (value: number, step: number, min = 0): boolean => {
  if (!Number.isFinite(value)) {
    return false;
  }
  if (step <= 0) {
    return true;
  }
  const ratio = (value - min) / step;
  return Math.abs(ratio - Math.round(ratio)) < GRID_EPSILON;
};

const getCadenceStepByKind = (
  cadence: SpatialCadence | undefined,
  isPrint: boolean,
  kind: "spacing" | "baseline"
): number => {
  if (isPrint) {
    return PRINT_CADENCE_STEP;
  }
  return CADENCE_STEPS[cadence ?? "free"][kind];
};

/** Returns the spacing step (margins & gutters) for the given cadence and domain. */
export const getSpacingCadenceStep = (
  cadence: SpatialCadence | undefined,
  isPrint: boolean
): number => getCadenceStepByKind(cadence, isPrint, "spacing");

/** Returns the baseline grid step for the given cadence and domain. */
export const getBaselineCadenceStep = (
  cadence: SpatialCadence | undefined,
  isPrint: boolean
): number => getCadenceStepByKind(cadence, isPrint, "baseline");

/** Computes the maximum stepped gutter size allowed by usable space and cell count. */
export const computeMaxSteppedGutter = (
  usableSize: number,
  count: number,
  minCellSize: number,
  maxGutterUi: number,
  step: number
): number => {
  const safeCount = Math.max(1, count);
  const rawMax =
    safeCount > 1
      ? (usableSize - minCellSize * safeCount) / (safeCount - 1)
      : maxGutterUi;
  const safeStep = step > 0 ? step : 1;
  const stepped = r3(Math.floor(rawMax / safeStep + GRID_EPSILON) * safeStep);
  return Math.max(0, Math.min(maxGutterUi, stepped));
};

const snapToLattice = (
  value: number,
  step: number,
  min = 0,
  max = Number.POSITIVE_INFINITY
): number => {
  const safeVal = Number.isFinite(value) ? value : min;
  const safeMax = Math.max(min, max);
  if (step <= 0) {
    return r3(Math.max(min, Math.min(safeMax, safeVal)));
  }
  const minAligned = Math.ceil((min - GRID_EPSILON) / step) * step;
  const maxAligned = Math.floor((safeMax + GRID_EPSILON) / step) * step;
  if (maxAligned < minAligned) {
    return r3(Math.max(min, Math.min(safeMax, safeVal)));
  }
  const snapped = Math.round(safeVal / step) * step;
  const clamped = Math.max(minAligned, Math.min(maxAligned, snapped));
  return r3(clamped);
};

const resolveCadenceContext = (state: GridState): CadenceContext => {
  const locks = state.lockedFields;
  const lockAllMargins = Boolean(locks.margin);
  const lockMT = lockAllMargins || Boolean(locks.marginTop);
  const lockMB = lockAllMargins || Boolean(locks.marginBottom);
  const lockML = lockAllMargins || Boolean(locks.marginLeft);
  const lockMR = lockAllMargins || Boolean(locks.marginRight);

  const lockAllGutters = Boolean(locks.gutter);
  const lockGX = lockAllGutters || Boolean(locks.gutterX);
  const lockGY = lockAllGutters || Boolean(locks.gutterY);

  const syncH = Boolean(state.marginLinkH) && !lockML && !lockMR;
  const syncV = Boolean(state.marginLinkV) && !lockMT && !lockMB;
  const syncG = Boolean(state.guttersLinked) && !lockGX && !lockGY;

  return {
    effMT: state.marginTop,
    effMB: syncV ? state.marginTop : state.marginBottom,
    effML: state.marginLeft,
    effMR: syncH ? state.marginLeft : state.marginRight,
    effGX: state.gutterX,
    effGY: syncG ? state.gutterX : state.gutterY,
    lockMT,
    lockMB,
    lockML,
    lockMR,
    lockGX,
    lockGY,
    lockBaseline: Boolean(locks.baseline),
  };
};

const maxSteppedFloor = (available: number, step: number): number =>
  Math.max(0, Math.floor((available + GRID_EPSILON) / step) * step);

const snapMarginAxis = (params: {
  canvasDim: number;
  first: number;
  linked: boolean;
  lockFirst: boolean;
  lockSecond: boolean;
  maxMargin: number;
  minContent: number;
  second: number;
  step: number;
}): [number, number] => {
  const {
    canvasDim,
    first,
    linked,
    lockFirst,
    lockSecond,
    maxMargin,
    minContent,
    second,
    step,
  } = params;

  if (linked && !lockFirst && !lockSecond) {
    const maxPair = Math.min(
      maxMargin,
      maxSteppedFloor((canvasDim - minContent) / 2, step)
    );
    const snapped = snapToLattice(first, step, 0, maxPair);
    return [snapped, snapped];
  }

  let nextFirst = first;
  if (!lockFirst) {
    const maxFirst = maxSteppedFloor(
      canvasDim - (lockSecond ? second : 0) - minContent,
      step
    );
    nextFirst = snapToLattice(first, step, 0, maxFirst);
  }

  let nextSecond = second;
  if (!lockSecond) {
    const maxSecond = maxSteppedFloor(canvasDim - nextFirst - minContent, step);
    nextSecond = snapToLattice(second, step, 0, maxSecond);
  }

  if (
    !(lockFirst || lockSecond) &&
    nextFirst + nextSecond > canvasDim - minContent
  ) {
    const maxFirstAfter = maxSteppedFloor(
      canvasDim - minContent - nextSecond,
      step
    );
    nextFirst = Math.min(nextFirst, maxFirstAfter);
  }

  return [nextFirst, nextSecond];
};

const snapMargins = (
  ctx: CadenceContext,
  state: GridState,
  fmt: ResolvedFormat,
  limits: DomainGridLimits,
  step: number
): MarginSnapOutcome => {
  const [marginTop, marginBottom] = snapMarginAxis({
    first: ctx.effMT,
    second: ctx.effMB,
    linked: state.marginLinkV,
    lockFirst: ctx.lockMT,
    lockSecond: ctx.lockMB,
    canvasDim: fmt.height,
    minContent: limits.minUsable,
    maxMargin: limits.maxMargin,
    step,
  });

  const [marginLeft, marginRight] = snapMarginAxis({
    first: ctx.effML,
    second: ctx.effMR,
    linked: state.marginLinkH,
    lockFirst: ctx.lockML,
    lockSecond: ctx.lockMR,
    canvasDim: fmt.width,
    minContent: limits.minUsable,
    maxMargin: limits.maxMargin,
    step,
  });

  const changed =
    marginTop !== state.marginTop ||
    marginBottom !== state.marginBottom ||
    marginLeft !== state.marginLeft ||
    marginRight !== state.marginRight;

  const lockedOff =
    (ctx.lockMT && !isOnLattice(marginTop, step, 0)) ||
    (ctx.lockMB && !isOnLattice(marginBottom, step, 0)) ||
    (ctx.lockML && !isOnLattice(marginLeft, step, 0)) ||
    (ctx.lockMR && !isOnLattice(marginRight, step, 0));

  return {
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    changed,
    lockedOff,
  };
};

const snapGutters = (
  ctx: CadenceContext,
  state: GridState,
  fmt: ResolvedFormat,
  limits: DomainGridLimits,
  margins: MarginSnapOutcome,
  step: number
): GutterSnapOutcome => {
  const usableW = Math.max(
    limits.minCell,
    fmt.width - (margins.marginLeft + margins.marginRight)
  );
  const usableH = Math.max(
    limits.minCell,
    fmt.height - (margins.marginTop + margins.marginBottom)
  );
  const maxGX = computeMaxSteppedGutter(
    usableW,
    state.columns,
    limits.minCell,
    limits.maxGutterUi,
    step
  );
  const maxGY = computeMaxSteppedGutter(
    usableH,
    state.rows,
    limits.minCell,
    limits.maxGutterUi,
    step
  );

  let gutterX = ctx.effGX;
  let gutterY = ctx.effGY;

  if (state.guttersLinked && !ctx.lockGX && !ctx.lockGY) {
    const snapped = snapToLattice(ctx.effGX, step, 0, Math.min(maxGX, maxGY));
    gutterX = snapped;
    gutterY = snapped;
  } else {
    if (!ctx.lockGX) {
      gutterX = snapToLattice(ctx.effGX, step, 0, maxGX);
    }
    if (!ctx.lockGY) {
      gutterY = snapToLattice(ctx.effGY, step, 0, maxGY);
    }
  }

  const changed = gutterX !== state.gutterX || gutterY !== state.gutterY;
  const lockedOff =
    (ctx.lockGX && !isOnLattice(gutterX, step, 0)) ||
    (ctx.lockGY && !isOnLattice(gutterY, step, 0));

  return { gutterX, gutterY, changed, lockedOff };
};

const evaluateSpacingArea = (
  area: CadenceArea,
  checks: [number, boolean][],
  step: number
): { area: CadenceArea; canFix: boolean; isOff: boolean } => ({
  area,
  isOff: checks.some(([v]) => !isOnLattice(v, step, 0)),
  canFix: checks.some(([v, locked]) => !(locked || isOnLattice(v, step, 0))),
});

/** Audits whether margins, gutters, and baseline align to the active spatial cadence. */
export const auditCadence = (state: GridState): CadenceAudit => {
  const isPrint = state.domain === "print";
  const cadence: SpatialCadence = isPrint ? "free" : state.spatialCadence;
  const step = getSpacingCadenceStep(cadence, isPrint);
  const bStep = getBaselineCadenceStep(cadence, isPrint);

  if (isPrint || cadence === "free") {
    return {
      cadence,
      isEnforced: false,
      step,
      bStep,
      marginsOff: false,
      guttersOff: false,
      baselineOff: false,
      isAligned: true,
      offAreas: [],
      unlockedOffAreas: [],
      lockedOffAreas: [],
      canAlignUnlocked: false,
    };
  }

  const ctx = resolveCadenceContext(state);
  const marginsStatus = evaluateSpacingArea(
    "margins",
    [
      [ctx.effMT, ctx.lockMT],
      [ctx.effMR, ctx.lockMR],
      [ctx.effMB, ctx.lockMB],
      [ctx.effML, ctx.lockML],
    ],
    step
  );
  const guttersStatus = evaluateSpacingArea(
    "gutters",
    [
      [ctx.effGX, ctx.lockGX],
      [ctx.effGY, ctx.lockGY],
    ],
    step
  );
  const baselineOff =
    state.baselineStep < bStep || !isOnLattice(state.baselineStep, bStep, 0);

  const areaStatuses = [
    marginsStatus,
    guttersStatus,
    {
      area: "baseline" as const,
      isOff: baselineOff,
      canFix: baselineOff && !ctx.lockBaseline,
    },
  ];

  const offAreas: CadenceArea[] = [];
  const unlockedOffAreas: CadenceArea[] = [];
  const lockedOffAreas: CadenceArea[] = [];

  for (const item of areaStatuses) {
    if (!item.isOff) {
      continue;
    }
    offAreas.push(item.area);
    if (item.canFix) {
      unlockedOffAreas.push(item.area);
    } else {
      lockedOffAreas.push(item.area);
    }
  }

  return {
    cadence,
    isEnforced: true,
    step,
    bStep,
    marginsOff: marginsStatus.isOff,
    guttersOff: guttersStatus.isOff,
    baselineOff,
    isAligned: offAreas.length === 0,
    offAreas,
    unlockedOffAreas,
    lockedOffAreas,
    canAlignUnlocked: unlockedOffAreas.length > 0,
  };
};

const assignIfChanged = <K extends keyof GridState>(
  patch: Partial<GridState>,
  state: GridState,
  key: K,
  nextValue: GridState[K]
): void => {
  if (nextValue !== state[key]) {
    patch[key] = nextValue;
  }
};

const applyBaselineSnap = (
  ctx: CadenceContext,
  state: GridState,
  limits: DomainGridLimits,
  bStep: number,
  patch: Partial<GridState>,
  changedAreas: CadenceArea[],
  lockedSkippedAreas: CadenceArea[]
): void => {
  if (!ctx.lockBaseline) {
    const nextB = snapToLattice(
      state.baselineStep,
      bStep,
      bStep,
      limits.maxBaseline
    );
    if (nextB !== state.baselineStep) {
      patch.baselineStep = nextB;
      changedAreas.push("baseline");
    }
    return;
  }
  if (
    state.baselineStep < bStep ||
    !isOnLattice(state.baselineStep, bStep, 0)
  ) {
    lockedSkippedAreas.push("baseline");
  }
};

const applyMarginsSnap = (
  ctx: CadenceContext,
  state: GridState,
  fmt: ReturnType<typeof getFormat>,
  limits: DomainGridLimits,
  step: number,
  patch: Partial<GridState>,
  changedAreas: CadenceArea[],
  lockedSkippedAreas: CadenceArea[]
): ReturnType<typeof snapMargins> => {
  const margins = snapMargins(ctx, state, fmt, limits, step);
  assignIfChanged(patch, state, "marginTop", margins.marginTop);
  assignIfChanged(patch, state, "marginBottom", margins.marginBottom);
  assignIfChanged(patch, state, "marginLeft", margins.marginLeft);
  assignIfChanged(patch, state, "marginRight", margins.marginRight);
  if (margins.changed) {
    changedAreas.push("margins");
  }
  if (margins.lockedOff) {
    lockedSkippedAreas.push("margins");
  }
  if (state.marginLinkV && margins.marginTop !== margins.marginBottom) {
    patch.marginLinkV = false;
  }
  if (state.marginLinkH && margins.marginLeft !== margins.marginRight) {
    patch.marginLinkH = false;
  }
  return margins;
};

const applyGuttersSnap = (
  ctx: CadenceContext,
  state: GridState,
  fmt: ReturnType<typeof getFormat>,
  limits: DomainGridLimits,
  margins: ReturnType<typeof snapMargins>,
  step: number,
  patch: Partial<GridState>,
  changedAreas: CadenceArea[],
  lockedSkippedAreas: CadenceArea[]
): void => {
  const gutters = snapGutters(ctx, state, fmt, limits, margins, step);
  assignIfChanged(patch, state, "gutterX", gutters.gutterX);
  assignIfChanged(patch, state, "gutterY", gutters.gutterY);
  if (gutters.changed) {
    changedAreas.push("gutters");
  }
  if (gutters.lockedOff) {
    lockedSkippedAreas.push("gutters");
  }
  if (state.guttersLinked && gutters.gutterX !== gutters.gutterY) {
    patch.guttersLinked = false;
  }
};

/** Builds an immutable state patch snapping unlocked spacing & baseline to targetCadence. */
export const buildCadenceSnapPatch = (
  state: GridState,
  targetCadence: SpatialCadence,
  areas?: readonly CadenceArea[]
): CadenceSnapResult => {
  const isPrint = state.domain === "print";
  if (isPrint || targetCadence === "free") {
    return {
      patch: { spatialCadence: "free" },
      changedAreas: [],
      lockedSkippedAreas: [],
    };
  }

  const patch: Partial<GridState> = { spatialCadence: targetCadence };
  const ctx = resolveCadenceContext(state);
  const step = getSpacingCadenceStep(targetCadence, false);
  const bStep = getBaselineCadenceStep(targetCadence, false);
  const limits = getGridLimits(false);
  const fmt = getFormat(state);

  const includeMargins = !areas || areas.includes("margins");
  const includeGutters = !areas || areas.includes("gutters");
  const includeBaseline = !areas || areas.includes("baseline");

  const changedAreas: CadenceArea[] = [];
  const lockedSkippedAreas: CadenceArea[] = [];

  const margins = includeMargins
    ? applyMarginsSnap(
        ctx,
        state,
        fmt,
        limits,
        step,
        patch,
        changedAreas,
        lockedSkippedAreas
      )
    : {
        marginTop: ctx.effMT,
        marginBottom: ctx.effMB,
        marginLeft: ctx.effML,
        marginRight: ctx.effMR,
        changed: false,
        lockedOff: false,
      };

  if (includeGutters) {
    applyGuttersSnap(
      ctx,
      state,
      fmt,
      limits,
      margins,
      step,
      patch,
      changedAreas,
      lockedSkippedAreas
    );
  }

  if (includeBaseline) {
    applyBaselineSnap(
      ctx,
      state,
      limits,
      bStep,
      patch,
      changedAreas,
      lockedSkippedAreas
    );
  }

  return { patch, changedAreas, lockedSkippedAreas };
};
