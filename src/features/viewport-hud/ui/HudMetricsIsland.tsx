/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type CSSProperties, type SyntheticEvent, useId } from "react";
import type { GridScene } from "@/entities/grid";
import { ChevronRightIcon } from "@/shared/icons";
import {
  buildIslandClassNames,
  type MetricsIslandDensity,
} from "../model/metrics-island";
import { useDrawerScrollFade } from "../model/use-drawer-scroll-fade";
import { MetricsChips } from "./MetricsChips";
import "./HudPrimitives.css";
import "./HudMetricsIsland.css";

interface HudMetricsIslandProps {
  ariaLabel?: string;
  className?: string;
  collapsible?: boolean;
  density?: MetricsIslandDensity;
  isActive?: boolean;
  isExpanded?: boolean;
  onClick?: (e: SyntheticEvent<HTMLElement>) => void;
  onToggleExpand?: () => void;
  scene: GridScene;
  showBaseline?: boolean;
  style?: CSSProperties;
}

export const HudMetricsIsland = ({
  scene,
  showBaseline = true,
  density = "full",
  isActive = false,
  collapsible = false,
  isExpanded = true,
  onToggleExpand,
  className = "",
  style,
  onClick,
  ariaLabel,
}: HudMetricsIslandProps) => {
  const drawerId = useId();
  const { canScrollLeft, canScrollRight, drawerRef, updateDrawerScroll } =
    useDrawerScrollFade(collapsible, isExpanded);

  const islandClassNames = buildIslandClassNames({
    density,
    isActive,
    collapsible,
    isExpanded,
    className,
  });

  const chipsContent = (
    <MetricsChips
      collapsible={collapsible}
      density={density}
      scene={scene}
      showBaseline={showBaseline}
    />
  );

  if (onClick && !collapsible) {
    return (
      <button
        aria-label={ariaLabel}
        className={islandClassNames}
        onClick={onClick}
        style={style}
        type="button"
      >
        {chipsContent}
      </button>
    );
  }

  return (
    <section aria-label={ariaLabel} className={islandClassNames} style={style}>
      {collapsible ? (
        <>
          <button
            aria-controls={drawerId}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Hide metrics" : "Show metrics"}
            className="hud-ctrl-btn ui-focus-inset hud-metrics-toggle"
            onClick={onToggleExpand}
            type="button"
          >
            <span>Metrics</span>
            <ChevronRightIcon className="hud-metrics-arrow" />
          </button>

          <div
            aria-hidden={!isExpanded}
            className={`hud-metrics-drawer ui-scroll-hidden ${isExpanded ? "is-open" : ""} ${
              canScrollLeft ? "can-scroll-left" : ""
            } ${canScrollRight ? "can-scroll-right" : ""}`}
            id={drawerId}
            inert={!isExpanded}
            onScroll={updateDrawerScroll}
            ref={drawerRef}
          >
            <div className="hud-metrics-drawer-inner">{chipsContent}</div>
          </div>
        </>
      ) : (
        chipsContent
      )}
    </section>
  );
};
