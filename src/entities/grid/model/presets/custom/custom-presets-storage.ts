/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type ReadStorageOptions,
  readJsonArrayFromStorage,
  writeJsonToStorage,
} from "@/shared/lib";
import {
  type CustomFormatPreset,
  type CustomGridPreset,
  parseStoredCustomFormat,
  parseStoredCustomGrid,
} from "./custom-presets-schema";

const FORMATS_STORAGE_KEY = "gridStudio_customFormats_v1";
const GRIDS_STORAGE_KEY = "gridStudio_customGrids_v1";

export interface PresetsStorageSyncChange {
  formats: boolean;
  grids: boolean;
}

const isLocalStorageEvent = (event: StorageEvent): boolean => {
  if (typeof window === "undefined") {
    return false;
  }
  if (event.storageArea === null) {
    return true;
  }
  try {
    return event.storageArea === window.localStorage;
  } catch {
    return false;
  }
};

/** Reads and validates stored custom format presets from Web Storage, returning `[]` on error or SSR. */
export const readStoredFormats = (
  options?: ReadStorageOptions
): CustomFormatPreset[] =>
  readJsonArrayFromStorage(
    FORMATS_STORAGE_KEY,
    parseStoredCustomFormat,
    options
  );

/** Serializes and writes custom format presets to Web Storage, returning `false` on quota or access errors. */
export const saveStoredFormats = (
  formats: readonly CustomFormatPreset[],
  storage?: Storage | null
): boolean => writeJsonToStorage(FORMATS_STORAGE_KEY, formats, storage);

/** Reads and validates stored custom grid presets from Web Storage, returning `[]` on error or SSR. */
export const readStoredGrids = (
  options?: ReadStorageOptions
): CustomGridPreset[] =>
  readJsonArrayFromStorage(GRIDS_STORAGE_KEY, parseStoredCustomGrid, options);

/** Serializes and writes custom grid presets to Web Storage, returning `false` on quota or access errors. */
export const saveStoredGrids = (
  grids: readonly CustomGridPreset[],
  storage?: Storage | null
): boolean => writeJsonToStorage(GRIDS_STORAGE_KEY, grids, storage);

/** Subscribes to cross-tab `localStorage` changes affecting custom format or grid presets. */
export const subscribePresetsStorageSync = (
  onSync: (changed: PresetsStorageSyncChange) => void
): (() => void) => {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleStorage = (event: StorageEvent): void => {
    if (!isLocalStorageEvent(event)) {
      return;
    }

    const formats = event.key === null || event.key === FORMATS_STORAGE_KEY;
    const grids = event.key === null || event.key === GRIDS_STORAGE_KEY;
    if (!(formats || grids)) {
      return;
    }

    onSync({ formats, grids });
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener("storage", handleStorage);
  };
};
