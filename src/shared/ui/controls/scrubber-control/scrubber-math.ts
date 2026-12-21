/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const SCRUBBER_EPSILON = 1e-6;
const MAX_TO_FIXED_DIGITS = 100;
const EXP_NOTATION_REGEX = /e-(?<exp>\d+)$/iu;
const DECIMAL_INPUT_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu;
const NUMBER_TOKEN_REGEX = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iu;
const ARITHMETIC_OPS = new Set(["+", "-", "*", "/", "(", ")"]);

const PX_PER_STEP_TIERS: ReadonlyArray<
  readonly [maxSteps: number, px: number]
> = [
  [15, 20],
  [35, 14],
  [90, 8],
  [250, 5],
  [800, 3],
];

const DEFAULT_PX_PER_STEP = 2;

const normalizePositiveStep = (step: number): number =>
  Number.isFinite(step) && step > 0 ? step : 1;

const clampToRange = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const resolveSafeMax = (min: number, max: number): number | null =>
  Number.isFinite(min) && Number.isFinite(max) ? Math.max(min, max) : null;

type ExprToken = { kind: "num"; value: number } | { kind: "op"; value: string };

const tokenizeExpression = (input: string): ExprToken[] | null => {
  const tokens: ExprToken[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === undefined || ch === " " || ch === "\t") {
      i += 1;
      continue;
    }
    if (ARITHMETIC_OPS.has(ch)) {
      tokens.push({ kind: "op", value: ch });
      i += 1;
      continue;
    }
    const match = NUMBER_TOKEN_REGEX.exec(input.slice(i));
    if (!match) {
      return null;
    }
    const num = Number(match[0]);
    if (!Number.isFinite(num)) {
      return null;
    }
    tokens.push({ kind: "num", value: num });
    i += match[0].length;
  }
  return tokens;
};

interface ExprCursor {
  pos: number;
  readonly tokens: readonly ExprToken[];
}

const parsePrimary = (cursor: ExprCursor): number | null => {
  const tok = cursor.tokens[cursor.pos];
  if (!tok) {
    return null;
  }
  if (tok.kind === "num") {
    cursor.pos += 1;
    return tok.value;
  }
  if (tok.value === "(") {
    cursor.pos += 1;
    const inner = parseAddSub(cursor);
    const closing = cursor.tokens[cursor.pos];
    if (inner === null || closing?.kind !== "op" || closing.value !== ")") {
      return null;
    }
    cursor.pos += 1;
    return inner;
  }
  return null;
};

const parseUnary = (cursor: ExprCursor): number | null => {
  const tok = cursor.tokens[cursor.pos];
  if (tok?.kind === "op" && (tok.value === "+" || tok.value === "-")) {
    cursor.pos += 1;
    const operand = parseUnary(cursor);
    if (operand === null) {
      return null;
    }
    return tok.value === "-" ? -operand : operand;
  }
  return parsePrimary(cursor);
};

const parseBinary = (
  cursor: ExprCursor,
  parseOperand: (c: ExprCursor) => number | null,
  isMatchingOp: (op: string) => boolean,
  applyOp: (left: number, right: number, op: string) => number | null
): number | null => {
  let left = parseOperand(cursor);
  if (left === null) {
    return null;
  }
  while (cursor.pos < cursor.tokens.length) {
    const tok = cursor.tokens[cursor.pos];
    if (tok?.kind !== "op" || !isMatchingOp(tok.value)) {
      break;
    }
    cursor.pos += 1;
    const right = parseOperand(cursor);
    if (right === null) {
      return null;
    }
    const next = applyOp(left, right, tok.value);
    if (next === null) {
      return null;
    }
    left = next;
  }
  return left;
};

const parseMulDiv = (cursor: ExprCursor): number | null =>
  parseBinary(
    cursor,
    parseUnary,
    (op) => op === "*" || op === "/",
    (left, right, op) => {
      if (op === "/") {
        return right === 0 ? null : left / right;
      }
      return left * right;
    }
  );

const parseAddSub = (cursor: ExprCursor): number | null =>
  parseBinary(
    cursor,
    parseMulDiv,
    (op) => op === "+" || op === "-",
    (left, right, op) => (op === "+" ? left + right : left - right)
  );

/**
 * Evaluates a numeric string or simple arithmetic expression (`+`, `-`, `*`, `/`, `()`).
 */
const evaluateNumericInput = (normalized: string): number | null => {
  if (DECIMAL_INPUT_REGEX.test(normalized)) {
    const direct = Number(normalized);
    return Number.isFinite(direct) ? direct : null;
  }
  const tokens = tokenizeExpression(normalized);
  if (!tokens || tokens.length === 0) {
    return null;
  }
  const cursor: ExprCursor = { pos: 0, tokens };
  const result = parseAddSub(cursor);
  if (
    result === null ||
    cursor.pos !== tokens.length ||
    !Number.isFinite(result)
  ) {
    return null;
  }
  return result;
};

const getMaxAligned = (min: number, safeMax: number, step: number): number => {
  const maxAligned =
    Math.floor((safeMax - min) / step + SCRUBBER_EPSILON) * step + min;
  return maxAligned >= min ? Math.min(safeMax, maxAligned) : safeMax;
};

/**
 * Computes the highest step-aligned value within `[min, Math.max(min, max)]`.
 */
export const getSnappedMax = (
  min: number,
  max: number,
  step: number
): number => {
  const safeMax = resolveSafeMax(min, max);
  if (safeMax === null) {
    return Number.isFinite(max) ? max : 0;
  }
  if (!Number.isFinite(step) || step <= 0) {
    return safeMax;
  }
  return snapToStepDecimals(getMaxAligned(min, safeMax, step), step);
};

/**
 * Computes pointer pixels per step based on total discrete steps and root rem scale.
 */
export const calcPxPerStep = (
  min: number,
  max: number,
  step: number,
  remScale: number
): number => {
  const safeStep = normalizePositiveStep(step);
  const safeRemScale = Number.isFinite(remScale) && remScale > 0 ? remScale : 1;
  const safeSpan =
    Number.isFinite(min) && Number.isFinite(max) ? Math.max(0, max - min) : 0;
  const totalSteps = Math.max(1, safeSpan / safeStep);
  for (const [tierMax, px] of PX_PER_STEP_TIERS) {
    if (totalSteps <= tierMax) {
      return px * safeRemScale;
    }
  }
  return DEFAULT_PX_PER_STEP * safeRemScale;
};

/**
 * Counts fractional decimal places in a step value, including scientific notation.
 */
const countStepDecimals = (step: number): number => {
  if (!Number.isFinite(step) || step <= 0) {
    return 0;
  }
  const str = step.toString();
  const expMatch = str.match(EXP_NOTATION_REGEX);
  const rawDecimals = expMatch
    ? (str.split("e")[0]?.split(".")[1]?.length ?? 0) +
      Number.parseInt(expMatch.groups?.exp ?? "0", 10)
    : (str.split(".")[1]?.length ?? 0);
  return Math.min(MAX_TO_FIXED_DIGITS, rawDecimals);
};

/**
 * Rounds a number to match the decimal precision of `step` to avoid float drift and `-0`.
 */
const snapToStepDecimals = (val: number, step: number): number => {
  if (!Number.isFinite(val)) {
    return 0;
  }
  const decimals = countStepDecimals(step);
  const rounded =
    decimals > 0 ? Number.parseFloat(val.toFixed(decimals)) : Math.round(val);
  return rounded === 0 ? 0 : rounded;
};

/**
 * Advances `origin` by `stepsCount` discrete steps, clamping to `[min, safeMax]`
 * and aligning unaligned origins onto the nearest step stop first.
 */
export const stepFromValue = (
  origin: number,
  stepsCount: number,
  min: number,
  max: number,
  step: number
): number => {
  const safeMax = resolveSafeMax(min, max);
  if (safeMax === null) {
    return Number.isFinite(origin) ? origin : 0;
  }
  if (!Number.isFinite(origin)) {
    return min;
  }
  if (!Number.isFinite(stepsCount) || stepsCount === 0) {
    return origin;
  }
  if (!Number.isFinite(step) || step <= 0) {
    return snapToStepDecimals(
      clampToRange(origin + stepsCount, min, safeMax),
      1
    );
  }
  const offset = (origin - min) / step;
  const isAligned = Math.abs(offset - Math.round(offset)) < SCRUBBER_EPSILON;
  let target: number;
  if (isAligned) {
    target = origin + stepsCount * step;
  } else if (stepsCount > 0) {
    const firstStop = Math.ceil(offset - SCRUBBER_EPSILON) * step + min;
    target = firstStop + (stepsCount - 1) * step;
  } else {
    const firstStop = Math.floor(offset + SCRUBBER_EPSILON) * step + min;
    target = firstStop + (stepsCount + 1) * step;
  }
  const maxAligned = getMaxAligned(min, safeMax, step);
  const bounded = clampToRange(target, min, maxAligned);
  return snapToStepDecimals(bounded, step);
};

/**
 * Parses a user-entered numeric string, clamps it to `[min, safeMax]`, and snaps to `step`.
 */
export const parseAndSnapEditValue = (
  raw: string,
  min: number,
  max: number,
  step: number
): { bounded: number; clamped: number; didSnap: boolean } | null => {
  const safeMax = resolveSafeMax(min, max);
  if (safeMax === null) {
    return null;
  }
  const normalized = raw.trim().replaceAll(",", ".");
  const parsed = evaluateNumericInput(normalized);
  if (parsed === null) {
    return null;
  }
  const bounded = clampToRange(parsed, min, safeMax);
  let clamped = bounded;
  if (Number.isFinite(step) && step > 0) {
    const maxAligned = getMaxAligned(min, safeMax, step);
    const rawSnapped = Math.round((bounded - min) / step) * step + min;
    clamped = snapToStepDecimals(
      clampToRange(rawSnapped, min, maxAligned),
      step
    );
  }
  return {
    bounded,
    clamped,
    didSnap: Math.abs(clamped - bounded) > SCRUBBER_EPSILON,
  };
};
