/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridScene } from "@/entities/grid";
import {
  allocateUniqueSlug,
  safeCount,
  safeDim,
  serializeFamilyExport,
  sortScenesByWidth,
  toPxWidth,
} from "./format-utils";
import { sanitizeCssComment, toCssSlug } from "./sanitize";

const DEFAULT_CONTAINER_CLASS = "grid-container";
const DEFAULT_SCOPE_CLASS = "grid-scope";
const WIDTH_KEY_PRECISION = 1000;

/** Optional modifiers for generated CSS output. */
export interface CssExportOptions {
  /** Class name for the grid container element (defaults to `"grid-container"`). */
  containerClass?: string;
  /** Emit named `container` on the scope wrapper and `@container` queries for family exports. */
  containerQuery?: boolean;
  /** Wrap the generated stylesheet in a CSS `@layer <name>` block. */
  layer?: string;
  /** Class and container name for the container-query scope wrapper (defaults to `"grid-scope"`). */
  scopeClass?: string;
}

interface ResolvedCssConfig {
  containerClass: string;
  containerQuery: boolean;
  layer: string;
  scopeClass: string;
}

const resolveCssConfig = (
  options: CssExportOptions = {}
): ResolvedCssConfig => ({
  containerClass: toCssSlug(
    options.containerClass ?? "",
    DEFAULT_CONTAINER_CLASS
  ),
  containerQuery: Boolean(options.containerQuery),
  layer: options.layer ? toCssSlug(options.layer, "") : "",
  scopeClass: toCssSlug(options.scopeClass ?? "", DEFAULT_SCOPE_CLASS),
});

const formatBreakpoint = (scene: GridScene): string =>
  `${safeDim(scene.format.width)}${scene.format.unit}`;

const toWidthKey = (scene: GridScene): number =>
  Math.round(toPxWidth(scene) * WIDTH_KEY_PRECISION);

const buildGridVariables = (scene: GridScene, indent: string): string => {
  const { unit } = scene.format;
  const width = safeDim(scene.format.width);
  const height = safeDim(scene.format.height);
  const columns = safeCount(scene.columns);
  const rows = safeCount(scene.rows);

  return [
    `${indent}--grid-width: ${width}${unit};`,
    `${indent}--grid-height: ${height}${unit};`,
    `${indent}--grid-columns: ${columns};`,
    `${indent}--grid-rows: ${rows};`,
    `${indent}--grid-gutter-x: ${safeDim(scene.gutterX)}${unit};`,
    `${indent}--grid-gutter-y: ${safeDim(scene.gutterY)}${unit};`,
    `${indent}--grid-margin-top: ${safeDim(scene.margins.top)}${unit};`,
    `${indent}--grid-margin-right: ${safeDim(scene.margins.right)}${unit};`,
    `${indent}--grid-margin-bottom: ${safeDim(scene.margins.bottom)}${unit};`,
    `${indent}--grid-margin-left: ${safeDim(scene.margins.left)}${unit};`,
    `${indent}--grid-baseline-step: ${safeDim(scene.baseline.step)}${unit};`,
    `${indent}--grid-cell-height: ${safeDim(scene.cellH)}${unit};`,
  ].join("\n");
};

const buildContainerRule = ({
  containerClass,
  containerQuery,
  scopeClass,
}: ResolvedCssConfig): string => {
  const scopeRule = containerQuery
    ? `.${scopeClass} {\n  container: ${scopeClass} / inline-size;\n}\n\n`
    : "";

  return `${scopeRule}.${containerClass} {
  display: grid;
  inline-size: 100%;
  max-inline-size: var(--grid-width);
  min-block-size: var(--grid-height);
  box-sizing: border-box;
  padding-block: var(--grid-margin-top) var(--grid-margin-bottom);
  padding-inline: var(--grid-margin-left) var(--grid-margin-right);
  column-gap: var(--grid-gutter-x);
  row-gap: var(--grid-gutter-y);
  grid-template-columns: repeat(var(--grid-columns), minmax(0, 1fr));
  grid-template-rows: repeat(var(--grid-rows), minmax(var(--grid-cell-height), auto));
  margin-inline: auto;
}`;
};

const buildPageRule = (scene: GridScene, pageName?: string): string => {
  if (scene.format.unit !== "mm") {
    return "";
  }
  const selector = pageName ? `@page ${pageName}` : "@page";
  const width = safeDim(scene.format.width);
  const height = safeDim(scene.format.height);

  return `${selector} {
  size: ${width}mm ${height}mm;
  margin: ${safeDim(scene.margins.top)}mm ${safeDim(scene.margins.right)}mm ${safeDim(scene.margins.bottom)}mm ${safeDim(scene.margins.left)}mm;
}`;
};

const wrapInLayer = (css: string, layer: string): string => {
  if (!layer) {
    return css;
  }
  const indented = css
    .split("\n")
    .map((line) => (line ? `  ${line}` : ""))
    .join("\n");
  return `@layer ${layer} {\n${indented}\n}`;
};

/**
 * Generates a standalone CSS specification (custom properties, optional `@page`,
 * and `.grid-container` CSS Grid layout) for a single `GridScene`.
 */
export const generateCssExport = (
  scene: GridScene,
  options: CssExportOptions = {}
): string => {
  const config = resolveCssConfig(options);
  const pageRule = buildPageRule(scene);
  const pageSection = pageRule ? `\n\n${pageRule}` : "";
  const containerRule = buildContainerRule(config);

  const body = `/* Grid Studio CSS Specification — ${sanitizeCssComment(scene.format.name, { singleLine: true })} */
:root {
${buildGridVariables(scene, "  ")}
}${pageSection}

${containerRule}`;

  return wrapInLayer(body, config.layer);
};

const buildFamilyMediaBlocks = (
  sorted: readonly GridScene[],
  config: ResolvedCssConfig
): string[] => {
  const querySelector = config.containerQuery
    ? `.${config.containerClass}`
    : ":root";
  const seenWidthKeys = new Set<number>([toWidthKey(sorted[0])]);
  const mediaBlocks: string[] = [];

  for (const scene of sorted.slice(1)) {
    const widthKey = toWidthKey(scene);
    if (seenWidthKeys.has(widthKey)) {
      continue;
    }
    seenWidthKeys.add(widthKey);
    const breakpoint = formatBreakpoint(scene);
    const queryAtRule = config.containerQuery
      ? `@container ${config.scopeClass} (inline-size >= ${breakpoint})`
      : `@media (min-width: ${breakpoint})`;

    mediaBlocks.push(
      `/* ${sanitizeCssComment(scene.format.name, { singleLine: true })} */\n${queryAtRule} {\n  ${querySelector} {\n${buildGridVariables(scene, "    ")}\n  }\n}`
    );
  }

  return mediaBlocks;
};

const buildFamilyPageBlocks = (sorted: readonly GridScene[]): string[] => {
  const usedPageSlugs = new Set<string>();
  const pageBlocks: string[] = [];

  for (const [index, scene] of sorted.entries()) {
    if (scene.format.unit !== "mm") {
      continue;
    }
    const pageSlug = allocateUniqueSlug(
      scene.format.id,
      `sheet-${index + 1}`,
      usedPageSlugs
    );
    pageBlocks.push(buildPageRule(scene, pageSlug));
  }

  return pageBlocks;
};

/**
 * Generates a mobile-first or container-first CSS specification for a family
 * of `GridScene` formats, sorting by physical width, deduplicating identical
 * physical breakpoints, and emitting named `@page` rules for print (`mm`) formats.
 */
export const generateFamilyCssExport = (
  scenes: GridScene[],
  options: CssExportOptions = {}
): string =>
  serializeFamilyExport(
    scenes,
    (scene) => generateCssExport(scene, { ...options, containerQuery: false }),
    (items) => {
      const config = resolveCssConfig(options);
      const sorted = sortScenesByWidth(items);
      const [base] = sorted;
      const mediaBlocks = buildFamilyMediaBlocks(sorted, config);
      const pageBlocks = buildFamilyPageBlocks(sorted);

      const mediaSection =
        mediaBlocks.length > 0 ? `\n\n${mediaBlocks.join("\n\n")}` : "";
      const pageSection =
        pageBlocks.length > 0 ? `\n\n${pageBlocks.join("\n\n")}` : "";
      const strategyLabel = config.containerQuery
        ? "container-first"
        : "mobile-first";

      const body = `/* Grid Studio Responsive Family CSS (${sorted.length} formats, ${strategyLabel}) */
/* Base: ${sanitizeCssComment(base.format.name, { singleLine: true })} */
:root {
${buildGridVariables(base, "  ")}
}${mediaSection}

${buildContainerRule(config)}${pageSection}`;

      return wrapInLayer(body, config.layer);
    },
    ""
  );
