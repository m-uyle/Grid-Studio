/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { r2 } from "../../core/constants";
import type { EngineMode, GridState } from "../../core/types";

type AutoGridNameInput = Pick<
  GridState,
  | "baselineStep"
  | "columns"
  | "engineMode"
  | "gutterX"
  | "gutterY"
  | "marginBottom"
  | "marginLeft"
  | "marginRight"
  | "marginTop"
  | "rows"
>;

const ENGINE_MODE_SUFFIX = {
  strict: "",
  harmonic: "s",
} as const satisfies Record<EngineMode, string>;

const fmtInt = (val: number): string => {
  if (!Number.isFinite(val)) {
    return "0";
  }
  const rounded = Math.round(val);
  return String(rounded === 0 ? 0 : rounded);
};

const formatMarginPart = (
  top: number,
  right: number,
  bottom: number,
  left: number
): string => {
  const mt = r2(top);
  const mr = r2(right);
  const mb = r2(bottom);
  const ml = r2(left);

  if (mt === mr && mr === mb && mb === ml) {
    return `M${mt}`;
  }
  if (mt === mb && ml === mr) {
    return `M${mt}/${ml}`;
  }
  return `M${mt}/${mr}/${mb}/${ml}`;
};

/** Formats an automatic display name for a custom format preset (e.g. `1440×900`). */
export const formatAutoFormatName = (width: number, height: number): string =>
  `${r2(width)}×${r2(height)}`;

/** Formats a compact summary name for a custom grid preset from its geometry. */
export const formatAutoGridName = (state: AutoGridNameInput): string => {
  const mPart = formatMarginPart(
    state.marginTop,
    state.marginRight,
    state.marginBottom,
    state.marginLeft
  );
  const gx = r2(state.gutterX);
  const gy = r2(state.gutterY);
  const gPart = gx === gy ? `G${gx}` : `G${gx}×${gy}`;
  const bPart = `B${r2(state.baselineStep)}${ENGINE_MODE_SUFFIX[state.engineMode]}`;

  return `C${fmtInt(state.columns)} R${fmtInt(state.rows)}, ${mPart}, ${gPart}, ${bPart}`;
};
