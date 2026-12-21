/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { getGridLimits } from "../core/constants";
import { quantizeToStep } from "../core/quantize";
import type { GridState } from "../core/types";
import { getFormat } from "../presets/resolve-format";

interface AxisShrinkResult {
  nextDim: number;
  nextEnd?: number;
  nextStart?: number;
}

const AXIS_CONFIG = {
  width: {
    startKey: "marginLeft",
    endKey: "marginRight",
    linkKey: "marginLinkH",
  },
  height: {
    startKey: "marginTop",
    endKey: "marginBottom",
    linkKey: "marginLinkV",
  },
} as const;

const floorMarginByStep = (value: number, unitStep: number): number =>
  Math.max(0, quantizeToStep(value, unitStep, "floor"));

const shrinkAxisMargins = (params: {
  startMargin: number;
  endMargin: number;
  isLinked: boolean;
  isAxisLocked: boolean;
  safeDim: number;
  minContent: number;
  maxFormatDim: number;
  unitStep: number;
}): AxisShrinkResult => {
  const {
    startMargin,
    endMargin,
    isLinked,
    isAxisLocked,
    safeDim,
    minContent,
    maxFormatDim,
    unitStep,
  } = params;
  const effectiveEnd = isLinked ? startMargin : endMargin;
  const sum = startMargin + effectiveEnd;
  if (safeDim - sum >= minContent) {
    return { nextDim: safeDim };
  }
  if (isAxisLocked) {
    const lockedMinDim = quantizeToStep(sum + minContent, unitStep, "round");
    return {
      nextDim: Math.min(maxFormatDim, Math.max(safeDim, lockedMinDim)),
    };
  }
  if (sum <= 0) {
    return { nextDim: safeDim };
  }

  const maxSum = Math.max(0, safeDim - minContent);
  if (isLinked) {
    // Preserve link symmetry by splitting the available margin budget equally.
    const half = floorMarginByStep(maxSum / 2, unitStep);
    return {
      nextDim: safeDim,
      nextStart: half,
      nextEnd: half,
    };
  }

  const ratio = maxSum / sum;
  const nextStart = floorMarginByStep(startMargin * ratio, unitStep);
  const nextEnd = floorMarginByStep(Math.max(0, maxSum - nextStart), unitStep);

  return {
    nextDim: safeDim,
    nextStart,
    nextEnd,
  };
};

const resolveTargetDimensionKey = (
  displayKey: "width" | "height",
  isFlipped: boolean
): "width" | "height" => {
  if (!isFlipped) {
    return displayKey;
  }
  return displayKey === "width" ? "height" : "width";
};

/**
 * Builds a state patch that updates the active format's width or height override
 * (accounting for orientation flip) and proportionally shrinks unlocked margins if needed.
 */
export const buildFormatDimensionPatch = (
  state: GridState,
  displayKey: "width" | "height",
  value: number
): Partial<GridState> => {
  if (!Number.isFinite(value)) {
    return {};
  }

  const fid = state.formatId;
  const isPrint = state.domain === "print";
  const { minUsable, minFormatDim, maxFormatDim, unitStep } =
    getGridLimits(isPrint);
  const currentOverride = state.formatOverrides[fid] ?? {};
  const key = resolveTargetDimensionKey(
    displayKey,
    Boolean(currentOverride.flipped)
  );

  const roundedValue = quantizeToStep(value, unitStep, "round");
  const safeDisplayVal = Math.max(
    minFormatDim,
    Math.min(maxFormatDim, roundedValue)
  );

  const axis = AXIS_CONFIG[displayKey];
  const locks = state.lockedFields;
  const startMargin = state[axis.startKey];
  const endMargin = state[axis.endKey];
  const isLinked = state[axis.linkKey];
  const isAxisLocked = Boolean(
    locks.margin || locks[axis.startKey] || locks[axis.endKey]
  );

  const res = shrinkAxisMargins({
    startMargin,
    endMargin,
    isLinked,
    isAxisLocked,
    safeDim: safeDisplayVal,
    minContent: minUsable,
    maxFormatDim,
    unitStep,
  });

  const currentDim = getFormat(state)[displayKey];
  const marginsUnchanged =
    (res.nextStart === undefined || res.nextStart === startMargin) &&
    (res.nextEnd === undefined || res.nextEnd === endMargin);

  if (res.nextDim === currentDim && marginsUnchanged) {
    return {};
  }

  const patch: Partial<GridState> = {
    activeArchetype: "custom",
    formatOverrides: {
      ...state.formatOverrides,
      [fid]: { ...currentOverride, [key]: res.nextDim },
    },
  };

  if (res.nextStart !== undefined && res.nextStart !== startMargin) {
    patch[axis.startKey] = res.nextStart;
  }
  if (res.nextEnd !== undefined && res.nextEnd !== endMargin) {
    patch[axis.endKey] = res.nextEnd;
  }

  return patch;
};
