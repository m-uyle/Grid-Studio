/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridDiagnosticReason } from "../model/core/types";

/** Formats a solver diagnostic reason into a concise user-facing message. */
export const formatDiagnosticMessage = (
  reason: GridDiagnosticReason
): string => {
  switch (reason.code) {
    case "MODULE_FLOOR_CLAMP": {
      const { hitWidth, hitHeight, minCell, unit } = reason.params;
      const dimLabel = `${hitWidth ? "width" : ""}${hitWidth && hitHeight ? "/" : ""}${hitHeight ? "height" : ""}`;
      return `Module ${dimLabel} reached floor (${minCell}${unit}).`;
    }
    case "LATTICE_SEARCH_EXHAUSTED":
      return "No on-lattice candidate satisfied all constraints; fell back to direct-fit.";
    case "LOCKED_MARGIN_REMAINDER": {
      const axes = [
        reason.params.horizontal ? "horizontal" : null,
        reason.params.vertical ? "vertical" : null,
      ]
        .filter(Boolean)
        .join(" & ");
      return `Locked ${axes} margins accommodated quantized grid remainder.`;
    }
    default: {
      const _exhaustive: never = reason;
      return String(_exhaustive);
    }
  }
};
