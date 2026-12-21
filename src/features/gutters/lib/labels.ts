/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { r2 } from "@/entities/grid";

export const GUTTER_PANEL_LABELS = {
  title: "Gutters",
  col: { label: "Column", ariaLabel: "Column gap" },
  row: { label: "Row", ariaLabel: "Row gap" },
  rowLines: { label: "Row (ln)", ariaLabel: "Row gap in baseline lines" },
  linkAriaLabel: "Link column and row gaps",
  linkDisabledTooltip: "Row gap uses baseline lines while Baseline Snap is on",
} as const;

export const formatColGutterSnapToast = (
  entered: number,
  snapped: number,
  unit: string,
  stepVal: number
): string =>
  `Snapped ${entered}${unit} → ${snapped}${unit} (${stepVal}${unit} Base Unit)`;

export const formatRowGutterSnapToast = (
  entered: number,
  snapped: number,
  unit: string,
  isPrintSnap: boolean,
  isWebSnap: boolean,
  rowStepVal: number,
  stepVal: number
): string => {
  if (isPrintSnap) {
    return `Snapped ${entered} → ${snapped} lines`;
  }
  const reason = isWebSnap
    ? `${rowStepVal}${unit} Baseline`
    : `${stepVal}${unit} Base Unit`;
  return `Snapped ${entered}${unit} → ${snapped}${unit} (${reason})`;
};

export const getGutterDiffTooltip = (
  configured: number,
  actualValue: number | undefined,
  unit: string
): string | undefined => {
  if (actualValue === undefined) {
    return undefined;
  }
  return `Actual ${actualValue}${unit} (configured ${r2(configured)}${unit}): adjusted to fit available grid bounds.`;
};
