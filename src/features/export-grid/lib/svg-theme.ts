/**
 * @license
 * SPDX-License-Identifier: MIT
 */

/** Theme configuration for standalone SVG and rasterized PNG guide rendering. */
export interface SvgGuideTheme {
  readonly colors: {
    readonly base: string;
    readonly col: string;
    readonly familyCanvasBg: string;
    readonly familyTitle: string;
    readonly margin: string;
    readonly modFill: string;
    readonly row: string;
    readonly spine: string;
    readonly white: string;
  };
  readonly family: {
    readonly fontFamily: string;
    readonly rowGapMm: number;
    readonly rowGapPx: number;
  };
  readonly opacities: {
    readonly baseline: number;
    readonly columns: number;
    readonly margins: number;
    readonly modFill: number;
    readonly rows: number;
    readonly spine: number;
  };
  readonly strokes: {
    readonly defaultWidth: number;
    readonly marginDash: readonly [number, number];
    readonly marginWidth: number;
    readonly spineDash: readonly [number, number];
  };
}

/** Partial overrides for `SVG_GUIDE_THEME`. */
export interface SvgGuideThemeOverrides {
  readonly colors?: Partial<SvgGuideTheme["colors"]>;
  readonly family?: Partial<SvgGuideTheme["family"]>;
  readonly opacities?: Partial<SvgGuideTheme["opacities"]>;
  readonly strokes?: Partial<SvgGuideTheme["strokes"]>;
}

// Concrete sRGB colors and explicit *-opacity values so standalone SVGs and
// canvas-rasterized PNGs render identically in Figma, Illustrator, and browsers.
export const SVG_GUIDE_THEME: SvgGuideTheme = {
  colors: {
    col: "#3b95e6",
    row: "#e25838",
    base: "#2fb585",
    margin: "#3b95e6",
    modFill: "#15161a",
    familyCanvasBg: "#edeff2",
    familyTitle: "#15161a",
    white: "#fdfdfe",
    spine: "#15161a",
  },
  opacities: {
    baseline: 0.34,
    margins: 0.45,
    columns: 0.82,
    rows: 0.82,
    modFill: 0.075,
    spine: 0.18,
  },
  strokes: {
    defaultWidth: 1,
    marginWidth: 0.75,
    marginDash: [4, 3] as const,
    spineDash: [4, 4] as const,
  },
  family: {
    rowGapMm: 32,
    rowGapPx: 96,
    fontFamily:
      "'Inter Tight', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  },
} as const;

export const mergeGuideTheme = (
  overrides?: SvgGuideThemeOverrides
): SvgGuideTheme => {
  if (!overrides) {
    return SVG_GUIDE_THEME;
  }
  return {
    colors: { ...SVG_GUIDE_THEME.colors, ...overrides.colors },
    opacities: { ...SVG_GUIDE_THEME.opacities, ...overrides.opacities },
    strokes: { ...SVG_GUIDE_THEME.strokes, ...overrides.strokes },
    family: { ...SVG_GUIDE_THEME.family, ...overrides.family },
  };
};
