/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildCadenceSnapPatch,
  buildDomainSwitchPatch,
  type gridStore,
  type SpatialCadence,
} from "@/entities/grid";
import { showToast } from "@/shared/lib";
import { formatCadenceToastMessage } from "./format-patches";

interface UseDomainCadenceOptions {
  domain: "web" | "print";
  resetRename: () => void;
  spatialCadence: SpatialCadence;
  store: typeof gridStore;
  unit: "px" | "mm";
}

/**
 * Manages Web/Print domain switching confirmation, spatial cadence snapping, and print spread toggle.
 */
export const useDomainCadence = ({
  domain,
  resetRename,
  spatialCadence,
  store,
  unit,
}: UseDomainCadenceOptions) => {
  const [pendingUnitSwitch, setPendingUnitSwitch] = useState<
    "px" | "mm" | null
  >(null);

  // Preserve the user's last Web cadence when temporarily switching to Print (mm).
  const lastWebCadenceRef = useRef<SpatialCadence>(
    domain === "web" ? spatialCadence : "4pt"
  );
  useEffect(() => {
    if (domain === "web") {
      lastWebCadenceRef.current = spatialCadence;
    }
  }, [domain, spatialCadence]);

  const handleUnitSwitch = useCallback(
    (nextUnit: "px" | "mm") => {
      if (nextUnit === unit) {
        return;
      }
      setPendingUnitSwitch(nextUnit);
    },
    [unit]
  );

  const handleCancelUnitSwitch = useCallback(() => {
    setPendingUnitSwitch(null);
  }, []);

  const handleConfirmUnitSwitch = useCallback(() => {
    if (!pendingUnitSwitch) {
      return;
    }
    const currentState = store.getSnapshot();
    resetRename();
    if (pendingUnitSwitch === "mm" && currentState.domain === "web") {
      lastWebCadenceRef.current = currentState.spatialCadence;
    }
    const patch = buildDomainSwitchPatch(
      currentState,
      pendingUnitSwitch,
      lastWebCadenceRef.current
    );
    if (patch) {
      store.set(patch);
    }
    setPendingUnitSwitch(null);
  }, [pendingUnitSwitch, resetRename, store]);

  const isGridSnapped = spatialCadence !== "free";
  const activeCadence: SpatialCadence =
    spatialCadence === "8pt" ? "8pt" : "4pt";
  const cadenceUnitLabel = activeCadence === "8pt" ? "8px" : "4px";

  const handleToggleCadence = useCallback(() => {
    const currentState = store.getSnapshot();
    const currentlySnapped = currentState.spatialCadence !== "free";
    const currentActive: SpatialCadence =
      currentState.spatialCadence === "8pt" ? "8pt" : "4pt";
    const nextCadence: SpatialCadence = currentlySnapped
      ? "free"
      : currentActive;
    lastWebCadenceRef.current = nextCadence;

    if (nextCadence === "free") {
      store.set({ spatialCadence: "free" });
      showToast(formatCadenceToastMessage("free", [], []));
      return;
    }

    const { patch, changedAreas, lockedSkippedAreas } = buildCadenceSnapPatch(
      currentState,
      nextCadence
    );
    store.set(patch);
    showToast(
      formatCadenceToastMessage(nextCadence, changedAreas, lockedSkippedAreas)
    );
  }, [store]);

  const handleTogglePrintSpread = useCallback(() => {
    const currentState = store.getSnapshot();
    store.set({ printSpread: !currentState.printSpread });
  }, [store]);

  return {
    cadenceUnitLabel,
    handleCancelUnitSwitch,
    handleConfirmUnitSwitch,
    handleToggleCadence,
    handleTogglePrintSpread,
    handleUnitSwitch,
    isGridSnapped,
    pendingUnitSwitch,
  };
};
