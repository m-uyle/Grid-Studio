/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { KeyboardEvent, MouseEvent, PointerEvent, RefObject } from "react";
import { ActualValueIcon } from "../../../icons";
import { SCRUBBER_KEY_SHORTCUTS } from "./use-scrubber-keyboard";

interface ScrubberSliderProps {
  accessibleName?: string;
  formattedValueText: string;
  hasActualOverride: boolean;
  inlineLabel?: string;
  isLocked: boolean;
  max: number;
  min: number;
  onBlur: () => void;
  onDoubleClick: (e: MouseEvent) => void;
  onKeyDown: (e: KeyboardEvent) => void;
  onKeyUp: (e: KeyboardEvent) => void;
  onPointerCancel: (e: PointerEvent<HTMLSpanElement>) => void;
  onPointerDown: (e: PointerEvent<HTMLSpanElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLSpanElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLSpanElement>) => void;
  shownValue: number;
  sliderRef: RefObject<HTMLSpanElement | null>;
  unitSuffix: string;
  value: number;
}

const buildSliderClassName = (inlineLabel?: string): string =>
  inlineLabel ? "scrubber-text has-inline-label" : "scrubber-text";

/**
 * Interactive ARIA slider hit-area that handles pointer scrubbing, keyboard stepping,
 * and optional non-interactive inline label rendering.
 */
export const ScrubberSlider = ({
  accessibleName,
  formattedValueText,
  hasActualOverride,
  inlineLabel,
  isLocked,
  max,
  min,
  onBlur,
  onDoubleClick,
  onKeyDown,
  onKeyUp,
  onPointerCancel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  shownValue,
  sliderRef,
  unitSuffix,
  value,
}: ScrubberSliderProps) => (
  <span
    aria-disabled={isLocked ? true : undefined}
    aria-keyshortcuts={isLocked ? undefined : SCRUBBER_KEY_SHORTCUTS}
    aria-label={accessibleName}
    aria-valuemax={isLocked ? undefined : max}
    aria-valuemin={isLocked ? undefined : min}
    aria-valuenow={isLocked ? undefined : value}
    aria-valuetext={isLocked ? undefined : formattedValueText}
    className={buildSliderClassName(inlineLabel)}
    onBlur={onBlur}
    onDoubleClick={onDoubleClick}
    onKeyDown={onKeyDown}
    onKeyUp={onKeyUp}
    onLostPointerCapture={onPointerCancel}
    onPointerCancel={onPointerCancel}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    ref={sliderRef}
    role="slider"
    tabIndex={0}
  >
    {inlineLabel ? (
      <span aria-hidden="true" className="scrubber-label">
        {inlineLabel}
      </span>
    ) : null}
    <span className="scrubber-readout">
      {hasActualOverride ? (
        <ActualValueIcon className="scrubber-actual-icon" />
      ) : null}
      <span>
        {shownValue}
        {unitSuffix ? (
          <span className="scrubber-unit">{unitSuffix}</span>
        ) : null}
      </span>
    </span>
  </span>
);
