/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type FamilyPlacement, getFamilyArtboardGap } from "@/entities/grid";
import {
  METRICS_ISLAND_BASE_SIZE,
  type MetricsIslandDensity,
} from "@/features/viewport-hud";
import {
  boxesOverlap,
  filterCollidingRowCards,
  type ProjectedMetricsCard,
  type RectBox,
  relaxRowOverlaps,
} from "./family-metrics-relax";
import type { ViewTransform } from "./viewport-math";

export type { ProjectedMetricsCard } from "./family-metrics-relax";
export type { ViewTransform } from "./viewport-math";

interface ScaledDimensions {
  readonly height: Record<MetricsIslandDensity, number>;
  readonly width: Record<MetricsIslandDensity, number>;
}

export interface ProjectFamilyMetricsInput {
  readonly activeFormatId: string;
  readonly placements: readonly FamilyPlacement[];
  readonly remScale: number;
  readonly stageWidth: number;
  readonly unit: "px" | "mm";
  readonly viewTransform: ViewTransform;
}

interface ProjectPlacementCardParams {
  readonly activeFormatId: string;
  readonly allOriginYs: readonly number[];
  readonly artboardBoxes: readonly RectBox[];
  readonly dims: ScaledDimensions;
  readonly hasHorizNeighbor: boolean;
  readonly placement: FamilyPlacement;
  readonly remScale: number;
  readonly screenGap: number;
  readonly stageWidth: number;
  readonly viewTransform: ViewTransform;
}

const ARTBOARD_HEADER_OFFSET_PX = 20;
const NEXT_ROW_HEADER_OFFSET_PX = 22;
const ARTBOARD_MARGIN_X_PX = 6;
const ARTBOARD_MARGIN_BOTTOM_PX = 4;
const STAGE_EDGE_PADDING_PX = 6;
const MIN_SCREEN_ARTBOARD_WIDTH_PX = 42;
const SINGLE_ARTBOARD_MIN_BUDGET_PX = 260;
const HORIZ_NEIGHBOR_GAP_ALLOWANCE_PX = 12;
const CANDIDATE_WIDTH_PADDING_PX = 8;
const CANDIDATE_HEIGHT_PADDING_PX = 4;
const TIGHT_ROW_GAP_THRESHOLD_PX = 52;
const TIGHT_TOP_OFFSET_PX = 4;
const DEFAULT_TOP_OFFSET_PX = 8;
const LOWER_ROW_EPSILON_WORLD = 1;

const buildScaledDimensions = (remScale: number): ScaledDimensions => ({
  width: {
    full: Math.round(METRICS_ISLAND_BASE_SIZE.full.width * remScale),
    compact: Math.round(METRICS_ISLAND_BASE_SIZE.compact.width * remScale),
    grid2x2: Math.round(METRICS_ISLAND_BASE_SIZE.grid2x2.width * remScale),
    stacked: Math.round(METRICS_ISLAND_BASE_SIZE.stacked.width * remScale),
  },
  height: {
    full: Math.round(METRICS_ISLAND_BASE_SIZE.full.height * remScale),
    compact: Math.round(METRICS_ISLAND_BASE_SIZE.compact.height * remScale),
    grid2x2: Math.round(METRICS_ISLAND_BASE_SIZE.grid2x2.height * remScale),
    stacked: Math.round(METRICS_ISLAND_BASE_SIZE.stacked.height * remScale),
  },
});

const buildArtboardScreenBoxes = (
  placements: readonly FamilyPlacement[],
  viewTransform: ViewTransform,
  remScale: number
): RectBox[] =>
  placements.map((p) => {
    const left = viewTransform.tx + p.originX * viewTransform.scale;
    const top =
      viewTransform.ty +
      p.originY * viewTransform.scale -
      ARTBOARD_HEADER_OFFSET_PX * remScale;
    const right = left + p.sc.format.width * p.scale * viewTransform.scale;
    const bottom =
      viewTransform.ty +
      (p.originY + p.sc.format.height * p.scale) * viewTransform.scale;
    return {
      left: left - ARTBOARD_MARGIN_X_PX,
      top,
      right: right + ARTBOARD_MARGIN_X_PX,
      bottom: bottom + ARTBOARD_MARGIN_BOTTOM_PX,
    };
  });

const groupPlacementsByRow = (
  placements: readonly FamilyPlacement[]
): Map<number, FamilyPlacement[]> => {
  const rowsMap = new Map<number, FamilyPlacement[]>();
  for (const p of placements) {
    const group = rowsMap.get(p.rowIndex);
    if (group) {
      group.push(p);
    } else {
      rowsMap.set(p.rowIndex, [p]);
    }
  }
  return rowsMap;
};

const findNextRowOriginY = (
  allOriginYs: readonly number[],
  thresholdY: number
): number => {
  let minOriginY = Number.POSITIVE_INFINITY;
  for (const y of allOriginYs) {
    if (y > thresholdY && y < minOriginY) {
      minOriginY = y;
    }
  }
  return minOriginY;
};

const buildCandidateOrder = (
  slotBudgetW: number,
  availBelowScreen: number,
  dims: ScaledDimensions,
  remScale: number
): MetricsIslandDensity[] => {
  const candidates: MetricsIslandDensity[] = [];
  const wPad = CANDIDATE_WIDTH_PADDING_PX * remScale;
  const hPad = CANDIDATE_HEIGHT_PADDING_PX * remScale;

  if (
    slotBudgetW >= dims.width.full + wPad &&
    availBelowScreen >= dims.height.full + hPad
  ) {
    candidates.push("full");
  }
  if (
    slotBudgetW >= dims.width.compact + wPad &&
    availBelowScreen >= dims.height.compact + hPad
  ) {
    candidates.push("compact");
  }
  if (availBelowScreen >= dims.height.grid2x2 + hPad) {
    candidates.push("grid2x2");
  }
  if (availBelowScreen >= dims.height.stacked + hPad) {
    candidates.push("stacked");
  }
  if (
    availBelowScreen >= dims.height.compact &&
    !candidates.includes("compact")
  ) {
    candidates.push("compact");
  }

  return candidates;
};

const pickFittingDensity = (
  candidateOrder: readonly MetricsIslandDensity[],
  screenCenterX: number,
  topPx: number,
  dims: ScaledDimensions,
  stageWidth: number,
  artboardBoxes: readonly RectBox[]
): MetricsIslandDensity | null => {
  for (const cand of candidateOrder) {
    const w = dims.width[cand];
    const h = dims.height[cand];
    const left = screenCenterX - w / 2;
    const right = screenCenterX + w / 2;
    const fitsStage =
      stageWidth <= 0 ||
      (left >= STAGE_EDGE_PADDING_PX &&
        right <= stageWidth - STAGE_EDGE_PADDING_PX);
    const testBox: RectBox = { left, top: topPx, right, bottom: topPx + h };
    const clearsArtboards = !artboardBoxes.some((artBox) =>
      boxesOverlap(testBox, artBox)
    );
    if (fitsStage && clearsArtboards) {
      return cand;
    }
  }
  return candidateOrder.at(-1) ?? null;
};

const projectPlacementCard = ({
  placement,
  hasHorizNeighbor,
  allOriginYs,
  screenGap,
  dims,
  remScale,
  stageWidth,
  activeFormatId,
  viewTransform,
  artboardBoxes,
}: ProjectPlacementCardParams): ProjectedMetricsCard | null => {
  const { sc, scale, originX, originY } = placement;
  const artW = sc.format.width * scale;
  const artH = sc.format.height * scale;
  const screenW = artW * viewTransform.scale;
  const screenCenterX =
    viewTransform.tx + (originX + artW / 2) * viewTransform.scale;
  const screenBottom =
    viewTransform.ty + (originY + artH) * viewTransform.scale;

  const slotBudgetW = hasHorizNeighbor
    ? screenW +
      Math.max(0, screenGap - HORIZ_NEIGHBOR_GAP_ALLOWANCE_PX * remScale)
    : Math.max(screenW, SINGLE_ARTBOARD_MIN_BUDGET_PX * remScale);

  const nextRowOriginY = findNextRowOriginY(
    allOriginYs,
    originY + artH - LOWER_ROW_EPSILON_WORLD
  );
  const hasNextRow = Number.isFinite(nextRowOriginY);
  const nextRowHeaderTop = hasNextRow
    ? viewTransform.ty +
      nextRowOriginY * viewTransform.scale -
      NEXT_ROW_HEADER_OFFSET_PX * remScale
    : Number.POSITIVE_INFINITY;
  const availBelowScreen = hasNextRow
    ? nextRowHeaderTop - screenBottom
    : Number.POSITIVE_INFINITY;

  if (
    availBelowScreen < dims.height.compact ||
    screenW < MIN_SCREEN_ARTBOARD_WIDTH_PX
  ) {
    return null;
  }

  const candidateOrder = buildCandidateOrder(
    slotBudgetW,
    availBelowScreen,
    dims,
    remScale
  );
  const topOffsetScale =
    hasNextRow && availBelowScreen < TIGHT_ROW_GAP_THRESHOLD_PX * remScale
      ? TIGHT_TOP_OFFSET_PX
      : DEFAULT_TOP_OFFSET_PX;
  const topPx = Math.round(screenBottom + topOffsetScale * remScale);

  const density = pickFittingDensity(
    candidateOrder,
    screenCenterX,
    topPx,
    dims,
    stageWidth,
    artboardBoxes
  );
  if (!density) {
    return null;
  }

  return {
    placement,
    density,
    estWidth: dims.width[density],
    estHeight: dims.height[density],
    centerX: screenCenterX,
    topPx,
    isActive: sc.format.id === activeFormatId,
  };
};

/**
 * Projects family artboard placements into non-overlapping screen-space HUD metrics cards,
 * choosing an adaptive density per artboard and prioritizing the active format.
 */
export const projectFamilyMetricsCards = ({
  placements,
  activeFormatId,
  unit,
  stageWidth,
  viewTransform,
  remScale,
}: ProjectFamilyMetricsInput): ProjectedMetricsCard[] => {
  if (
    placements.length === 0 ||
    !Number.isFinite(viewTransform.scale) ||
    viewTransform.scale <= 0
  ) {
    return [];
  }

  const safeRemScale = Number.isFinite(remScale) && remScale > 0 ? remScale : 1;
  const dims = buildScaledDimensions(safeRemScale);
  const screenGap = getFamilyArtboardGap(unit) * viewTransform.scale;
  const artboardBoxes = buildArtboardScreenBoxes(
    placements,
    viewTransform,
    safeRemScale
  );
  const rowsMap = groupPlacementsByRow(placements);
  const allOriginYs = placements.map((p) => p.originY);
  const cardsToRender: ProjectedMetricsCard[] = [];

  for (const rowPlacements of rowsMap.values()) {
    const rowCards: ProjectedMetricsCard[] = [];
    const hasHorizNeighbor = rowPlacements.length > 1;

    for (const placement of rowPlacements) {
      const card = projectPlacementCard({
        placement,
        hasHorizNeighbor,
        allOriginYs,
        screenGap,
        dims,
        remScale: safeRemScale,
        stageWidth,
        activeFormatId,
        viewTransform,
        artboardBoxes,
      });
      if (card) {
        rowCards.push(card);
      }
    }

    const relaxed = relaxRowOverlaps(rowCards, safeRemScale, stageWidth);
    cardsToRender.push(
      ...filterCollidingRowCards(relaxed, artboardBoxes, stageWidth)
    );
  }

  return cardsToRender;
};
