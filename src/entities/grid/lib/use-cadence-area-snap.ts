/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useMemo } from "react";
import type { GridState } from "../model/core/types";
import type { CadenceArea } from "../model/engine/optimizers/cadence";
import {
  buildCadenceAreaAlert,
  buildCadenceAreaSnapPatch,
  type CadenceAreaAlert,
} from "./cadence-alert";

export interface UseCadenceAreaSnapResult {
  cadenceAlert: CadenceAreaAlert;
  handleSnapCadence: () => void;
}

/**
 * Computes cadence alert metadata and a memoized snap handler for a panel area
 * (`margins` or `gutters`).
 */
export const useCadenceAreaSnap = (
  state: GridState,
  setPatch: (patch: Partial<GridState>) => void,
  area: Exclude<CadenceArea, "baseline">,
  unit: string,
  onSnapToast: (message: string) => void
): UseCadenceAreaSnapResult => {
  const cadenceAlert = useMemo(
    () => buildCadenceAreaAlert(state, area, unit),
    [area, state, unit]
  );

  const handleSnapCadence = useCallback(() => {
    setPatch(buildCadenceAreaSnapPatch(state, area));
    onSnapToast(cadenceAlert.toastMessage);
  }, [area, cadenceAlert.toastMessage, onSnapToast, setPatch, state]);

  return { cadenceAlert, handleSnapCadence };
};
