/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { UploadedReferenceImage } from "@/shared/lib";
import type { FormatPreset } from "../presets/formats";
import type { GRID_OVERRIDE_KEYS } from "./override-keys";

export type { FormatPreset } from "../presets/formats";
/** Runtime-resolved canvas format; `category` may be absent for synthetic fallback formats. */
export type ResolvedFormat = Omit<FormatPreset, "category"> & {
  readonly category?: FormatPreset["category"];
};

export type DomainType = "web" | "print";
export type EngineMode = "harmonic" | "strict";
export type ViewMode = "single" | "family";
export type FamilyScaleMode = "balanced" | "real";
export type SpatialCadence = "free" | "8pt" | "4pt";

export type LockFieldKey =
  | "margin"
  | "marginTop"
  | "marginRight"
  | "marginBottom"
  | "marginLeft"
  | "gutter"
  | "gutterX"
  | "gutterY"
  | "columns"
  | "rows"
  | "baseline";

export type LayerKey = "modules" | "columns" | "rows" | "baselines";

export type DiagnosticSeverity = "degraded" | "impossible" | "info";

export type DiagnosticCode =
  | "MODULE_FLOOR_CLAMP"
  | "LATTICE_SEARCH_EXHAUSTED"
  | "LOCKED_MARGIN_REMAINDER";

export type GridDiagnosticReason =
  | {
      code: "MODULE_FLOOR_CLAMP";
      params: {
        hitHeight: boolean;
        hitWidth: boolean;
        minCell: number;
        unit: string;
      };
      severity: DiagnosticSeverity;
    }
  | {
      code: "LATTICE_SEARCH_EXHAUSTED";
      severity: DiagnosticSeverity;
    }
  | {
      code: "LOCKED_MARGIN_REMAINDER";
      params: {
        horizontal: boolean;
        vertical: boolean;
      };
      severity: DiagnosticSeverity;
    };

export type FormatOverrideGridKeys = (typeof GRID_OVERRIDE_KEYS)[number];

type GridOverride = Partial<Pick<GridState, FormatOverrideGridKeys>>;

export interface FormatOverride extends GridOverride {
  /** Whether format width and height are swapped relative to the base preset. */
  flipped?: boolean;
  height?: number;
  width?: number;
}

export interface ReferenceImage
  extends Omit<UploadedReferenceImage, "height" | "width"> {
  /** Opacity of the grid overlay rendered on top of the reference image (`0..1`). */
  gridOpacity?: number;
  height?: number;
  opacity: number;
  targetFormatId?: string;
  visible: boolean;
  width?: number;
}

export interface GridState {
  activeArchetype: string;
  baselineStep: number;
  columns: number;
  domain: DomainType;
  engineMode: EngineMode;
  familyFormatIds: string[];
  familyScaleMode: FamilyScaleMode;
  formatId: string;
  formatOverrides: Record<string, FormatOverride>;
  guttersLinked: boolean;
  gutterX: number;
  gutterY: number;
  lockedFields: Partial<Record<LockFieldKey, boolean>>;
  marginBottom: number;
  marginLeft: number;
  marginLinkH: boolean;
  marginLinkV: boolean;
  marginRight: number;
  marginTop: number;
  printSpread?: boolean;
  referenceImages: Record<string, ReferenceImage>;
  rows: number;
  spatialCadence: SpatialCadence;
  /** When true, grid edits propagate across all active family formats. */
  syncAllFormats?: boolean;
  viewMode: ViewMode;
  visibleLayers: Partial<Record<LayerKey, boolean>>;
}

export interface GridRect {
  height: number;
  width: number;
  x: number;
  y: number;
}

export type GridColumn = GridRect;
export type GridRow = GridRect;

export interface MathMetrics {
  rawColumnWidth: number;
  /** Sub-pixel or lattice quantization remainder absorbed into outer margins (in format units). */
  remainder: number;
}

export interface GridScene {
  baseline: {
    gutterLines: number | null;
    linesPerModule: number | null;
    step: number;
    totalLines: number;
  };
  cellH: number;
  cellW: number;
  columns: GridColumn[];
  diagnostics: {
    reasons: GridDiagnosticReason[];
  };
  engineMode: EngineMode;
  format: ResolvedFormat;
  gutterX: number;
  gutterY: number;
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    innerBox: { x: number; y: number; width: number; height: number };
  };
  mathMetrics: MathMetrics;
  /** Module width-to-height aspect ratio (`cellW / cellH`), rounded to 2 decimal places. */
  modAspect: number;
  resolvedState: GridState;
  rows: GridRow[];
}
