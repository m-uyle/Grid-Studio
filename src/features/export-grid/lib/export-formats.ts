/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridScene, GridState } from "@/entities/grid";
import type { TabOption } from "@/shared/ui";
import { generateCssExport, generateFamilyCssExport } from "./css-export";
import { generateFamilyFigmaExport, generateFigmaExport } from "./figma-export";
import { generateSvgExport, getSingleSceneExportSize } from "./svg-export";
import { generateFamilySvgExport } from "./svg-family-export";
import {
  generateFamilyTailwindExport,
  generateTailwindExport,
} from "./tailwind-export";
import {
  generateFamilyTokensExport,
  generateTokensExport,
} from "./tokens-export";

export type ExportTabId =
  | "figma"
  | "css"
  | "tailwind"
  | "tokens"
  | "svg"
  | "png"
  | "presets";

export type ExportScope = "active" | "family";

export type ExportBackdrop = "white" | "transparent";

interface ExportFormatConfig {
  copySuccessMessage?: string;
  ext: string;
  generateActive?: (
    sc: GridScene,
    state: GridState,
    includeSvgBg: boolean
  ) => string;
  generateFamily?: (
    scenes: GridScene[],
    state: GridState,
    includeSvgBg: boolean
  ) => string;
  label: string;
  mime: string;
  supportsFamily: boolean;
}

/** Metadata, MIME types, extensions, and generators for every export tab. */
export const EXPORT_FORMAT_META: Readonly<
  Record<ExportTabId, ExportFormatConfig>
> = {
  figma: {
    label: "Figma Layout Grid",
    ext: "json",
    mime: "application/json;charset=utf-8",
    supportsFamily: true,
    generateActive: (sc) => generateFigmaExport(sc),
    generateFamily: (scenes) => generateFamilyFigmaExport(scenes),
  },
  css: {
    label: "CSS Grid Variables",
    ext: "css",
    mime: "text/css;charset=utf-8",
    supportsFamily: true,
    generateActive: (sc) => generateCssExport(sc),
    generateFamily: (scenes) => generateFamilyCssExport(scenes),
  },
  tailwind: {
    label: "Tailwind CSS",
    ext: "html",
    mime: "text/html;charset=utf-8",
    supportsFamily: true,
    generateActive: (sc) => generateTailwindExport(sc),
    generateFamily: (scenes) => generateFamilyTailwindExport(scenes),
  },
  tokens: {
    label: "W3C DTCG Tokens",
    ext: "json",
    mime: "application/json;charset=utf-8",
    supportsFamily: true,
    generateActive: (sc) => generateTokensExport(sc),
    generateFamily: (scenes) => generateFamilyTokensExport(scenes),
  },
  svg: {
    label: "Vector SVG",
    ext: "svg",
    mime: "image/svg+xml;charset=utf-8",
    copySuccessMessage: "SVG markup copied to clipboard",
    supportsFamily: true,
    generateActive: (sc, state, includeSvgBg) =>
      generateSvgExport(sc, state, { background: includeSvgBg }),
    generateFamily: (scenes, state, includeSvgBg) =>
      generateFamilySvgExport(scenes, state, { background: includeSvgBg }),
  },
  png: {
    label: "Raster PNG",
    ext: "png",
    mime: "image/png",
    supportsFamily: true,
  },
  presets: {
    label: "Presets JSON",
    ext: "json",
    mime: "application/json;charset=utf-8",
    supportsFamily: false,
  },
};

export const EXPORT_TAB_OPTIONS: readonly TabOption<ExportTabId>[] = (
  Object.keys(EXPORT_FORMAT_META) as ExportTabId[]
).map((id) => ({
  value: id,
  label: EXPORT_FORMAT_META[id].label,
}));

/** Builds a descriptive download filename for the active tab and scope. */
export const buildExportFilename = (
  tab: ExportTabId,
  scope: ExportScope,
  sc: GridScene,
  state: GridState
): string => {
  const { ext } = EXPORT_FORMAT_META[tab];
  if (tab === "presets") {
    return "grid-studio-presets.json";
  }
  if (scope === "family") {
    return `grid-studio-family.${ext}`;
  }
  const isVisual = ext === "svg" || ext === "png";
  const { width, height, unit, isSpread } = getSingleSceneExportSize(
    sc,
    state,
    !isVisual
  );
  const spreadSuffix = isSpread ? "-spread" : "";
  return `grid-studio-${sc.format.id}-${width}x${height}${unit}${spreadSuffix}.${ext}`;
};

/** Generates text/code export output for non-raster, non-presets tabs. */
export const generateExportCode = (
  tab: ExportTabId,
  scope: ExportScope,
  sc: GridScene,
  state: GridState,
  familyScenes: GridScene[],
  includeSvgBg: boolean
): string => {
  const meta = EXPORT_FORMAT_META[tab];
  if (scope === "family" && meta.generateFamily) {
    return meta.generateFamily(familyScenes, state, includeSvgBg);
  }
  if (meta.generateActive) {
    return meta.generateActive(sc, state, includeSvgBg);
  }
  return "";
};

export interface ExportSummaryParams {
  activeTab: ExportTabId;
  effectiveScope: ExportScope;
  familyScenesCount: number;
  formatsCount: number;
  gridsCount: number;
  height: number;
  shortFormatName: string;
  unit: string;
  width: number;
}

/** Formats the concise summary label displayed in the export code panel header. */
export const resolveExportSummaryLabel = ({
  activeTab,
  effectiveScope,
  formatsCount,
  gridsCount,
  familyScenesCount,
  shortFormatName,
  width,
  height,
  unit,
}: ExportSummaryParams): string => {
  if (activeTab === "presets") {
    return `Custom Library — ${formatsCount} formats, ${gridsCount} grids`;
  }
  if (effectiveScope === "family") {
    return `Full System — ${familyScenesCount} formats`;
  }
  return `${shortFormatName} — ${width} × ${height} ${unit}`;
};
