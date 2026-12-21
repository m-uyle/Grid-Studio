/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type FormatPreset, getPresetById } from "../model/presets/formats";

const TRAILING_DIMENSIONS_RE = /\s*\(\d+(?:\.\d+)?\s*[×x]\s*\d+(?:\.\d+)?\)$/u;

/** Extracts the display label of a format preset without a trailing parenthesized dimension suffix. */
export const getShortFormatName = (name: string): string =>
  name.replace(TRAILING_DIMENSIONS_RE, "");

/** Formats a preset label with its dimensions for selector lists. */
export const getFormatDisplayName = (preset: FormatPreset): string =>
  getPresetById(preset.id) === undefined
    ? preset.name
    : `${preset.name} (${preset.width} × ${preset.height})`;
