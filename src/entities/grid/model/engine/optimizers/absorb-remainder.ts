/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  GRID_EPSILON,
  getGridLimits,
  r3,
  SUBPIXEL_TOLERANCE,
} from "../../core/constants";
import {
  type QuantizeMode,
  quantizeToStep,
  splitQuantizedPair,
} from "../../core/quantize";
import type { GridScene, GridState } from "../../core/types";
import { calcUsableSpan, normMargin } from "../solver/resolve-state";
import { solveScene } from "../solver/solve-scene";
import { getSpacingCadenceStep } from "./cadence";

const CADENCE_SEARCH_RADIUS = 3;
const CADENCE_ASYMMETRY_PENALTY = 0.01;

export interface AbsorbRemainderOptions {
  /** When true, keeps the caller's `activeArchetype` instead of resetting it to `"custom"`. */
  preserveArchetype?: boolean;
}

interface AbsorbContext {
  curML: number;
  curMR: number;
  isPrint: boolean;
  locks: GridState["lockedFields"];
  minRequiredContent: number;
  minUsableW: number;
  n: number;
  preserveArchetype: boolean;
  rawAvailW: number;
  remainder: number;
  resolved: GridState;
  step: number;
  totalGutterW: number;
  totalW: number;
  usableW: number;
}

interface SingleSideBounds {
  fixedSide: number;
  lockedIsLeft: boolean;
  maxUnlocked: number;
  unlockedSide: number;
}

const snapClamped = (
  value: number,
  maxAllowed: number,
  step: number,
  mode: Extract<QuantizeMode, "round" | "floor"> = "round"
): number =>
  Math.max(0, Math.min(maxAllowed, quantizeToStep(value, step, mode)));

const isExactColumnStep = (
  net: number,
  cols: number,
  step: number
): boolean => {
  if (net <= 0 || cols <= 0 || step <= 0) {
    return false;
  }
  const colSteps = net / cols / step;
  return Math.abs(colSteps - Math.round(colSteps)) < GRID_EPSILON;
};

const buildMarginPatch = (
  ctx: AbsorbContext,
  marginLeft: number,
  marginRight: number,
  forceLinkH?: boolean
): Partial<GridState> => ({
  marginLeft,
  marginRight,
  marginLinkH:
    forceLinkH ??
    Boolean(ctx.resolved.marginLinkH && marginLeft === marginRight),
  ...(ctx.preserveArchetype ? {} : { activeArchetype: "custom" as const }),
});

const buildLockedSidePatch = (
  ctx: AbsorbContext,
  lockedIsLeft: boolean,
  nextUnlocked: number
): Partial<GridState> => {
  const nextML = lockedIsLeft ? ctx.curML : nextUnlocked;
  const nextMR = lockedIsLeft ? nextUnlocked : ctx.curMR;
  return buildMarginPatch(ctx, nextML, nextMR);
};

const searchNearestMarginCandidate = (
  anchor: number,
  maxAllowed: number,
  searchStep: number,
  maxRadius: number,
  isValid: (candidate: number) => boolean
): number | null => {
  for (let k = 0; k <= maxRadius; k += 1) {
    const dirs = k === 0 ? [0] : [1, -1];
    for (const dir of dirs) {
      const candidate = r3(anchor + dir * k * searchStep);
      if (candidate < 0 || candidate > maxAllowed + GRID_EPSILON) {
        continue;
      }
      if (isValid(candidate)) {
        return candidate;
      }
    }
  }
  return null;
};

const getSingleSideBounds = (
  ctx: AbsorbContext,
  step: number
): SingleSideBounds => {
  const lockedIsLeft = Boolean(ctx.locks.marginLeft);
  const fixedSide = lockedIsLeft ? ctx.curML : ctx.curMR;
  const unlockedSide = lockedIsLeft ? ctx.curMR : ctx.curML;
  const maxUnlocked = Math.max(
    0,
    quantizeToStep(
      ctx.totalW - fixedSide - ctx.minRequiredContent,
      step,
      "floor"
    )
  );
  return { lockedIsLeft, fixedSide, unlockedSide, maxUnlocked };
};

const findCadenceLockedSidePatch = (
  ctx: AbsorbContext,
  cadenceStep: number
): Partial<GridState> | null => {
  const { lockedIsLeft, fixedSide, unlockedSide, maxUnlocked } =
    getSingleSideBounds(ctx, cadenceStep);
  const anchor = snapClamped(unlockedSide, maxUnlocked, cadenceStep);

  const cand = searchNearestMarginCandidate(
    anchor,
    maxUnlocked,
    cadenceStep,
    CADENCE_SEARCH_RADIUS,
    (c) => {
      const net = r3(ctx.totalW - fixedSide - c - ctx.totalGutterW);
      return isExactColumnStep(net, ctx.n, ctx.step);
    }
  );
  if (cand === null) {
    return null;
  }

  return buildLockedSidePatch(ctx, lockedIsLeft, cand);
};

const searchSymmetricPatch = (
  ctx: AbsorbContext,
  searchStep: number,
  maxRadius: number,
  baseBoundW: number
): Partial<GridState> | null => {
  const maxSym = Math.max(
    0,
    quantizeToStep(
      (ctx.totalW - ctx.minRequiredContent) / 2,
      searchStep,
      "floor"
    )
  );
  const maxBaseSym = Math.max(
    0,
    quantizeToStep((ctx.totalW - baseBoundW) / 2, searchStep, "floor")
  );
  const baseSym = snapClamped(ctx.curML, maxBaseSym, searchStep);

  const cand = searchNearestMarginCandidate(
    baseSym,
    maxSym,
    searchStep,
    maxRadius,
    (c) =>
      isExactColumnStep(
        r3(ctx.totalW - 2 * c - ctx.totalGutterW),
        ctx.n,
        ctx.step
      )
  );
  return cand === null ? null : buildMarginPatch(ctx, cand, cand, true);
};

const findCadenceSymmetricPatch = (
  ctx: AbsorbContext,
  cadenceStep: number
): Partial<GridState> | null =>
  searchSymmetricPatch(
    ctx,
    cadenceStep,
    CADENCE_SEARCH_RADIUS,
    ctx.minRequiredContent
  );

const evaluateCadencePair = (
  ctx: AbsorbContext,
  candL: number,
  candR: number,
  maxTotalDelta: number
): { mL: number; mR: number; cost: number } | null => {
  if (candL < 0 || candR < 0) {
    return null;
  }
  if (ctx.totalW - candL - candR < ctx.minRequiredContent - GRID_EPSILON) {
    return null;
  }
  const cost = Math.abs(candL - ctx.curML) + Math.abs(candR - ctx.curMR);
  if (cost > maxTotalDelta) {
    return null;
  }
  const net = r3(ctx.totalW - candL - candR - ctx.totalGutterW);
  if (!isExactColumnStep(net, ctx.n, ctx.step)) {
    return null;
  }
  const score = cost + Math.abs(candL - candR) * CADENCE_ASYMMETRY_PENALTY;
  return { mL: candL, mR: candR, cost: score };
};

const findCadenceFreePairPatch = (
  ctx: AbsorbContext,
  cadenceStep: number
): Partial<GridState> | null => {
  const maxTotalDelta = cadenceStep * CADENCE_SEARCH_RADIUS;
  const baseL = Math.max(0, quantizeToStep(ctx.curML, cadenceStep));
  const baseR = Math.max(0, quantizeToStep(ctx.curMR, cadenceStep));
  let bestPair: { mL: number; mR: number; cost: number } | null = null;

  for (let dL = -CADENCE_SEARCH_RADIUS; dL <= CADENCE_SEARCH_RADIUS; dL += 1) {
    for (
      let dR = -CADENCE_SEARCH_RADIUS;
      dR <= CADENCE_SEARCH_RADIUS;
      dR += 1
    ) {
      const candidate = evaluateCadencePair(
        ctx,
        baseL + dL * cadenceStep,
        baseR + dR * cadenceStep,
        maxTotalDelta
      );
      if (candidate && (!bestPair || candidate.cost < bestPair.cost)) {
        bestPair = candidate;
      }
    }
  }

  return bestPair
    ? buildMarginPatch(ctx, bestPair.mL, bestPair.mR, false)
    : null;
};

const findCadencePatch = (
  ctx: AbsorbContext,
  cadenceStep: number
): Partial<GridState> | null => {
  if (ctx.locks.marginLeft || ctx.locks.marginRight) {
    return findCadenceLockedSidePatch(ctx, cadenceStep);
  }
  if (ctx.resolved.marginLinkH) {
    return findCadenceSymmetricPatch(ctx, cadenceStep);
  }
  return findCadenceFreePairPatch(ctx, cadenceStep);
};

const findSingleLockedPatch = (ctx: AbsorbContext): Partial<GridState> => {
  const { lockedIsLeft, fixedSide, unlockedSide, maxUnlocked } =
    getSingleSideBounds(ctx, ctx.step);
  const baseCandidate =
    ctx.rawAvailW < ctx.usableW - SUBPIXEL_TOLERANCE
      ? Math.max(
          0,
          Math.min(
            maxUnlocked,
            r3(ctx.totalW - fixedSide - (ctx.usableW - ctx.remainder))
          )
        )
      : r3(unlockedSide + ctx.remainder);

  const candidates = [
    baseCandidate,
    r3(unlockedSide - (ctx.n * ctx.step - ctx.remainder)),
  ];

  const nextUnlocked =
    candidates.find((cand) => {
      if (cand < 0 || cand > maxUnlocked + GRID_EPSILON) {
        return false;
      }
      const net = r3(ctx.totalW - fixedSide - cand - ctx.totalGutterW);
      return isExactColumnStep(net, ctx.n, ctx.step);
    }) ?? null;

  return nextUnlocked === null
    ? {}
    : buildLockedSidePatch(ctx, lockedIsLeft, nextUnlocked);
};

const findSymmetricUnitPatch = (
  ctx: AbsorbContext
): Partial<GridState> | null => {
  const maxRadius = Math.max(
    0,
    Math.min(Math.ceil(ctx.totalW / 2 / ctx.step), ctx.n)
  );
  return searchSymmetricPatch(ctx, ctx.step, maxRadius, ctx.minUsableW);
};

const findClampedBalancedPatch = (ctx: AbsorbContext): Partial<GridState> => {
  const downW = ctx.usableW - ctx.remainder;
  const upW = Math.min(
    ctx.totalW,
    ctx.usableW + (ctx.n * ctx.step - ctx.remainder)
  );
  const targetUsableW = downW >= ctx.minUsableW ? downW : upW;
  const freeW = Math.max(0, ctx.totalW - targetUsableW);
  const sumLR = ctx.curML + ctx.curMR;
  const nextML =
    sumLR > 0
      ? Math.max(
          0,
          quantizeToStep((freeW * ctx.curML) / sumLR, ctx.step, "floor")
        )
      : 0;
  const nextMR = Math.max(0, r3(freeW - nextML));
  return buildMarginPatch(ctx, nextML, nextMR);
};

const tryShrinkBalancedMargins = (
  ctx: AbsorbContext
): Partial<GridState> | null => {
  const subRem = r3(ctx.n * ctx.step - ctx.remainder);
  if (subRem <= 0 || ctx.curML + ctx.curMR < subRem - GRID_EPSILON) {
    return null;
  }
  const [subHalf, subOther] = splitQuantizedPair(
    quantizeToStep(subRem, ctx.step),
    ctx.step
  );
  const candL = Math.max(0, r3(ctx.curML - subHalf));
  const leftover = r3(subHalf - (ctx.curML - candL));
  const candR = Math.max(0, r3(ctx.curMR - subOther - leftover));
  if (ctx.totalW - (candL + candR) < ctx.minRequiredContent - GRID_EPSILON) {
    return null;
  }
  return buildMarginPatch(ctx, candL, candR);
};

const findBalancedUnitPatch = (ctx: AbsorbContext): Partial<GridState> => {
  if (ctx.rawAvailW < ctx.usableW - SUBPIXEL_TOLERANCE) {
    return findClampedBalancedPatch(ctx);
  }

  const netBase = r3(ctx.totalW - ctx.totalGutterW);
  if (
    Math.abs(netBase / ctx.step - Math.round(netBase / ctx.step)) >
    SUBPIXEL_TOLERANCE
  ) {
    return {};
  }

  const [half, otherHalf] = splitQuantizedPair(
    quantizeToStep(ctx.remainder, ctx.step),
    ctx.step
  );
  const nextML = r3(ctx.curML + half);
  const nextMR = r3(ctx.curMR + otherHalf);

  if (ctx.totalW - (nextML + nextMR) < ctx.minRequiredContent - GRID_EPSILON) {
    return tryShrinkBalancedMargins(ctx) ?? {};
  }

  return buildMarginPatch(ctx, nextML, nextMR);
};

/** Computes a horizontal margin patch that absorbs sub-pixel or lattice column remainder. */
export const absorbRemainder = (
  state: GridState,
  precomputedScene?: GridScene,
  options?: AbsorbRemainderOptions
): Partial<GridState> => {
  const locks = state.lockedFields;
  if (locks.margin || (locks.marginLeft && locks.marginRight)) {
    return {};
  }

  const sc = precomputedScene ?? solveScene(state);
  const { remainder } = sc.mathMetrics;
  if (!Number.isFinite(remainder) || remainder <= 0) {
    return {};
  }

  const n = Math.max(1, sc.columns.length);
  const resolved = sc.resolvedState;
  const isPrint = state.domain === "print";
  const limits = getGridLimits(isPrint);
  const step = limits.unitStep;
  const curML = normMargin(resolved.marginLeft, isPrint);
  const curMR = resolved.marginLinkH
    ? curML
    : normMargin(resolved.marginRight, isPrint);
  const totalW = sc.format.width;
  const minUsableW = Math.min(totalW, limits.minUsable);
  const totalGutterW = (n - 1) * (n > 1 ? sc.gutterX : 0);

  const ctx: AbsorbContext = {
    curML,
    curMR,
    isPrint,
    locks,
    minRequiredContent: Math.max(minUsableW, totalGutterW + n * limits.minCell),
    minUsableW,
    n,
    preserveArchetype: Boolean(options?.preserveArchetype),
    rawAvailW: totalW - (curML + curMR),
    remainder,
    resolved,
    step,
    totalGutterW,
    totalW,
    usableW: calcUsableSpan(totalW, curML, curMR, isPrint),
  };

  // Cadence-preserving pass: when Web SpatialCadence is 8pt or 4pt, prefer a nearby
  // margin adjustment aligned to cadenceStep (within +/- 3 steps) before breaking cadence.
  const cadenceStep = getSpacingCadenceStep(resolved.spatialCadence, isPrint);
  if (!isPrint && cadenceStep > 1) {
    const cadencePatch = findCadencePatch(ctx, cadenceStep);
    if (cadencePatch) {
      return cadencePatch;
    }
  }

  if (locks.marginLeft || locks.marginRight) {
    return findSingleLockedPatch(ctx);
  }

  if (resolved.marginLinkH) {
    const symPatch = findSymmetricUnitPatch(ctx);
    if (symPatch) {
      return symPatch;
    }
  }

  return findBalancedUnitPatch(ctx);
};
