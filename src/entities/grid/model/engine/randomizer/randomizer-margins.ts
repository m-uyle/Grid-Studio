/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { quantizeToStep } from "../../core/quantize";
import type { GridState } from "../../core/types";
import {
  MARGIN_RANDOM_CONFIG,
  type RandomizerContext,
  safeUnitRng,
} from "./randomizer-config";

type MarginKey = "marginTop" | "marginRight" | "marginBottom" | "marginLeft";

interface MarginBounds {
  readonly maxCap: number;
  readonly minFloor: number;
}

interface MarginSideSpec {
  readonly candidate: number;
  readonly key: MarginKey;
  readonly oppositeKey: MarginKey;
  readonly totalDim: number;
}

const toSafeNonNegative = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, value) : 0;

const clampToBounds = (value: number, bounds: MarginBounds): number =>
  Math.min(bounds.maxCap, Math.max(bounds.minFloor, value));

const resolveAxisMarginBounds = (
  axisDim: number,
  rawFloor: number,
  minUsable: number,
  quantum: number
): MarginBounds => {
  const maxAllowedSide = Math.max(0, Math.floor((axisDim - minUsable) / 2));
  const maxAllowedSnapped = quantizeToStep(maxAllowedSide, quantum, "floor");
  const minFloor = Math.min(maxAllowedSnapped, rawFloor);
  const maxCap = Math.min(
    maxAllowedSnapped,
    Math.max(
      minFloor,
      quantizeToStep(
        axisDim * MARGIN_RANDOM_CONFIG.maxViewportRatio,
        quantum,
        "floor"
      )
    )
  );
  return { minFloor, maxCap };
};

const capAgainstLocked = (
  candidate: number,
  totalDim: number,
  lockedOther: number,
  minUsable: number,
  quantum: number
): number => {
  const safeLocked = toSafeNonNegative(lockedOther);
  const budget = Math.max(
    0,
    quantizeToStep(totalDim - safeLocked - minUsable, quantum, "floor")
  );
  return Math.min(candidate, budget);
};

const resolveMarginSide = (
  candidate: number,
  isLocked: boolean | undefined,
  isOppositeLocked: boolean | undefined,
  oppositeValue: number,
  totalDim: number,
  minUsable: number,
  quantum: number
): number | undefined => {
  if (isLocked) {
    return undefined;
  }
  return isOppositeLocked
    ? capAgainstLocked(candidate, totalDim, oppositeValue, minUsable, quantum)
    : candidate;
};

const resolveMarginLinks = (
  currentState: GridState,
  marginPatch: Partial<GridState>
): Pick<Partial<GridState>, "marginLinkH" | "marginLinkV"> => {
  const locks = currentState.lockedFields;
  const nextML = marginPatch.marginLeft ?? currentState.marginLeft;
  const nextMR = marginPatch.marginRight ?? currentState.marginRight;
  const nextMT = marginPatch.marginTop ?? currentState.marginTop;
  const nextMB = marginPatch.marginBottom ?? currentState.marginBottom;
  const linkPatch: Partial<GridState> = {};

  if (currentState.marginLinkH || !(locks.marginLeft || locks.marginRight)) {
    linkPatch.marginLinkH = nextML === nextMR;
  }
  if (currentState.marginLinkV || !(locks.marginTop || locks.marginBottom)) {
    linkPatch.marginLinkV = nextMT === nextMB;
  }
  return linkPatch;
};

/** Computes randomized outer margins respecting axis bounds, spatial quantum, and field locks. */
export const computeRandomMargins = (
  ctx: RandomizerContext
): Partial<GridState> => {
  const { currentState, isPrint, quantum, limits, width, height, rng } = ctx;
  const locks = currentState.lockedFields;
  if (locks.margin) {
    return {};
  }

  const safeWidth = toSafeNonNegative(width);
  const safeHeight = toSafeNonNegative(height);
  const safeQuantum = Number.isFinite(quantum) && quantum > 0 ? quantum : 1;
  const safeMinUsable = toSafeNonNegative(limits.minUsable);

  const rawFloor = isPrint
    ? MARGIN_RANDOM_CONFIG.printMinFloorMm
    : Math.max(
        safeQuantum,
        quantizeToStep(MARGIN_RANDOM_CONFIG.webMinFloorPx, safeQuantum, "ceil")
      );

  const boundsX = resolveAxisMarginBounds(
    safeWidth,
    rawFloor,
    safeMinUsable,
    safeQuantum
  );
  const boundsY = resolveAxisMarginBounds(
    safeHeight,
    rawFloor,
    safeMinUsable,
    safeQuantum
  );

  const pct = isPrint
    ? MARGIN_RANDOM_CONFIG.printMinRatio +
      safeUnitRng(rng) * MARGIN_RANDOM_CONFIG.printSpreadRatio
    : MARGIN_RANDOM_CONFIG.webMinRatio +
      safeUnitRng(rng) * MARGIN_RANDOM_CONFIG.webSpreadRatio;

  const baseX = clampToBounds(
    quantizeToStep(safeWidth * pct, safeQuantum, "round"),
    boundsX
  );
  const baseY = clampToBounds(
    quantizeToStep(safeHeight * pct, safeQuantum, "round"),
    boundsY
  );
  const bottomY =
    safeUnitRng(rng) > MARGIN_RANDOM_CONFIG.bottomBoostThreshold
      ? clampToBounds(
          quantizeToStep(
            baseY * MARGIN_RANDOM_CONFIG.bottomBoostFactor,
            safeQuantum,
            "round"
          ),
          boundsY
        )
      : baseY;

  const sideSpecs: readonly MarginSideSpec[] = [
    {
      key: "marginTop",
      oppositeKey: "marginBottom",
      candidate: baseY,
      totalDim: safeHeight,
    },
    {
      key: "marginRight",
      oppositeKey: "marginLeft",
      candidate: baseX,
      totalDim: safeWidth,
    },
    {
      key: "marginBottom",
      oppositeKey: "marginTop",
      candidate: bottomY,
      totalDim: safeHeight,
    },
    {
      key: "marginLeft",
      oppositeKey: "marginRight",
      candidate: baseX,
      totalDim: safeWidth,
    },
  ];

  const patch: Partial<GridState> = {};
  for (const spec of sideSpecs) {
    const resolved = resolveMarginSide(
      spec.candidate,
      locks[spec.key],
      locks[spec.oppositeKey],
      currentState[spec.oppositeKey],
      spec.totalDim,
      safeMinUsable,
      safeQuantum
    );
    if (resolved !== undefined) {
      patch[spec.key] = resolved;
    }
  }

  return {
    ...patch,
    ...resolveMarginLinks(currentState, patch),
  };
};
