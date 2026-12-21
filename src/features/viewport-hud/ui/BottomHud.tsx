/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useState } from "react";
import type { GridScene } from "@/entities/grid";
import { HudControlsIsland } from "./HudControlsIsland";
import { HudMetricsIsland } from "./HudMetricsIsland";
import "./BottomHud.css";

interface BottomHudProps {
  isFamily?: boolean;
  onFitView: () => void;
  onZoomReset: () => void;
  scene: GridScene | null;
  zoomLevel: number;
}

export const BottomHud = ({
  zoomLevel,
  scene,
  isFamily = false,
  onZoomReset,
  onFitView,
}: BottomHudProps) => {
  const [metricsExpanded, setMetricsExpanded] = useState(false);
  const handleToggleExpand = useCallback(() => {
    setMetricsExpanded((prev) => !prev);
  }, []);

  return (
    <aside aria-label="Viewport HUD" className="cad-floating-overlay">
      <div
        className={`ui-flex-row cad-floating-row ${isFamily ? "is-family" : ""}`}
      >
        {!isFamily && scene ? (
          <HudMetricsIsland
            collapsible
            isExpanded={metricsExpanded}
            onToggleExpand={handleToggleExpand}
            scene={scene}
          />
        ) : null}

        <HudControlsIsland
          isFamily={isFamily}
          onFitView={onFitView}
          onZoomReset={onZoomReset}
          zoomLevel={zoomLevel}
        />
      </div>
    </aside>
  );
};
