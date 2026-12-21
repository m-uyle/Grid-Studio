/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridScene, GridState } from "@/entities/grid";
import { r3 } from "@/entities/grid";
import { isPositiveFinite } from "@/shared/lib";
import { FALLBACK_DIMENSION, sanitizePositiveFinite } from "./format-utils";
import { escapeXml, slugifyXmlId } from "./sanitize";
import type { SvgGuideTheme } from "./svg-theme";

const MAX_BASELINE_LINES = 2000;
const MIN_GRID_OPACITY = 0.05;

export interface SvgRenderContext {
  idPrefix?: string;
  indent?: string;
  opacity: string;
  sw: (base: number) => number;
  theme: SvgGuideTheme;
}

const hasPositiveBox = (box: { width: number; height: number }): boolean =>
  isPositiveFinite(box.width) && isPositiveFinite(box.height);

const formatRect = (x: number, y: number, w: number, h: number): string =>
  `<rect x="${r3(x)}" y="${r3(y)}" width="${r3(w)}" height="${r3(h)}" />`;

const resolveLayerId = (layer: string, idPrefix?: string): string =>
  slugifyXmlId(idPrefix ? `${idPrefix}-${layer}` : layer);

export const resolveGridOpacity = (
  state: GridState,
  formatId: string
): number => {
  const refImg = state.referenceImages[formatId];
  const rawOpacity =
    refImg?.visible && Number.isFinite(refImg.gridOpacity)
      ? (refImg.gridOpacity as number)
      : 1;
  return Math.max(MIN_GRID_OPACITY, Math.min(1, rawOpacity));
};

const buildLayerGroup = (
  layer: string,
  attributes: string,
  elements: readonly string[],
  ctx: SvgRenderContext
): string[] => {
  if (elements.length === 0) {
    return [];
  }
  const indent = ctx.indent ?? "  ";
  const id = resolveLayerId(layer, ctx.idPrefix);
  return [
    `${indent}<g id="${id}" opacity="${ctx.opacity}" ${attributes}>`,
    ...elements.map((el) => `${indent}  ${el}`),
    `${indent}</g>`,
  ];
};

const buildModulesGroup = (sc: GridScene, ctx: SvgRenderContext): string[] => {
  if (sc.rows.length === 0 || sc.columns.length === 0) {
    return [];
  }
  const rects: string[] = [];
  for (const row of sc.rows) {
    for (const col of sc.columns) {
      rects.push(formatRect(col.x, row.y, col.width, row.height));
    }
  }
  return buildLayerGroup(
    "modules",
    `fill="${escapeXml(ctx.theme.colors.modFill)}" fill-opacity="${ctx.theme.opacities.modFill}"`,
    rects,
    ctx
  );
};

const buildBaselineGroup = (sc: GridScene, ctx: SvgRenderContext): string[] => {
  const { innerBox } = sc.margins;
  const { step, totalLines } = sc.baseline;
  if (
    !(
      hasPositiveBox(innerBox) &&
      isPositiveFinite(step) &&
      isPositiveFinite(totalLines)
    )
  ) {
    return [];
  }
  const lineCount = Math.min(MAX_BASELINE_LINES, Math.floor(totalLines));
  const xStart = r3(innerBox.x);
  const xEnd = r3(innerBox.x + innerBox.width);
  const segments: string[] = [];
  for (let i = 0; i <= lineCount; i += 1) {
    const y = r3(innerBox.y + i * step);
    segments.push(`M${xStart} ${y}H${xEnd}`);
  }
  return buildLayerGroup(
    "baseline",
    `fill="none" stroke="${escapeXml(ctx.theme.colors.base)}" stroke-opacity="${ctx.theme.opacities.baseline}" stroke-width="${ctx.sw(ctx.theme.strokes.defaultWidth)}"`,
    [`<path d="${segments.join(" ")}" />`],
    ctx
  );
};

const buildMarginsGroup = (sc: GridScene, ctx: SvgRenderContext): string[] => {
  const { innerBox } = sc.margins;
  if (!hasPositiveBox(innerBox)) {
    return [];
  }
  const [dashA, dashB] = ctx.theme.strokes.marginDash;
  return buildLayerGroup(
    "margins",
    `fill="none" stroke="${escapeXml(ctx.theme.colors.margin)}" stroke-opacity="${ctx.theme.opacities.margins}" stroke-width="${ctx.sw(ctx.theme.strokes.marginWidth)}" stroke-dasharray="${ctx.sw(dashA)} ${ctx.sw(dashB)}"`,
    [formatRect(innerBox.x, innerBox.y, innerBox.width, innerBox.height)],
    ctx
  );
};

const buildRectsGroup = (
  layer: "columns" | "rows",
  items: ReadonlyArray<{ x: number; y: number; width: number; height: number }>,
  color: string,
  strokeOpacity: number,
  ctx: SvgRenderContext
): string[] => {
  const rects = items.map((item) =>
    formatRect(item.x, item.y, item.width, item.height)
  );
  return buildLayerGroup(
    layer,
    `fill="none" stroke="${escapeXml(color)}" stroke-opacity="${strokeOpacity}" stroke-width="${ctx.sw(ctx.theme.strokes.defaultWidth)}"`,
    rects,
    ctx
  );
};

/** Builds all visible SVG guide layer groups (`modules`, `baseline`, `margins`, `columns`, `rows`). */
export const buildGuideLayers = (
  sc: GridScene,
  state: GridState,
  ctx: SvgRenderContext
): string[] => {
  const vis = state.visibleLayers;
  const parts: string[] = [];

  if (vis.modules !== false) {
    parts.push(...buildModulesGroup(sc, ctx));
  }
  if (vis.baselines !== false) {
    parts.push(...buildBaselineGroup(sc, ctx));
  }
  parts.push(...buildMarginsGroup(sc, ctx));
  if (vis.columns !== false) {
    parts.push(
      ...buildRectsGroup(
        "columns",
        sc.columns,
        ctx.theme.colors.col,
        ctx.theme.opacities.columns,
        ctx
      )
    );
  }
  if (vis.rows !== false) {
    parts.push(
      ...buildRectsGroup(
        "rows",
        sc.rows,
        ctx.theme.colors.row,
        ctx.theme.opacities.rows,
        ctx
      )
    );
  }

  return parts;
};

/** Renders mirrored verso/recto guide groups and the center spine line for facing print spreads. */
export const renderSpreadGuides = (
  sc: GridScene,
  state: GridState,
  ctx: SvgRenderContext
): string[] => {
  const pageW = r3(sanitizePositiveFinite(sc.format.width, FALLBACK_DIMENSION));
  const pageH = r3(
    sanitizePositiveFinite(sc.format.height, FALLBACK_DIMENSION)
  );
  const [spineDashA, spineDashB] = ctx.theme.strokes.spineDash;
  const versoPrefix = ctx.idPrefix ? `${ctx.idPrefix}-verso` : "verso";
  const rectoPrefix = ctx.idPrefix ? `${ctx.idPrefix}-recto` : "recto";

  return [
    `  <g id="${resolveLayerId("spread-verso", ctx.idPrefix)}" transform="translate(${pageW}, 0) scale(-1, 1)">`,
    ...buildGuideLayers(sc, state, {
      ...ctx,
      idPrefix: versoPrefix,
      indent: "    ",
    }),
    "  </g>",
    `  <g id="${resolveLayerId("spread-recto", ctx.idPrefix)}" transform="translate(${pageW}, 0)">`,
    ...buildGuideLayers(sc, state, {
      ...ctx,
      idPrefix: rectoPrefix,
      indent: "    ",
    }),
    "  </g>",
    `  <line id="${resolveLayerId("spread-spine", ctx.idPrefix)}" x1="${pageW}" y1="0" x2="${pageW}" y2="${pageH}" stroke="${ctx.theme.colors.spine}" stroke-opacity="${ctx.theme.opacities.spine}" stroke-width="${ctx.sw(ctx.theme.strokes.defaultWidth)}" stroke-dasharray="${ctx.sw(spineDashA)} ${ctx.sw(spineDashB)}" />`,
  ];
};
