/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  FALLBACK_FORMAT_DIMENSIONS,
  getGridLimits,
  MIN_BASELINE_DIVISOR,
} from "../core/constants";
import { quantizeToStep } from "../core/quantize";
import type { GridState, LockFieldKey } from "../core/types";
import { absorbRemainder } from "../engine/optimizers/absorb-remainder";
import { getSpacingCadenceStep } from "../engine/optimizers/cadence";
import { solveSceneUncached } from "../engine/solver/solve-scene";
import { type ArchetypeConfig, getArchetype } from "../presets/archetypes";
import { getPresetById } from "../presets/formats";
import { getFormat } from "../presets/resolve-format";
import { resolveLinkConsistencyPatch } from "./patch-helpers";

// Bounds how far an archetype's native margins scale to different artboard sizes.
const ARCHETYPE_SCALE_MIN = 0.5;
const ARCHETYPE_SCALE_MAX = 2.2;
const MIN_PRINT_ARCHETYPE_MARGIN_MM = 8;

const clampScale = (ratio: number): number =>
  Math.max(ARCHETYPE_SCALE_MIN, Math.min(ARCHETYPE_SCALE_MAX, ratio));

const getReferenceDimensions = (
  arch: ArchetypeConfig,
  isPrint: boolean
): { refH: number; refW: number } => {
  const nativeFmt = getPresetById(arch.formatId);
  if (nativeFmt) {
    return { refW: nativeFmt.width, refH: nativeFmt.height };
  }
  const fallback = isPrint
    ? FALLBACK_FORMAT_DIMENSIONS.print
    : FALLBACK_FORMAT_DIMENSIONS.web;
  return { refW: fallback.width, refH: fallback.height };
};

/**
 * Quantizes a scaled archetype margin to `step`, preserving explicit `0` margins
 * and clamping non-zero margins to `[minMargin, maxStepped]`.
 */
const roundArchetypeMargin = (
  raw: number,
  maxPerSide: number,
  step: number,
  minMargin: number
): number => {
  if (!Number.isFinite(raw) || maxPerSide <= 0 || raw <= 0) {
    return 0;
  }
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const maxStepped = quantizeToStep(maxPerSide, safeStep, "floor");
  if (maxStepped <= 0) {
    return 0;
  }
  const effectiveMin = Math.min(minMargin, maxStepped);
  const snapped = quantizeToStep(raw, safeStep, "round");
  return Math.min(maxStepped, Math.max(effectiveMin, snapped));
};

const applyArchetypeGutters = (
  patch: Partial<GridState>,
  arch: ArchetypeConfig,
  locks: Partial<Record<LockFieldKey, boolean>>,
  effBStep: number,
  isPrintSnap: boolean
): void => {
  const safeBStep = Number.isFinite(effBStep)
    ? Math.max(MIN_BASELINE_DIVISOR, effBStep)
    : MIN_BASELINE_DIVISOR;

  if (!(locks.gutter || locks.gutterX)) {
    patch.gutterX = arch.gutterX;
  }
  if (!(locks.gutter || locks.gutterY)) {
    patch.gutterY = isPrintSnap
      ? quantizeToStep(Math.max(0, arch.gutterY), safeBStep, "round")
      : arch.gutterY;
  }
  if (!(locks.gutter || locks.gutterX || locks.gutterY)) {
    patch.guttersLinked = isPrintSnap ? false : patch.gutterX === patch.gutterY;
  }
};

const applyArchetypeMargins = (
  patch: Partial<GridState>,
  arch: ArchetypeConfig,
  locks: Partial<Record<LockFieldKey, boolean>>,
  bounds: {
    marginStep: number;
    maxSideH: number;
    maxSideW: number;
    minMargin: number;
    scaleX: number;
    scaleY: number;
  }
): void => {
  if (locks.margin) {
    return;
  }
  const { marginStep, maxSideH, maxSideW, minMargin, scaleX, scaleY } = bounds;
  const mT = roundArchetypeMargin(
    arch.marginTop * scaleY,
    maxSideH,
    marginStep,
    minMargin
  );
  const mR = roundArchetypeMargin(
    arch.marginRight * scaleX,
    maxSideW,
    marginStep,
    minMargin
  );
  const mB = roundArchetypeMargin(
    arch.marginBottom * scaleY,
    maxSideH,
    marginStep,
    minMargin
  );
  const mL = roundArchetypeMargin(
    arch.marginLeft * scaleX,
    maxSideW,
    marginStep,
    minMargin
  );

  if (!locks.marginTop) {
    patch.marginTop = mT;
  }
  if (!locks.marginRight) {
    patch.marginRight = mR;
  }
  if (!locks.marginBottom) {
    patch.marginBottom = mB;
  }
  if (!locks.marginLeft) {
    patch.marginLeft = mL;
  }
  if (!(locks.marginTop || locks.marginBottom)) {
    patch.marginLinkV = mT === mB;
  }
  if (!(locks.marginLeft || locks.marginRight)) {
    patch.marginLinkH = mL === mR;
  }
};

/**
 * Builds a state patch that applies the given archetype preset while respecting
 * field locks, artboard scale, domain cadence, and harmonic remainder absorption.
 */
export const buildArchetypePatch = (
  state: GridState,
  archKey: string
): Partial<GridState> | null => {
  if (archKey === "custom") {
    return { activeArchetype: "custom" };
  }
  const arch = getArchetype(archKey);
  if (!arch || arch.domain !== state.domain) {
    return null;
  }

  const locks = state.lockedFields;
  const format = getFormat(state);
  const isPrint = arch.domain === "print";
  const limits = getGridLimits(isPrint);
  const { refW, refH } = getReferenceDimensions(arch, isPrint);
  const safeRefW = Number.isFinite(refW) && refW > 0 ? refW : 1;
  const safeRefH = Number.isFinite(refH) && refH > 0 ? refH : 1;
  const spatialCadence = arch.domain === "web" ? arch.spatialCadence : "free";
  const marginStep = isPrint
    ? limits.unitStep
    : getSpacingCadenceStep(spatialCadence, false);
  const minMargin = isPrint ? MIN_PRINT_ARCHETYPE_MARGIN_MM : marginStep;

  const patch: Partial<GridState> = {
    activeArchetype: archKey,
    spatialCadence,
  };

  if (!locks.columns) {
    patch.columns = arch.columns;
  }
  if (!locks.rows) {
    patch.rows = arch.rows;
  }
  if (!locks.baseline) {
    patch.baselineStep = arch.baselineStep;
  }

  const effBStep = patch.baselineStep ?? state.baselineStep;
  const isPrintSnap = isPrint && state.engineMode !== "strict";

  applyArchetypeGutters(patch, arch, locks, effBStep, isPrintSnap);
  applyArchetypeMargins(patch, arch, locks, {
    marginStep,
    minMargin,
    maxSideW: Math.max(
      0,
      quantizeToStep(
        (format.width - limits.minUsable) / 2,
        limits.unitStep,
        "floor"
      )
    ),
    maxSideH: Math.max(
      0,
      quantizeToStep(
        (format.height - limits.minUsable) / 2,
        limits.unitStep,
        "floor"
      )
    ),
    scaleX: clampScale(format.width / safeRefW),
    scaleY: clampScale(format.height / safeRefH),
  });

  const tempState: GridState = { ...state, ...patch };
  const tempScene = solveSceneUncached(tempState);
  if (
    tempScene.mathMetrics.remainder > 0 &&
    !locks.margin &&
    !(locks.marginLeft && locks.marginRight)
  ) {
    Object.assign(
      patch,
      absorbRemainder(tempState, tempScene, {
        preserveArchetype: true,
      })
    );
  }

  return { ...patch, ...resolveLinkConsistencyPatch(state, patch) };
};
