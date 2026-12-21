/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { SAFE_IMAGE_DATA_URL_RE } from "@/shared/lib";
import { r3 } from "../core/constants";
import type {
  FormatOverride,
  GridState,
  LayerKey,
  LockFieldKey,
} from "../core/types";
import {
  assignIfDefined,
  clamp,
  clampOptional,
  ensureBoolean,
  isPlainRecord,
  type OverrideSanitizeContext,
  resolveValidArchetype,
  roundGridUnit,
  roundGutterY,
} from "./validator-helpers";

const LOCK_KEY_RECORD: Record<LockFieldKey, true> = {
  margin: true,
  marginTop: true,
  marginRight: true,
  marginBottom: true,
  marginLeft: true,
  gutter: true,
  gutterX: true,
  gutterY: true,
  columns: true,
  rows: true,
  baseline: true,
};
const VALID_LOCK_KEYS = new Set<string>(Object.keys(LOCK_KEY_RECORD));

const LAYER_KEY_RECORD: Record<LayerKey, true> = {
  modules: true,
  columns: true,
  rows: true,
  baselines: true,
};
const VALID_LAYER_KEYS = new Set<string>(Object.keys(LAYER_KEY_RECORD));

const REF_IMAGE_OPACITY_MIN = 0.1;
const REF_IMAGE_OPACITY_MAX = 1;
const REF_GRID_OPACITY_MIN = 0.05;
const REF_GRID_OPACITY_MAX = 1;
const DEFAULT_REF_FILE_NAME = "reference-image";

export const sanitizeLockedFields = (
  raw: unknown
): Partial<Record<LockFieldKey, boolean>> => {
  const lockedFields: Partial<Record<LockFieldKey, boolean>> = {};
  if (!isPlainRecord(raw)) {
    return lockedFields;
  }
  for (const [key, val] of Object.entries(raw)) {
    if (val === true && VALID_LOCK_KEYS.has(key)) {
      lockedFields[key as LockFieldKey] = true;
    }
  }
  return lockedFields;
};

export const sanitizeVisibleLayers = (
  raw: unknown,
  baseLayers: Partial<Record<LayerKey, boolean>>
): Partial<Record<LayerKey, boolean>> => {
  const visibleLayers: Partial<Record<LayerKey, boolean>> = { ...baseLayers };
  if (!isPlainRecord(raw)) {
    return visibleLayers;
  }
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === "boolean" && VALID_LAYER_KEYS.has(key)) {
      visibleLayers[key as LayerKey] = val;
    }
  }
  return visibleLayers;
};

const sanitizeFormatOverride = (
  rawOv: unknown,
  ctx: OverrideSanitizeContext
): FormatOverride | null => {
  if (!isPlainRecord(rawOv)) {
    return null;
  }

  const { domain, engineMode, isPrint, limits } = ctx;
  const roundUnit = (val: number): number => roundGridUnit(val, isPrint);
  const ov: FormatOverride = {};

  assignIfDefined(
    ov,
    "width",
    clampOptional(
      rawOv.width,
      limits.minFormatDim,
      limits.maxFormatDim,
      roundUnit
    )
  );
  assignIfDefined(
    ov,
    "height",
    clampOptional(
      rawOv.height,
      limits.minFormatDim,
      limits.maxFormatDim,
      roundUnit
    )
  );

  if (typeof rawOv.flipped === "boolean") {
    ov.flipped = rawOv.flipped;
  }
  if (typeof rawOv.activeArchetype === "string") {
    ov.activeArchetype = resolveValidArchetype(
      rawOv.activeArchetype,
      domain,
      "custom"
    );
  }
  if (rawOv.engineMode === "harmonic" || rawOv.engineMode === "strict") {
    ov.engineMode = rawOv.engineMode;
  }

  assignIfDefined(
    ov,
    "columns",
    clampOptional(rawOv.columns, 1, limits.maxColumns, Math.round)
  );
  assignIfDefined(
    ov,
    "rows",
    clampOptional(rawOv.rows, 1, limits.maxRows, Math.round)
  );

  if (typeof rawOv.marginLinkH === "boolean") {
    ov.marginLinkH = rawOv.marginLinkH;
  }
  if (typeof rawOv.marginLinkV === "boolean") {
    ov.marginLinkV = rawOv.marginLinkV;
  }

  const ovMode = ov.engineMode ?? engineMode;
  if (isPrint && ovMode !== "strict") {
    ov.guttersLinked = false;
  } else if (typeof rawOv.guttersLinked === "boolean") {
    ov.guttersLinked = rawOv.guttersLinked;
  }

  if (
    !isPrint &&
    (rawOv.spatialCadence === "free" ||
      rawOv.spatialCadence === "4pt" ||
      rawOv.spatialCadence === "8pt")
  ) {
    ov.spatialCadence = rawOv.spatialCadence;
  }

  assignIfDefined(
    ov,
    "marginTop",
    clampOptional(rawOv.marginTop, 0, limits.maxMargin, roundUnit)
  );
  assignIfDefined(
    ov,
    "marginRight",
    clampOptional(rawOv.marginRight, 0, limits.maxMargin, roundUnit)
  );
  assignIfDefined(
    ov,
    "marginBottom",
    clampOptional(rawOv.marginBottom, 0, limits.maxMargin, roundUnit)
  );
  assignIfDefined(
    ov,
    "marginLeft",
    clampOptional(rawOv.marginLeft, 0, limits.maxMargin, roundUnit)
  );
  assignIfDefined(
    ov,
    "gutterX",
    clampOptional(rawOv.gutterX, 0, limits.maxGutter, roundUnit)
  );
  assignIfDefined(
    ov,
    "gutterY",
    clampOptional(rawOv.gutterY, 0, limits.maxGutter, (val) =>
      roundGutterY(val, isPrint, ovMode)
    )
  );
  assignIfDefined(
    ov,
    "baselineStep",
    clampOptional(
      rawOv.baselineStep,
      limits.minBaseline,
      limits.maxBaseline,
      (val) => (isPrint ? r3(val) : Math.round(val))
    )
  );

  return Object.keys(ov).length > 0 ? ov : null;
};

export const sanitizeFormatOverrides = (
  raw: unknown,
  ctx: OverrideSanitizeContext
): Record<string, FormatOverride> => {
  const formatOverrides: Record<string, FormatOverride> = {};
  if (!isPlainRecord(raw)) {
    return formatOverrides;
  }
  for (const [fid, rawOv] of Object.entries(raw)) {
    if (!ctx.validIds.has(fid)) {
      continue;
    }
    const cleanOv = sanitizeFormatOverride(rawOv, ctx);
    if (cleanOv) {
      formatOverrides[fid] = cleanOv;
    }
  }
  return formatOverrides;
};

export const sanitizeFamilyFormatIds = (
  raw: unknown,
  formatId: string,
  validIds: ReadonlySet<string>
): string[] => {
  const ids = Array.isArray(raw)
    ? Array.from(
        new Set(
          raw.filter(
            (id): id is string => typeof id === "string" && validIds.has(id)
          )
        )
      )
    : [];
  if (!ids.includes(formatId)) {
    ids.unshift(formatId);
  }
  return ids;
};

export const sanitizeReferenceImages = (
  raw: unknown,
  validIds: ReadonlySet<string>
): GridState["referenceImages"] => {
  const referenceImages: GridState["referenceImages"] = {};
  if (!isPlainRecord(raw)) {
    return referenceImages;
  }
  for (const [fid, rawImg] of Object.entries(raw)) {
    if (!(validIds.has(fid) && isPlainRecord(rawImg))) {
      continue;
    }
    if (
      typeof rawImg.dataUrl !== "string" ||
      !SAFE_IMAGE_DATA_URL_RE.test(rawImg.dataUrl)
    ) {
      continue;
    }
    referenceImages[fid] = {
      dataUrl: rawImg.dataUrl,
      fileName:
        typeof rawImg.fileName === "string"
          ? rawImg.fileName
          : DEFAULT_REF_FILE_NAME,
      width:
        typeof rawImg.width === "number" &&
        Number.isFinite(rawImg.width) &&
        rawImg.width > 0
          ? rawImg.width
          : undefined,
      height:
        typeof rawImg.height === "number" &&
        Number.isFinite(rawImg.height) &&
        rawImg.height > 0
          ? rawImg.height
          : undefined,
      visible: ensureBoolean(rawImg.visible, true),
      opacity: clamp(
        rawImg.opacity,
        REF_IMAGE_OPACITY_MIN,
        REF_IMAGE_OPACITY_MAX,
        1
      ),
      gridOpacity: clamp(
        rawImg.gridOpacity,
        REF_GRID_OPACITY_MIN,
        REF_GRID_OPACITY_MAX,
        1
      ),
      targetFormatId: fid,
    };
  }
  return referenceImages;
};
