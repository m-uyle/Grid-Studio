/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type {
  LinkToggleResult,
  MarginLinkAxis,
} from "../model/patches/margin-gutter-links";

const formatClampedToast = (
  result: LinkToggleResult,
  targetLabel: string
): string => {
  const clamped = result.reasonParams?.clamped ?? 0;
  const unit = result.reasonParams?.unit ?? "px";
  return `Synced ${targetLabel} clamped to ${clamped}${unit}`;
};

/** Formats a user-facing toast message for gutter axis link toggle outcomes. */
export const formatGutterLinkToast = (
  result: LinkToggleResult
): string | undefined => {
  const { reasonCode, reasonParams } = result;

  switch (reasonCode) {
    case "PRINT_BASELINE_SNAP":
      return "Row gap uses baseline lines while Baseline Snap is on";
    case "LOCKED_BOTH":
      return "Unlock at least one gutter to link gaps";
    case "LOCKED_EXCEEDS_GUTTER_SPACE":
      return reasonParams?.lockedSide === "gutterY"
        ? "Cannot link: locked row gap exceeds available column gap space"
        : "Cannot link: locked column gap exceeds available row gap space";
    case "CLAMPED_TO_FIT":
      return `${formatClampedToast(result, "gaps")} to fit columns & rows`;
    default:
      return undefined;
  }
};

/** Formats a user-facing toast message for margin axis link toggle outcomes. */
export const formatMarginLinkToast = (
  result: LinkToggleResult,
  axis: MarginLinkAxis
): string | undefined => {
  const { reasonCode, reasonParams } = result;
  const canvasAxis = axis === "vertical" ? "height" : "width";

  switch (reasonCode) {
    case "LOCKED_BOTH":
      return axis === "vertical"
        ? "Unlock top or bottom margin to link"
        : "Unlock left or right margin to link";
    case "LOCKED_EXCEEDS_HALF_CANVAS": {
      const side =
        reasonParams?.lockedSide ?? (axis === "vertical" ? "top" : "left");
      return `Cannot link: locked ${side} margin exceeds half of canvas ${canvasAxis}`;
    }
    case "CLAMPED_TO_FIT":
      return `${formatClampedToast(result, "margins")} to fit canvas ${canvasAxis}`;
    default:
      return undefined;
  }
};
