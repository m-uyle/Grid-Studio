/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridScene, GridState } from "../../core/types";
import {
  type CustomPresetsVersion,
  getCustomPresetsVersion,
} from "../../presets/custom/custom-presets-version";

let sceneCacheVersion: CustomPresetsVersion | null = null;
let sceneCache = new WeakMap<GridState, Map<string, Readonly<GridScene>>>();

/**
 * Memoizes `GridScene` computations keyed by `(state, formatId)` and invalidates
 * whenever custom presets change.
 */
export const withSceneCache = (
  state: GridState,
  fid: string,
  compute: () => GridScene
): Readonly<GridScene> => {
  const curVer = getCustomPresetsVersion();
  if (curVer !== sceneCacheVersion) {
    sceneCache = new WeakMap<GridState, Map<string, Readonly<GridScene>>>();
    sceneCacheVersion = curVer;
  }

  let perFormat = sceneCache.get(state);
  const cached = perFormat?.get(fid);
  if (cached !== undefined) {
    return cached;
  }

  if (!perFormat) {
    perFormat = new Map<string, Readonly<GridScene>>();
    sceneCache.set(state, perFormat);
  }

  const scene = Object.freeze(compute());
  perFormat.set(fid, scene);
  return scene;
};
