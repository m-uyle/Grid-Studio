/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type GridScene, type GridState, r2 } from "@/entities/grid";

export const MARGIN_PANEL_LABELS = {
  title: "Margins",
  top: { label: "Top", ariaLabel: "Top margin" },
  bottom: { label: "Bottom", ariaLabel: "Bottom margin" },
  left: { label: "Left", ariaLabel: "Left margin" },
  right: { label: "Right", ariaLabel: "Right margin" },
  inside: { label: "Inside", ariaLabel: "Inside margin" },
  outside: { label: "Outside", ariaLabel: "Outside margin" },
  linkVerticalAriaLabel: "Link top and bottom margins",
  linkHorizontalAriaLabel: "Link left and right margins",
  linkSpreadAriaLabel: "Link inside and outside margins",
} as const;

export const formatMarginSnapToast = (
  entered: number,
  snapped: number,
  unit: string,
  stepVal: number
): string =>
  `Snapped ${entered}${unit} → ${snapped}${unit} (${stepVal}${unit} Base Unit)`;

export const getVerticalMarginReason = (
  unit: string,
  sc: GridScene,
  engineMode: GridState["engineMode"]
): string =>
  engineMode === "strict"
    ? "Fitted to canvas height bounds."
    : `Baseline Alignment snaps row heights to ${sc.baseline.step}${unit} steps and absorbs vertical remainder in margins.`;

export const getHorizontalMarginReason = (unit: string): string =>
  `Fitted to canvas width so columns resolve in whole ${unit} units.`;

export const getMarginDiffTooltip = (
  configured: number,
  actualValue: number | undefined,
  unit: string,
  reason: string
): string | undefined => {
  if (actualValue === undefined) {
    return undefined;
  }
  return `Actual ${actualValue}${unit} (configured ${r2(configured)}${unit}): ${reason}`;
};
