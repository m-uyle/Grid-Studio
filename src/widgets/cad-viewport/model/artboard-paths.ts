/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type GridScene,
  MM_PER_PX_96,
  type ReferenceImage,
  r3,
} from "@/entities/grid";

const MAX_BASELINE_LINES = 2000;

export interface ReferenceBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** Builds a compound SVG path string for all valid grid module cells. */
export const buildModulesPath = (
  rows: GridScene["rows"],
  columns: GridScene["columns"]
): string => {
  if (rows.length === 0 || columns.length === 0) {
    return "";
  }
  const parts: string[] = [];
  for (const row of rows) {
    if (!Number.isFinite(row.height) || row.height <= 0) {
      continue;
    }
    const rh = r3(row.height);
    const ry = r3(row.y);
    for (const col of columns) {
      if (!Number.isFinite(col.width) || col.width <= 0) {
        continue;
      }
      const cw = r3(col.width);
      parts.push(`M${r3(col.x)} ${ry}h${cw}v${rh}h${r3(-cw)}Z`);
    }
  }
  return parts.join(" ");
};

/** Builds a compound SVG path string for vertical column guide edges. */
export const buildColumnsPath = (
  columns: GridScene["columns"],
  innerBox: GridScene["margins"]["innerBox"]
): string => {
  if (
    columns.length === 0 ||
    !Number.isFinite(innerBox.height) ||
    innerBox.height <= 0
  ) {
    return "";
  }
  const boxY = r3(innerBox.y);
  const boxH = r3(innerBox.height);
  const parts: string[] = [];
  for (const col of columns) {
    if (!(Number.isFinite(col.x) && Number.isFinite(col.width))) {
      continue;
    }
    parts.push(
      `M${r3(col.x)} ${boxY}v${boxH}M${r3(col.x + col.width)} ${boxY}v${boxH}`
    );
  }
  return parts.join(" ");
};

/** Builds a compound SVG path string for horizontal row guide edges. */
export const buildRowsPath = (
  rows: GridScene["rows"],
  innerBox: GridScene["margins"]["innerBox"]
): string => {
  if (
    rows.length === 0 ||
    !Number.isFinite(innerBox.width) ||
    innerBox.width <= 0
  ) {
    return "";
  }
  const boxX = r3(innerBox.x);
  const boxW = r3(innerBox.width);
  const parts: string[] = [];
  for (const row of rows) {
    if (!(Number.isFinite(row.y) && Number.isFinite(row.height))) {
      continue;
    }
    parts.push(
      `M${boxX} ${r3(row.y)}h${boxW}M${boxX} ${r3(row.y + row.height)}h${boxW}`
    );
  }
  return parts.join(" ");
};

/** Builds a compound SVG path string for horizontal baseline grid lines. */
export const buildBaselinesPath = (
  baseline: GridScene["baseline"],
  innerBox: GridScene["margins"]["innerBox"]
): string => {
  if (
    !Number.isFinite(baseline.step) ||
    baseline.step <= 0 ||
    !Number.isFinite(innerBox.width) ||
    innerBox.width <= 0 ||
    !Number.isFinite(baseline.totalLines) ||
    baseline.totalLines < 0
  ) {
    return "";
  }
  const maxLines = Math.min(
    MAX_BASELINE_LINES,
    Math.floor(baseline.totalLines)
  );
  const boxX = r3(innerBox.x);
  const boxW = r3(innerBox.width);
  const parts: string[] = [];
  for (let i = 0; i <= maxLines; i += 1) {
    const y = innerBox.y + i * baseline.step;
    parts.push(`M${boxX} ${r3(y)}h${boxW}`);
  }
  return parts.join(" ");
};

/** Computes the centered, aspect-preserving bounding box for a reference image. */
export const computeReferenceBox = (
  refImg: ReferenceImage | undefined,
  unit: GridScene["format"]["unit"],
  totalW: number,
  height: number
): ReferenceBox | null => {
  const hasValidDims =
    Number.isFinite(totalW) &&
    Number.isFinite(height) &&
    totalW > 0 &&
    height > 0;
  if (!(refImg && hasValidDims)) {
    return null;
  }
  const pxToUnit = unit === "mm" ? MM_PER_PX_96 : 1;
  const natW =
    refImg.width && refImg.width > 0 ? refImg.width * pxToUnit : totalW;
  const natH =
    refImg.height && refImg.height > 0 ? refImg.height * pxToUnit : height;
  const scale = Math.min(1, totalW / natW, height / natH);
  const drawW = r3(natW * scale);
  const drawH = r3(natH * scale);
  return {
    x: r3((totalW - drawW) / 2),
    y: r3((height - drawH) / 2),
    width: drawW,
    height: drawH,
  };
};
