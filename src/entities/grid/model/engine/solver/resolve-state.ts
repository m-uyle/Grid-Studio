/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { getGridLimits, r3 } from "../../core/constants";
import {
  GRID_OVERRIDE_DATA_KEYS,
  GRID_OVERRIDE_KEYS,
} from "../../core/override-keys";
import { quantizeToStep } from "../../core/quantize";
import type { FormatOverride, GridState } from "../../core/types";

type GridOverrideDataKey = (typeof GRID_OVERRIDE_DATA_KEYS)[number];

const assignDefinedOverride = <K extends GridOverrideDataKey>(
  target: Partial<GridState>,
  ov: FormatOverride,
  key: K
): void => {
  const value = ov[key];
  if (value !== undefined) {
    target[key] = value;
  }
};

const pickDefinedGridOverrides = (ov: FormatOverride): Partial<GridState> => {
  const picked: Partial<GridState> = {};
  for (const key of GRID_OVERRIDE_DATA_KEYS) {
    assignDefinedOverride(picked, ov, key);
  }
  return picked;
};

const inferLinkedFlag = (
  overrideVal: boolean | undefined,
  firstSide: number | undefined,
  secondSide: number | undefined,
  stateFallback: boolean
): boolean => {
  if (overrideVal !== undefined) {
    return overrideVal;
  }
  if (firstSide !== undefined && secondSide !== undefined) {
    return firstSide === secondSide;
  }
  return stateFallback;
};

const hasGridOverride = (ov: FormatOverride): boolean =>
  GRID_OVERRIDE_KEYS.some((key) => ov[key] !== undefined);

const quantizeGutter = (
  raw: number,
  isPrint: boolean,
  isPrintSnap: boolean
): number => {
  if (isPrint && isPrintSnap) {
    return r3(raw);
  }
  return quantizeToStep(raw, getGridLimits(isPrint).unitStep, "round");
};

/** Normalizes a margin value to non-negative domain units (`unitStep`: 0.5mm for print, 1px for web). */
export const normMargin = (val: number, isPrint: boolean): number => {
  if (!Number.isFinite(val)) {
    return 0;
  }
  return Math.max(
    0,
    quantizeToStep(val, getGridLimits(isPrint).unitStep, "round")
  );
};

/** Computes usable span along an axis after subtracting start/end margins and clamping to domain minUsable. */
export const calcUsableSpan = (
  total: number,
  startMargin: number,
  endMargin: number,
  isPrint: boolean
): number => {
  const minUsable = Math.min(total, getGridLimits(isPrint).minUsable);
  return Math.min(
    total,
    Math.max(minUsable, r3(total - startMargin - endMargin))
  );
};

/** Builds the normalized four-side margin lock flags for grid solving and optimization. */
export const buildMarginLock = (
  locks: GridState["lockedFields"]
): { bottom: boolean; left: boolean; right: boolean; top: boolean } => ({
  top: Boolean(locks.margin || locks.marginTop),
  right: Boolean(locks.margin || locks.marginRight),
  bottom: Boolean(locks.margin || locks.marginBottom),
  left: Boolean(locks.margin || locks.marginLeft),
});

/** Returns true when margins along the given axis are linked and neither side is locked. */
export const isMarginAxisSynced = (
  state: GridState,
  axis: "h" | "v"
): boolean => {
  const locks = state.lockedFields;
  if (locks.margin) {
    return false;
  }
  if (axis === "h") {
    return (
      Boolean(state.marginLinkH) && !locks.marginLeft && !locks.marginRight
    );
  }
  return Boolean(state.marginLinkV) && !locks.marginTop && !locks.marginBottom;
};

/** Resolves the quantized horizontal gutter target in domain units. */
export const resolveTargetGutterX = (
  state: GridState,
  isPrint: boolean
): number => {
  const rawGX = Number(state.gutterX);
  if (!Number.isFinite(rawGX)) {
    return 0;
  }
  return Math.max(0, quantizeGutter(rawGX, isPrint, false));
};

/** Resolves the quantized vertical gutter target, respecting link and lock flags. */
export const resolveTargetGutterY = (
  state: GridState,
  isPrint: boolean,
  isPrintSnap: boolean
): number => {
  const locks = state.lockedFields;
  const syncGutter =
    !isPrintSnap &&
    Boolean(state.guttersLinked) &&
    !locks.gutter &&
    !locks.gutterX &&
    !locks.gutterY;
  const rawGY = syncGutter ? Number(state.gutterX) : Number(state.gutterY);
  if (!Number.isFinite(rawGY)) {
    return 0;
  }
  return Math.max(0, quantizeGutter(rawGY, isPrint, isPrintSnap));
};

/** Merges per-format grid overrides onto the base state and infers link flags. */
export const getEffectiveState = (
  state: GridState,
  formatId: string | null = null
): GridState => {
  const fid =
    formatId !== null && formatId.length > 0 ? formatId : state.formatId;
  const ov = state.formatOverrides[fid];
  if (!(ov && hasGridOverride(ov))) {
    return state;
  }

  return {
    ...state,
    ...pickDefinedGridOverrides(ov),
    marginLinkH: inferLinkedFlag(
      ov.marginLinkH,
      ov.marginLeft,
      ov.marginRight,
      state.marginLinkH
    ),
    marginLinkV: inferLinkedFlag(
      ov.marginLinkV,
      ov.marginTop,
      ov.marginBottom,
      state.marginLinkV
    ),
    guttersLinked: inferLinkedFlag(
      ov.guttersLinked,
      ov.gutterX,
      ov.gutterY,
      state.guttersLinked
    ),
  };
};
