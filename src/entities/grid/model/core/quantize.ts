/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_EPSILON, r3, STEP_FLOOR_EPSILON } from "./constants";

/** Rounding mode for discrete lattice quantization. */
export type QuantizeMode = "round" | "floor" | "ceil";

const DEFAULT_STEP = 1;
const MIN_DECIMAL_PRECISION = 3;
const MAX_DECIMAL_PRECISION = 12;
const R3_THRESHOLD = 1e-3;

const normalizeStep = (step: number): number =>
  Number.isFinite(step) && step > 0
    ? Math.max(GRID_EPSILON, step)
    : DEFAULT_STEP;

const roundForStep = (value: number, step: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (step >= R3_THRESHOLD) {
    return r3(value);
  }
  const decimals = Math.min(
    MAX_DECIMAL_PRECISION,
    Math.max(MIN_DECIMAL_PRECISION, Math.ceil(-Math.log10(step)) + 2)
  );
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return rounded === 0 ? 0 : rounded;
};

const STEP_ROUNDERS: Record<QuantizeMode, (n: number) => number> = {
  round: (n) => Math.round(n),
  floor: (n) => Math.floor(n + STEP_FLOOR_EPSILON),
  ceil: (n) => Math.ceil(n - STEP_FLOOR_EPSILON),
};

/**
 * Snaps `value` to a multiple of `step` using `mode`.
 * Non-finite values return `0`; non-finite or non-positive steps fall back to `1`.
 */
export const quantizeToStep = (
  value: number,
  step: number,
  mode: QuantizeMode = "round"
): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const s = normalizeStep(step);
  const q = STEP_ROUNDERS[mode](value / s);
  return roundForStep(q * s, s);
};

/**
 * Splits a non-negative `remainder` into `[first, second]` where `first` is aligned
 * to `step` (half of the whole steps) and `second` absorbs `safeRem - first`
 * so the pair preserves the total remainder.
 */
export const splitQuantizedPair = (
  remainder: number,
  step = DEFAULT_STEP
): [number, number] => {
  const safeRem = Number.isFinite(remainder) ? Math.max(0, remainder) : 0;
  const s = normalizeStep(step);
  const units = Math.max(0, Math.floor(safeRem / s + STEP_FLOOR_EPSILON));
  const firstUnits = Math.floor(units / 2);
  const first = roundForStep(firstUnits * s, s);
  const second = Math.max(0, roundForStep(safeRem - first, s));
  return [first, second];
};
