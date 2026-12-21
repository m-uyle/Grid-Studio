/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { SQUARE_EXACT_TOLERANCE } from "../model/engine/optimizers/fit-square-module";

const CANONICAL_RATIOS = [
  { value: 1.25, wide: "5:4", tall: "4:5" },
  { value: 4 / 3, wide: "4:3", tall: "3:4" },
  { value: Math.SQRT2, wide: "√2", tall: "√2" },
  { value: 1.5, wide: "3:2", tall: "2:3" },
  { value: (1 + Math.sqrt(5)) / 2, wide: "φ", tall: "φ" },
  { value: Math.sqrt(3), wide: "√3", tall: "√3" },
  { value: 2, wide: "2:1", tall: "1:2" },
  { value: Math.sqrt(5), wide: "√5", tall: "√5" },
] as const;

/**
 * Returns a human-readable canonical aspect ratio label (e.g. `3:2`, `√2`, `φ`)
 * when `cellW / cellH` is within `SQUARE_EXACT_TOLERANCE` of a known ratio.
 */
export const getCanonicalRatioLabel = (
  cellW: number,
  cellH: number
): string | null => {
  if (!(Number.isFinite(cellW) && Number.isFinite(cellH))) {
    return null;
  }
  if (cellW <= 0 || cellH <= 0) {
    return null;
  }
  const ratio = cellW / cellH;
  if (Math.abs(ratio - 1) <= SQUARE_EXACT_TOLERANCE) {
    return null;
  }
  const isWide = ratio > 1;
  const normalized = isWide ? ratio : 1 / ratio;

  let bestLabel: string | null = null;
  let bestDiff = SQUARE_EXACT_TOLERANCE;
  for (const item of CANONICAL_RATIOS) {
    const diff = Math.abs(normalized - item.value);
    if (diff <= bestDiff) {
      bestDiff = diff;
      bestLabel = isWide ? item.wide : item.tall;
    }
  }
  return bestLabel;
};
