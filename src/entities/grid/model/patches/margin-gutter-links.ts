/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridScene, GridState, LockFieldKey } from "../core/types";
import {
  computeGutterFieldLimits,
  computeMarginFieldLimits,
} from "../limits/field-limits";

const CUSTOM_ARCHETYPE_ID = "custom";

/** Axis identifier for margin link-toggle commands. */
export type MarginLinkAxis = "vertical" | "horizontal";

/** Margin or gutter side identifier carried in link-toggle feedback. */
export type LinkLockedSide =
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "gutterX"
  | "gutterY";

/** Machine-readable reason codes for link-toggle feedback. */
export type LinkReasonCode =
  | "LOCKED_BOTH"
  | "LOCKED_EXCEEDS_HALF_CANVAS"
  | "LOCKED_EXCEEDS_GUTTER_SPACE"
  | "PRINT_BASELINE_SNAP"
  | "CLAMPED_TO_FIT";

/** Structured parameters describing why a link toggle was blocked or clamped. */
export interface LinkReasonParams {
  axis?: MarginLinkAxis;
  clamped?: number;
  lockedSide?: LinkLockedSide;
  unit?: "px" | "mm";
}

/** Result returned by margin and gutter link-toggle commands. */
export interface LinkToggleResult {
  patch: Partial<GridState> | null;
  reasonCode?: LinkReasonCode;
  reasonParams?: LinkReasonParams;
}

interface MarginAxisDescriptor {
  endKey: "marginBottom" | "marginRight";
  endLabel: "bottom" | "right";
  linkKey: "marginLinkV" | "marginLinkH";
  lockEndKey: LockFieldKey;
  lockStartKey: LockFieldKey;
  startKey: "marginTop" | "marginLeft";
  startLabel: "top" | "left";
}

const MARGIN_AXIS_CONFIG: Record<MarginLinkAxis, MarginAxisDescriptor> = {
  vertical: {
    linkKey: "marginLinkV",
    startKey: "marginTop",
    endKey: "marginBottom",
    lockStartKey: "marginTop",
    lockEndKey: "marginBottom",
    startLabel: "top",
    endLabel: "bottom",
  },
  horizontal: {
    linkKey: "marginLinkH",
    startKey: "marginLeft",
    endKey: "marginRight",
    lockStartKey: "marginLeft",
    lockEndKey: "marginRight",
    startLabel: "left",
    endLabel: "right",
  },
};

interface PairedLinkToggleSpec {
  axis?: MarginLinkAxis;
  currentLinked: boolean;
  exceedsCode: "LOCKED_EXCEEDS_HALF_CANVAS" | "LOCKED_EXCEEDS_GUTTER_SPACE";
  firstKey: "marginTop" | "marginLeft" | "gutterX";
  firstLockedSide: LinkLockedSide;
  firstVal: number;
  groupLocked: boolean;
  linkKey: "marginLinkV" | "marginLinkH" | "guttersLinked";
  lockFirst: boolean;
  lockSecond: boolean;
  maxFirst: number;
  maxSecond: number;
  maxShared: number;
  secondKey: "marginBottom" | "marginRight" | "gutterY";
  secondLockedSide: LinkLockedSide;
  secondVal: number;
  unit: "px" | "mm";
}

const buildExceededResult = (
  exceedsCode: "LOCKED_EXCEEDS_HALF_CANVAS" | "LOCKED_EXCEEDS_GUTTER_SPACE",
  lockedSide: LinkLockedSide,
  axis?: MarginLinkAxis
): LinkToggleResult => ({
  patch: null,
  reasonCode: exceedsCode,
  reasonParams: axis ? { lockedSide, axis } : { lockedSide },
});

const resolveSingleLockedLink = (
  spec: PairedLinkToggleSpec,
  patch: Partial<GridState>
): LinkToggleResult => {
  const lockedVal = spec.lockFirst ? spec.firstVal : spec.secondVal;
  const lockedSide = spec.lockFirst
    ? spec.firstLockedSide
    : spec.secondLockedSide;
  const maxAllowed = spec.lockFirst ? spec.maxSecond : spec.maxFirst;
  if (lockedVal > maxAllowed) {
    return buildExceededResult(spec.exceedsCode, lockedSide, spec.axis);
  }
  if (spec.lockFirst) {
    patch[spec.secondKey] = lockedVal;
  } else {
    patch[spec.firstKey] = lockedVal;
  }
  return { patch };
};

const resolvePairedLinkToggle = (
  spec: PairedLinkToggleSpec
): LinkToggleResult => {
  const next = !spec.currentLinked;
  const bothLocked = spec.groupLocked || (spec.lockFirst && spec.lockSecond);

  if (next && bothLocked && spec.firstVal !== spec.secondVal) {
    return {
      patch: null,
      reasonCode: "LOCKED_BOTH",
      reasonParams: spec.axis ? { axis: spec.axis } : undefined,
    };
  }

  const patch: Partial<GridState> = {
    [spec.linkKey]: next,
    activeArchetype: CUSTOM_ARCHETYPE_ID,
  };
  if (!next) {
    return { patch };
  }

  if (bothLocked) {
    return spec.firstVal > spec.maxShared
      ? buildExceededResult(spec.exceedsCode, spec.firstLockedSide, spec.axis)
      : { patch };
  }

  if (spec.lockFirst !== spec.lockSecond) {
    return resolveSingleLockedLink(spec, patch);
  }

  const clamped = Math.max(0, Math.min(spec.firstVal, spec.maxShared));
  patch[spec.firstKey] = clamped;
  patch[spec.secondKey] = clamped;
  if (clamped < spec.firstVal) {
    return {
      patch,
      reasonCode: "CLAMPED_TO_FIT",
      reasonParams: spec.axis
        ? { clamped, unit: spec.unit, axis: spec.axis }
        : { clamped, unit: spec.unit },
    };
  }

  return { patch };
};

/**
 * Builds a state patch for toggling vertical or horizontal margin linking,
 * respecting locked sides and clamping synced values to fit the canvas.
 */
export const buildMarginLinkTogglePatch = (
  state: GridState,
  sc: GridScene,
  axis: MarginLinkAxis
): LinkToggleResult => {
  const locks = state.lockedFields;
  const { unit, maxSymV, maxSymH } = computeMarginFieldLimits(state, sc);
  const cfg = MARGIN_AXIS_CONFIG[axis];
  const maxSym = axis === "vertical" ? maxSymV : maxSymH;

  return resolvePairedLinkToggle({
    axis,
    currentLinked: state[cfg.linkKey],
    exceedsCode: "LOCKED_EXCEEDS_HALF_CANVAS",
    firstKey: cfg.startKey,
    firstLockedSide: cfg.startLabel,
    firstVal: state[cfg.startKey],
    groupLocked: Boolean(locks.margin),
    linkKey: cfg.linkKey,
    lockFirst: Boolean(locks[cfg.lockStartKey]),
    lockSecond: Boolean(locks[cfg.lockEndKey]),
    maxFirst: maxSym,
    maxSecond: maxSym,
    maxShared: maxSym,
    secondKey: cfg.endKey,
    secondLockedSide: cfg.endLabel,
    secondVal: state[cfg.endKey],
    unit,
  });
};

/**
 * Builds a state patch for toggling column/row gutter linking,
 * respecting print baseline snap and field locks.
 */
export const buildGutterLinkTogglePatch = (
  state: GridState,
  sc: GridScene
): LinkToggleResult => {
  const locks = state.lockedFields;
  const { unit, isPrintSnap, maxGutterX, maxGutterY, maxLinkedGutter } =
    computeGutterFieldLimits(state, sc);
  if (isPrintSnap) {
    return {
      patch: null,
      reasonCode: "PRINT_BASELINE_SNAP",
    };
  }

  return resolvePairedLinkToggle({
    currentLinked: state.guttersLinked,
    exceedsCode: "LOCKED_EXCEEDS_GUTTER_SPACE",
    firstKey: "gutterX",
    firstLockedSide: "gutterX",
    firstVal: state.gutterX,
    groupLocked: Boolean(locks.gutter),
    linkKey: "guttersLinked",
    lockFirst: Boolean(locks.gutterX),
    lockSecond: Boolean(locks.gutterY),
    maxFirst: maxGutterX,
    maxSecond: maxGutterY,
    maxShared: maxLinkedGutter,
    secondKey: "gutterY",
    secondLockedSide: "gutterY",
    secondVal: state.gutterY,
    unit,
  });
};
