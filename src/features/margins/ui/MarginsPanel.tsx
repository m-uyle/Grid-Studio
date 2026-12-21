/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useId, useMemo } from "react";
import {
  buildMarginLinkTogglePatch,
  computeMarginFieldLimits,
  formatMarginLinkToast,
  type MarginLinkAxis,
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
  formatMarginSnapToast,
  getHorizontalMarginReason,
  getMarginDiffTooltip,
  getVerticalMarginReason,
  MARGIN_PANEL_LABELS,
} from "../lib/labels";

type MarginLockKey =
  | "marginTop"
  | "marginBottom"
  | "marginLeft"
  | "marginRight";

interface MarginControlSpec {
  actualValue: number | undefined;
  ariaLabel: string;
  isLocked: boolean;
  label: string;
  max: number;
  onChange: (val: number, commit?: boolean) => void;
  onToggleLock: () => void;
  tooltip: string | undefined;
  value: number;
}

interface MarginPairSpec {
  axis: MarginLinkAxis;
  first: MarginControlSpec;
  linkAriaLabel: string;
  linked: boolean;
  onToggleLink: () => void;
  second: MarginControlSpec;
}

/** Inspector panel for configuring artboard margins, axis linking, and cadence snapping. */
export const MarginsPanel = () => {
  const panelId = useId();
  const [state, store] = useGridStore();
  const sc = useMemo(() => solveScene(state), [state]);
  const locks = state.lockedFields;
  const isPrintSpread = state.domain === "print" && Boolean(state.printSpread);

  const { unit, stepVal, maxTop, maxBottom, maxLeft, maxRight } = useMemo(
    () => computeMarginFieldLimits(state, sc),
    [state, sc]
  );

  const handleSnapFeedback = useCallback(
    (entered: number, snapped: number) => {
      showToast(formatMarginSnapToast(entered, snapped, unit, stepVal));
    },
    [stepVal, unit]
  );

  const handleToggleLinkAxis = useCallback(
    (axis: MarginLinkAxis) => {
      const result = buildMarginLinkTogglePatch(state, sc, axis);
      const toastMessage = formatMarginLinkToast(result, axis);
      if (toastMessage) {
        showToast(toastMessage);
      }
      if (!result.patch) {
        return;
      }
      store.set(result.patch);
    },
    [sc, state, store]
  );

  const linkAxisHandlers = useMemo(
    () => ({
      vertical: () => handleToggleLinkAxis("vertical"),
      horizontal: () => handleToggleLinkAxis("horizontal"),
    }),
    [handleToggleLinkAxis]
  );

  const sideChangeHandlers = useMemo(
    () => ({
      top: (val: number, commit?: boolean) =>
        store.setMargin("top", val, commit),
      bottom: (val: number, commit?: boolean) =>
        store.setMargin("bottom", val, commit),
      left: (val: number, commit?: boolean) =>
        store.setMargin("left", val, commit),
      right: (val: number, commit?: boolean) =>
        store.setMargin("right", val, commit),
    }),
    [store]
  );

  const sideLockHandlers = useMemo(() => {
    const toggle = (lockKey: MarginLockKey) => () => {
      store.toggleLock(locks.margin ? "margin" : lockKey);
    };
    return {
      marginTop: toggle("marginTop"),
      marginBottom: toggle("marginBottom"),
      marginLeft: toggle("marginLeft"),
      marginRight: toggle("marginRight"),
    };
  }, [locks.margin, store]);

  const { cadenceAlert, handleSnapCadence: handleSnapMarginsCadence } =
    useCadenceAreaSnap(state, store.set, "margins", unit, showToast);

  const actualTop = resolveActualDisplayValue(state.marginTop, sc.margins.top);
  const actualBottom = resolveActualDisplayValue(
    state.marginBottom,
    sc.margins.bottom
  );
  const actualLeft = resolveActualDisplayValue(
    state.marginLeft,
    sc.margins.left
  );
  const actualRight = resolveActualDisplayValue(
    state.marginRight,
    sc.margins.right
  );

  const verticalReason = getVerticalMarginReason(unit, sc, state.engineMode);
  const horizontalReason = getHorizontalMarginReason(unit);
  const leftLabels = isPrintSpread
    ? MARGIN_PANEL_LABELS.inside
    : MARGIN_PANEL_LABELS.left;
  const rightLabels = isPrintSpread
    ? MARGIN_PANEL_LABELS.outside
    : MARGIN_PANEL_LABELS.right;

  const pairs: MarginPairSpec[] = [
    {
      axis: "vertical",
      linkAriaLabel: MARGIN_PANEL_LABELS.linkVerticalAriaLabel,
      linked: Boolean(state.marginLinkV),
      onToggleLink: linkAxisHandlers.vertical,
      first: {
        actualValue: actualTop,
        ariaLabel: MARGIN_PANEL_LABELS.top.ariaLabel,
        isLocked: Boolean(locks.margin || locks.marginTop),
        label: MARGIN_PANEL_LABELS.top.label,
        max: maxTop,
        onChange: sideChangeHandlers.top,
        onToggleLock: sideLockHandlers.marginTop,
        tooltip: getMarginDiffTooltip(
          state.marginTop,
          actualTop,
          unit,
          verticalReason
        ),
        value: state.marginTop,
      },
      second: {
        actualValue: actualBottom,
        ariaLabel: MARGIN_PANEL_LABELS.bottom.ariaLabel,
        isLocked: Boolean(locks.margin || locks.marginBottom),
        label: MARGIN_PANEL_LABELS.bottom.label,
        max: maxBottom,
        onChange: sideChangeHandlers.bottom,
        onToggleLock: sideLockHandlers.marginBottom,
        tooltip: getMarginDiffTooltip(
          state.marginBottom,
          actualBottom,
          unit,
          verticalReason
        ),
        value: state.marginBottom,
      },
    },
    {
      axis: "horizontal",
      linkAriaLabel: isPrintSpread
        ? MARGIN_PANEL_LABELS.linkSpreadAriaLabel
        : MARGIN_PANEL_LABELS.linkHorizontalAriaLabel,
      linked: Boolean(state.marginLinkH),
      onToggleLink: linkAxisHandlers.horizontal,
      first: {
        actualValue: actualLeft,
        ariaLabel: leftLabels.ariaLabel,
        isLocked: Boolean(locks.margin || locks.marginLeft),
        label: leftLabels.label,
        max: maxLeft,
        onChange: sideChangeHandlers.left,
        onToggleLock: sideLockHandlers.marginLeft,
        tooltip: getMarginDiffTooltip(
          state.marginLeft,
          actualLeft,
          unit,
          horizontalReason
        ),
        value: state.marginLeft,
      },
      second: {
        actualValue: actualRight,
        ariaLabel: rightLabels.ariaLabel,
        isLocked: Boolean(locks.margin || locks.marginRight),
        label: rightLabels.label,
        max: maxRight,
        onChange: sideChangeHandlers.right,
        onToggleLock: sideLockHandlers.marginRight,
        tooltip: getMarginDiffTooltip(
          state.marginRight,
          actualRight,
          unit,
          horizontalReason
        ),
        value: state.marginRight,
      },
    },
  ];

  const renderControl = useCallback(
    (spec: MarginControlSpec) => (
      <ScrubberControl
        actualTooltip={spec.tooltip}
        actualValue={spec.actualValue}
        aria-label={spec.ariaLabel}
        isLocked={spec.isLocked}
        label={spec.label}
        max={spec.max}
        min={0}
        onChange={spec.onChange}
        onSnapAdjust={handleSnapFeedback}
        onToggleLock={spec.onToggleLock}
        step={stepVal}
        value={spec.value}
      />
    ),
    [handleSnapFeedback, stepVal]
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
            onSnap={handleSnapMarginsCadence}
          />
        ) : undefined
      }
      id={panelId}
      title={MARGIN_PANEL_LABELS.title}
    >
      {pairs.map((pair) => (
        <PairedRow key={pair.axis}>
          {renderControl(pair.first)}

          <AxisLinkToggle
            ariaLabel={pair.linkAriaLabel}
            linked={pair.linked}
            onClick={pair.onToggleLink}
          />

          {renderControl(pair.second)}
        </PairedRow>
      ))}
    </PanelBlock>
  );
};
