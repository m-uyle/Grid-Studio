/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { getGridLimits, r3, roundHalfStep } from "../core/constants";
import type { GridState } from "../core/types";

export const CUSTOM_ARCHETYPE_ID = "custom";

export type MarginSide = "top" | "right" | "bottom" | "left";

type MarginFieldKey =
  | "marginTop"
  | "marginRight"
  | "marginBottom"
  | "marginLeft";

const SIDE_TO_MARGIN_KEY: Record<MarginSide, MarginFieldKey> = {
  top: "marginTop",
  right: "marginRight",
  bottom: "marginBottom",
  left: "marginLeft",
};

const snapAndClamp = (
  val: number,
  min: number,
  max: number,
  roundFn: (n: number) => number
): number => Math.max(min, Math.min(max, roundFn(val)));

const resolveFieldValue = (
  val: number,
  isLocked: boolean,
  min: number,
  max: number,
  roundFn: (n: number) => number
): number | null => {
  if (!Number.isFinite(val) || isLocked) {
    return null;
  }
  return snapAndClamp(val, min, max, roundFn);
};

const applyLinkedGutter = (
  state: GridState,
  patch: Partial<GridState>,
  otherKey: "gutterX" | "gutterY",
  safeVal: number
): void => {
  if (!state.guttersLinked) {
    return;
  }
  if (!state.lockedFields[otherKey]) {
    patch[otherKey] = safeVal;
  } else if (safeVal !== state[otherKey]) {
    patch.guttersLinked = false;
  }
};

const applyLinkedMarginAxis = (
  state: GridState,
  patch: Partial<GridState>,
  side: MarginSide,
  safeVal: number
): void => {
  const isVertical = side === "top" || side === "bottom";
  const isLinked = isVertical ? state.marginLinkV : state.marginLinkH;
  if (!isLinked) {
    return;
  }

  let oppKey: MarginFieldKey;
  if (isVertical) {
    oppKey = side === "top" ? "marginBottom" : "marginTop";
  } else {
    oppKey = side === "left" ? "marginRight" : "marginLeft";
  }

  if (!state.lockedFields[oppKey]) {
    patch[oppKey] = safeVal;
  } else if (safeVal !== state[oppKey]) {
    if (isVertical) {
      patch.marginLinkV = false;
    } else {
      patch.marginLinkH = false;
    }
  }
};

/** Checks whether any key in `patch` differs from `state` using `Object.is`. */
export const hasPatchChanges = (
  state: GridState,
  patch: Partial<GridState>
): boolean => {
  for (const key of Object.keys(patch) as (keyof GridState)[]) {
    if (!Object.is(state[key], patch[key])) {
      return true;
    }
  }
  return false;
};

const resolveDomainScalarValue = (
  state: GridState,
  val: number,
  isLocked: boolean,
  maxVal: number
): number | null =>
  resolveFieldValue(
    val,
    isLocked,
    0,
    maxVal,
    state.domain === "print" ? roundHalfStep : Math.round
  );

/** Builds a patch for `gutterX`, respecting locks, domain rounding, and linked gutters. */
export const buildGutterXPatch = (
  state: GridState,
  val: number
): Partial<GridState> | null => {
  const limits = getGridLimits(state.domain === "print");
  const locks = state.lockedFields;
  const safeVal = resolveDomainScalarValue(
    state,
    val,
    Boolean(locks.gutter || locks.gutterX),
    limits.maxGutter
  );
  if (safeVal === null) {
    return null;
  }

  const patch: Partial<GridState> = { gutterX: safeVal };
  applyLinkedGutter(state, patch, "gutterY", safeVal);
  return patch;
};

const getGutterYRoundFn = (
  isPrint: boolean,
  isPrintSnap: boolean
): ((n: number) => number) => {
  if (!isPrint) {
    return Math.round;
  }
  return isPrintSnap ? r3 : roundHalfStep;
};

/** Builds a patch for `gutterY`, respecting locks, print baseline snap, and linked gutters. */
export const buildGutterYPatch = (
  state: GridState,
  val: number
): Partial<GridState> | null => {
  const isPrint = state.domain === "print";
  const isPrintSnap = isPrint && state.engineMode !== "strict";
  const limits = getGridLimits(isPrint);
  const locks = state.lockedFields;

  const safeVal = resolveFieldValue(
    val,
    Boolean(locks.gutter || locks.gutterY),
    0,
    limits.maxGutter,
    getGutterYRoundFn(isPrint, isPrintSnap)
  );
  if (safeVal === null) {
    return null;
  }

  const patch: Partial<GridState> = { gutterY: safeVal };
  if (isPrintSnap) {
    if (state.guttersLinked) {
      patch.guttersLinked = false;
    }
  } else {
    applyLinkedGutter(state, patch, "gutterX", safeVal);
  }
  return patch;
};

/** Builds a patch for a margin side, respecting locks, domain rounding, and axis linking. */
export const buildMarginPatch = (
  state: GridState,
  side: MarginSide,
  val: number
): Partial<GridState> | null => {
  const limits = getGridLimits(state.domain === "print");
  const locks = state.lockedFields;
  const sideKey = SIDE_TO_MARGIN_KEY[side];
  const safeVal = resolveDomainScalarValue(
    state,
    val,
    Boolean(locks.margin || locks[sideKey]),
    limits.maxMargin
  );
  if (safeVal === null) {
    return null;
  }

  const patch: Partial<GridState> = { [sideKey]: safeVal };
  applyLinkedMarginAxis(state, patch, side, safeVal);
  return patch;
};

/** Builds a patch for `baselineStep` and keeps row gutter aligned in snap mode. */
export const buildBaselineStepPatch = (
  state: GridState,
  val: number
): Partial<GridState> | null => {
  const isPrint = state.domain === "print";
  const limits = getGridLimits(isPrint);
  const locks = state.lockedFields;
  const safeVal = resolveFieldValue(
    val,
    Boolean(locks.baseline),
    limits.minBaseline,
    limits.maxBaseline,
    isPrint ? r3 : Math.round
  );
  if (safeVal === null) {
    return null;
  }

  const patch: Partial<GridState> = { baselineStep: safeVal };
  const isSnap = state.engineMode !== "strict";
  if (!isSnap || locks.gutter || locks.gutterY) {
    return patch;
  }

  if (isPrint) {
    // Preserve integer empty-line count parametrically when leading (pt) changes
    const prevBase = Math.max(limits.minBaseline, state.baselineStep);
    const prevLines = Math.max(0, Math.round(state.gutterY / prevBase));
    patch.gutterY = Math.min(limits.maxGutter, r3(prevLines * safeVal));
    if (state.guttersLinked) {
      patch.guttersLinked = false;
    }
  } else {
    // In Web, keep pixel row gutter aligned to the new baseline step
    const snappedGY = Math.min(
      limits.maxGutter,
      Math.max(0, Math.round(state.gutterY / safeVal) * safeVal)
    );
    if (snappedGY !== state.gutterY) {
      patch.gutterY = snappedGY;
      if (state.guttersLinked && snappedGY !== state.gutterX) {
        patch.guttersLinked = false;
      }
    }
  }
  return patch;
};

/** Builds a patch for toggling `engineMode`, keeping `gutterY` aligned when snapping. */
export const buildBaselineSnapModePatch = (
  state: GridState,
  nextMode: GridState["engineMode"],
  bStep: number
): Partial<GridState> => {
  const patch: Partial<GridState> = { engineMode: nextMode };
  const locks = state.lockedFields;
  if (locks.gutter || locks.gutterY) {
    return patch;
  }

  const isPrint = state.domain === "print";
  const limits = getGridLimits(isPrint);

  if (nextMode !== "harmonic") {
    if (isPrint) {
      patch.gutterY = roundHalfStep(state.gutterY);
    }
    return patch;
  }

  if (!Number.isFinite(bStep) || bStep <= 0) {
    if (isPrint && state.guttersLinked) {
      patch.guttersLinked = false;
    }
    return patch;
  }

  if (isPrint) {
    if (state.guttersLinked) {
      patch.guttersLinked = false;
    }
    const lines = Math.max(0, Math.round(state.gutterY / bStep));
    patch.gutterY = Math.min(limits.maxGutter, r3(lines * bStep));
    return patch;
  }

  const snappedGY = Math.min(
    limits.maxGutter,
    Math.max(0, r3(Math.round(state.gutterY / bStep) * bStep))
  );
  if (snappedGY !== state.gutterY) {
    patch.gutterY = snappedGY;
    if (state.guttersLinked && snappedGY !== state.gutterX) {
      patch.guttersLinked = false;
    }
  }
  return patch;
};
