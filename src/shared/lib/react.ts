/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";

/**
 * Returns true when a ReactNode produces visible/renderable output
 * (preserving `0` while filtering out `undefined`, `null`, booleans, `""`, and empty arrays).
 */
export const hasRenderableNode = (node: ReactNode): boolean => {
  if (Array.isArray(node)) {
    return node.some(hasRenderableNode);
  }
  return (
    node !== undefined &&
    node !== null &&
    typeof node !== "boolean" &&
    node !== ""
  );
};

/**
 * Joins truthy class names into a single space-delimited string.
 */
export const cx = (
  ...classes: readonly (string | false | null | undefined)[]
): string => classes.filter(Boolean).join(" ");
