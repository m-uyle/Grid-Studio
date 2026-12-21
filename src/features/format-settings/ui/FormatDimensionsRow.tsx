/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useId } from "react";
import { FlipIcon } from "@/shared/icons";
import { ScrubberControl } from "@/shared/ui";
import "./FormatDimensionsRow.css";

interface FormatDimensionsRowProps {
  cadenceUnitLabel: string;
  height: number;
  isGridSnapped: boolean;
  isSquare: boolean;
  maxDim: number;
  minDim: number;
  onFlip: () => void;
  onHeightChange: (value: number, commit: boolean) => void;
  onToggleCadence: () => void;
  onTogglePrintSpread: () => void;
  onWidthChange: (value: number, commit: boolean) => void;
  printSpread: boolean;
  step: number;
  unit: "px" | "mm";
  width: number;
}

/**
 * Width/Height scrubbers, orientation flip button, and Web cadence / Print spread toggle.
 */
export const FormatDimensionsRow = ({
  cadenceUnitLabel,
  height,
  isGridSnapped,
  isSquare,
  maxDim,
  minDim,
  onFlip,
  onHeightChange,
  onToggleCadence,
  onTogglePrintSpread,
  onWidthChange,
  printSpread,
  step,
  unit,
  width,
}: FormatDimensionsRowProps) => {
  const flipBtnId = useId();

  return (
    <div className="format-params-row">
      <div className="format-dims-group">
        <ScrubberControl
          aria-label="Canvas width"
          label="W"
          max={maxDim}
          min={minDim}
          onChange={onWidthChange}
          step={step}
          title="Canvas width"
          value={width}
        />
        <button
          aria-label="Rotate canvas"
          className="format-flip-btn ui-focus-inset"
          disabled={isSquare}
          id={flipBtnId}
          onClick={onFlip}
          type="button"
        >
          <FlipIcon />
        </button>
        <ScrubberControl
          aria-label="Canvas height"
          label="H"
          max={maxDim}
          min={minDim}
          onChange={onHeightChange}
          step={step}
          title="Canvas height"
          value={height}
        />
      </div>

      <div className="format-unit-slot">
        {unit === "px" ? (
          <button
            aria-label={`${cadenceUnitLabel} Base Unit`}
            aria-pressed={isGridSnapped}
            className={`format-unit-btn ui-focus-inset ${isGridSnapped ? "is-active" : ""}`}
            data-tooltip={
              isGridSnapped
                ? `Base unit: ${cadenceUnitLabel} snap active (click for Free)`
                : `Base unit: Free (click to snap to ${cadenceUnitLabel})`
            }
            onClick={onToggleCadence}
            type="button"
          >
            <span className="format-unit-label">Unit</span>
            <span className="format-unit-value">
              {isGridSnapped ? cadenceUnitLabel : "Free"}
            </span>
          </button>
        ) : (
          <button
            aria-label="Facing pages spread"
            aria-pressed={printSpread}
            className={`format-unit-btn ui-focus-inset ${printSpread ? "is-active" : ""}`}
            data-tooltip="Toggle between Single page and Two-page facing spread"
            onClick={onTogglePrintSpread}
            type="button"
          >
            <span className="format-unit-label">Pages</span>
            <span className="format-unit-value">
              {printSpread ? "Spread" : "Single"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
