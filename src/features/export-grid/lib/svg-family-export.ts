/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  computeFamilyLayout,
  type FamilyLayout,
  type FamilyScaleMode,
  type GridScene,
  type GridState,
  r3,
} from "@/entities/grid";
import { sanitizePositiveFinite } from "./format-utils";
import { escapeXml, slugifyXmlId } from "./sanitize";
import {
  appendBackgroundRect,
  generateSvgExport,
  wrapSvgDocument,
} from "./svg-export";
import {
  mergeGuideTheme,
  SVG_GUIDE_THEME,
  type SvgGuideTheme,
  type SvgGuideThemeOverrides,
} from "./svg-theme";

/** Options for multi-artboard family SVG export. */
export interface FamilySvgExportOptions {
  background?: boolean;
  outputHeight?: number | string;
  outputWidth?: number | string;
  theme?: SvgGuideThemeOverrides;
}

const getFamilyExportRowGap = (
  unit: "px" | "mm",
  theme: SvgGuideTheme = SVG_GUIDE_THEME
): number => (unit === "mm" ? theme.family.rowGapMm : theme.family.rowGapPx);

/** Computes the compact multi-artboard layout used for SVG and PNG family exports. */
export const computeFamilyExportLayout = (
  scenes: GridScene[],
  scaleMode: FamilyScaleMode,
  themeOverrides?: SvgGuideThemeOverrides
): FamilyLayout => {
  const theme = mergeGuideTheme(themeOverrides);
  const unitHint = scenes[0]?.format.unit ?? "px";
  return computeFamilyLayout(scenes, scaleMode, {
    rowGap: getFamilyExportRowGap(unitHint, theme),
  });
};

/** Serializes multiple `GridScene` artboards into a single family SVG sheet. */
export const generateFamilySvgExport = (
  scenes: GridScene[],
  state: GridState,
  options: FamilySvgExportOptions = {}
): string => {
  const theme = mergeGuideTheme(options.theme);
  const {
    width: totalW,
    height: totalH,
    unit,
    fontSize,
    placements,
  } = computeFamilyExportLayout(scenes, state.familyScaleMode, options.theme);
  const safeFontSize = r3(sanitizePositiveFinite(fontSize, 12));
  const description =
    scenes.length > 0
      ? scenes.map((s) => escapeXml(s.format.name)).join(", ")
      : "Empty family export";

  const body: string[] = [];
  if (options.background !== false) {
    appendBackgroundRect(
      body,
      r3(totalW),
      r3(totalH),
      theme.colors.familyCanvasBg
    );
  }

  for (const [
    idx,
    { sc: scene, scale, originX, originY, titleY },
  ] of placements.entries()) {
    const safeScale = sanitizePositiveFinite(scale, 1);
    const artboardId = slugifyXmlId(`artboard-${idx}-${scene.format.id}`);
    const inner = generateSvgExport(scene, state, {
      background: options.background !== false,
      embed: true,
      strokeScale: 1 / safeScale,
      idPrefix: artboardId,
      theme: options.theme,
    });
    const scaleAttr = safeScale === 1 ? "" : ` scale(${r3(safeScale)})`;
    body.push(
      `  <g id="${artboardId}" transform="translate(${r3(originX)},${r3(originY)})${scaleAttr}">\n${inner}\n  </g>`,
      `  <text x="${r3(originX)}" y="${r3(titleY)}" font-family="${escapeXml(theme.family.fontFamily)}" font-size="${safeFontSize}" font-weight="400" fill="${theme.colors.familyTitle}">${escapeXml(scene.format.name)}</text>`
    );
  }

  return wrapSvgDocument({
    viewBoxWidth: totalW,
    viewBoxHeight: totalH,
    outputWidth: options.outputWidth,
    outputHeight: options.outputHeight,
    unit,
    titleId: "svg-family-title",
    title: `Grid Studio family export (${scenes.length} artboards)`,
    desc: description,
    body,
  });
};
