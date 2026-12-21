/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { memo, useCallback, useMemo } from "react";
import type { FamilyPlacement } from "@/entities/grid";
import {
  HudMetricsIsland,
  type MetricsIslandDensity,
} from "@/features/viewport-hud";
import { useRemScale } from "@/shared/lib";
import {
  projectFamilyMetricsCards,
  type ViewTransform,
} from "../model/family-metrics-layout";
import "./CadFamilyMetricsOverlay.css";

interface CadFamilyMetricsOverlayProps {
  activeFormatId: string;
  isPanPassthrough: boolean;
  onSelectFormat: (formatId: string) => void;
  placements: FamilyPlacement[];
  stageWidth: number;
  unit: "px" | "mm";
  viewTransform: ViewTransform;
}

interface FamilyMetricsPillProps {
  centerX: number;
  density: MetricsIslandDensity;
  isActive: boolean;
  onSelectFormat: (formatId: string) => void;
  scene: FamilyPlacement["sc"];
  topPx: number;
}

const FamilyMetricsPill = memo(
  ({
    scene,
    density,
    centerX,
    topPx,
    isActive,
    onSelectFormat,
  }: FamilyMetricsPillProps) => {
    const formatId = scene.format.id;
    const handleClick = useCallback(() => {
      onSelectFormat(formatId);
    }, [formatId, onSelectFormat]);

    const pillStyle = useMemo(
      () =>
        ({
          "--pill-x": `${Math.round(centerX)}px`,
          "--pill-y": `${topPx}px`,
        }) as React.CSSProperties,
      [centerX, topPx]
    );

    return (
      <HudMetricsIsland
        ariaLabel={`Metrics for ${scene.format.name}`}
        className="family-metrics-pill"
        density={density}
        isActive={isActive}
        onClick={handleClick}
        scene={scene}
        showBaseline={false}
        style={pillStyle}
      />
    );
  }
);

FamilyMetricsPill.displayName = "FamilyMetricsPill";

/**
 * Renders interactive floating metrics islands beneath each artboard in Family View,
 * adapting density and resolving overlaps against artboards and viewport bounds.
 */
export const CadFamilyMetricsOverlay = ({
  placements,
  activeFormatId,
  unit,
  stageWidth,
  viewTransform,
  isPanPassthrough,
  onSelectFormat,
}: CadFamilyMetricsOverlayProps) => {
  const remScale = useRemScale();

  const cardsToRender = useMemo(
    () =>
      projectFamilyMetricsCards({
        placements,
        activeFormatId,
        unit,
        stageWidth,
        viewTransform,
        remScale,
      }),
    [placements, activeFormatId, unit, stageWidth, viewTransform, remScale]
  );

  return (
    <section
      aria-label="Per-artboard grid metrics"
      className={`cad-family-metrics-overlay ${isPanPassthrough ? "is-pan-passthrough" : ""}`}
    >
      {cardsToRender.map(({ placement, density, centerX, topPx, isActive }) => (
        <FamilyMetricsPill
          centerX={centerX}
          density={density}
          isActive={isActive}
          key={placement.sc.format.id}
          onSelectFormat={onSelectFormat}
          scene={placement.sc}
          topPx={topPx}
        />
      ))}
    </section>
  );
};
