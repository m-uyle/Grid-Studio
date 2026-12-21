/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type GridScene, type GridState, r3 } from "@/entities/grid";
import { isPositiveFinite } from "@/shared/lib";
import { FALLBACK_DIMENSION, sanitizePositiveFinite } from "./format-utils";
import { escapeXml, slugifyXmlId } from "./sanitize";
import {
  buildGuideLayers,
  renderSpreadGuides,
  resolveGridOpacity,
  type SvgRenderContext,
} from "./svg-layers";
import { mergeGuideTheme, type SvgGuideThemeOverrides } from "./svg-theme";

const PRINT_STROKE_UNIT_FACTOR = 0.35;

/** Options for single-scene SVG export. */
export interface SvgExportOptions {
  background?: boolean;
  embed?: boolean;
  idPrefix?: string;
  outputHeight?: number | string;
  outputWidth?: number | string;
  strokeScale?: number;
  theme?: SvgGuideThemeOverrides;
}

interface SvgDocumentOptions {
  body: readonly string[];
  desc: string;
  outputHeight?: number | string;
  outputWidth?: number | string;
  title: string;
  titleId: string;
  unit: string;
  viewBoxHeight: number;
  viewBoxWidth: number;
}

const resolveOutputDimension = (
  explicit: number | string | undefined,
  fallbackValue: number,
  unit: string
): string => {
  if (typeof explicit === "number") {
    return String(
      r3(sanitizePositiveFinite(explicit, Math.max(1, fallbackValue)))
    );
  }
  if (typeof explicit === "string") {
    const trimmed = explicit.trim();
    if (trimmed.length > 0) {
      return escapeXml(trimmed);
    }
  }
  return `${r3(fallbackValue)}${unit}`;
};

/** Appends a full-canvas background rectangle to an SVG body array. */
export const appendBackgroundRect = (
  body: string[],
  width: number,
  height: number,
  fill: string
): void => {
  body.push(
    `  <rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(fill)}" />`
  );
};

/** Wraps rendered SVG body elements in a standalone `<svg>` document with accessible `<title>` and `<desc>`. */
export const wrapSvgDocument = ({
  viewBoxWidth,
  viewBoxHeight,
  outputWidth,
  outputHeight,
  unit,
  titleId,
  title,
  desc,
  body,
}: SvgDocumentOptions): string => {
  const widthAttr = resolveOutputDimension(outputWidth, viewBoxWidth, unit);
  const heightAttr = resolveOutputDimension(outputHeight, viewBoxHeight, unit);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${titleId}" shape-rendering="geometricPrecision" viewBox="0 0 ${r3(viewBoxWidth)} ${r3(viewBoxHeight)}" width="${widthAttr}" height="${heightAttr}">`,
    `  <title id="${titleId}">${title}</title>`,
    `  <desc>${desc}</desc>`,
    ...body,
    "</svg>",
  ].join("\n");
};

/** Computes single-scene export dimensions, accounting for print facing spreads. */
export const getSingleSceneExportSize = (
  sc: GridScene,
  state: GridState,
  embed = false
): {
  width: number;
  height: number;
  unit: GridScene["format"]["unit"];
  isSpread: boolean;
} => {
  const safeWidth = r3(
    sanitizePositiveFinite(sc.format.width, FALLBACK_DIMENSION)
  );
  const safeHeight = r3(
    sanitizePositiveFinite(sc.format.height, FALLBACK_DIMENSION)
  );
  const { unit } = sc.format;
  const isSpread =
    !embed && state.domain === "print" && Boolean(state.printSpread);
  return {
    width: isSpread ? r3(safeWidth * 2) : safeWidth,
    height: safeHeight,
    unit,
    isSpread,
  };
};

/** Serializes a single `GridScene` into standalone or embeddable SVG markup. */
export const generateSvgExport = (
  sc: GridScene,
  state: GridState,
  options: SvgExportOptions = {}
): string => {
  const theme = mergeGuideTheme(options.theme);
  const {
    width: totalW,
    height: totalH,
    unit,
    isSpread,
  } = getSingleSceneExportSize(sc, state, options.embed);

  const unitFactor = unit === "mm" ? PRINT_STROKE_UNIT_FACTOR : 1;
  const strokeScale = isPositiveFinite(options.strokeScale)
    ? options.strokeScale
    : 1;
  const strokeFactor = unitFactor * strokeScale;
  const ctx: SvgRenderContext = {
    idPrefix: options.idPrefix,
    opacity: String(r3(resolveGridOpacity(state, sc.format.id))),
    sw: (base: number) => r3(base * strokeFactor),
    theme,
  };

  const body: string[] = [];
  if (options.background !== false) {
    appendBackgroundRect(body, totalW, totalH, theme.colors.white);
  }

  if (isSpread) {
    body.push(...renderSpreadGuides(sc, state, ctx));
  } else {
    body.push(...buildGuideLayers(sc, state, ctx));
  }

  if (options.embed) {
    return body.join("\n");
  }

  return wrapSvgDocument({
    viewBoxWidth: totalW,
    viewBoxHeight: totalH,
    outputWidth: options.outputWidth,
    outputHeight: options.outputHeight,
    unit,
    titleId: `svg-title-${slugifyXmlId(sc.format.id)}`,
    title: `Grid Studio export — ${escapeXml(sc.format.name)}${isSpread ? " (Spread)" : ""}`,
    desc: `${sc.columns.length} columns by ${sc.rows.length} rows on ${totalW}x${totalH}${unit}${isSpread ? " facing spread" : ""}, ${r3(sc.baseline.step)}${unit} baseline`,
    body,
  });
};
