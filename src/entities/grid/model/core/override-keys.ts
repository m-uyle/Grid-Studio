/**
 * @license
 * SPDX-License-Identifier: MIT
 */

export const GRID_OVERRIDE_DATA_KEYS = [
  "activeArchetype",
  "engineMode",
  "spatialCadence",
  "columns",
  "rows",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "gutterX",
  "gutterY",
  "baselineStep",
] as const;

const GRID_OVERRIDE_LINK_KEYS = [
  "marginLinkH",
  "marginLinkV",
  "guttersLinked",
] as const;

export const GRID_OVERRIDE_KEYS = [
  ...GRID_OVERRIDE_DATA_KEYS,
  ...GRID_OVERRIDE_LINK_KEYS,
] as const;
