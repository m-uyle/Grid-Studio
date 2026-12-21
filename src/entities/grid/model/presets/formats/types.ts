/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const WEB_FORMAT_CATEGORIES = [
  "Desktop & Displays",
  "Tablets",
  "Mobile Devices",
  "Social & Media",
] as const;

const PRINT_FORMAT_CATEGORIES = [
  "ISO A-Series",
  "ISO B-Series",
  "North American",
  "Publishing & GOST",
  "Editorial & Identity",
] as const;

export const CUSTOM_FORMAT_CATEGORY = "Custom" as const;

export type WebFormatCategory = (typeof WEB_FORMAT_CATEGORIES)[number];

export type PrintFormatCategory = (typeof PRINT_FORMAT_CATEGORIES)[number];

export type FormatCategory =
  | WebFormatCategory
  | PrintFormatCategory
  | typeof CUSTOM_FORMAT_CATEGORY;

export type FormatUnit = "px" | "mm";

/**
 * Base canvas format descriptor shared by catalog presets and resolved runtime formats.
 * `category` remains optional and open-ended (`FormatCategory | (string & {})`) because
 * synthetic fallback formats omit it and imported presets may carry custom labels.
 */
export interface FormatPreset {
  readonly category?: FormatCategory | (string & {});
  readonly height: number;
  readonly id: string;
  readonly name: string;
  readonly unit: FormatUnit;
  readonly width: number;
}

export interface WebFormatPreset extends FormatPreset {
  readonly category: WebFormatCategory;
  readonly unit: "px";
}

export interface PrintFormatPreset extends FormatPreset {
  readonly category: PrintFormatCategory;
  readonly unit: "mm";
}

/** Discriminated union of all built-in catalog presets (`unit` narrows `category`). */
export type BuiltInFormatPreset = WebFormatPreset | PrintFormatPreset;
