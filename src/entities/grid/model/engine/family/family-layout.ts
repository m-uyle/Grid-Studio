/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { r2, r3 } from "../../core/constants";
import type { FamilyScaleMode, GridScene } from "../../core/types";

const MIN_FAMILY_CANVAS_SIZE = 100;

interface FamilyLayoutMetrics {
  readonly artboardGap: number;
  readonly fontSize: number;
  readonly pad: number;
  readonly rowGap: number;
  readonly titleGap: number;
  readonly titleOffset: number;
}

const FAMILY_LAYOUT_METRICS = {
  web: {
    artboardGap: 72,
    rowGap: 380,
    titleGap: 44,
    pad: 36,
    fontSize: 14,
    titleOffset: 10,
  },
  print: {
    artboardGap: 24,
    rowGap: 105,
    titleGap: 20,
    pad: 14,
    fontSize: 6,
    titleOffset: 4,
  },
} as const satisfies Record<"web" | "print", FamilyLayoutMetrics>;

/** Returns the world-space horizontal gap between artboards in Family View for the given unit. */
export const getFamilyArtboardGap = (unit: "px" | "mm"): number =>
  unit === "mm"
    ? FAMILY_LAYOUT_METRICS.print.artboardGap
    : FAMILY_LAYOUT_METRICS.web.artboardGap;

/** Computed position and scale for a single artboard inside a family layout. */
export interface FamilyPlacement {
  originX: number;
  originY: number;
  rowIndex: number;
  sc: GridScene;
  scale: number;
  titleY: number;
}

/** Complete multi-artboard family canvas dimensions, unit, and placements. */
export interface FamilyLayout {
  fontSize: number;
  height: number;
  placements: FamilyPlacement[];
  scenes: GridScene[];
  unit: "px" | "mm";
  width: number;
}

const sanitizeDimension = (value: number): number =>
  Number.isFinite(value) ? Math.max(1, value) : 1;

const computeMedianHeight = (scenes: GridScene[]): number => {
  if (scenes.length === 0) {
    return 1;
  }
  const sortedHeights = scenes
    .map((s) => sanitizeDimension(s.format.height))
    .sort((a, b) => a - b);
  const mid = Math.floor(sortedHeights.length / 2);
  const midVal = sortedHeights[mid] ?? 1;
  const prevMidVal = sortedHeights[mid - 1] ?? midVal;
  return sortedHeights.length % 2 === 1 ? midVal : (prevMidVal + midVal) / 2;
};

const buildRowMetric = (
  rowScenes: GridScene[],
  scaleMode: FamilyScaleMode,
  targetH: number,
  artboardGap: number
) => {
  const items = rowScenes.map((sc) => {
    const safeW = sanitizeDimension(sc.format.width);
    const safeH = sanitizeDimension(sc.format.height);
    const scale = scaleMode === "balanced" ? targetH / safeH : 1;
    return {
      sc,
      scale,
      w: safeW * scale,
      h: safeH * scale,
    };
  });
  const rowWidth = items.reduce(
    (sum, it, idx) => sum + it.w + (idx > 0 ? artboardGap : 0),
    0
  );
  const rowHeight = Math.max(...items.map((it) => it.h), 1);
  return { items, rowWidth, rowHeight };
};

/** Computes 2D row-centered artboard placements and canvas bounds for family view and export. */
export const computeFamilyLayout = (
  scenes: GridScene[],
  scaleMode: FamilyScaleMode = "real",
  options?: { rowGap?: number }
): FamilyLayout => {
  const unit = scenes[0]?.format.unit ?? "px";
  const metrics =
    unit === "mm" ? FAMILY_LAYOUT_METRICS.print : FAMILY_LAYOUT_METRICS.web;
  const rawRowGap = options?.rowGap;
  const rowGap =
    rawRowGap !== undefined && Number.isFinite(rawRowGap)
      ? Math.max(0, rawRowGap)
      : metrics.rowGap;

  if (scenes.length === 0) {
    return {
      scenes,
      placements: [],
      width: MIN_FAMILY_CANVAS_SIZE,
      height: MIN_FAMILY_CANVAS_SIZE,
      unit,
      fontSize: metrics.fontSize,
    };
  }

  // Use median height in Balanced mode so tall portrait presets don't over-inflate desktop artboards
  const targetH = computeMedianHeight(scenes);

  const maxCols =
    scenes.length <= 3 ? scenes.length : Math.ceil(scenes.length / 2);
  const rows: GridScene[][] = [];
  for (let i = 0; i < scenes.length; i += maxCols) {
    rows.push(scenes.slice(i, i + maxCols));
  }

  const rowMetrics = rows.map((rowScenes) =>
    buildRowMetric(rowScenes, scaleMode, targetH, metrics.artboardGap)
  );

  const maxRowWidth = Math.max(
    ...rowMetrics.map((r) => r.rowWidth),
    MIN_FAMILY_CANVAS_SIZE
  );
  const totalWidth = maxRowWidth + metrics.pad * 2;

  let height = metrics.pad;
  const placements: FamilyPlacement[] = [];

  for (const [rowIdx, { items, rowWidth, rowHeight }] of rowMetrics.entries()) {
    // Center each row horizontally and align artboard top edges on a shared horizontal datum
    let curX = metrics.pad + (maxRowWidth - rowWidth) / 2;
    const originY = height + metrics.titleGap;

    for (const it of items) {
      const roundedOriginY = r2(originY);
      placements.push({
        sc: it.sc,
        scale: r3(it.scale),
        originX: r2(curX),
        originY: roundedOriginY,
        rowIndex: rowIdx,
        titleY: r2(originY - metrics.titleOffset),
      });
      curX += it.w + metrics.artboardGap;
    }

    height += metrics.titleGap + rowHeight;
    if (rowIdx < rowMetrics.length - 1) {
      height += rowGap;
    }
  }

  return {
    scenes,
    placements,
    width: Math.max(MIN_FAMILY_CANVAS_SIZE, r2(totalWidth)),
    height: Math.max(MIN_FAMILY_CANVAS_SIZE, r2(height + metrics.pad)),
    unit,
    fontSize: metrics.fontSize,
  };
};
