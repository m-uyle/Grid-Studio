/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useMemo } from "react";
import {
  buildFormatDimensionPatch,
  buildFormatFlipPatch,
  buildFormatSelectPatch,
  formatAutoFormatName,
  getFormatsForDomain,
  getGridLimits,
  solveScene,
  useFormatsForDomain,
  useGridStore,
} from "@/entities/grid";
import {
  groupFormatsByCategory,
  isFormatDimensionsModified,
  MODIFIED_FORMAT_VALUE,
} from "./format-patches";
import { useCustomFormatActions } from "./use-custom-format-actions";
import { useDomainCadence } from "./use-domain-cadence";

/**
 * Coordinates state, derived scene metrics, and stable callbacks for FormatPanel.
 */
export const useFormatPanel = () => {
  const [state, store] = useGridStore();
  const sc = useMemo(() => solveScene(state), [state]);
  const pool = useFormatsForDomain(state.domain);
  const isMm = sc.format.unit === "mm";
  const limits = useMemo(() => getGridLimits(isMm), [isMm]);

  const baseFormat = pool.find((f) => f.id === state.formatId) ?? pool[0];
  const isFormatFlipped = Boolean(
    state.formatOverrides[state.formatId]?.flipped
  );
  const isFormatModified = isFormatDimensionsModified(
    baseFormat,
    sc.format.width,
    sc.format.height,
    isFormatFlipped
  );

  const autoFormatLabel = formatAutoFormatName(
    sc.format.width,
    sc.format.height
  );
  const groupedFormats = useMemo(
    () => groupFormatsByCategory(pool, isMm),
    [pool, isMm]
  );

  const customActions = useCustomFormatActions({
    autoFormatLabel,
    domain: state.domain,
    formatId: state.formatId,
    height: sc.format.height,
    isFormatModified,
    store,
    unit: sc.format.unit,
    width: sc.format.width,
  });

  const domainCadence = useDomainCadence({
    domain: state.domain,
    resetRename: customActions.resetRename,
    spatialCadence: state.spatialCadence,
    store,
    unit: sc.format.unit,
  });

  const setFormatDimension = useCallback(
    (displayKey: "width" | "height", value: number, commit: boolean) => {
      const patch = buildFormatDimensionPatch(
        store.getSnapshot(),
        displayKey,
        value
      );
      if (commit) {
        store.set(patch);
      } else {
        store.setFast(patch);
      }
    },
    [store]
  );

  const handleWidthChange = useCallback(
    (value: number, commit: boolean) => {
      setFormatDimension("width", value, commit);
    },
    [setFormatDimension]
  );

  const handleHeightChange = useCallback(
    (value: number, commit: boolean) => {
      setFormatDimension("height", value, commit);
    },
    [setFormatDimension]
  );

  const handleFlipDimensions = useCallback(() => {
    const currentState = store.getSnapshot();
    const currentFlipped = Boolean(
      currentState.formatOverrides[currentState.formatId]?.flipped
    );
    store.set(buildFormatFlipPatch(currentState, currentFlipped));
  }, [store]);

  const handleSelectFormat = useCallback(
    (event: { target: { value: string } }) => {
      const fid = event.target.value;
      if (fid === MODIFIED_FORMAT_VALUE) {
        return;
      }
      const currentState = store.getSnapshot();
      const target = getFormatsForDomain(currentState.domain).find(
        (f) => f.id === fid
      );
      if (!target) {
        return;
      }
      store.set(buildFormatSelectPatch(currentState, fid));
    },
    [store]
  );

  return {
    ...customActions,
    ...domainCadence,
    autoFormatLabel,
    formatId: state.formatId,
    groupedFormats,
    handleFlipDimensions,
    handleHeightChange,
    handleSelectFormat,
    handleWidthChange,
    height: sc.format.height,
    isFormatModified,
    isSquare: sc.format.width === sc.format.height,
    limits,
    printSpread: Boolean(state.printSpread),
    unit: sc.format.unit,
    width: sc.format.width,
  };
};
