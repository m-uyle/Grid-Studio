/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { sanitizeText } from "@/shared/lib";
import {
  type DomainGridLimits,
  FALLBACK_FORMAT_DIMENSIONS,
  getGridLimits,
  MM_PER_PX_96,
  r2,
} from "../../core/constants";
import {
  DEFAULT_GRID_STATE,
  DEFAULT_PRINT_IMPORT_GEOMETRY,
} from "../../core/defaults";
import type {
  DomainType,
  EngineMode,
  GridState,
  SpatialCadence,
} from "../../core/types";
import { CUSTOM_FORMAT_CATEGORY, type FormatPreset } from "../formats";
import {
  formatAutoFormatName,
  formatAutoGridName,
} from "./custom-presets-naming";

export const CUSTOM_FORMAT_ID_PREFIX = "custom-fmt-";
export const CUSTOM_GRID_ID_PREFIX = "custom-grid-";

const MAX_ID_GENERATION_ATTEMPTS = 16;

export interface CustomFormatPreset extends FormatPreset {
  readonly category: typeof CUSTOM_FORMAT_CATEGORY;
  readonly domain: DomainType;
  readonly isCustom?: boolean;
}

type CustomGridPresetFields = Pick<
  GridState,
  | "baselineStep"
  | "columns"
  | "domain"
  | "engineMode"
  | "guttersLinked"
  | "gutterX"
  | "gutterY"
  | "marginBottom"
  | "marginLeft"
  | "marginLinkH"
  | "marginLinkV"
  | "marginRight"
  | "marginTop"
  | "rows"
  | "spatialCadence"
>;

export interface CustomGridPreset extends CustomGridPresetFields {
  id: string;
  name: string;
}

/** Extracts the 15 grid geometry/engine fields shared by `GridState` and `CustomGridPreset`. */
export const pickCustomGridFields = (
  source: CustomGridPresetFields
): CustomGridPresetFields => ({
  domain: source.domain,
  columns: source.columns,
  rows: source.rows,
  marginTop: source.marginTop,
  marginBottom: source.marginBottom,
  marginLeft: source.marginLeft,
  marginRight: source.marginRight,
  marginLinkV: source.marginLinkV,
  marginLinkH: source.marginLinkH,
  gutterX: source.gutterX,
  gutterY: source.gutterY,
  guttersLinked: source.guttersLinked,
  baselineStep: source.baselineStep,
  engineMode: source.engineMode,
  spatialCadence: source.spatialCadence,
});

/** Clamps and normalizes grid fields from an active `GridState` to domain invariants. */
export const normalizeCustomGridFields = (
  source: CustomGridPresetFields
): CustomGridPresetFields => {
  const isPrint = source.domain === "print";
  const limits = getGridLimits(isPrint);
  const defaults = GRID_IMPORT_DEFAULTS[source.domain];
  return {
    domain: source.domain,
    columns: clampInt(source.columns, 1, limits.maxColumns),
    rows: clampInt(source.rows, 1, limits.maxRows),
    marginTop: clampFinite(
      source.marginTop,
      0,
      limits.maxMargin,
      defaults.margin
    ),
    marginBottom: clampFinite(
      source.marginBottom,
      0,
      limits.maxMargin,
      defaults.margin
    ),
    marginLeft: clampFinite(
      source.marginLeft,
      0,
      limits.maxMargin,
      defaults.margin
    ),
    marginRight: clampFinite(
      source.marginRight,
      0,
      limits.maxMargin,
      defaults.margin
    ),
    marginLinkV: Boolean(source.marginLinkV),
    marginLinkH: Boolean(source.marginLinkH),
    gutterX: clampFinite(source.gutterX, 0, limits.maxGutter, defaults.gutter),
    gutterY: clampFinite(source.gutterY, 0, limits.maxGutter, defaults.gutter),
    guttersLinked: Boolean(source.guttersLinked),
    baselineStep: clampFinite(
      source.baselineStep,
      limits.minBaseline,
      limits.maxBaseline,
      defaults.baseline
    ),
    engineMode: resolveEngineMode(source.engineMode),
    spatialCadence: resolveSpatialCadence(source.spatialCadence, isPrint),
  };
};

export interface CustomPresetsSnapshot {
  formats: CustomFormatPreset[];
  grids: CustomGridPreset[];
}

interface DomainGridDefaults {
  readonly baseline: number;
  readonly gutter: number;
  readonly margin: number;
}

interface ParsedDomainRecord {
  domain: DomainType;
  isPrint: boolean;
  limits: DomainGridLimits;
  record: Record<string, unknown>;
}

const GRID_IMPORT_DEFAULTS: Record<DomainType, DomainGridDefaults> = {
  web: {
    margin: DEFAULT_GRID_STATE.marginTop,
    gutter: DEFAULT_GRID_STATE.gutterX,
    baseline: DEFAULT_GRID_STATE.baselineStep,
  },
  print: {
    margin: DEFAULT_PRINT_IMPORT_GEOMETRY.margin,
    gutter: DEFAULT_PRINT_IMPORT_GEOMETRY.gutter,
    baseline: DEFAULT_PRINT_IMPORT_GEOMETRY.baselineStep,
  },
};

const VALID_SPATIAL_CADENCES = [
  "free",
  "4pt",
  "8pt",
] as const satisfies readonly SpatialCadence[];

const VALID_ENGINE_MODES = [
  "strict",
  "harmonic",
] as const satisfies readonly EngineMode[];

const isSpatialCadence = (value: unknown): value is SpatialCadence =>
  typeof value === "string" &&
  VALID_SPATIAL_CADENCES.some((item) => item === value);

const isEngineMode = (value: unknown): value is EngineMode =>
  typeof value === "string" &&
  VALID_ENGINE_MODES.some((item) => item === value);

/** Type guard for non-null plain object records (excludes arrays). */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isDomainType = (value: unknown): value is DomainType =>
  value === "web" || value === "print";

const isFiniteInRange = (
  value: unknown,
  min: number,
  max: number
): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;

const isIntegerInRange = (
  value: unknown,
  min: number,
  max: number
): value is number =>
  isFiniteInRange(value, min, max) && Number.isInteger(value);

const isPositiveFinite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const clampFinite = (
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, value));
};

const clampInt = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, Math.round(value)));

/** Clamps format width and height to domain-specific geometric bounds. */
export const normalizeFormatDimensions = (
  width: number,
  height: number,
  domain: DomainType
): { width: number; height: number } => {
  const limits = getGridLimits(domain === "print");
  const fallback = FALLBACK_FORMAT_DIMENSIONS[domain];
  return {
    width: clampFinite(
      width,
      limits.minFormatDim,
      limits.maxFormatDim,
      fallback.width
    ),
    height: clampFinite(
      height,
      limits.minFormatDim,
      limits.maxFormatDim,
      fallback.height
    ),
  };
};

/** Converts format dimensions from `sourceUnit` into the target domain's native unit. */
export const convertFormatDimensionsForDomain = (
  width: number,
  height: number,
  sourceUnit: "px" | "mm",
  domain: DomainType
): { width: number; height: number } => {
  const isPrint = domain === "print";
  const expectedUnit = isPrint ? "mm" : "px";
  if (sourceUnit === expectedUnit) {
    return { width: r2(width), height: r2(height) };
  }
  const factor = isPrint ? MM_PER_PX_96 : 1 / MM_PER_PX_96;
  return {
    width: r2(width * factor),
    height: r2(height * factor),
  };
};

const parseDomainRecord = (item: unknown): ParsedDomainRecord | null => {
  if (!(isRecord(item) && isDomainType(item.domain))) {
    return null;
  }
  const isPrint = item.domain === "print";
  return {
    record: item,
    domain: item.domain,
    isPrint,
    limits: getGridLimits(isPrint),
  };
};

const hasValidStoredIdentity = (
  record: Record<string, unknown>,
  prefix: string
): record is Record<string, unknown> & { id: string; name: string } =>
  typeof record.id === "string" &&
  record.id.startsWith(prefix) &&
  typeof record.name === "string" &&
  record.name.trim().length > 0;

const hasValidImportedFormatFields = (
  record: Record<string, unknown>
): record is Record<string, unknown> & {
  height: number;
  name: string;
  unit: "px" | "mm";
  width: number;
} =>
  typeof record.name === "string" &&
  isPositiveFinite(record.width) &&
  isPositiveFinite(record.height) &&
  (record.unit === "px" || record.unit === "mm");

const hasValidImportedGridFields = (
  record: Record<string, unknown>
): record is Record<string, unknown> & {
  columns: number;
  name: string;
  rows: number;
} =>
  typeof record.name === "string" &&
  isPositiveFinite(record.columns) &&
  isPositiveFinite(record.rows);

const resolveImportedPresetId = (
  rawId: unknown,
  prefix: string,
  existingIds: ReadonlySet<string>
): string =>
  typeof rawId === "string" &&
  rawId.startsWith(prefix) &&
  !existingIds.has(rawId)
    ? rawId
    : createUniquePresetId(prefix, existingIds);

const resolveSpatialCadence = (
  rawCadence: unknown,
  isPrint: boolean
): SpatialCadence => {
  if (isPrint) {
    return "free";
  }
  return isSpatialCadence(rawCadence) ? rawCadence : "free";
};

const resolveEngineMode = (rawEngine: unknown): EngineMode =>
  isEngineMode(rawEngine) ? rawEngine : "strict";

/** Generates a collision-free preset ID with the given prefix. */
export const createUniquePresetId = (
  prefix: string,
  existingIds: ReadonlySet<string>
): string => {
  for (let i = 0; i < MAX_ID_GENERATION_ATTEMPTS; i += 1) {
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 12)
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const candidate = `${prefix}${rand}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `${prefix}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

const withDomainRecord = <TArgs extends unknown[], TResult>(
  item: unknown,
  handler: (parsed: ParsedDomainRecord, ...args: TArgs) => TResult | null,
  ...args: TArgs
): TResult | null => {
  const parsed = parseDomainRecord(item);
  return parsed ? handler(parsed, ...args) : null;
};

/** Constructs a normalized `CustomFormatPreset` object. */
export const buildCustomFormatPreset = (
  id: string,
  name: string,
  width: number,
  height: number,
  domain: DomainType
): CustomFormatPreset => ({
  id,
  name,
  width,
  height,
  unit: domain === "print" ? "mm" : "px",
  domain,
  category: CUSTOM_FORMAT_CATEGORY,
  isCustom: true,
});

/** Validates and normalizes a stored custom format record from `localStorage`. */
export const parseStoredCustomFormat = (
  item: unknown
): CustomFormatPreset | null =>
  withDomainRecord(item, ({ record, domain, isPrint, limits }) => {
    if (!hasValidStoredIdentity(record, CUSTOM_FORMAT_ID_PREFIX)) {
      return null;
    }

    const expectedUnit = isPrint ? "mm" : "px";
    if (
      !(
        isFiniteInRange(
          record.width,
          limits.minFormatDim,
          limits.maxFormatDim
        ) &&
        isFiniteInRange(
          record.height,
          limits.minFormatDim,
          limits.maxFormatDim
        ) &&
        record.unit === expectedUnit
      )
    ) {
      return null;
    }

    const name = sanitizeText(record.name);
    if (!name) {
      return null;
    }

    return buildCustomFormatPreset(
      record.id,
      name,
      record.width,
      record.height,
      domain
    );
  });

/** Validates and normalizes a stored custom grid record from `localStorage`. */
export const parseStoredCustomGrid = (item: unknown): CustomGridPreset | null =>
  withDomainRecord(item, ({ record, domain, isPrint, limits }) => {
    if (!hasValidStoredIdentity(record, CUSTOM_GRID_ID_PREFIX)) {
      return null;
    }

    const validCadence =
      record.spatialCadence === undefined ||
      isSpatialCadence(record.spatialCadence);
    const validEngine =
      record.engineMode === undefined || isEngineMode(record.engineMode);

    if (!(validCadence && validEngine)) {
      return null;
    }

    if (
      !(
        isIntegerInRange(record.columns, 1, limits.maxColumns) &&
        isIntegerInRange(record.rows, 1, limits.maxRows) &&
        isFiniteInRange(record.marginTop, 0, limits.maxMargin) &&
        isFiniteInRange(record.marginBottom, 0, limits.maxMargin) &&
        isFiniteInRange(record.marginLeft, 0, limits.maxMargin) &&
        isFiniteInRange(record.marginRight, 0, limits.maxMargin) &&
        isFiniteInRange(record.gutterX, 0, limits.maxGutter) &&
        isFiniteInRange(record.gutterY, 0, limits.maxGutter) &&
        isFiniteInRange(
          record.baselineStep,
          limits.minBaseline,
          limits.maxBaseline
        )
      )
    ) {
      return null;
    }

    const name = sanitizeText(record.name);
    if (!name) {
      return null;
    }

    return {
      id: record.id,
      name,
      domain,
      columns: record.columns,
      rows: record.rows,
      marginTop: record.marginTop,
      marginBottom: record.marginBottom,
      marginLeft: record.marginLeft,
      marginRight: record.marginRight,
      marginLinkV: Boolean(record.marginLinkV),
      marginLinkH: Boolean(record.marginLinkH),
      gutterX: record.gutterX,
      gutterY: record.gutterY,
      guttersLinked: Boolean(record.guttersLinked),
      baselineStep: record.baselineStep,
      engineMode: resolveEngineMode(record.engineMode),
      spatialCadence: resolveSpatialCadence(record.spatialCadence, isPrint),
    };
  });

/** Parses and clamps an imported format entry from JSON, assigning a unique ID if needed. */
export const parseImportedCustomFormat = (
  item: unknown,
  existingIds: ReadonlySet<string>
): CustomFormatPreset | null =>
  withDomainRecord(
    item,
    ({ record, domain }, ids: ReadonlySet<string>) => {
      if (!hasValidImportedFormatFields(record)) {
        return null;
      }

      const converted = convertFormatDimensionsForDomain(
        record.width,
        record.height,
        record.unit,
        domain
      );
      const { width: safeW, height: safeH } = normalizeFormatDimensions(
        converted.width,
        converted.height,
        domain
      );
      const id = resolveImportedPresetId(
        record.id,
        CUSTOM_FORMAT_ID_PREFIX,
        ids
      );
      const name =
        sanitizeText(record.name) || formatAutoFormatName(safeW, safeH);

      return buildCustomFormatPreset(id, name, safeW, safeH, domain);
    },
    existingIds
  );

/** Parses and clamps an imported grid entry from JSON, assigning a unique ID if needed. */
export const parseImportedCustomGrid = (
  item: unknown,
  existingIds: ReadonlySet<string>
): CustomGridPreset | null =>
  withDomainRecord(
    item,
    ({ record, domain, isPrint, limits }, ids: ReadonlySet<string>) => {
      if (!hasValidImportedGridFields(record)) {
        return null;
      }

      const defaults = GRID_IMPORT_DEFAULTS[domain];
      const id = resolveImportedPresetId(record.id, CUSTOM_GRID_ID_PREFIX, ids);
      const gridFields = {
        domain,
        columns: clampInt(record.columns, 1, limits.maxColumns),
        rows: clampInt(record.rows, 1, limits.maxRows),
        marginTop: clampFinite(
          record.marginTop,
          0,
          limits.maxMargin,
          defaults.margin
        ),
        marginRight: clampFinite(
          record.marginRight,
          0,
          limits.maxMargin,
          defaults.margin
        ),
        marginBottom: clampFinite(
          record.marginBottom,
          0,
          limits.maxMargin,
          defaults.margin
        ),
        marginLeft: clampFinite(
          record.marginLeft,
          0,
          limits.maxMargin,
          defaults.margin
        ),
        gutterX: clampFinite(
          record.gutterX,
          0,
          limits.maxGutter,
          defaults.gutter
        ),
        gutterY: clampFinite(
          record.gutterY,
          0,
          limits.maxGutter,
          defaults.gutter
        ),
        guttersLinked: Boolean(record.guttersLinked),
        marginLinkH: Boolean(record.marginLinkH),
        marginLinkV: Boolean(record.marginLinkV),
        baselineStep: clampFinite(
          record.baselineStep,
          limits.minBaseline,
          limits.maxBaseline,
          defaults.baseline
        ),
        engineMode: resolveEngineMode(record.engineMode),
        spatialCadence: resolveSpatialCadence(record.spatialCadence, isPrint),
      };

      return {
        id,
        name: sanitizeText(record.name) || formatAutoGridName(gridFields),
        ...gridFields,
      };
    },
    existingIds
  );
