/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type DeepReadonly, deepFreeze } from "@/shared/lib";
import { DEFAULT_FORMAT_ID } from "../presets/formats";
import { DEFAULT_BASELINE_STEP } from "./constants";
import type { GridState } from "./types";

/**
 * Shared baseline geometry for both {@link DEFAULT_GRID_STATE} and the
 * `"swiss-universal"` web archetype, keeping a single source of truth.
 */
export const DEFAULT_WEB_ARCHETYPE_BASE = deepFreeze({
  formatId: DEFAULT_FORMAT_ID.web,
  columns: 12,
  rows: 6,
  marginTop: 48,
  marginRight: 48,
  marginBottom: 48,
  marginLeft: 48,
  gutterX: 24,
  gutterY: 24,
  baselineStep: 8,
  spatialCadence: "8pt",
} as const);

/**
 * Canonical, deeply frozen initial state for the grid store (aligned with the
 * `"swiss-universal"` web archetype). Use {@link createDefaultGridState} when a
 * mutable copy is needed.
 */
export const DEFAULT_GRID_STATE: DeepReadonly<GridState> =
  deepFreeze<GridState>({
    domain: "web",
    activeArchetype: "swiss-universal",
    engineMode: "strict",
    viewMode: "single",
    familyScaleMode: "balanced",
    ...DEFAULT_WEB_ARCHETYPE_BASE,
    marginLinkV: true,
    marginLinkH: true,
    guttersLinked: true,
    lockedFields: {},
    visibleLayers: {
      modules: true,
      columns: true,
      rows: true,
      baselines: true,
    },
    familyFormatIds: [DEFAULT_FORMAT_ID.web],
    formatOverrides: {},
    referenceImages: {},
    printSpread: false,
    syncAllFormats: false,
  });

/** Default geometry fallbacks when importing partial print grid presets (mm). */
export const DEFAULT_PRINT_IMPORT_GEOMETRY = deepFreeze({
  margin: 20,
  gutter: 5,
  baselineStep: DEFAULT_BASELINE_STEP.print,
} as const);

/** Returns a fresh, mutable clone of {@link DEFAULT_GRID_STATE}. */
export const createDefaultGridState = (): GridState =>
  structuredClone(DEFAULT_GRID_STATE) as GridState;
