/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { r2 } from "../model/core/constants";
import type { GridState } from "../model/core/types";
import { absorbRemainder } from "../model/engine/optimizers/absorb-remainder";
import { auditCadence } from "../model/engine/optimizers/cadence";
import { fitSquareModule } from "../model/engine/optimizers/fit-square-module";
import { solveScene } from "../model/engine/solver/solve-scene";

export interface GridPatchOutcome {
  patch?: Partial<GridState>;
  toastMessage: string;
}

const getShiftedCadenceStep = (
  wasAligned: boolean,
  nextState: GridState
): number | null => {
  if (!wasAligned) {
    return null;
  }
  const nextAudit = auditCadence(nextState);
  return nextAudit.isEnforced && nextAudit.marginsOff ? nextAudit.step : null;
};

/**
 * Computes a subpixel-alignment patch for web columns and returns the patch
 * (if applicable) along with a user-facing toast message.
 */
export const resolveSubpixelSnapOutcome = (
  state: GridState,
  isMarginsLocked: boolean,
  remainder: number,
  unit: string
): GridPatchOutcome => {
  if (isMarginsLocked) {
    return {
      toastMessage: "Cannot snap: margins are locked. Unlock margins first",
    };
  }
  const wasAligned = auditCadence(state).isAligned;
  const patch = absorbRemainder(state);
  if (Object.keys(patch).length === 0) {
    return {
      toastMessage: "Cannot align columns within current canvas bounds",
    };
  }
  const shiftedStep = getShiftedCadenceStep(wasAligned, {
    ...state,
    ...patch,
  });
  if (shiftedStep !== null) {
    return {
      patch,
      toastMessage: `Aligned columns (margins shifted off ${shiftedStep}${unit} Base Unit)`,
    };
  }
  return {
    patch,
    toastMessage: `Aligned: margins adjusted by ${remainder}${unit} for integer columns`,
  };
};

/**
 * Computes a 1:1 square-module fit patch and returns the patch (if changed)
 * along with a user-facing toast message.
 */
export const resolveFitSquareModuleOutcome = (
  state: GridState,
  cellW: number,
  cellH: number,
  modAspect: number,
  rowCount: number,
  unit: string
): GridPatchOutcome => {
  const wasAligned = auditCadence(state).isAligned;
  const result = fitSquareModule(state);
  if (result.blockedReason === "ROWS_LOCKED") {
    return { toastMessage: "Unlock Rows to fit 1:1 module" };
  }
  if (Object.keys(result.patch).length === 0) {
    return {
      toastMessage: result.exact
        ? `Module is already 1:1 (${r2(cellW)}×${r2(cellH)}${unit})`
        : `Closest 1:1 (${rowCount} rows, ${modAspect.toFixed(2)} — unlock margins for exact 1:1)`,
    };
  }
  const nextState: GridState = { ...state, ...result.patch };
  const nextScene = solveScene(nextState);
  const shiftedStep = getShiftedCadenceStep(wasAligned, nextState);
  if (shiftedStep !== null) {
    return {
      patch: result.patch,
      toastMessage: `1:1 fit: ${nextScene.rows.length} rows (${r2(nextScene.cellW)}×${r2(nextScene.cellH)}${unit}, margins off ${shiftedStep}${unit} Base Unit)`,
    };
  }
  if (result.exact) {
    return {
      patch: result.patch,
      toastMessage: `1:1 square module: ${nextScene.rows.length} rows (${r2(nextScene.cellW)}×${r2(nextScene.cellH)}${unit})`,
    };
  }
  return {
    patch: result.patch,
    toastMessage: `Closest 1:1: ${nextScene.rows.length} rows (${r2(nextScene.cellW)}×${r2(nextScene.cellH)}${unit}, ${nextScene.modAspect.toFixed(2)})`,
  };
};
