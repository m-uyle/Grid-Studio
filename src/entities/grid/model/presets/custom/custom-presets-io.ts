/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type CustomFormatPreset,
  type CustomGridPreset,
  type CustomPresetsSnapshot,
  isRecord,
  parseImportedCustomFormat,
  parseImportedCustomGrid,
} from "./custom-presets-schema";

const PRESETS_EXPORT_VERSION = 1;
const PRESETS_JSON_INDENT = 2;

const MAX_IMPORT_JSON_CHARS = 2_000_000;

/** Maximum allowed byte size for an imported preset file (UTF-8 worst-case 4 bytes/char). */
export const MAX_IMPORT_FILE_BYTES = MAX_IMPORT_JSON_CHARS * 4;

export type PresetsImportErrorCode =
  | "EMPTY_OR_TOO_LARGE"
  | "INVALID_JSON"
  | "INVALID_STRUCTURE"
  | "UNSUPPORTED_VERSION";

/** Typed error thrown when parsing or validating a presets JSON bundle fails. */
export class PresetsImportError extends Error {
  readonly code: PresetsImportErrorCode;

  constructor(
    message: string,
    options: ErrorOptions & { code: PresetsImportErrorCode }
  ) {
    super(message, options);
    this.name = "PresetsImportError";
    this.code = options.code;
  }
}

interface CustomPresetsExportPayload {
  readonly exportedAt: string;
  readonly formats: readonly CustomFormatPreset[];
  readonly grids: readonly CustomGridPreset[];
  readonly version: typeof PRESETS_EXPORT_VERSION;
}

export interface ParsedPresetsImport {
  formatsToAdd: CustomFormatPreset[];
  gridsToAdd: CustomGridPreset[];
  skippedFormats: number;
  skippedGrids: number;
}

interface CollectedImportedItems<T> {
  items: T[];
  skipped: number;
}

/** Serializes all custom formats and grids into a versioned JSON export payload. */
export const serializeCustomPresetsJson = (
  snapshot: CustomPresetsSnapshot
): string => {
  const payload: CustomPresetsExportPayload = {
    version: PRESETS_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    formats: snapshot.formats,
    grids: snapshot.grids,
  };
  return JSON.stringify(payload, null, PRESETS_JSON_INDENT);
};

const collectImportedItems = <T extends { id: string }>(
  rawList: unknown,
  existingItems: readonly T[],
  parseItem: (item: unknown, existingIds: ReadonlySet<string>) => T | null
): CollectedImportedItems<T> => {
  if (!Array.isArray(rawList)) {
    return { items: [], skipped: 0 };
  }
  const existingIds = new Set(existingItems.map((item) => item.id));
  const items: T[] = [];
  let skipped = 0;
  for (const item of rawList) {
    const parsed = parseItem(item, existingIds);
    if (parsed === null) {
      skipped += 1;
      continue;
    }
    existingIds.add(parsed.id);
    items.push(parsed);
  }
  return { items, skipped };
};

const parsePresetsRecord = (raw: string): Record<string, unknown> => {
  if (
    typeof raw !== "string" ||
    raw.trim().length === 0 ||
    raw.length > MAX_IMPORT_JSON_CHARS
  ) {
    throw new PresetsImportError(
      "Presets file is empty or exceeds maximum allowed size",
      { code: "EMPTY_OR_TOO_LARGE" }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new PresetsImportError("Invalid presets JSON", {
      code: "INVALID_JSON",
      cause: error,
    });
  }

  if (!isRecord(parsed)) {
    throw new PresetsImportError("Invalid presets file", {
      code: "INVALID_STRUCTURE",
    });
  }

  // Allow `version === undefined` for backward compatibility with legacy unversioned exports.
  if (
    parsed.version !== undefined &&
    parsed.version !== PRESETS_EXPORT_VERSION
  ) {
    throw new PresetsImportError("Unsupported presets version", {
      code: "UNSUPPORTED_VERSION",
    });
  }

  const hasValidFormats =
    parsed.formats === undefined || Array.isArray(parsed.formats);
  const hasValidGrids =
    parsed.grids === undefined || Array.isArray(parsed.grids);

  if (!(hasValidFormats && hasValidGrids)) {
    throw new PresetsImportError("Invalid presets file", {
      code: "INVALID_STRUCTURE",
    });
  }

  if (!(Array.isArray(parsed.formats) || Array.isArray(parsed.grids))) {
    throw new PresetsImportError("Invalid presets file", {
      code: "INVALID_STRUCTURE",
    });
  }

  return parsed;
};

/** Parses and validates a JSON preset bundle against existing IDs without mutating store state. */
export const parseCustomPresetsImport = (
  raw: string,
  currentSnapshot: CustomPresetsSnapshot
): ParsedPresetsImport => {
  const parsed = parsePresetsRecord(raw);
  const formats = collectImportedItems(
    parsed.formats,
    currentSnapshot.formats,
    parseImportedCustomFormat
  );
  const grids = collectImportedItems(
    parsed.grids,
    currentSnapshot.grids,
    parseImportedCustomGrid
  );

  return {
    formatsToAdd: formats.items,
    gridsToAdd: grids.items,
    skippedFormats: formats.skipped,
    skippedGrids: grids.skipped,
  };
};
