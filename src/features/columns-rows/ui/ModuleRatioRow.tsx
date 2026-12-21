/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback } from "react";
import { r2 } from "@/entities/grid";
import { Button } from "@/shared/ui";
import "./ModuleRatioRow.css";

export interface ModuleRatioRowProps {
  canonicalRatio: string | null;
  cellH: number;
  cellW: number;
  isHidden: boolean;
  isSquare: boolean;
  modAspect: number;
  onFitSquare: () => void;
  onToggleVisibility: () => void;
  unit: string;
}

/** Displays module aspect ratio, canonical proportion badge, and 1:1 square fit action. */
export const ModuleRatioRow = ({
  canonicalRatio,
  cellH,
  cellW,
  isHidden,
  isSquare,
  modAspect,
  onFitSquare,
  onToggleVisibility,
  unit,
}: ModuleRatioRowProps) => {
  const handleLabelKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onToggleVisibility();
      }
    },
    [onToggleVisibility]
  );

  const canonicalSuffix = canonicalRatio ? `, ≈ ${canonicalRatio}` : "";

  return (
    <div className="ui-flex-row grid-module-row">
      <button
        aria-label="Hide module fills"
        aria-pressed={isHidden}
        className={`ui-layer-label ${isHidden ? "is-layer-hidden" : ""}`}
        data-tooltip={
          isHidden
            ? "Double-click to show module fills"
            : "Double-click to hide module fills"
        }
        onDoubleClick={onToggleVisibility}
        onKeyDown={handleLabelKeyDown}
        type="button"
      >
        Module
      </button>
      <div className="grid-module-controls">
        <span
          className="grid-module-ratio"
          data-tooltip={`Module: ${r2(cellW)}×${r2(cellH)} ${unit} (ratio ${modAspect.toFixed(2)}${canonicalSuffix})`}
        >
          <span>{modAspect.toFixed(2)}</span>
          {canonicalRatio ? (
            <span className="grid-module-canon">{canonicalRatio}</span>
          ) : null}
        </span>
        <Button
          active={isSquare}
          aria-description={`Module: ${r2(cellW)}×${r2(cellH)} ${unit}, ratio ${modAspect.toFixed(2)}${canonicalSuffix}`}
          aria-label="Fit square 1:1 module"
          aria-pressed={isSquare}
          data-tooltip="Fit rows & vertical margins to a 1:1 square module (lock margins for rows only)"
          isNested
          onClick={onFitSquare}
          size="xs"
          variant="ghost"
        >
          {isSquare ? "1:1" : "Fit 1:1"}
        </Button>
      </div>
    </div>
  );
};
