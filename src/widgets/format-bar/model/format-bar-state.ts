/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { FormatPreset, GridState } from "@/entities/grid";

export interface FormatGroup {
  items: FormatPreset[];
  label: string;
}

export type FormatBarState = Pick<
  GridState,
  | "domain"
  | "formatId"
  | "familyFormatIds"
  | "formatOverrides"
  | "viewMode"
  | "syncAllFormats"
  | "referenceImages"
>;

/** Selects only the `GridState` slice needed by `FormatBar` and its subcomponents. */
export const selectFormatBarState = (state: GridState): FormatBarState => ({
  domain: state.domain,
  formatId: state.formatId,
  familyFormatIds: state.familyFormatIds,
  formatOverrides: state.formatOverrides,
  viewMode: state.viewMode,
  syncAllFormats: state.syncAllFormats,
  referenceImages: state.referenceImages,
});

/** Shallow equality comparator for `FormatBarState` to skip renders on unrelated grid edits. */
export const isFormatBarStateEqual = (
  prev: FormatBarState,
  next: FormatBarState
): boolean =>
  prev.domain === next.domain &&
  prev.formatId === next.formatId &&
  prev.familyFormatIds === next.familyFormatIds &&
  prev.formatOverrides === next.formatOverrides &&
  prev.viewMode === next.viewMode &&
  prev.syncAllFormats === next.syncAllFormats &&
  prev.referenceImages === next.referenceImages;

/** Groups domain presets not yet open in `familyFormatIds` by category. */
export const groupAvailableFormats = (
  pool: readonly FormatPreset[],
  familyFormatIds: readonly string[]
): { availableFormats: FormatPreset[]; availableGroups: FormatGroup[] } => {
  const availableFormats = pool.filter((f) => !familyFormatIds.includes(f.id));
  const byCat = new Map<string, FormatPreset[]>();
  for (const fmt of availableFormats) {
    const cat = fmt.category || "Formats";
    const arr = byCat.get(cat) ?? [];
    arr.push(fmt);
    byCat.set(cat, arr);
  }
  const availableGroups: FormatGroup[] = [];
  for (const [label, items] of byCat) {
    availableGroups.push({ label, items });
  }
  return { availableFormats, availableGroups };
};
