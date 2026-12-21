/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type DeepReadonly, deepFreeze } from "@/shared/lib";
import type { FormatPreset, FormatUnit } from "./types";

type FormatInput = Omit<FormatPreset, "category" | "unit">;

type FormatCatalogGroups<C extends string> = Readonly<
  Record<C, readonly FormatInput[]>
>;

type FormatCatalogResult<
  U extends FormatUnit,
  C extends string,
  T extends FormatCatalogGroups<C>,
> = DeepReadonly<
  readonly {
    readonly [K in keyof T & C]: T[K][number] & {
      readonly category: K;
      readonly unit: U;
    };
  }[keyof T & C][]
>;

/**
 * Creates a unit-bound format catalog factory that flattens category groups,
 * injects `unit` and `category`, freezes the resulting list, and preserves
 * exact literal `id` types.
 */
export const createFormatCatalog =
  <const U extends FormatUnit, const C extends string>(unit: U) =>
  <const T extends FormatCatalogGroups<C>>(
    groups: T
  ): FormatCatalogResult<U, C, T> => {
    const result: FormatPreset[] = [];
    for (const [category, items] of Object.entries(groups) as [
      C,
      readonly FormatInput[],
    ][]) {
      for (const item of items) {
        result.push({ ...item, unit, category });
      }
    }
    return deepFreeze(result) as FormatCatalogResult<U, C, T>;
  };
