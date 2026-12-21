/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { getGridLimits, MM_PER_PT, r3 } from "../core/constants";
import {
  createDefaultGridState,
  DEFAULT_PRINT_IMPORT_GEOMETRY,
} from "../core/defaults";
import type {
  DomainType,
  EngineMode,
  FamilyScaleMode,
  GridState,
  SpatialCadence,
  ViewMode,
} from "../core/types";
import { getFormatsForDomain } from "../presets/custom/custom-presets";
import {
  sanitizeFamilyFormatIds,
  sanitizeFormatOverrides,
  sanitizeLockedFields,
  sanitizeReferenceImages,
  sanitizeVisibleLayers,
} from "./validator-collections";
import {
  clamp,
  clampInt,
  ensureBoolean,
  ensureString,
  isPlainRecord,
  resolveValidArchetype,
  roundGridUnit,
  roundGutterY,
} from "./validator-helpers";

const VALID_DOMAINS: readonly DomainType[] = ["web", "print"] as const;
const VALID_ENGINE_MODES: readonly EngineMode[] = [
  "harmonic",
  "strict",
] as const;
const VALID_VIEW_MODES: readonly ViewMode[] = ["single", "family"] as const;
const VALID_FAMILY_SCALE_MODES: readonly FamilyScaleMode[] = [
  "balanced",
  "real",
] as const;
const VALID_SPATIAL_CADENCES: readonly SpatialCadence[] = [
  "free",
  "8pt",
  "4pt",
] as const;

/** Standard 12pt typographic leading converted to mm for print baseline fallback. */
const DEFAULT_PRINT_BASELINE_MM = r3(12 * MM_PER_PT);

const reconcileLinkedPair = (
  linked: boolean,
  primary: number,
  secondary: number,
  hasLock: boolean
): { linked: boolean; secondary: number } => {
  if (!linked) {
    return { linked: false, secondary };
  }
  if (hasLock && primary !== secondary) {
    return { linked: false, secondary };
  }
  return { linked: true, secondary: primary };
};

/** Sanitizes an untrusted `GridState` payload against domain limits, defaults, and lock invariants. */
export const sanitizeGridState = (raw: unknown): GridState => {
  const base = createDefaultGridState();
  if (!isPlainRecord(raw)) {
    return base;
  }

  const input = raw as Partial<GridState>;

  // 1. Enums & domain limits
  const domain = ensureString<DomainType>(
    input.domain,
    VALID_DOMAINS,
    base.domain
  );
  const engineMode = ensureString<EngineMode>(
    input.engineMode,
    VALID_ENGINE_MODES,
    base.engineMode
  );
  const viewMode = ensureString<ViewMode>(
    input.viewMode,
    VALID_VIEW_MODES,
    base.viewMode
  );
  const familyScaleMode = ensureString<FamilyScaleMode>(
    input.familyScaleMode,
    VALID_FAMILY_SCALE_MODES,
    base.familyScaleMode
  );
  const isPrint = domain === "print";
  const limits = getGridLimits(isPrint);
  const spatialCadence: SpatialCadence = isPrint
    ? "free"
    : ensureString<SpatialCadence>(
        input.spatialCadence,
        VALID_SPATIAL_CADENCES,
        base.spatialCadence
      );

  // 2. Format ID
  const pool = getFormatsForDomain(domain);
  const validIds = new Set(pool.map((format) => format.id));
  const fallbackId = pool[0]?.id ?? base.formatId;
  const formatId =
    typeof input.formatId === "string" && validIds.has(input.formatId)
      ? input.formatId
      : fallbackId;

  // 3. Columns, rows & margins/gutters
  const columns = clampInt(input.columns, 1, limits.maxColumns, base.columns);
  const rows = clampInt(input.rows, 1, limits.maxRows, base.rows);
  const defMargin = isPrint
    ? DEFAULT_PRINT_IMPORT_GEOMETRY.margin
    : base.marginTop;
  const defGutter = isPrint
    ? DEFAULT_PRINT_IMPORT_GEOMETRY.gutter
    : base.gutterX;
  const roundUnit = (val: number): number => roundGridUnit(val, isPrint);

  const marginTop = roundUnit(
    clamp(input.marginTop, 0, limits.maxMargin, defMargin)
  );
  const rawMarginRight = roundUnit(
    clamp(input.marginRight, 0, limits.maxMargin, defMargin)
  );
  const rawMarginBottom = roundUnit(
    clamp(input.marginBottom, 0, limits.maxMargin, defMargin)
  );
  const marginLeft = roundUnit(
    clamp(input.marginLeft, 0, limits.maxMargin, defMargin)
  );
  const gutterX = roundUnit(
    clamp(input.gutterX, 0, limits.maxGutter, defGutter)
  );
  const rawGutterY = roundGutterY(
    clamp(input.gutterY, 0, limits.maxGutter, defGutter),
    isPrint,
    engineMode
  );

  // 4. Baseline (must stay >= minBaseline > 0 to prevent division by zero)
  const baselineStep = isPrint
    ? r3(
        clamp(
          input.baselineStep,
          limits.minBaseline,
          limits.maxBaseline,
          DEFAULT_PRINT_BASELINE_MM
        )
      )
    : clampInt(
        input.baselineStep,
        limits.minBaseline,
        limits.maxBaseline,
        base.baselineStep
      );

  // 5. Dictionaries (parse locks before reconciling linked pairs so locked sides are never overwritten)
  const lockedFields = sanitizeLockedFields(input.lockedFields);
  const visibleLayers = sanitizeVisibleLayers(
    input.visibleLayers,
    base.visibleLayers
  );

  // 6. Linked pair reconciliation
  const linkedV = reconcileLinkedPair(
    ensureBoolean(input.marginLinkV, base.marginLinkV),
    marginTop,
    rawMarginBottom,
    Boolean(
      lockedFields.margin || lockedFields.marginTop || lockedFields.marginBottom
    )
  );
  const linkedH = reconcileLinkedPair(
    ensureBoolean(input.marginLinkH, base.marginLinkH),
    marginLeft,
    rawMarginRight,
    Boolean(
      lockedFields.margin || lockedFields.marginLeft || lockedFields.marginRight
    )
  );
  const linkedGutter =
    isPrint && engineMode !== "strict"
      ? { linked: false, secondary: rawGutterY }
      : reconcileLinkedPair(
          ensureBoolean(input.guttersLinked, base.guttersLinked),
          gutterX,
          rawGutterY,
          Boolean(
            lockedFields.gutter || lockedFields.gutterX || lockedFields.gutterY
          )
        );

  // 7. Archetype, overrides, family formats & reference images
  const activeArchetype = resolveValidArchetype(
    input.activeArchetype,
    domain,
    base.activeArchetype
  );
  const formatOverrides = sanitizeFormatOverrides(input.formatOverrides, {
    domain,
    engineMode,
    isPrint,
    limits,
    validIds,
  });
  const familyFormatIds = sanitizeFamilyFormatIds(
    input.familyFormatIds,
    formatId,
    validIds
  );
  const referenceImages = sanitizeReferenceImages(
    input.referenceImages,
    validIds
  );

  return {
    domain,
    formatId,
    activeArchetype,
    engineMode,
    viewMode,
    familyScaleMode,
    spatialCadence,
    columns,
    rows,
    marginTop,
    marginRight: linkedH.secondary,
    marginBottom: linkedV.secondary,
    marginLeft,
    marginLinkV: linkedV.linked,
    marginLinkH: linkedH.linked,
    gutterX,
    gutterY: linkedGutter.secondary,
    guttersLinked: linkedGutter.linked,
    baselineStep,
    lockedFields,
    visibleLayers,
    familyFormatIds,
    formatOverrides,
    referenceImages,
    printSpread: isPrint ? Boolean(input.printSpread) : false,
    syncAllFormats: ensureBoolean(input.syncAllFormats, false),
  };
};
