/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { FamilyPlacement } from "@/entities/grid";
import type { MetricsIslandDensity } from "@/features/viewport-hud";

export interface ProjectedMetricsCard {
  readonly centerX: number;
  readonly density: MetricsIslandDensity;
  readonly estHeight: number;
  readonly estWidth: number;
  readonly isActive: boolean;
  readonly placement: FamilyPlacement;
  readonly topPx: number;
}

export interface RectBox {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

const STAGE_EDGE_PADDING_PX = 6;
const RELAX_EDGE_PADDING_PX = 8;
const MIN_CARD_GAP_PX = 16;
const RELAX_PASSES = 4;

export const boxesOverlap = (a: RectBox, b: RectBox): boolean =>
  !(
    a.right <= b.left ||
    a.left >= b.right ||
    a.bottom <= b.top ||
    a.top >= b.bottom
  );

const clampCardsToStage = (
  rowCards: { card: ProjectedMetricsCard; centerX: number }[],
  stageWidth: number
): void => {
  if (stageWidth <= 0) {
    return;
  }
  for (const item of rowCards) {
    const halfW = item.card.estWidth / 2 + RELAX_EDGE_PADDING_PX;
    if (stageWidth > halfW * 2) {
      item.centerX = Math.max(
        halfW,
        Math.min(stageWidth - halfW, item.centerX)
      );
    }
  }
};

/**
 * Iteratively pushes overlapping horizontal neighbors apart within a row,
 * clamping cards inside the stage bounds without mutating input objects.
 */
export const relaxRowOverlaps = (
  rowCards: readonly ProjectedMetricsCard[],
  remScale: number,
  stageWidth: number
): ProjectedMetricsCard[] => {
  const working = [...rowCards]
    .sort((a, b) => a.centerX - b.centerX)
    .map((card) => ({ card, centerX: card.centerX }));
  const minCardGap = Math.round(MIN_CARD_GAP_PX * remScale);

  for (let pass = 0; pass < RELAX_PASSES; pass += 1) {
    for (let i = 0; i < working.length - 1; i += 1) {
      const left = working[i];
      const right = working[i + 1];
      if (!(left && right)) {
        continue;
      }
      const minCenterDist =
        (left.card.estWidth + right.card.estWidth) / 2 + minCardGap;
      const actualDist = right.centerX - left.centerX;
      if (actualDist < minCenterDist) {
        const push = (minCenterDist - actualDist) / 2;
        left.centerX -= push;
        right.centerX += push;
      }
    }
    clampCardsToStage(working, stageWidth);
  }

  return working.map(({ card, centerX }) =>
    centerX === card.centerX ? card : { ...card, centerX }
  );
};

/**
 * Filters out cards that still clip the stage edges, overlap any artboard,
 * or collide with a higher-priority accepted card.
 */
export const filterCollidingRowCards = (
  rowCards: readonly ProjectedMetricsCard[],
  artboardBoxes: readonly RectBox[],
  stageWidth: number
): ProjectedMetricsCard[] => {
  const prioritized = [...rowCards].sort((a, b) => {
    if (a.isActive !== b.isActive) {
      return a.isActive ? -1 : 1;
    }
    return a.centerX - b.centerX;
  });

  const accepted: ProjectedMetricsCard[] = [];
  const acceptedBoxes: RectBox[] = [];

  for (const card of prioritized) {
    const box: RectBox = {
      left: card.centerX - card.estWidth / 2,
      top: card.topPx,
      right: card.centerX + card.estWidth / 2,
      bottom: card.topPx + card.estHeight,
    };

    const outOfBounds =
      stageWidth > 0 &&
      (box.left < STAGE_EDGE_PADDING_PX ||
        box.right > stageWidth - STAGE_EDGE_PADDING_PX);
    if (outOfBounds) {
      continue;
    }

    if (artboardBoxes.some((artBox) => boxesOverlap(box, artBox))) {
      continue;
    }

    if (acceptedBoxes.some((otherBox) => boxesOverlap(box, otherBox))) {
      continue;
    }

    acceptedBoxes.push(box);
    accepted.push(card);
  }

  return accepted;
};
