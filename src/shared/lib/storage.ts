/**
 * @license
 * SPDX-License-Identifier: MIT
 */

export interface ReadStorageOptions {
  fallbackKeys?: readonly string[];
  storage?: Storage | null;
}

const getBrowserLocalStorage = (): Storage | null => {
  try {
    return typeof globalThis !== "undefined" && "localStorage" in globalThis
      ? (globalThis.localStorage ?? null)
      : null;
  } catch {
    return null;
  }
};

const resolveStorage = (storage?: Storage | null): Storage | null =>
  storage === undefined ? getBrowserLocalStorage() : storage;

const serializeJson = (value: unknown): string | null => {
  try {
    const serialized = JSON.stringify(value);
    return typeof serialized === "string" ? serialized : null;
  } catch {
    return null;
  }
};

const readRawItem = (store: Storage, key: string): string | null => {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
};

const parseJsonValue = <T>(
  raw: string,
  parse: (raw: unknown) => T | null
): T | null => {
  if (raw === "") {
    return null;
  }
  try {
    return parse(JSON.parse(raw));
  } catch {
    return null;
  }
};

const migrateFallbackKey = (
  store: Storage,
  targetKey: string,
  legacyKey: string,
  value: unknown
): void => {
  const serialized = serializeJson(value);
  if (serialized === null) {
    return;
  }
  try {
    store.setItem(targetKey, serialized);
    store.removeItem(legacyKey);
  } catch {
    // Ignore quota or storage restrictions during best-effort migration
  }
};

/** Serializes and writes a JSON value to storage, returning `false` on quota, serialization, or access errors. */
export const writeJsonToStorage = (
  key: string,
  value: unknown,
  storage?: Storage | null
): boolean => {
  const store = resolveStorage(storage);
  if (!store) {
    return false;
  }
  const serialized = serializeJson(value);
  if (serialized === null) {
    return false;
  }
  try {
    store.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
};

/**
 * Reads, parses, and validates a JSON value from storage.
 * Migrates from the first valid `fallbackKeys` entry only when the primary `key` is absent.
 */
export const readJsonFromStorage = <T>(
  key: string,
  parse: (raw: unknown) => T | null,
  options?: ReadStorageOptions
): T | null => {
  const store = resolveStorage(options?.storage);
  if (!store) {
    return null;
  }

  const primaryRaw = readRawItem(store, key);
  if (primaryRaw !== null) {
    return parseJsonValue(primaryRaw, parse);
  }

  for (const fallbackKey of options?.fallbackKeys ?? []) {
    const fallbackRaw = readRawItem(store, fallbackKey);
    if (fallbackRaw === null) {
      continue;
    }
    const migrated = parseJsonValue(fallbackRaw, parse);
    if (migrated !== null) {
      migrateFallbackKey(store, key, fallbackKey, migrated);
      return migrated;
    }
  }

  return null;
};

/** Reads and parses a validated array from storage, returning `[]` on error or unavailability. */
export const readJsonArrayFromStorage = <T>(
  key: string,
  parseItem: (item: unknown) => T | null,
  options?: ReadStorageOptions
): T[] => {
  const result = readJsonFromStorage(
    key,
    (raw): T[] | null => {
      if (!Array.isArray(raw)) {
        return null;
      }
      const items: T[] = [];
      for (const entry of raw) {
        const normalized = parseItem(entry);
        if (normalized !== null) {
          items.push(normalized);
        }
      }
      return items;
    },
    options
  );
  return result ?? [];
};
