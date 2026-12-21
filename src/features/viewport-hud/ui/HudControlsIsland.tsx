/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { FamilyScaleIsland } from "./FamilyScaleIsland";
import "./HudPrimitives.css";
import "./HudControlsIsland.css";

interface HudControlsIslandProps {
  isFamily?: boolean;
  onFitView: () => void;
  onZoomReset: () => void;
  zoomLevel: number;
}

export const HudControlsIsland = ({
  zoomLevel,
  isFamily = false,
  onZoomReset,
  onFitView,
}: HudControlsIslandProps) => {
  const zoomPercent = Number.isFinite(zoomLevel)
    ? Math.round(zoomLevel * 100)
    : 100;

  return (
    <div className="hud-right-islands">
      {isFamily ? <FamilyScaleIsland /> : null}

      <section
        aria-label="Zoom controls"
        className="floating-island island-zoom ui-scroll-hidden"
      >
        <div className="hud-zoom-group">
          <button
            aria-label={`${zoomPercent}% — Reset zoom to 100%`}
            className="hud-ctrl-btn ui-focus-inset hud-zoom-val"
            onClick={onZoomReset}
            type="button"
          >
            {zoomPercent}%
          </button>
          <button
            aria-label="Fit to viewport"
            className="hud-ctrl-btn ui-focus-inset hud-zoom-fit"
            onClick={onFitView}
            type="button"
          >
            Fit
          </button>
        </div>
      </section>
    </div>
  );
};
