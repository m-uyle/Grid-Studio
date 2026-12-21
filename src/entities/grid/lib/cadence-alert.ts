/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridState } from "../model/core/types";
import {
  auditCadence,
  buildCadenceSnapPatch,
  type CadenceArea,
} from "../model/engine/optimizers/cadence";

export interface CadenceAreaAlert {
  ariaLabel: string;
  canSnap: boolean;
  isVisible: boolean;
  lockedTooltip: string;
  offTooltip: string;
  step: number;
  toastMessage: string;
}

const AREA_DISPLAY_LABELS: Record<
  Exclude<CadenceArea, "baseline">,
  { lower: string; title: string }
> = {
  gutters: { lower: "gutters", title: "Gutters" },
  margins: { lower: "margins", title: "Margins" },
};

/** Computes cadence alert metadata and snap feedback for a panel area. */
export const buildCadenceAreaAlert = (
  state: GridState,
  area: Exclude<CadenceArea, "baseline">,
  unit: string
): CadenceAreaAlert => {
  const audit = auditCadence(state);
  const { lower, title } = AREA_DISPLAY_LABELS[area];
  const isAreaOff = area === "gutters" ? audit.guttersOff : audit.marginsOff;
  const stepLabel = `${audit.step}${unit}`;

  return {
    isVisible: audit.isEnforced && isAreaOff,
    canSnap: audit.unlockedOffAreas.includes(area),
    step: audit.step,
    ariaLabel: `Snap ${lower} to ${stepLabel} Base Unit`,
    lockedTooltip: `${title} are locked off ${stepLabel} Base Unit`,
    offTooltip: `${title} are off ${stepLabel} Base Unit — click to snap`,
    toastMessage: `Snapped ${title} to ${stepLabel} grid`,
  };
};

/** Builds the state patch that snaps a single panel area to the active spatial cadence. */
export const buildCadenceAreaSnapPatch = (
  state: GridState,
  area: Exclude<CadenceArea, "baseline">
): Partial<GridState> =>
  buildCadenceSnapPatch(state, state.spatialCadence, [area]).patch;
