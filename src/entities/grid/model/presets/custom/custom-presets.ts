/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useSyncExternalStore } from "react";
import { sanitizeText } from "@/shared/lib";
import type { DomainType, FormatPreset, GridState } from "../../core/types";
import { PRESETS } from "../formats";
import {
  parseCustomPresetsImport,
  serializeCustomPresetsJson,
} from "./custom-presets-io";
import {
  formatAutoFormatName,
  formatAutoGridName,
} from "./custom-presets-naming";
import {
  buildCustomFormatPreset,
  CUSTOM_FORMAT_ID_PREFIX,
  CUSTOM_GRID_ID_PREFIX,
  type CustomFormatPreset,
  type CustomGridPreset,
  type CustomPresetsSnapshot,
  convertFormatDimensionsForDomain,
  createUniquePresetId,
  normalizeCustomGridFields,
  normalizeFormatDimensions,
  parseStoredCustomFormat,
  parseStoredCustomGrid,
  pickCustomGridFields,
} from "./custom-presets-schema";
import {
  readStoredFormats,
  readStoredGrids,
  saveStoredFormats,
  saveStoredGrids,
  subscribePresetsStorageSync,
} from "./custom-presets-storage";
import { bumpCustomPresetsVersion } from "./custom-presets-version";

export {
  MAX_IMPORT_FILE_BYTES,
  PresetsImportError,
  type PresetsImportErrorCode,
} from "./custom-presets-io";
export {
  formatAutoFormatName,
  formatAutoGridName,
} from "./custom-presets-naming";
export type {
  CustomFormatPreset,
  CustomGridPreset,
} from "./custom-presets-schema";

const SERVER_SNAPSHOT: CustomPresetsSnapshot = {
  formats: [],
  grids: [],
};

let snapshot: CustomPresetsSnapshot = {
  formats: readStoredFormats(),
  grids: readStoredGrids(),
};

const listeners = new Set<() => void>();
const storageErrorListeners = new Set<() => void>();

const domainFormatsCache = new Map<
  DomainType,
  { formatsRef: readonly CustomFormatPreset[]; result: readonly FormatPreset[] }
>();

const emitChange = (): void => {
  bumpCustomPresetsVersion();
  for (const fn of listeners) {
    fn();
  }
};

const notifyStorageError = (): void => {
  for (const fn of storageErrorListeners) {
    fn();
  }
};

/** Subscribes to `localStorage` persistence failures (e.g. quota exceeded). */
export const subscribeCustomPresetsStorageError = (
  listener: () => void
): (() => void) => {
  storageErrorListeners.add(listener);
  return () => {
    storageErrorListeners.delete(listener);
  };
};

const persistSnapshot = (next: {
  formats?: CustomFormatPreset[];
  grids?: CustomGridPreset[];
}): void => {
  const nextFormats = next.formats ?? snapshot.formats;
  const nextGrids = next.grids ?? snapshot.grids;
  let storageFailed = false;

  if (next.formats !== undefined && !saveStoredFormats(nextFormats)) {
    storageFailed = true;
  }

  if (next.grids !== undefined && !saveStoredGrids(nextGrids)) {
    storageFailed = true;
  }

  snapshot = {
    formats: nextFormats,
    grids: nextGrids,
  };

  if (storageFailed) {
    notifyStorageError();
  }

  emitChange();
};

const renamePresetById = <T extends { id: string; name: string }>(
  items: readonly T[],
  id: string,
  nextName: string
): T[] | null => {
  const trimmed = sanitizeText(nextName);
  if (!(trimmed && items.some((item) => item.id === id))) {
    return null;
  }
  return items.map((item) =>
    item.id === id ? { ...item, name: trimmed } : item
  );
};

const deletePresetById = <T extends { id: string }>(
  items: readonly T[],
  id: string
): T[] | null => {
  if (!items.some((item) => item.id === id)) {
    return null;
  }
  return items.filter((item) => item.id !== id);
};

const restorePresetInList = <T extends { id: string }>(
  items: readonly T[],
  preset: T
): T[] => [preset, ...items.filter((item) => item.id !== preset.id)];

const arePresetListsEqual = <T>(a: readonly T[], b: readonly T[]): boolean =>
  a.length === b.length && JSON.stringify(a) === JSON.stringify(b);

let unsubscribeStorageSync: (() => void) | null = null;

const subscribe = (listener: () => void): (() => void) => {
  if (listeners.size === 0) {
    unsubscribeStorageSync = subscribePresetsStorageSync((changed) => {
      const nextFormats = changed.formats
        ? readStoredFormats()
        : snapshot.formats;
      const nextGrids = changed.grids ? readStoredGrids() : snapshot.grids;
      const formatsChanged =
        changed.formats && !arePresetListsEqual(nextFormats, snapshot.formats);
      const gridsChanged =
        changed.grids && !arePresetListsEqual(nextGrids, snapshot.grids);

      if (!(formatsChanged || gridsChanged)) {
        return;
      }

      snapshot = {
        formats: formatsChanged ? nextFormats : snapshot.formats,
        grids: gridsChanged ? nextGrids : snapshot.grids,
      };
      emitChange();
    });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      unsubscribeStorageSync?.();
      unsubscribeStorageSync = null;
    }
  };
};

const getSnapshot = (): CustomPresetsSnapshot => snapshot;
const getServerSnapshot = (): CustomPresetsSnapshot => SERVER_SNAPSHOT;
const getFormatsSnapshot = (): readonly CustomFormatPreset[] =>
  snapshot.formats;
const getServerFormatsSnapshot = (): readonly CustomFormatPreset[] =>
  SERVER_SNAPSHOT.formats;
const getGridsSnapshot = (): readonly CustomGridPreset[] => snapshot.grids;
const getServerGridsSnapshot = (): readonly CustomGridPreset[] =>
  SERVER_SNAPSHOT.grids;

/** React hook subscribing to custom format and grid presets. */
export const useCustomPresets = (): CustomPresetsSnapshot =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

/** React hook subscribing only to custom format presets. */
export const useCustomFormats = (): readonly CustomFormatPreset[] =>
  useSyncExternalStore(subscribe, getFormatsSnapshot, getServerFormatsSnapshot);

/** React hook subscribing only to custom grid presets. */
export const useCustomGrids = (): readonly CustomGridPreset[] =>
  useSyncExternalStore(subscribe, getGridsSnapshot, getServerGridsSnapshot);

/** React hook subscribing to the resolved format preset pool for `domain`. */
export const useFormatsForDomain = (
  domain: DomainType
): readonly FormatPreset[] => {
  const getDomainFormatsSnapshot = useCallback(
    () => getFormatsForDomain(domain),
    [domain]
  );
  return useSyncExternalStore(
    subscribe,
    getDomainFormatsSnapshot,
    getDomainFormatsSnapshot
  );
};

/** Returns custom presets prepended to built-in presets for the given domain. */
export const getFormatsForDomain = (
  domain: DomainType
): readonly FormatPreset[] => {
  const cached = domainFormatsCache.get(domain);
  if (cached && cached.formatsRef === snapshot.formats) {
    return cached.result;
  }
  const custom = snapshot.formats.filter((f) => f.domain === domain);
  const builtIn = PRESETS[domain] ?? PRESETS.web;
  const result = Object.freeze([...custom, ...builtIn]);
  domainFormatsCache.set(domain, { formatsRef: snapshot.formats, result });
  return result;
};

/** Finds a custom grid preset by its unique ID. */
export const getCustomGridById = (id: string): CustomGridPreset | undefined =>
  snapshot.grids.find((g) => g.id === id);

/** Checks whether a custom grid preset with `id` exists in the given domain. */
export const hasCustomGridPreset = (id: string, domain: DomainType): boolean =>
  snapshot.grids.some((g) => g.id === id && g.domain === domain);

/** Creates, persists, and returns a new custom format preset (converting `unit` to the domain unit if needed). */
export const saveCustomFormat = (params: {
  width: number;
  height: number;
  unit: "px" | "mm";
  domain: DomainType;
  name?: string;
}): CustomFormatPreset => {
  const converted = convertFormatDimensionsForDomain(
    params.width,
    params.height,
    params.unit,
    params.domain
  );
  const { width: safeW, height: safeH } = normalizeFormatDimensions(
    converted.width,
    converted.height,
    params.domain
  );
  const existingIds = new Set(snapshot.formats.map((f) => f.id));
  const id = createUniquePresetId(CUSTOM_FORMAT_ID_PREFIX, existingIds);
  const name =
    sanitizeText(params.name ?? "") || formatAutoFormatName(safeW, safeH);
  const item = buildCustomFormatPreset(id, name, safeW, safeH, params.domain);
  persistSnapshot({ formats: [item, ...snapshot.formats] });
  return item;
};

/** Renames an existing custom format preset if the sanitized name is non-empty. */
export const renameCustomFormat = (id: string, nextName: string): void => {
  const nextFormats = renamePresetById(snapshot.formats, id, nextName);
  if (nextFormats) {
    persistSnapshot({ formats: nextFormats });
  }
};

/** Deletes a custom format preset by ID if it exists. */
export const deleteCustomFormat = (id: string): void => {
  const nextFormats = deletePresetById(snapshot.formats, id);
  if (nextFormats) {
    persistSnapshot({ formats: nextFormats });
  }
};

/** Creates, persists, and returns a new custom grid preset from the current `GridState`. */
export const saveCustomGrid = (
  state: GridState,
  name?: string
): CustomGridPreset => {
  const existingIds = new Set(snapshot.grids.map((g) => g.id));
  const id = createUniquePresetId(CUSTOM_GRID_ID_PREFIX, existingIds);
  const normalizedFields = normalizeCustomGridFields(state);
  const item: CustomGridPreset = {
    id,
    name: sanitizeText(name ?? "") || formatAutoGridName(normalizedFields),
    ...normalizedFields,
  };
  persistSnapshot({ grids: [item, ...snapshot.grids] });
  return item;
};

/** Renames an existing custom grid preset if the sanitized name is non-empty. */
export const renameCustomGrid = (id: string, nextName: string): void => {
  const nextGrids = renamePresetById(snapshot.grids, id, nextName);
  if (nextGrids) {
    persistSnapshot({ grids: nextGrids });
  }
};

/** Deletes a custom grid preset by ID if it exists. */
export const deleteCustomGrid = (id: string): void => {
  const nextGrids = deletePresetById(snapshot.grids, id);
  if (nextGrids) {
    persistSnapshot({ grids: nextGrids });
  }
};

/** Builds a partial `GridState` patch to apply a custom grid preset. */
export const buildCustomGridPatch = (
  preset: CustomGridPreset
): Partial<GridState> => {
  const { domain: _domain, ...gridFields } = pickCustomGridFields(preset);
  return {
    activeArchetype: preset.id,
    ...gridFields,
  };
};

/** Restores a previously deleted custom format preset to the front of the list. */
export const restoreCustomFormat = (preset: CustomFormatPreset): void => {
  const normalized = parseStoredCustomFormat(preset);
  if (!normalized) {
    return;
  }
  persistSnapshot({
    formats: restorePresetInList(snapshot.formats, normalized),
  });
};

/** Restores a previously deleted custom grid preset to the front of the list. */
export const restoreCustomGrid = (preset: CustomGridPreset): void => {
  const normalized = parseStoredCustomGrid(preset);
  if (!normalized) {
    return;
  }
  persistSnapshot({ grids: restorePresetInList(snapshot.grids, normalized) });
};

/** Exports custom format and grid presets (defaults to current store snapshot) as a formatted JSON string. */
export const exportCustomPresetsJson = (
  targetSnapshot: CustomPresetsSnapshot = snapshot
): string => serializeCustomPresetsJson(targetSnapshot);

/** Imports custom format and grid presets from JSON and returns added and skipped counts. */
export const importCustomPresetsJson = (
  raw: string
): {
  formatsAdded: number;
  gridsAdded: number;
  skippedFormats: number;
  skippedGrids: number;
} => {
  const { formatsToAdd, gridsToAdd, skippedFormats, skippedGrids } =
    parseCustomPresetsImport(raw, snapshot);

  if (formatsToAdd.length > 0 || gridsToAdd.length > 0) {
    persistSnapshot({
      formats:
        formatsToAdd.length > 0
          ? [...formatsToAdd, ...snapshot.formats]
          : undefined,
      grids:
        gridsToAdd.length > 0 ? [...gridsToAdd, ...snapshot.grids] : undefined,
    });
  }

  return {
    formatsAdded: formatsToAdd.length,
    gridsAdded: gridsToAdd.length,
    skippedFormats,
    skippedGrids,
  };
};
