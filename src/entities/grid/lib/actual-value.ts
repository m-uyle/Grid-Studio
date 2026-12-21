/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { r2 } from "../model/core/constants";

/**
 * Returns the rounded solved value when it differs from the rounded configured
 * value, or `undefined` when both match at 2-decimal precision.
 */
export const resolveActualDisplayValue = (
  configured: number,
  solved: number
): number | undefined => {
  const roundedConfigured = r2(configured);
  const roundedSolved = r2(solved);
  return roundedSolved === roundedConfigured ? undefined : roundedSolved;
};
