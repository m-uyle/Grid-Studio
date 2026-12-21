/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useId, useMemo } from "react";
import {
  auditCadence,
  buildBaselineSnapModePatch,
  buildCadenceSnapPatch,
  computeBaselineFieldLimits,
  ptToMm,
  solveScene,
  useGridStore,
} from "@/entities/grid";
import { showToast } from "@/shared/lib";
import {
  CadenceAlertButton,
  PanelBlock,
  PanelHeadingToggle,
  ScrubberControl,
} from "@/shared/ui";

export const BaselinePanel = () => {
  const blockId = useId();
  const [state, store] = useGridStore();
  const sc = useMemo(() => solveScene(state), [state]);
  const locks = state.lockedFields;
  const vis = state.visibleLayers;

  const {
    isPrint,
    unit,
    stepVal,
    minBaseline,
    maxBaseline,
    displayValue,
    solvedDisplayValue,
  } = useMemo(() => computeBaselineFieldLimits(state, sc), [state, sc]);

  const isSnapped = state.engineMode !== "strict";

  const handleToggleBaselineSnap = useCallback(() => {
    const nextMode = state.engineMode === "strict" ? "harmonic" : "strict";
    const patch = buildBaselineSnapModePatch(state, nextMode, sc.baseline.step);

    store.set(patch);
    if (nextMode === "harmonic") {
      showToast(
        `Baseline Snap active: rows & row gap align to ${displayValue}${unit}`
      );
    }
  }, [displayValue, sc.baseline.step, state, store, unit]);

  const cadenceAudit = useMemo(() => auditCadence(state), [state]);
  const canSnapBaselineCadence =
    cadenceAudit.unlockedOffAreas.includes("baseline");

  const handleSnapBaselineCadence = useCallback(() => {
    const { patch } = buildCadenceSnapPatch(state, state.spatialCadence, [
      "baseline",
    ]);
    store.set(patch);
    showToast(`Snapped Baseline to ${cadenceAudit.bStep}${unit} step`);
  }, [cadenceAudit.bStep, state, store, unit]);

  const handleBaselineChange = useCallback(
    (val: number, commit?: boolean) => {
      // Print domain displays baseline leading in pt while storing mm internally.
      const internalVal = isPrint ? ptToMm(val) : val;
      store.setBaselineStep(internalVal, commit);
    },
    [isPrint, store]
  );

  const handleBaselineSnapAdjust = useCallback(
    (entered: number, snapped: number) => {
      showToast(
        `Snapped ${entered}${unit} → ${snapped}${unit} (${stepVal}${unit} step)`
      );
    },
    [stepVal, unit]
  );

  const handleToggleBaselineLock = useCallback(() => {
    store.toggleLock("baseline");
  }, [store]);

  const handleToggleBaselineVisibility = useCallback(() => {
    store.toggleLayer("baselines");
  }, [store]);

  return (
    <PanelBlock
      actions={
        cadenceAudit.isEnforced && cadenceAudit.baselineOff ? (
          <CadenceAlertButton
            ariaLabel={`Snap baseline to ${cadenceAudit.bStep}${unit} Base Unit`}
            canSnap={canSnapBaselineCadence}
            lockedTooltip={`Baseline is locked off ${cadenceAudit.bStep}${unit} step`}
            offTooltip={`Baseline is off ${cadenceAudit.bStep}${unit} step — click to snap`}
            onSnap={handleSnapBaselineCadence}
          />
        ) : undefined
      }
      id={blockId}
      title={
        <PanelHeadingToggle
          active={isSnapped}
          data-tooltip="Snap row heights and vertical margins to align with Baseline step"
          label="Baseline"
          onClick={handleToggleBaselineSnap}
          status={isSnapped ? "(snapped)" : "(unsnapped)"}
          statusDecorative
        />
      }
    >
      <ScrubberControl
        actualTooltip="Adjusted to align with Baseline step"
        actualValue={
          solvedDisplayValue === displayValue ? undefined : solvedDisplayValue
        }
        aria-label="Baseline step"
        isHidden={vis.baselines === false}
        isLocked={Boolean(locks.baseline)}
        label="Step"
        max={maxBaseline}
        min={minBaseline}
        onChange={handleBaselineChange}
        onSnapAdjust={handleBaselineSnapAdjust}
        onToggleLock={handleToggleBaselineLock}
        onToggleVisibility={handleToggleBaselineVisibility}
        step={stepVal}
        unitSuffix={unit}
        value={displayValue}
      />
    </PanelBlock>
  );
};
