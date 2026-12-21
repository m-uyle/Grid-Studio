/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { FormatPreset, GridScene, GridState } from "../../core/types";
import { getFormatsForDomain } from "../../presets/custom/custom-presets";
import { solveScene } from "../solver/solve-scene";

export interface BuildFamilyScenesOptions {
  /** Fall back to the active format when no valid family format IDs remain. Defaults to `true`. */
  fallbackToActive?: boolean;
  /** Pre-resolved domain format pool to avoid redundant preset lookups. */
  pool?: readonly FormatPreset[];
}

/** Resolves and solves the deduplicated list of scenes for a format family. */
export const buildFamilyScenes = (
  state: GridState,
  options: BuildFamilyScenesOptions = {}
): GridScene[] => {
  const { fallbackToActive = true, pool = getFormatsForDomain(state.domain) } =
    options;

  const validIds = new Set<string>();
  for (const format of pool) {
    validIds.add(format.id);
  }

  const seen = new Set<string>();
  const ids: string[] = [];
  const rawIds = Array.isArray(state.familyFormatIds)
    ? state.familyFormatIds
    : [];

  for (const fid of rawIds) {
    if (typeof fid === "string" && validIds.has(fid) && !seen.has(fid)) {
      seen.add(fid);
      ids.push(fid);
    }
  }

  if (ids.length === 0 && fallbackToActive) {
    // solveScene delegates to getFormat, which falls
    // back to pool[0] or a synthetic format if formatId is not in the pool.
    const fallbackId = validIds.has(state.formatId)
      ? state.formatId
      : (pool[0]?.id ?? state.formatId);
    if (fallbackId) {
      ids.push(fallbackId);
    }
  }

  return ids.map((fid) => solveScene(state, fid));
};
