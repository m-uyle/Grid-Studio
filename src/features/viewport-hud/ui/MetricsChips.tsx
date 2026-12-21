/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type GridScene, MM_PER_PT, r2, roundHalfStep } from "@/entities/grid";
import {
  formatBaselineCadence,
  formatMarginsText,
  type MetricsIslandDensity,
} from "../model/metrics-island";

interface MetricsChipsProps {
  collapsible: boolean;
  density: MetricsIslandDensity;
  scene: GridScene;
  showBaseline: boolean;
}

/** Renders the grid, module, gutter, margin, and baseline metric chips. */
export const MetricsChips = ({
  scene,
  density,
  collapsible,
  showBaseline,
}: MetricsChipsProps) => {
  const u = scene.format.unit;
  const bStepDisplay =
    u === "mm"
      ? `${roundHalfStep(scene.baseline.step / MM_PER_PT)}pt`
      : `${r2(scene.baseline.step)}px`;
  const colsCount = scene.columns.length;
  const rowsCount = scene.rows.length;
  const totalMods = colsCount * rowsCount;
  const sep = density === "full" ? " × " : "×";
  const aspectText = Number.isFinite(scene.modAspect)
    ? scene.modAspect.toFixed(2)
    : "0.00";
  const padText = formatMarginsText(scene.margins, u, density);
  const baselineCadenceLabel = formatBaselineCadence(scene);

  return (
    <>
      <span className="bottom-hud-chip">
        <span className="bottom-hud-caption">Grid</span>
        <span className="bottom-hud-data">
          {density === "full" ? (
            <>
              {colsCount} Cols, {rowsCount} Rows{" "}
              <span className="bottom-hud-ratio">
                ({collapsible ? totalMods : `${totalMods} modules`})
              </span>
            </>
          ) : (
            <>
              {colsCount}c × {rowsCount}r{" "}
              <span className="bottom-hud-ratio">({totalMods})</span>
            </>
          )}
        </span>
      </span>

      <span className="bottom-hud-chip">
        <span className="bottom-hud-caption">Mod</span>
        <span className="bottom-hud-data">
          {r2(scene.cellW)}
          {sep}
          {r2(scene.cellH)} {u}{" "}
          <span className="bottom-hud-ratio">({aspectText})</span>
        </span>
      </span>

      <span className="bottom-hud-chip">
        <span className="bottom-hud-caption">Gutters</span>
        <span className="bottom-hud-data">
          {r2(scene.gutterX)}
          {sep}
          {r2(scene.gutterY)} {u}
        </span>
      </span>

      <span className="bottom-hud-chip">
        <span className="bottom-hud-caption">Margins</span>
        <span className="bottom-hud-data">{padText}</span>
      </span>

      {showBaseline ? (
        <span className="bottom-hud-chip">
          <span className="bottom-hud-caption">Baseline</span>
          <span className="bottom-hud-data">
            {bStepDisplay}{" "}
            <span className="bottom-hud-ratio">({baselineCadenceLabel})</span>
          </span>
        </span>
      ) : null}
    </>
  );
};
