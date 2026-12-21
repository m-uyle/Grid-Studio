/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { CSSProperties } from "react";
import { memo, useMemo } from "react";
import type { FamilyLayout } from "@/entities/grid";
import type { ViewTransform } from "../model/use-viewport-pan-zoom";

type CssVars = Record<`--${string}`, string | number>;

const toCssVars = (vars: CssVars): CSSProperties => vars as CSSProperties;

const toFiniteNumber = (value: number, fallback = 0): number =>
  Number.isFinite(value) ? value : fallback;

const toOffsetPx = (value: number): string => `${toFiniteNumber(value)}px`;

const toSizePx = (value: number): string =>
  `${Math.max(0, toFiniteNumber(value))}px`;

interface CadViewportShadowLayerProps {
  familyLayout: FamilyLayout | null;
  isFamily: boolean;
  singleHeight: number;
  singleWidth: number;
  viewTransform: ViewTransform;
}

/**
 * Renders HTML drop-shadow planes beneath the SVG artboards using CSS custom
 * properties: pan offsets stay GPU-composited via `translate3d`, while shadow
 * dimensions scale in CSS so `box-shadow` blur/spread stays constant in screen space.
 */
export const CadViewportShadowLayer = memo(
  ({
    isFamily,
    familyLayout,
    singleWidth,
    singleHeight,
    viewTransform,
  }: CadViewportShadowLayerProps) => {
    const stageStyle = useMemo(
      () =>
        toCssVars({
          "--vp-tx": toOffsetPx(viewTransform.tx),
          "--vp-ty": toOffsetPx(viewTransform.ty),
          "--vp-scale": toFiniteNumber(viewTransform.scale, 1),
        }),
      [viewTransform.tx, viewTransform.ty, viewTransform.scale]
    );

    const singleShadowStyle = useMemo(
      () =>
        toCssVars({
          "--shadow-w": toSizePx(singleWidth),
          "--shadow-h": toSizePx(singleHeight),
        }),
      [singleWidth, singleHeight]
    );

    return (
      <div aria-hidden="true" className="cad-shadow-layer">
        <div className="cad-shadow-stage" style={stageStyle}>
          {isFamily && familyLayout ? (
            familyLayout.placements.map(
              ({ sc: fsc, scale: fScale, originX, originY }) => (
                <div
                  className="cad-artboard-shadow"
                  key={fsc.format.id}
                  style={toCssVars({
                    "--shadow-x": toOffsetPx(originX),
                    "--shadow-y": toOffsetPx(originY),
                    "--shadow-w": toSizePx(fsc.format.width * fScale),
                    "--shadow-h": toSizePx(fsc.format.height * fScale),
                  })}
                />
              )
            )
          ) : (
            <div className="cad-artboard-shadow" style={singleShadowStyle} />
          )}
        </div>
      </div>
    );
  }
);

CadViewportShadowLayer.displayName = "CadViewportShadowLayer";
