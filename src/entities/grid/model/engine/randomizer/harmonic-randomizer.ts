/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridScene, GridState, SpatialCadence } from "../../core/types";
import { absorbRemainder } from "../optimizers/absorb-remainder";
import { solveSceneUncached } from "../solver/solve-scene";
import {
  createRandomizerContext,
  type HarmonicRandomizerResult,
  pickBaselineStep,
  type RngFn,
} from "./randomizer-config";
import { solveColumnsAndGutterX } from "./randomizer-divisors";
import { computeRandomMargins } from "./randomizer-margins";
import { solveRowsAndGutterY } from "./randomizer-rows";

const formatCadenceTag = (cadence: SpatialCadence): string => {
  if (cadence === "8pt") {
    return ", 8pt snap";
  }
  if (cadence === "4pt") {
    return ", 4pt snap";
  }
  return "";
};

const formatRandomizerSummary = (
  scene: GridScene,
  cadence: SpatialCadence,
  isPrint: boolean
): string => {
  const colW = isPrint
    ? Math.round(scene.cellW * 10) / 10
    : Math.round(scene.cellW);
  const unitLabel = scene.format.unit;
  return `Math Grid: ${scene.columns.length} cols (${colW}${unitLabel}), ${scene.gutterX}${unitLabel} gap, ${scene.rows.length} rows (${scene.modAspect.toFixed(2)}${formatCadenceTag(cadence)})`;
};

/** Generates a mathematically consistent, lock-respecting randomized grid patch. */
export const HarmonicRandomizer = {
  generate(
    currentState: GridState,
    rng: RngFn = Math.random
  ): HarmonicRandomizerResult {
    const ctx = createRandomizerContext(currentState, rng);
    const locks = currentState.lockedFields;

    const patch: Partial<GridState> = {
      activeArchetype: "custom",
    };

    if (!locks.baseline) {
      patch.baselineStep = pickBaselineStep(ctx.isPrint, ctx.cadence, ctx.rng);
    }

    Object.assign(patch, computeRandomMargins(ctx));

    const { chosenCols, chosenGutter } = solveColumnsAndGutterX(ctx, patch);
    solveRowsAndGutterY(ctx, patch, chosenCols, chosenGutter);

    // Zero-Remainder Guarantee: pass precomputed testScene to avoid redundant solve.
    const testState: GridState = { ...currentState, ...patch };
    const testScene = solveSceneUncached(testState);
    let finalScene = testScene;

    if (
      testScene.mathMetrics.remainder > 0 &&
      !locks.margin &&
      !locks.marginLeft &&
      !locks.marginRight
    ) {
      const absorbPatch = absorbRemainder(testState, testScene);
      if (Object.keys(absorbPatch).length > 0) {
        Object.assign(patch, absorbPatch);
        finalScene = solveSceneUncached({ ...currentState, ...patch });
      }
    }

    return {
      patch,
      summary: formatRandomizerSummary(finalScene, ctx.cadence, ctx.isPrint),
    };
  },
};
