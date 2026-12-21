/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type {
  CadenceArea,
  FormatPreset,
  SpatialCadence,
} from "@/entities/grid";

/** Virtual `<select>` option value shown when canvas dimensions diverge from the active preset. */
export const MODIFIED_FORMAT_VALUE = "__modified_format__";

const AREA_LABELS: Record<CadenceArea, string> = {
  margins: "Margins",
  gutters: "Gutters",
  baseline: "Baseline",
};

/**
 * Groups format presets by category while preserving pool order.
 */
export const groupFormatsByCategory = (
  pool: readonly FormatPreset[],
  isMm: boolean
): [string, FormatPreset[]][] => {
  const defaultCategory = isMm ? "Print Standards" : "Web & Digital";
  const groups = new Map<string, FormatPreset[]>();

  for (const preset of pool) {
    const category = preset.category || defaultCategory;
    const list = groups.get(category);
    if (list) {
      list.push(preset);
    } else {
      groups.set(category, [preset]);
    }
  }

  return Array.from(groups.entries());
};

/**
 * Checks whether the current solved canvas dimensions differ from the active base preset.
 */
export const isFormatDimensionsModified = (
  baseFormat: FormatPreset | undefined,
  width: number,
  height: number,
  flipped: boolean
): boolean => {
  if (!baseFormat) {
    return false;
  }
  const expectedWidth = flipped ? baseFormat.height : baseFormat.width;
  const expectedHeight = flipped ? baseFormat.width : baseFormat.height;
  return width !== expectedWidth || height !== expectedHeight;
};

/**
 * Formats the user-facing toast message after switching spatial cadence.
 */
export const formatCadenceToastMessage = (
  cadence: SpatialCadence,
  changedAreas: readonly CadenceArea[],
  lockedSkippedAreas: readonly CadenceArea[]
): string => {
  if (cadence === "free") {
    return "Free precision: ±1px step across Margins, Gutters & Baseline";
  }

  const pxLabel = cadence === "8pt" ? "8px" : "4px";
  const baselineLabel = cadence === "8pt" ? "4px" : "2px";
  const changedLabels = changedAreas.map((area) => AREA_LABELS[area]);
  const skippedLabels = lockedSkippedAreas.map((area) => AREA_LABELS[area]);

  if (changedLabels.length > 0 && skippedLabels.length > 0) {
    return `Snapped ${changedLabels.join(", ")} to ${pxLabel} (${skippedLabels.join(", ")} locked)`;
  }
  if (changedLabels.length > 0) {
    return `Snapped ${changedLabels.join(", ")} to ${pxLabel} grid`;
  }
  if (skippedLabels.length > 0) {
    return `${pxLabel} cadence active (${skippedLabels.join(", ")} locked off-grid)`;
  }
  return `${pxLabel} Base Unit active: ±${pxLabel} Margins & Gutters, ±${baselineLabel} Baseline`;
};
