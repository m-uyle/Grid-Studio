/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { MM_PER_PT, r3, roundHalfStep } from "../core/constants";
import { DEFAULT_GRID_STATE } from "../core/defaults";
import type {
  DomainType,
  FormatOverride,
  GridState,
  LockFieldKey,
  SpatialCadence,
} from "../core/types";
import { buildCadenceSnapPatch } from "../engine/optimizers/cadence";
import { getFormatsForDomain } from "../presets/custom/custom-presets";
import { resolveLinkConsistencyPatch } from "./patch-helpers";

const MARGIN_FIELDS = [
  "marginTop",
  "marginBottom",
  "marginLeft",
  "marginRight",
] as const satisfies readonly LockFieldKey[];

const GUTTER_FIELDS = [
  "gutterX",
  "gutterY",
] as const satisfies readonly LockFieldKey[];

// Heuristic thresholds to convert oversized px values when switching to mm (and vice versa).
const DOMAIN_SWITCH_DEFAULTS = {
  print: {
    formatId: "print-a4",
    marginThreshold: 40,
    marginFallback: 20,
    baselineThreshold: 6,
    // Standard 12pt typographic baseline (~4.233mm) for print domain switches.
    baselinePt: 12,
    gutterThreshold: 12,
    gutterFallback: 5,
  },
  web: {
    formatId: DEFAULT_GRID_STATE.formatId,
    marginThreshold: 25,
    marginFallback: DEFAULT_GRID_STATE.marginTop,
    gutterThreshold: 12,
    gutterFallback: DEFAULT_GRID_STATE.gutterX,
    baselineThreshold: 6,
    baselineFallback: DEFAULT_GRID_STATE.baselineStep,
  },
} as const;

const resolveTargetFormatAndFamily = (
  state: GridState,
  nextDomain: DomainType
): {
  nextFamily: string[];
  nextFormatId: string;
  validIds: Set<string>;
} | null => {
  const fPool = getFormatsForDomain(nextDomain);
  const preferredId =
    nextDomain === "print"
      ? DOMAIN_SWITCH_DEFAULTS.print.formatId
      : DOMAIN_SWITCH_DEFAULTS.web.formatId;
  const defaultFmt = fPool.find((f) => f.id === preferredId) ?? fPool[0];
  if (!defaultFmt) {
    return null;
  }

  const validIds = new Set(fPool.map((f) => f.id));
  const nextFamily = state.familyFormatIds.filter((id) => validIds.has(id));
  const nextFormatId = validIds.has(state.formatId)
    ? state.formatId
    : nextFamily[0] || defaultFmt.id;
  if (!nextFamily.includes(nextFormatId)) {
    nextFamily.unshift(nextFormatId);
  }

  return {
    validIds,
    nextFormatId,
    nextFamily: nextFamily.length > 0 ? nextFamily : [defaultFmt.id],
  };
};

const filterValidOverrides = (
  overrides: Record<string, FormatOverride>,
  validIds: Set<string>
): Record<string, FormatOverride> => {
  const nextOverrides: Record<string, FormatOverride> = {};
  for (const [fid, ov] of Object.entries(overrides)) {
    if (validIds.has(fid)) {
      nextOverrides[fid] = ov;
    }
  }
  return nextOverrides;
};

const normalizePrintSpacing = (
  current: number,
  threshold: number,
  fallback: number,
  snap: (value: number) => number
): number => {
  if (!Number.isFinite(current) || current < 0 || current > threshold) {
    return fallback;
  }
  return snap(current);
};

const normalizeWebValue = (
  current: number,
  threshold: number,
  fallback: number
): number => {
  if (!Number.isFinite(current) || current < threshold) {
    return fallback;
  }
  return Math.round(current);
};

type SpacingField =
  | (typeof MARGIN_FIELDS)[number]
  | (typeof GUTTER_FIELDS)[number];

const collectUnlockedSpacingPatch = (
  state: GridState,
  fields: readonly SpacingField[],
  groupLocked: boolean | undefined,
  computeNext: (current: number) => number,
  skipUnchanged = false
): Partial<GridState> => {
  if (groupLocked) {
    return {};
  }
  const locks = state.lockedFields;
  const patch: Partial<GridState> = {};
  for (const field of fields) {
    if (locks[field]) {
      continue;
    }
    const nextVal = computeNext(state[field]);
    if (!skipUnchanged || nextVal !== state[field]) {
      patch[field] = nextVal;
    }
  }
  return patch;
};

const snapPrintGutter = (current: number): number =>
  normalizePrintSpacing(
    current,
    DOMAIN_SWITCH_DEFAULTS.print.gutterThreshold,
    DOMAIN_SWITCH_DEFAULTS.print.gutterFallback,
    (v) => Math.max(0, roundHalfStep(v))
  );

const buildPrintGutterPatch = (
  state: GridState,
  nextPrintBStep: number
): Partial<GridState> => {
  const locks = state.lockedFields;
  if (locks.gutter) {
    return {};
  }

  const patch: Partial<GridState> = {};
  if (!locks.gutterX) {
    const nextGX = snapPrintGutter(state.gutterX);
    if (nextGX !== state.gutterX) {
      patch.gutterX = nextGX;
    }
  }

  if (!locks.gutterY) {
    const isPrintSnap = state.engineMode !== "strict";
    const nextGY = isPrintSnap
      ? r3(nextPrintBStep)
      : snapPrintGutter(state.gutterY);
    if (isPrintSnap || nextGY !== state.gutterY) {
      patch.gutterY = nextGY;
    }
  }

  return patch;
};

const buildPrintSpacingPatch = (state: GridState): Partial<GridState> => {
  const cfg = DOMAIN_SWITCH_DEFAULTS.print;
  const locks = state.lockedFields;

  const marginPatch = collectUnlockedSpacingPatch(
    state,
    MARGIN_FIELDS,
    locks.margin,
    (v) =>
      normalizePrintSpacing(v, cfg.marginThreshold, cfg.marginFallback, (m) =>
        Math.max(0, roundHalfStep(m))
      ),
    true
  );

  const baselinePatch: Partial<GridState> = {};
  if (
    !locks.baseline &&
    (!Number.isFinite(state.baselineStep) ||
      state.baselineStep <= 0 ||
      state.baselineStep > cfg.baselineThreshold)
  ) {
    baselinePatch.baselineStep = r3(cfg.baselinePt * MM_PER_PT);
  }

  const nextPrintBStep = baselinePatch.baselineStep ?? state.baselineStep;
  const gutterPatch = buildPrintGutterPatch(state, nextPrintBStep);

  return { ...marginPatch, ...baselinePatch, ...gutterPatch };
};

const buildWebSpacingPatch = (
  state: GridState,
  preferredWebCadence: SpatialCadence
): Partial<GridState> => {
  const cfg = DOMAIN_SWITCH_DEFAULTS.web;
  const locks = state.lockedFields;

  const patch: Partial<GridState> = {
    ...collectUnlockedSpacingPatch(state, MARGIN_FIELDS, locks.margin, (v) =>
      normalizeWebValue(v, cfg.marginThreshold, cfg.marginFallback)
    ),
    ...collectUnlockedSpacingPatch(state, GUTTER_FIELDS, locks.gutter, (v) =>
      normalizeWebValue(v, cfg.gutterThreshold, cfg.gutterFallback)
    ),
  };

  if (!locks.baseline) {
    patch.baselineStep =
      !Number.isFinite(state.baselineStep) ||
      state.baselineStep < cfg.baselineThreshold
        ? cfg.baselineFallback
        : Math.max(1, Math.round(state.baselineStep));
  }

  if (preferredWebCadence !== "free") {
    const previewState: GridState = { ...state, ...patch };
    const { patch: snapPatch } = buildCadenceSnapPatch(
      previewState,
      preferredWebCadence
    );
    Object.assign(patch, snapPatch);
  }

  return patch;
};

/**
 * Builds a state patch for switching between `web` (`px`) and `print` (`mm`) domains,
 * migrating format selections, overrides, spacing defaults, and cadence alignment.
 */
export const buildDomainSwitchPatch = (
  state: GridState,
  nextUnit: "px" | "mm",
  preferredWebCadence: SpatialCadence = DEFAULT_GRID_STATE.spatialCadence
): Partial<GridState> | null => {
  const nextDomain: DomainType = nextUnit === "mm" ? "print" : "web";
  if (nextDomain === state.domain) {
    return null;
  }

  const resolved = resolveTargetFormatAndFamily(state, nextDomain);
  if (!resolved) {
    return null;
  }

  const isToPrint = nextDomain === "print";
  const spacingPatch = isToPrint
    ? buildPrintSpacingPatch(state)
    : buildWebSpacingPatch(state, preferredWebCadence);

  const patch: Partial<GridState> = {
    domain: nextDomain,
    formatId: resolved.nextFormatId,
    familyFormatIds: resolved.nextFamily,
    formatOverrides: filterValidOverrides(
      state.formatOverrides,
      resolved.validIds
    ),
    activeArchetype: "custom",
    spatialCadence: isToPrint ? "free" : preferredWebCadence,
    ...(!isToPrint && state.printSpread ? { printSpread: false } : {}),
    ...spacingPatch,
  };

  return { ...patch, ...resolveLinkConsistencyPatch(state, patch) };
};
