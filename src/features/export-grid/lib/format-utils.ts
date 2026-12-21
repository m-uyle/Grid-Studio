/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type GridScene, MM_PER_PX_96, r3 } from "@/entities/grid";
import { isPositiveFinite } from "@/shared/lib";
import { toCssSlug } from "./sanitize";

/** Formats a CSS `aspect-ratio` string when both dimensions are positive and finite. */
export const resolvePreviewAspectRatio = (
  width: number,
  height: number
): string | undefined =>
  isPositiveFinite(width) && isPositiveFinite(height)
    ? `${width} / ${height}`
    : undefined;

/** Millimeters per international inch (used for DPI reference conversions). */
export const MM_PER_INCH = 25.4;

/** Fallback positive dimension used when scene geometry is zero or non-finite. */
export const FALLBACK_DIMENSION = 1;

/** Returns `value` when positive and finite, otherwise `fallback`. */
export const sanitizePositiveFinite = (
  value: number | undefined,
  fallback: number
): number =>
  value !== undefined && isPositiveFinite(value) ? value : fallback;

/** Rounds a finite numeric dimension to 3 decimal places, clamping negatives and non-finite inputs to `0`. */
export const safeDim = (value: number): number => Math.max(0, r3(value));

/** Returns a positive integer track count (at least `1`). */
export const safeCount = (items: readonly unknown[]): number =>
  Math.max(1, items.length);

/** Converts a scene's format width to CSS pixels (`96dpi`) for unit-safe sorting. */
export const toPxWidth = (scene: GridScene): number => {
  const width = safeDim(scene.format.width);
  return scene.format.unit === "mm" ? width / MM_PER_PX_96 : width;
};

/** Returns a new array of scenes sorted by ascending physical width in CSS pixels. */
export const sortScenesByWidth = (scenes: readonly GridScene[]): GridScene[] =>
  scenes
    .map((scene) => ({ scene, widthPx: toPxWidth(scene) }))
    .sort((a, b) => a.widthPx - b.widthPx)
    .map((entry) => entry.scene);

/**
 * Shared guard for family exporters: handles empty and single-scene lists
 * consistently before delegating to the multi-frame serializer.
 */
export const serializeFamilyExport = <T>(
  scenes: readonly T[],
  renderSingle: (scene: T) => string,
  renderFamily: (scenes: readonly T[]) => string,
  emptyFallback: string
): string => {
  if (scenes.length === 0) {
    return emptyFallback;
  }
  if (scenes.length === 1) {
    return renderSingle(scenes[0]);
  }
  return renderFamily(scenes);
};

/**
 * Allocates a collision-free key within `usedKeys` using `normalize`,
 * incrementing a numeric suffix until an unused identifier is found.
 * Mutates `usedKeys` by registering the allocated key.
 */
export const allocateUniqueKey = (
  rawId: string,
  fallback: string,
  usedKeys: Set<string>,
  normalize: (raw: string, fallback: string) => string,
  defaultKey = "item"
): string => {
  const base = normalize(rawId, fallback) || defaultKey;
  let candidate = base;
  let suffix = 2;
  while (usedKeys.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  usedKeys.add(candidate);
  return candidate;
};

/**
 * Allocates a collision-free CSS `<custom-ident>` slug within `usedSlugs`,
 * incrementing a numeric suffix until an unused identifier is found.
 * Mutates `usedSlugs` by registering the allocated slug.
 */
export const allocateUniqueSlug = (
  rawId: string,
  fallback: string,
  usedSlugs: Set<string>
): string => allocateUniqueKey(rawId, fallback, usedSlugs, toCssSlug);
