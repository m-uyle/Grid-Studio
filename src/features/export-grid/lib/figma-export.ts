/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type GridScene, MM_PER_PT, r2 } from "@/entities/grid";
import { MM_PER_INCH, safeDim, serializeFamilyExport } from "./format-utils";
import { SVG_GUIDE_THEME } from "./svg-theme";

const SYMMETRY_EPSILON = 0.01;
const FIGMA_REFERENCE_DPI = Math.round(MM_PER_INCH / MM_PER_PT);
const FIGMA_SCHEMA_VERSION = 1;
const FIGMA_PAYLOAD_TARGET = "figma-plugin-layout-grid" as const;

const parseHexChannel = (hexPair: string): number => {
  const parsed = Number.parseInt(hexPair, 16);
  return Number.isFinite(parsed) ? r2(parsed / 255) : 0;
};

const hexToFigmaColor = (hex: string, a: number): FigmaColor => {
  const raw = hex.replace("#", "").trim();
  const clean =
    raw.length === 3
      ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`
      : raw;
  const r = parseHexChannel(clean.slice(0, 2));
  const g = parseHexChannel(clean.slice(2, 4));
  const b = parseHexChannel(clean.slice(4, 6));
  return { r, g, b, a };
};

const FIGMA_GRID_COLORS = {
  columns: hexToFigmaColor(SVG_GUIDE_THEME.colors.col, 0.12),
  rows: hexToFigmaColor(SVG_GUIDE_THEME.colors.row, 0.12),
  baseline: hexToFigmaColor(SVG_GUIDE_THEME.colors.base, 0.15),
} as const;

interface FigmaColor {
  readonly a: number;
  readonly b: number;
  readonly g: number;
  readonly r: number;
}

interface FigmaLayoutGrid {
  readonly alignment: "STRETCH" | "MIN";
  readonly color: FigmaColor;
  readonly count: number;
  readonly gutterSize: number;
  readonly offset: number;
  readonly pattern: "COLUMNS" | "ROWS";
  readonly sectionSize?: number;
  readonly visible: boolean;
}

interface FigmaMargins {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

interface FigmaFormatMeta {
  readonly figmaFramePx?: { readonly height: number; readonly width: number };
  readonly figmaReferenceDpi?: number;
  readonly height: number;
  readonly id: string;
  readonly name: string;
  readonly unit: "px" | "mm";
  readonly width: number;
}

interface FigmaExportPayload {
  readonly format: FigmaFormatMeta;
  readonly layoutGrids: readonly FigmaLayoutGrid[];
  readonly margins: FigmaMargins;
  readonly schemaVersion: number;
  readonly target: typeof FIGMA_PAYLOAD_TARGET;
}

interface FigmaFamilyExportPayload {
  readonly frames: readonly FigmaExportPayload[];
  readonly schemaVersion: number;
  readonly target: typeof FIGMA_PAYLOAD_TARGET;
}

const toFigmaPx = (value: number, unit: "px" | "mm"): number => {
  const safe = Number.isFinite(value) ? value : 0;
  return unit === "mm" ? r2(safe / MM_PER_PT) : r2(safe);
};

interface AxisGridInput {
  readonly cellSize: number;
  readonly color: FigmaColor;
  readonly count: number;
  readonly gutterSize: number;
  readonly isSymmetric: boolean;
  readonly offset: number;
  readonly pattern: "COLUMNS" | "ROWS";
  readonly unit: "px" | "mm";
  readonly visible: boolean;
}

/**
 * Symmetric margins map to Figma `STRETCH` (where `offset` acts as the uniform
 * margin), whereas asymmetric margins fall back to `MIN` with an explicit
 * `sectionSize` because Figma `LayoutGrid` cannot represent unequal end margins.
 */
const buildAxisLayoutGrid = ({
  pattern,
  count,
  gutterSize,
  cellSize,
  offset,
  isSymmetric,
  color,
  unit,
  visible,
}: AxisGridInput): FigmaLayoutGrid => ({
  pattern,
  alignment: isSymmetric ? "STRETCH" : "MIN",
  count: Math.max(1, Math.round(count)),
  gutterSize: toFigmaPx(gutterSize, unit),
  ...(isSymmetric ? {} : { sectionSize: toFigmaPx(cellSize, unit) }),
  offset: toFigmaPx(offset, unit),
  visible,
  color,
});

const buildLayoutGrids = (
  scene: GridScene,
  isSymmetricX: boolean,
  isSymmetricY: boolean
): FigmaLayoutGrid[] => {
  const { unit } = scene.format;
  const { visibleLayers } = scene.resolvedState;
  const grids: FigmaLayoutGrid[] = [];

  if (scene.columns.length > 0) {
    grids.push(
      buildAxisLayoutGrid({
        pattern: "COLUMNS",
        count: scene.columns.length,
        gutterSize: scene.gutterX,
        cellSize: scene.cellW,
        offset: scene.margins.left,
        isSymmetric: isSymmetricX,
        color: FIGMA_GRID_COLORS.columns,
        unit,
        visible: visibleLayers.columns ?? true,
      })
    );
  }

  if (scene.rows.length > 0) {
    grids.push(
      buildAxisLayoutGrid({
        pattern: "ROWS",
        count: scene.rows.length,
        gutterSize: scene.gutterY,
        cellSize: scene.cellH,
        offset: scene.margins.top,
        isSymmetric: isSymmetricY,
        color: FIGMA_GRID_COLORS.rows,
        unit,
        visible: visibleLayers.rows ?? true,
      })
    );
  }

  if (
    Number.isFinite(scene.baseline.totalLines) &&
    scene.baseline.totalLines > 0
  ) {
    grids.push(
      buildAxisLayoutGrid({
        pattern: "ROWS",
        count: scene.baseline.totalLines,
        gutterSize: 0,
        cellSize: scene.baseline.step,
        offset: scene.margins.top,
        isSymmetric: false,
        color: FIGMA_GRID_COLORS.baseline,
        unit,
        visible: visibleLayers.baselines ?? true,
      })
    );
  }

  return grids;
};

const buildFigmaPayload = (scene: GridScene): FigmaExportPayload => {
  const { unit, width, height, id, name } = scene.format;
  const isSymmetricX =
    Math.abs(scene.margins.left - scene.margins.right) < SYMMETRY_EPSILON;
  const isSymmetricY =
    Math.abs(scene.margins.top - scene.margins.bottom) < SYMMETRY_EPSILON;

  return {
    schemaVersion: FIGMA_SCHEMA_VERSION,
    target: FIGMA_PAYLOAD_TARGET,
    format: {
      id,
      name,
      width: safeDim(width),
      height: safeDim(height),
      unit,
      ...(unit === "mm"
        ? {
            figmaReferenceDpi: FIGMA_REFERENCE_DPI,
            figmaFramePx: {
              width: toFigmaPx(width, unit),
              height: toFigmaPx(height, unit),
            },
          }
        : {}),
    },
    margins: {
      top: toFigmaPx(scene.margins.top, unit),
      right: toFigmaPx(scene.margins.right, unit),
      bottom: toFigmaPx(scene.margins.bottom, unit),
      left: toFigmaPx(scene.margins.left, unit),
    },
    layoutGrids: buildLayoutGrids(scene, isSymmetricX, isSymmetricY),
  };
};

/**
 * Generates a JSON payload for a companion Figma plugin (`LayoutGrid[]` contract)
 * from a single `GridScene`. Print formats (`mm`) are converted to Figma
 * points/pixels at 72 DPI (`1 pt = 1 px`).
 */
export const generateFigmaExport = (scene: GridScene): string =>
  JSON.stringify(buildFigmaPayload(scene), null, 2);

/**
 * Generates a multi-frame Figma plugin JSON payload for a family of grid scenes.
 */
export const generateFamilyFigmaExport = (
  scenes: readonly GridScene[]
): string => {
  const emptyPayload: FigmaFamilyExportPayload = {
    schemaVersion: FIGMA_SCHEMA_VERSION,
    target: FIGMA_PAYLOAD_TARGET,
    frames: [],
  };

  return serializeFamilyExport(
    scenes,
    generateFigmaExport,
    (items) => {
      const payload: FigmaFamilyExportPayload = {
        schemaVersion: FIGMA_SCHEMA_VERSION,
        target: FIGMA_PAYLOAD_TARGET,
        frames: items.map(buildFigmaPayload),
      };
      return JSON.stringify(payload, null, 2);
    },
    JSON.stringify(emptyPayload, null, 2)
  );
};
