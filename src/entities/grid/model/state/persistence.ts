/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { readJsonFromStorage, writeJsonToStorage } from "@/shared/lib";
import type { GridState } from "../core/types";
import { sanitizeGridState } from "./validator";

const STORAGE_KEY = "gridStudio_autosave_v1";
const LEGACY_STORAGE_KEY = "grid_studio_autosave";
const DEFAULT_PERSIST_DEBOUNCE_MS = 180;

const parseGridStateRecord = (raw: unknown): Partial<GridState> | null => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  return raw as Partial<GridState>;
};

/** Serializes and writes `GridState` to local storage, omitting transient reference images. */
const saveGridStateToLocal = (
  state: GridState,
  storage?: Storage | null
): boolean => {
  // Exclude transient session data (image URLs/blobs) to avoid exhausting localStorage quota.
  const { referenceImages: _, ...cleanState } = state;
  return writeJsonToStorage(STORAGE_KEY, cleanState, storage);
};

/** Reads raw `GridState` from local storage, migrating the legacy autosave key when present. */
const readGridStateFromLocal = (
  storage?: Storage | null
): Partial<GridState> | null =>
  readJsonFromStorage(STORAGE_KEY, parseGridStateRecord, {
    fallbackKeys: [LEGACY_STORAGE_KEY],
    storage,
  });

/** Loads persisted `GridState` and normalizes it against current domain defaults and limits. */
export const loadInitialGridState = (storage?: Storage | null): GridState =>
  sanitizeGridState(readGridStateFromLocal(storage));

export interface GridStatePersisterOptions {
  debounceMs?: number;
  onSaveError?: () => void;
  storage?: Storage | null;
}

export interface GridStatePersister {
  dispose: () => void;
  flush: () => void;
  schedule: (state: GridState) => void;
}

/** Creates a debounced `GridState` persister that flushes pending writes on page hide. */
export const createGridStatePersister = (
  options?: GridStatePersisterOptions
): GridStatePersister => {
  const rawDebounce = options?.debounceMs ?? DEFAULT_PERSIST_DEBOUNCE_MS;
  const debounceMs = Number.isFinite(rawDebounce)
    ? Math.max(0, rawDebounce)
    : DEFAULT_PERSIST_DEBOUNCE_MS;
  const storage = options?.storage;
  const onSaveError = options?.onSaveError;

  let pendingState: GridState | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let hasReportedError = false;
  const controller = new AbortController();

  const clearPendingTimer = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const flush = (): void => {
    clearPendingTimer();
    if (pendingState === null) {
      return;
    }
    const stateToSave = pendingState;
    pendingState = null;

    const saved = saveGridStateToLocal(stateToSave, storage);
    if (saved) {
      hasReportedError = false;
      return;
    }
    if (!hasReportedError) {
      hasReportedError = true;
      onSaveError?.();
    }
  };

  const schedule = (state: GridState): void => {
    pendingState = state;
    clearPendingTimer();
    timer = setTimeout(flush, debounceMs);
  };

  const dispose = (): void => {
    clearPendingTimer();
    pendingState = null;
    controller.abort();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", flush, { signal: controller.signal });
  }
  if (typeof document !== "undefined") {
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState === "hidden") {
          flush();
        }
      },
      { signal: controller.signal }
    );
  }

  return { dispose, flush, schedule };
};
