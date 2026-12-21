/**
 * @license
 * SPDX-License-Identifier: MIT
 */

declare const CUSTOM_PRESETS_VERSION_BRAND: unique symbol;

/** Opaque version token identifying a specific revision of the custom presets store. */
export type CustomPresetsVersion = symbol & {
  readonly [CUSTOM_PRESETS_VERSION_BRAND]: true;
};

const createVersionToken = (): CustomPresetsVersion =>
  Symbol("custom-presets-version") as CustomPresetsVersion;

// Unique epoch token used by downstream geometry caches to invalidate on preset edits.
let presetsVersion: CustomPresetsVersion = createVersionToken();

/** Returns the current preset store version token for cache invalidation. */
export const getCustomPresetsVersion = (): CustomPresetsVersion =>
  presetsVersion;

/** Advances and returns the preset store version token so downstream caches invalidate. */
export const bumpCustomPresetsVersion = (): CustomPresetsVersion => {
  presetsVersion = createVersionToken();
  return presetsVersion;
};
