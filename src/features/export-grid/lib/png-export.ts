/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  buildFamilyScenes,
  type GridScene,
  type GridState,
  MM_PER_PX_96,
} from "@/entities/grid";
import {
  isPositiveFinite,
  rasterizeSvgToBlob,
  yieldToMain,
} from "@/shared/lib";
import { generateSvgExport, getSingleSceneExportSize } from "./svg-export";
import {
  computeFamilyExportLayout,
  generateFamilySvgExport,
} from "./svg-family-export";

export const DEFAULT_EXPORT_SCALE = 2;
const BASE_SCREEN_DPI = 96;
export const MAX_EXPORT_DIMENSION = 4096;
export const MAX_EXPORT_PIXELS = 12_000_000;

export type PngClampReason = "dimension" | "pixels";

export const PNG_SCALE_PRESETS = [
  { scale: 1, dpi: 96, pxLabel: "1x (Std)", mmLabel: "96 DPI" },
  { scale: 2, dpi: 192, pxLabel: "2x (Retina)", mmLabel: "192 DPI" },
  { scale: 3, dpi: 300, pxLabel: "3x (Ultra)", mmLabel: "300 DPI" },
] as const;

const LOWER_MM_RESOLUTION_HINT = PNG_SCALE_PRESETS.slice(0, 2)
  .map((preset) => preset.mmLabel)
  .join(" or ");
const LOWER_PX_SCALE_HINT = PNG_SCALE_PRESETS.slice(0, 2)
  .map((preset) => `${preset.scale}x`)
  .join(" or ");

/** Domain validation error thrown when export dimensions or family scenes are invalid. */
class PngExportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PngExportValidationError";
  }
}

/** Resolves a user-facing error message for a failed PNG rasterization attempt. */
export const formatPngRenderErrorMessage = (
  err: unknown,
  unit: GridScene["format"]["unit"]
): string => {
  if (err instanceof PngExportValidationError) {
    return err.message;
  }
  return unit === "mm"
    ? `Raster render failed. Please select a lower resolution (${LOWER_MM_RESOLUTION_HINT}) or lower canvas dimensions.`
    : `Raster render failed. Please select a lower scale (${LOWER_PX_SCALE_HINT}) or lower canvas resolution.`;
};

const PRINT_DPI_BY_SCALE: Readonly<Record<number, number>> = Object.fromEntries(
  PNG_SCALE_PRESETS.map((preset) => [preset.scale, preset.dpi])
);

export interface PngExportOptions {
  familyScenes?: GridScene[];
  scale: number;
  scope?: "active" | "family";
  signal?: AbortSignal;
  transparentBackground?: boolean;
}

export interface PngExportResult {
  blob: Blob;
  clampReason: PngClampReason | null;
  height: number;
  wasClamped: boolean;
  width: number;
}

interface PngTargetMetrics {
  clampReason: PngClampReason | null;
  familyScenes: GridScene[] | null;
  height: number;
  wasClamped: boolean;
  width: number;
}

const resolvePixelScale = (
  scale: number,
  unit: GridScene["format"]["unit"]
): number => {
  const validScale = isPositiveFinite(scale) ? scale : DEFAULT_EXPORT_SCALE;
  if (unit !== "mm") {
    return validScale;
  }
  const dpi =
    PRINT_DPI_BY_SCALE[validScale] ?? Math.round(BASE_SCREEN_DPI * validScale);
  return dpi / BASE_SCREEN_DPI / MM_PER_PX_96;
};

const computePngMetrics = (
  sc: GridScene,
  state: GridState,
  scale: number,
  scope: "active" | "family",
  precomputedFamilyScenes?: GridScene[]
): PngTargetMetrics => {
  const familyScenes =
    scope === "family"
      ? (precomputedFamilyScenes ?? buildFamilyScenes(state))
      : null;
  if (familyScenes && familyScenes.length === 0) {
    throw new PngExportValidationError("No family scenes available for export");
  }

  const dims = familyScenes
    ? computeFamilyExportLayout(familyScenes, state.familyScaleMode)
    : getSingleSceneExportSize(sc, state);

  const { width: rawWidth, height: rawHeight, unit } = dims;
  if (!(isPositiveFinite(rawWidth) && isPositiveFinite(rawHeight))) {
    throw new PngExportValidationError("Invalid export dimensions");
  }

  let effectiveScale = resolvePixelScale(scale, unit);
  let clampReason: PngClampReason | null = null;

  if (
    rawWidth * effectiveScale > MAX_EXPORT_DIMENSION ||
    rawHeight * effectiveScale > MAX_EXPORT_DIMENSION
  ) {
    effectiveScale = Math.min(
      MAX_EXPORT_DIMENSION / rawWidth,
      MAX_EXPORT_DIMENSION / rawHeight
    );
    clampReason = "dimension";
  }

  if (
    rawWidth * effectiveScale * (rawHeight * effectiveScale) >
    MAX_EXPORT_PIXELS
  ) {
    effectiveScale = Math.sqrt(MAX_EXPORT_PIXELS / (rawWidth * rawHeight));
    clampReason = "pixels";
  }

  const wasClamped = clampReason !== null;
  // Floor after clamping so rounding never pushes dimensions over MAX_EXPORT_DIMENSION / MAX_EXPORT_PIXELS
  const roundFn = wasClamped ? Math.floor : Math.round;
  const width = Math.max(1, roundFn(rawWidth * effectiveScale));
  const height = Math.max(1, roundFn(rawHeight * effectiveScale));

  return { width, height, wasClamped, clampReason, familyScenes };
};

/** Renders the active grid or family layout as a rasterized PNG Blob. */
export const renderPngExport = async (
  sc: GridScene,
  state: GridState,
  options: PngExportOptions
): Promise<PngExportResult> => {
  const {
    signal,
    scale,
    scope = "active",
    transparentBackground,
    familyScenes: precomputedFamilyScenes,
  } = options;

  await yieldToMain(signal, "PNG render aborted");

  const { width, height, wasClamped, clampReason, familyScenes } =
    computePngMetrics(sc, state, scale, scope, precomputedFamilyScenes);
  const background = !transparentBackground;

  const svgMarkup = familyScenes
    ? generateFamilySvgExport(familyScenes, state, {
        background,
        outputWidth: width,
        outputHeight: height,
      })
    : generateSvgExport(sc, state, {
        background,
        outputWidth: width,
        outputHeight: height,
      });

  await yieldToMain(signal, "PNG render aborted");

  const blob = await rasterizeSvgToBlob(svgMarkup, width, height, {
    signal,
  });
  return { blob, width, height, wasClamped, clampReason };
};
