/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type GridScene, MM_PER_PX_96, r3 } from "@/entities/grid";
import { isPositiveFinite } from "@/shared/lib";
import {
  allocateUniqueKey,
  MM_PER_INCH,
  safeCount,
  safeDim,
  serializeFamilyExport,
  sortScenesByWidth,
} from "./format-utils";
import { sanitizeDtcgKey } from "./sanitize";

const DTCG_SCHEMA_URL =
  "https://www.designtokens.org/schemas/2025.10/format.json" as const;
const CSS_REFERENCE_DPI = Math.round(MM_PER_INCH / MM_PER_PX_96);
const DEFAULT_ROOT_FONT_SIZE = 16;

/** Supported CSS output units for DTCG 2025.10 `dimension` tokens. */
type DtcgDimensionUnit = "px" | "rem";

/** Optional modifiers for generated W3C DTCG 2025.10 JSON output. */
export interface TokensExportOptions {
  /** Hoist `$type: "dimension"` to homogeneous groups (`canvas`, `margins`) instead of repeating it on each token (defaults to `false`). */
  groupType?: boolean;
  /** Include `grid-studio.physical` and `grid-studio.meta` `$extensions` metadata (defaults to `true`). */
  includeExtensions?: boolean;
  /** Root font size in `px` used when `unit` is `"rem"` (defaults to `16`). */
  rootFontSize?: number;
  /** Target dimension unit in DTCG `$value` (defaults to `"px"`). */
  unit?: DtcgDimensionUnit;
}

interface ResolvedTokensConfig {
  readonly groupType: boolean;
  readonly includeExtensions: boolean;
  readonly rootFontSize: number;
  readonly unit: DtcgDimensionUnit;
}

interface DtcgDimensionValue {
  readonly unit: DtcgDimensionUnit;
  readonly value: number;
}

interface DtcgPhysicalExtension {
  readonly "grid-studio.physical": {
    readonly value: number;
    readonly unit: "mm";
  };
}

interface DtcgDimensionToken {
  readonly $extensions?: DtcgPhysicalExtension;
  readonly $type?: "dimension";
  readonly $value: DtcgDimensionValue;
}

interface DtcgNumberToken {
  readonly $type: "number";
  readonly $value: number;
}

interface DtcgMetaPayload {
  readonly cssReferenceDpi?: number;
  readonly rootFontSizePx?: number;
  readonly sourceUnit?: "mm";
}

interface DtcgMetaExtension {
  readonly "grid-studio.meta": DtcgMetaPayload;
}

interface DtcgCanvasGroup {
  readonly $type?: "dimension";
  readonly height: DtcgDimensionToken;
  readonly width: DtcgDimensionToken;
}

interface DtcgGridGroup {
  readonly baselineStep: DtcgDimensionToken;
  readonly columns: DtcgNumberToken;
  readonly gutterX: DtcgDimensionToken;
  readonly gutterY: DtcgDimensionToken;
  readonly moduleHeight: DtcgDimensionToken;
  readonly moduleWidth: DtcgDimensionToken;
  readonly rows: DtcgNumberToken;
}

interface DtcgMarginsGroup {
  readonly $type?: "dimension";
  readonly bottom: DtcgDimensionToken;
  readonly left: DtcgDimensionToken;
  readonly right: DtcgDimensionToken;
  readonly top: DtcgDimensionToken;
}

interface DtcgSceneTokens {
  readonly canvas: DtcgCanvasGroup;
  readonly grid: DtcgGridGroup;
  readonly margins: DtcgMarginsGroup;
}

interface DtcgFormatEntry extends DtcgSceneTokens {
  readonly $description: string;
}

const resolveRootFontSize = (rawSize: number | undefined): number =>
  isPositiveFinite(rawSize) ? rawSize : DEFAULT_ROOT_FONT_SIZE;

const resolveTokensConfig = (
  options: TokensExportOptions = {}
): ResolvedTokensConfig => ({
  groupType: Boolean(options.groupType),
  includeExtensions: options.includeExtensions ?? true,
  rootFontSize: resolveRootFontSize(options.rootFontSize),
  unit: options.unit === "rem" ? "rem" : "px",
});

/**
 * DTCG 2025.10 `dimension` tokens only allow `px` or `rem` units, so `mm`
 * values are converted to CSS `px` at 96 DPI (and optionally to `rem`) while
 * preserving physical `mm` in `$extensions` when enabled.
 */
const makeDimensionToken = (
  rawValue: number,
  sourceUnit: "px" | "mm",
  config: ResolvedTokensConfig,
  includeTokenType: boolean
): DtcgDimensionToken => {
  const safeSource = safeDim(rawValue);
  const pxValue =
    sourceUnit === "mm" ? safeDim(safeSource / MM_PER_PX_96) : safeSource;
  const outputValue =
    config.unit === "rem" ? r3(pxValue / config.rootFontSize) : pxValue;

  const extensions =
    sourceUnit === "mm" && config.includeExtensions
      ? {
          $extensions: {
            "grid-studio.physical": { value: safeSource, unit: "mm" as const },
          },
        }
      : undefined;

  return {
    $value: { value: outputValue, unit: config.unit },
    ...(includeTokenType ? { $type: "dimension" as const } : {}),
    ...extensions,
  };
};

const makeNumberToken = (value: number): DtcgNumberToken => ({
  $value: value,
  $type: "number",
});

const buildMetaExtension = (
  hasMm: boolean,
  config: ResolvedTokensConfig
): DtcgMetaExtension | undefined => {
  if (!config.includeExtensions) {
    return undefined;
  }

  const meta: DtcgMetaPayload = {
    ...(hasMm
      ? { sourceUnit: "mm" as const, cssReferenceDpi: CSS_REFERENCE_DPI }
      : {}),
    ...(config.unit === "rem" ? { rootFontSizePx: config.rootFontSize } : {}),
  };

  if (Object.keys(meta).length === 0) {
    return undefined;
  }

  return { "grid-studio.meta": meta };
};

const buildSceneTokens = (
  sc: GridScene,
  config: ResolvedTokensConfig
): DtcgSceneTokens => {
  const u = sc.format.unit;
  const tokenTypeInHomogeneousGroup = !config.groupType;
  const dim = (value: number, includeType: boolean): DtcgDimensionToken =>
    makeDimensionToken(value, u, config, includeType);

  return {
    canvas: {
      ...(config.groupType ? { $type: "dimension" as const } : {}),
      width: dim(sc.format.width, tokenTypeInHomogeneousGroup),
      height: dim(sc.format.height, tokenTypeInHomogeneousGroup),
    },
    grid: {
      columns: makeNumberToken(safeCount(sc.columns)),
      rows: makeNumberToken(safeCount(sc.rows)),
      gutterX: dim(sc.gutterX, true),
      gutterY: dim(sc.gutterY, true),
      moduleWidth: dim(sc.cellW, true),
      moduleHeight: dim(sc.cellH, true),
      baselineStep: dim(sc.baseline.step, true),
    },
    margins: {
      ...(config.groupType ? { $type: "dimension" as const } : {}),
      top: dim(sc.margins.top, tokenTypeInHomogeneousGroup),
      right: dim(sc.margins.right, tokenTypeInHomogeneousGroup),
      bottom: dim(sc.margins.bottom, tokenTypeInHomogeneousGroup),
      left: dim(sc.margins.left, tokenTypeInHomogeneousGroup),
    },
  };
};

/**
 * Generates a W3C DTCG 2025.10 JSON string for a single `GridScene`.
 */
export const generateTokensExport = (
  sc: GridScene,
  options?: TokensExportOptions
): string => {
  const config = resolveTokensConfig(options);
  const meta = buildMetaExtension(sc.format.unit === "mm", config);

  return JSON.stringify(
    {
      $schema: DTCG_SCHEMA_URL,
      ...(meta ? { $extensions: meta } : {}),
      ...buildSceneTokens(sc, config),
    },
    null,
    2
  );
};

/**
 * Generates a W3C DTCG 2025.10 JSON string grouping multiple format scenes
 * sorted by physical width under `formats` with collision-free token group keys.
 */
export const generateFamilyTokensExport = (
  scenes: readonly GridScene[],
  options?: TokensExportOptions
): string => {
  const config = resolveTokensConfig(options);

  return serializeFamilyExport(
    scenes,
    (scene) => generateTokensExport(scene, options),
    (items) => {
      const sorted = sortScenesByWidth(items);
      const formats: Record<string, DtcgFormatEntry> = {};
      const usedKeys = new Set<string>();
      const hasMm = sorted.some((s) => s.format.unit === "mm");
      const meta = buildMetaExtension(hasMm, config);

      for (const [i, sc] of sorted.entries()) {
        const key = allocateUniqueKey(
          sc.format.id,
          `format-${i}`,
          usedKeys,
          sanitizeDtcgKey
        );
        formats[key] = {
          $description: sc.format.name,
          ...buildSceneTokens(sc, config),
        };
      }

      return JSON.stringify(
        {
          $schema: DTCG_SCHEMA_URL,
          ...(meta ? { $extensions: meta } : {}),
          formats,
        },
        null,
        2
      );
    },
    "{}"
  );
};
