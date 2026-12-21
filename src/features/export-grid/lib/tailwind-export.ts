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
} from "./format-utils";
import { sanitizeCssComment, sanitizeHtmlComment, toCssSlug } from "./sanitize";

type MarginSide = "top" | "right" | "bottom" | "left";

const DEFAULT_TOKEN_PREFIX = "grid";

const PADDING_SIDE_PREFIX: Readonly<Record<MarginSide, string>> = {
  top: "pt",
  right: "pr",
  bottom: "pb",
  left: "pl",
};

/** Optional modifiers for generated Tailwind CSS output. */
export interface TailwindExportOptions {
  /** Include the sample child `<div>Card Content</div>` inside the grid container (defaults to `true`). */
  includeExampleCard?: boolean;
  /** Token prefix used in `@theme` variables and utility classes (defaults to `"grid"`). */
  prefix?: string;
  /** Target Tailwind CSS syntax version (`"v4"` uses dynamic `grid-cols-<n>`, `"v3"` falls back to arbitrary `repeat(...)` above 12 columns). */
  version?: "v3" | "v4";
}

interface ResolvedTailwindConfig {
  includeExampleCard: boolean;
  prefix: string;
  version: "v3" | "v4";
}

interface SpacingEntry {
  className: string;
  cssVar?: string;
  value: number;
}

const resolveTailwindConfig = (
  options: TailwindExportOptions = {}
): ResolvedTailwindConfig => ({
  includeExampleCard: options.includeExampleCard ?? true,
  prefix: toCssSlug(options.prefix ?? "", DEFAULT_TOKEN_PREFIX),
  version: options.version ?? "v4",
});

const formatSpacingEntry = (
  classPrefix: string,
  value: number,
  unit: string,
  tokenName?: string
): SpacingEntry => {
  if (value === 0) {
    return { className: `${classPrefix}-0`, value };
  }
  if (!tokenName) {
    return { className: `${classPrefix}-[${value}${unit}]`, value };
  }
  return {
    className: `${classPrefix}-${tokenName}`,
    cssVar: `  --spacing-${tokenName}: ${value}${unit};`,
    value,
  };
};

const resolveMarginEntries = (
  margins: GridScene["margins"],
  unit: string,
  tokenBase?: string
): SpacingEntry[] => {
  const top = safeDim(margins.top);
  const right = safeDim(margins.right);
  const bottom = safeDim(margins.bottom);
  const left = safeDim(margins.left);
  const tokenFor = (suffix: string): string | undefined =>
    tokenBase ? `${tokenBase}-${suffix}` : undefined;

  if (top === bottom && left === right) {
    if (top === left) {
      return [formatSpacingEntry("p", top, unit, tokenFor("margin"))];
    }
    return [
      formatSpacingEntry("px", left, unit, tokenFor("margin-x")),
      formatSpacingEntry("py", top, unit, tokenFor("margin-y")),
    ];
  }

  const sides: readonly [MarginSide, number][] = [
    ["top", top],
    ["right", right],
    ["bottom", bottom],
    ["left", left],
  ];
  return sides.map(([side, value]) =>
    formatSpacingEntry(
      PADDING_SIDE_PREFIX[side],
      value,
      unit,
      tokenFor(`margin-${side}`)
    )
  );
};

const resolveGapEntries = (
  cols: number,
  rows: number,
  gutterX: number,
  gutterY: number,
  unit: string,
  tokenBase?: string
): SpacingEntry[] => {
  const entries: SpacingEntry[] = [];
  if (cols > 1) {
    entries.push(
      formatSpacingEntry(
        "gap-x",
        safeDim(gutterX),
        unit,
        tokenBase ? `${tokenBase}-gutter-x` : undefined
      )
    );
  }
  if (rows > 1) {
    entries.push(
      formatSpacingEntry(
        "gap-y",
        safeDim(gutterY),
        unit,
        tokenBase ? `${tokenBase}-gutter-y` : undefined
      )
    );
  }
  return entries;
};

const formatColumnsClass = (
  cols: number,
  version: ResolvedTailwindConfig["version"]
): string =>
  version === "v4" || cols <= 12
    ? `grid-cols-${cols}`
    : `grid-cols-[repeat(${cols},minmax(0,1fr))]`;

const buildHeaderComment = (
  name: string,
  unit: string,
  baselineStep: number
): string => {
  const safeName = sanitizeHtmlComment(name, { singleLine: true });
  return unit === "mm"
    ? `<!-- ${safeName} — Print domain (${unit}): baseline ${baselineStep}${unit}; intended for CSS print stylesheets -->\n`
    : `<!-- ${safeName} — Baseline grid step: ${baselineStep}${unit} -->\n`;
};

const buildExampleCard = (cols: number, baselineToken?: string): string => {
  const bestSpan = cols >= 3 ? Math.round(cols / 3) : 1;
  const classes: string[] = [];
  if (cols > 1 && bestSpan > 1) {
    classes.push(`col-span-${bestSpan}`);
  }
  if (baselineToken) {
    classes.push(`leading-[var(--spacing-${baselineToken})]`);
  }
  const classAttr = classes.length > 0 ? ` class="${classes.join(" ")}"` : "";
  return `\n  <div${classAttr}>Card Content</div>\n`;
};

const buildTailwindSnippet = (
  sc: GridScene,
  config: ResolvedTailwindConfig,
  slug?: string
): string => {
  const u = sc.format.unit;
  const width = safeDim(sc.format.width);
  const cellH = safeDim(sc.cellH);
  const baselineStep = safeDim(sc.baseline.step);
  const cols = safeCount(sc.columns);
  const rows = safeCount(sc.rows);
  const tokenBase = slug ? `${config.prefix}-${slug}` : undefined;

  const paddingClass = resolveMarginEntries(sc.margins, u, tokenBase)
    .map((entry) => entry.className)
    .join(" ");
  const colsClass = formatColumnsClass(cols, config.version);
  const rowsClass =
    rows > 1 ? ` grid-rows-[repeat(${rows},minmax(${cellH}${u},auto))]` : "";
  const gapEntries = resolveGapEntries(
    cols,
    rows,
    sc.gutterX,
    sc.gutterY,
    u,
    tokenBase
  );
  const gapClass =
    gapEntries.length > 0
      ? ` ${gapEntries.map((entry) => entry.className).join(" ")}`
      : "";
  const maxWidthClass = tokenBase
    ? `max-w-${tokenBase}`
    : `max-w-[${width}${u}]`;
  const baselineToken =
    tokenBase && baselineStep > 0 ? `${tokenBase}-baseline` : undefined;
  const inner = config.includeExampleCard
    ? buildExampleCard(cols, baselineToken)
    : "";

  return `${buildHeaderComment(sc.format.name, u, baselineStep)}<div class="grid ${colsClass}${rowsClass}${gapClass} ${paddingClass} ${maxWidthClass} mx-auto">${inner}</div>`;
};

const buildThemeBlock = (
  sc: GridScene,
  config: ResolvedTailwindConfig,
  slug: string
): string => {
  const u = sc.format.unit;
  const cols = safeCount(sc.columns);
  const rows = safeCount(sc.rows);
  const tokenBase = `${config.prefix}-${slug}`;
  const baselineStep = safeDim(sc.baseline.step);

  const spacingEntries = [
    ...resolveGapEntries(cols, rows, sc.gutterX, sc.gutterY, u, tokenBase),
    ...resolveMarginEntries(sc.margins, u, tokenBase),
  ];

  const lines = [
    `  /* ${sanitizeCssComment(sc.format.name, { singleLine: true })} (${cols}c × ${rows}r) */`,
    `  --container-${tokenBase}: ${safeDim(sc.format.width)}${u};`,
  ];

  for (const entry of spacingEntries) {
    if (entry.cssVar) {
      lines.push(entry.cssVar);
    }
  }

  if (config.includeExampleCard && baselineStep > 0) {
    lines.push(`  --spacing-${tokenBase}-baseline: ${baselineStep}${u};`);
  }

  return lines.join("\n");
};

/**
 * Generates a standalone Tailwind CSS HTML snippet for a single `GridScene`.
 */
export const generateTailwindExport = (
  sc: GridScene,
  options?: TailwindExportOptions
): string => buildTailwindSnippet(sc, resolveTailwindConfig(options));

/**
 * Generates a Tailwind CSS v4 `@theme` configuration block and matching HTML
 * usage examples for a family of `GridScene` formats, sorted by physical width.
 */
export const generateFamilyTailwindExport = (
  scenes: GridScene[],
  options?: TailwindExportOptions
): string => {
  const config = resolveTailwindConfig(options);
  return serializeFamilyExport(
    scenes,
    (sc) => buildTailwindSnippet(sc, config),
    (items) => {
      const sorted = sortScenesByWidth(items);
      const usedSlugs = new Set<string>();
      const themeBlocks: string[] = [];
      const snippets: string[] = [];

      for (const [idx, sc] of sorted.entries()) {
        const slug = allocateUniqueSlug(
          sc.format.id,
          `fmt-${idx + 1}`,
          usedSlugs
        );
        themeBlocks.push(buildThemeBlock(sc, config, slug));
        snippets.push(
          sanitizeCssComment(buildTailwindSnippet(sc, config, slug))
        );
      }

      return `/* Tailwind CSS v4 @theme — Grid Studio Family (${sorted.length} formats) */
@theme {
${themeBlocks.join("\n\n")}
}

/* HTML Markup Examples:
${snippets.join("\n\n")}
*/`;
    },
    ""
  );
};
