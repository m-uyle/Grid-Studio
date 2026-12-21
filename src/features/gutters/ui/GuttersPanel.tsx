/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useId, useMemo } from "react";
import {
  baselineLinesToGutterY,
  buildGutterLinkTogglePatch,
  computeGutterFieldLimits,
  formatGutterLinkToast,
  type GridScene,
  type GridState,
  gutterYToBaselineLines,
  resolveActualDisplayValue,
  solveScene,
  useCadenceAreaSnap,
  useGridStore,
} from "@/entities/grid";
import { showToast } from "@/shared/lib";
import {
  AxisLinkToggle,
  CadenceAlertButton,
  PairedRow,
  PanelBlock,
  ScrubberControl,
} from "@/shared/ui";
import {
  formatColGutterSnapToast,
  formatRowGutterSnapToast,
  GUTTER_PANEL_LABELS,
  getGutterDiffTooltip,
} from "../lib/labels";

interface RowGutterControlProps {
  actualTooltip: string | undefined;
  actualValue: number | undefined;
  ariaLabel: string;
  label: string;
  max: number;
  step: number;
  value: number;
}

const buildRowGutterControlProps = (
  state: GridState,
  sc: GridScene,
  isPrintSnap: boolean,
  rowStepVal: number,
  effMaxGutterY: number,
  maxRowLines: number,
  unitLabel: string
): RowGutterControlProps => {
  if (!isPrintSnap) {
    const actualValue = resolveActualDisplayValue(state.gutterY, sc.gutterY);
    return {
      actualTooltip: getGutterDiffTooltip(
        state.gutterY,
        actualValue,
        unitLabel
      ),
      actualValue,
      ariaLabel: GUTTER_PANEL_LABELS.row.ariaLabel,
      label: GUTTER_PANEL_LABELS.row.label,
      max: effMaxGutterY,
      step: rowStepVal,
      value: state.gutterY,
    };
  }

  const bStep = sc.baseline.step;
  const currentRowLines = gutterYToBaselineLines(state.gutterY, bStep);
  const solvedRowLines =
    sc.baseline.gutterLines ?? gutterYToBaselineLines(sc.gutterY, bStep);
  const actualValue =
    solvedRowLines === currentRowLines ? undefined : solvedRowLines;

  return {
    actualTooltip: getGutterDiffTooltip(currentRowLines, actualValue, " ln"),
    actualValue,
    ariaLabel: GUTTER_PANEL_LABELS.rowLines.ariaLabel,
    label: GUTTER_PANEL_LABELS.rowLines.label,
    max: maxRowLines,
    step: 1,
    value: currentRowLines,
  };
};

export const GuttersPanel = () => {
  const panelId = useId();
  const [state, store] = useGridStore();
  const sc = useMemo(() => solveScene(state), [state]);
  const locks = state.lockedFields;

  const {
    unit: unitLabel,
    isPrintSnap,
    stepVal,
    rowStepVal,
    effMaxGutterX,
    effMaxGutterY,
    maxRowLines,
  } = useMemo(() => computeGutterFieldLimits(state, sc), [state, sc]);

  const bStep = sc.baseline.step;
  const isWebSnap = !isPrintSnap && state.engineMode !== "strict";

  const handleColSnapFeedback = useCallback(
    (entered: number, snapped: number) => {
      showToast(formatColGutterSnapToast(entered, snapped, unitLabel, stepVal));
    },
    [stepVal, unitLabel]
  );

  const handleRowSnapFeedback = useCallback(
    (entered: number, snapped: number) => {
      showToast(
        formatRowGutterSnapToast(
          entered,
          snapped,
          unitLabel,
          isPrintSnap,
          isWebSnap,
          rowStepVal,
          stepVal
        )
      );
    },
    [isPrintSnap, isWebSnap, rowStepVal, stepVal, unitLabel]
  );

  const handleToggleGuttersLinked = useCallback(() => {
    const result = buildGutterLinkTogglePatch(state, sc);
    const toastMessage = formatGutterLinkToast(result);
    if (toastMessage) {
      showToast(toastMessage);
    }
    if (!result.patch) {
      return;
    }
    store.set(result.patch);
  }, [sc, state, store]);

  const handleColChange = useCallback(
    (val: number, commit?: boolean) => {
      store.setGutterX(val, commit);
    },
    [store]
  );

  const handleRowChange = useCallback(
    (val: number, commit?: boolean) => {
      const nextGutterY = isPrintSnap
        ? baselineLinesToGutterY(val, bStep)
        : val;
      store.setGutterY(nextGutterY, commit);
    },
    [bStep, isPrintSnap, store]
  );

  const toggleGutterSideLock = useCallback(
    (side: "gutterX" | "gutterY") => {
      store.toggleLock(locks.gutter ? "gutter" : side);
    },
    [locks.gutter, store]
  );

  const handleToggleColLock = useCallback(() => {
    toggleGutterSideLock("gutterX");
  }, [toggleGutterSideLock]);

  const handleToggleRowLock = useCallback(() => {
    toggleGutterSideLock("gutterY");
  }, [toggleGutterSideLock]);

  const { cadenceAlert, handleSnapCadence: handleSnapGuttersCadence } =
    useCadenceAreaSnap(state, store.set, "gutters", unitLabel, showToast);

  const colActualValue = resolveActualDisplayValue(state.gutterX, sc.gutterX);
  const colActualTooltip = getGutterDiffTooltip(
    state.gutterX,
    colActualValue,
    unitLabel
  );
  const rowControl = buildRowGutterControlProps(
    state,
    sc,
    isPrintSnap,
    rowStepVal,
    effMaxGutterY,
    maxRowLines,
    unitLabel
  );

  return (
    <PanelBlock
      actions={
        cadenceAlert.isVisible ? (
          <CadenceAlertButton
            ariaLabel={cadenceAlert.ariaLabel}
            canSnap={cadenceAlert.canSnap}
            lockedTooltip={cadenceAlert.lockedTooltip}
            offTooltip={cadenceAlert.offTooltip}
            onSnap={handleSnapGuttersCadence}
          />
        ) : undefined
      }
      id={panelId}
      title={GUTTER_PANEL_LABELS.title}
    >
      <PairedRow>
        <ScrubberControl
          actualTooltip={colActualTooltip}
          actualValue={colActualValue}
          aria-label={GUTTER_PANEL_LABELS.col.ariaLabel}
          isLocked={Boolean(locks.gutter || locks.gutterX)}
          label={GUTTER_PANEL_LABELS.col.label}
          max={effMaxGutterX}
          min={0}
          onChange={handleColChange}
          onSnapAdjust={handleColSnapFeedback}
          onToggleLock={handleToggleColLock}
          step={stepVal}
          value={state.gutterX}
        />

        <AxisLinkToggle
          ariaLabel={GUTTER_PANEL_LABELS.linkAriaLabel}
          disabled={isPrintSnap}
          linked={Boolean(state.guttersLinked)}
          onClick={handleToggleGuttersLinked}
          tooltip={
            isPrintSnap ? GUTTER_PANEL_LABELS.linkDisabledTooltip : undefined
          }
        />

        <ScrubberControl
          actualTooltip={rowControl.actualTooltip}
          actualValue={rowControl.actualValue}
          aria-label={rowControl.ariaLabel}
          isLocked={Boolean(locks.gutter || locks.gutterY)}
          label={rowControl.label}
          max={rowControl.max}
          min={0}
          onChange={handleRowChange}
          onSnapAdjust={handleRowSnapFeedback}
          onToggleLock={handleToggleRowLock}
          step={rowControl.step}
          value={rowControl.value}
        />
      </PairedRow>
    </PanelBlock>
  );
};
