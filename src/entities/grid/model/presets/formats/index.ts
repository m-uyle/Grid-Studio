/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { deepFreeze } from "@/shared/lib";
import { PRINT_PRESETS } from "./print";
import type {
  BuiltInFormatPreset,
  PrintFormatPreset,
  WebFormatPreset,
} from "./types";
import { WEB_PRESETS } from "./web";

export {
  type BuiltInFormatPreset,
  CUSTOM_FORMAT_CATEGORY,
  type FormatCategory,
  type FormatPreset,
  type FormatUnit,
  type PrintFormatCategory,
  type PrintFormatPreset,
  type WebFormatCategory,
  type WebFormatPreset,
} from "./types";

/**
 * Registry of all built-in format presets (`web` in `px`, `print` in `mm`).
 */
export const PRESETS = deepFreeze({
  web: WEB_PRESETS,
  print: PRINT_PRESETS,
} as const satisfies {
  readonly web: readonly WebFormatPreset[];
  readonly print: readonly PrintFormatPreset[];
});

export type WebFormatId = (typeof PRESETS.web)[number]["id"];
export type PrintFormatId = (typeof PRESETS.print)[number]["id"];
export type FormatId = WebFormatId | PrintFormatId;

/** Canonical default format identifiers per domain. */
export const DEFAULT_FORMAT_ID = deepFreeze({
  web: "web-1440-810",
  print: "print-a4",
} as const satisfies {
  readonly web: WebFormatId;
  readonly print: PrintFormatId;
});

const buildPresetById = <
  W extends readonly WebFormatPreset[],
  P extends readonly PrintFormatPreset[],
>(
  web: W,
  print: P &
    (Extract<W[number]["id"], P[number]["id"]> extends never ? unknown : never)
): ReadonlyMap<string, BuiltInFormatPreset> => {
  const map = new Map<string, BuiltInFormatPreset>();
  for (const preset of web) {
    if (map.has(preset.id)) {
      throw new Error(`Duplicate web format preset id: ${preset.id}`);
    }
    map.set(preset.id, preset);
  }
  for (const preset of print) {
    if (map.has(preset.id)) {
      throw new Error(`Duplicate format preset id: ${preset.id}`);
    }
    map.set(preset.id, preset);
  }
  return map;
};

const PRESET_BY_ID: ReadonlyMap<string, BuiltInFormatPreset> = buildPresetById(
  PRESETS.web,
  PRESETS.print
);

/** Looks up a built-in format preset by its unique identifier in O(1) time. */
export const getPresetById = (id: string): BuiltInFormatPreset | undefined =>
  PRESET_BY_ID.get(id);
