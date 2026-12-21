/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback } from "react";
import { type FamilyScaleMode, useGridStore } from "@/entities/grid";
import { SegmentedTabs } from "@/shared/ui";

const FAMILY_SCALE_OPTIONS: { label: string; value: FamilyScaleMode }[] = [
  { value: "balanced", label: "Balanced" },
  { value: "real", label: "1:1" },
];

/** Floating island for switching multi-artboard family preview scale mode. */
export const FamilyScaleIsland = () => {
  const [state, store] = useGridStore();
  const handleScaleModeChange = useCallback(
    (mode: FamilyScaleMode) => {
      store.set({ familyScaleMode: mode });
    },
    [store]
  );

  return (
    <div className="floating-island island-family-scale">
      <SegmentedTabs<FamilyScaleMode>
        aria-label="Family scale mode"
        fit="hug"
        onChange={handleScaleModeChange}
        options={FAMILY_SCALE_OPTIONS}
        role="group"
        size="sm"
        value={state.familyScaleMode}
        variant="underline"
      />
    </div>
  );
};
