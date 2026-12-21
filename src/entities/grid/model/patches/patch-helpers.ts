/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_EPSILON } from "../core/constants";
import type { GridState } from "../core/types";

const LINKED_PAIRS = [
  { linkKey: "marginLinkV", firstKey: "marginTop", secondKey: "marginBottom" },
  { linkKey: "marginLinkH", firstKey: "marginLeft", secondKey: "marginRight" },
  { linkKey: "guttersLinked", firstKey: "gutterX", secondKey: "gutterY" },
] as const;

/**
 * Returns a partial patch that turns off link flags (`marginLinkV`, `marginLinkH`,
 * `guttersLinked`) whenever the resulting paired values in `patch` + `state` diverge.
 */
export const resolveLinkConsistencyPatch = (
  state: GridState,
  patch: Partial<GridState>
): Partial<GridState> => {
  const linkPatch: Partial<GridState> = {};

  for (const { linkKey, firstKey, secondKey } of LINKED_PAIRS) {
    const isLinked = patch[linkKey] ?? state[linkKey];
    if (!isLinked) {
      continue;
    }

    const first = patch[firstKey] ?? state[firstKey];
    const second = patch[secondKey] ?? state[secondKey];
    const valuesDiverge =
      !(Number.isFinite(first) && Number.isFinite(second)) ||
      Math.abs(first - second) > GRID_EPSILON;

    if (valuesDiverge) {
      linkPatch[linkKey] = false;
    }
  }

  return linkPatch;
};
