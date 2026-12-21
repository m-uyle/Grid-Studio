/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useMemo } from "react";
import {
  type BuildFamilyScenesOptions,
  buildFamilyScenes,
  computeFamilyLayout,
  type FamilyLayout,
  type FormatPreset,
  type GridState,
} from "@/entities/grid";

/**
 * Memoizes the 2D family artboard layout for Family View, returning `null` when inactive
 * and ignoring `formatId` / `viewMode` changes that do not affect scene geometry.
 */
export const useFamilyLayout = (
  state: GridState,
  pool: readonly FormatPreset[],
  isFamily: boolean
): FamilyLayout | null => {
  const layoutState = useMemo<GridState>(
    () => ({
      activeArchetype: state.activeArchetype,
      baselineStep: state.baselineStep,
      columns: state.columns,
      domain: state.domain,
      engineMode: state.engineMode,
      familyFormatIds: state.familyFormatIds,
      familyScaleMode: state.familyScaleMode,
      formatId: "",
      formatOverrides: state.formatOverrides,
      guttersLinked: state.guttersLinked,
      gutterX: state.gutterX,
      gutterY: state.gutterY,
      lockedFields: state.lockedFields,
      marginBottom: state.marginBottom,
      marginLeft: state.marginLeft,
      marginLinkH: state.marginLinkH,
      marginLinkV: state.marginLinkV,
      marginRight: state.marginRight,
      marginTop: state.marginTop,
      printSpread: state.printSpread,
      referenceImages: state.referenceImages,
      rows: state.rows,
      spatialCadence: state.spatialCadence,
      syncAllFormats: state.syncAllFormats,
      viewMode: "family",
      visibleLayers: state.visibleLayers,
    }),
    [
      state.activeArchetype,
      state.baselineStep,
      state.columns,
      state.domain,
      state.engineMode,
      state.familyFormatIds,
      state.familyScaleMode,
      state.formatOverrides,
      state.guttersLinked,
      state.gutterX,
      state.gutterY,
      state.lockedFields,
      state.marginBottom,
      state.marginLeft,
      state.marginLinkH,
      state.marginLinkV,
      state.marginRight,
      state.marginTop,
      state.printSpread,
      state.referenceImages,
      state.rows,
      state.spatialCadence,
      state.syncAllFormats,
      state.visibleLayers,
    ]
  );

  return useMemo(() => {
    if (!isFamily) {
      return null;
    }

    const options: BuildFamilyScenesOptions = {
      fallbackToActive: false,
      pool,
    };
    const scenes = buildFamilyScenes(layoutState, options);
    return computeFamilyLayout(scenes, layoutState.familyScaleMode);
  }, [layoutState, pool, isFamily]);
};
