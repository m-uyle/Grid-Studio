/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LockIcon } from "../../../icons";
import { ScrubberEditInput } from "./ScrubberEditInput";
import { ScrubberLabel } from "./ScrubberLabel";
import { ScrubberSlider } from "./ScrubberSlider";
import type { ScrubberNumericBase } from "./scrubber-types";
import { useScrubberDrag } from "./use-scrubber-drag";
import { useScrubberKeyboard } from "./use-scrubber-keyboard";
import "./ScrubberControl.css";

type ScrubberAccessibleName =
  | { "aria-label": string; label?: string }
  | { "aria-label"?: string; label: string };

type ScrubberControlProps = ScrubberNumericBase &
  ScrubberAccessibleName & {
    actualTooltip?: string;
    actualValue?: number;
    bleedSurface?: boolean;
    className?: string;
    isHidden?: boolean;
    isLocked?: boolean;
    onSnapAdjust?: (entered: number, snapped: number) => void;
    onToggleLock?: () => void;
    onToggleVisibility?: () => void;
    step?: number;
    title?: string;
    unitSuffix?: string;
  };

const formatAriaValueText = (
  shownValue: number,
  unitSuffix: string,
  ariaLabel?: string,
  targetValue?: number
): string => {
  let base: string;
  if (unitSuffix) {
    base = `${shownValue}${unitSuffix}`;
  } else if (ariaLabel) {
    base = `${shownValue} ${ariaLabel.toLowerCase()}`;
  } else {
    base = String(shownValue);
  }
  if (targetValue !== undefined && targetValue !== shownValue) {
    return `${base} (target ${targetValue}${unitSuffix})`;
  }
  return base;
};

interface BuildRootClassNameOptions {
  bleedSurface: boolean;
  className: string;
  isLocked: boolean;
  isScrubbing: boolean;
}

const buildRootClassName = ({
  bleedSurface,
  isScrubbing,
  isLocked,
  className,
}: BuildRootClassNameOptions): string => {
  const classes = ["scrubber-control"];
  if (bleedSurface) {
    classes.push("ui-bleed-surface");
  }
  if (isScrubbing) {
    classes.push("is-scrubbing");
  }
  if (isLocked) {
    classes.push("is-disabled");
  }
  if (className) {
    classes.push(className);
  }
  return classes.join(" ");
};

/**
 * Compact Figma/CAD-style numeric scrubber supporting pointer drag, ARIA slider
 * keyboard navigation, inline numeric/expression editing, and optional lock/visibility toggles.
 *
 * CSS custom properties:
 * - `--scrubber-label-shrink`: flex-shrink factor for `.scrubber-label` (default `1`)
 * - `--ctrl-pad-x`: horizontal padding override (default `var(--space-2)`)
 * - `--bleed-inset`: negative bleed inset when `bleedSurface` is enabled
 */
export const ScrubberControl = ({
  value,
  actualValue,
  actualTooltip,
  min,
  max,
  step = 1,
  unitSuffix = "",
  label,
  bleedSurface = true,
  isLocked = false,
  isHidden = false,
  className = "",
  onChange,
  onToggleLock,
  onToggleVisibility,
  onSnapAdjust,
  title,
  "aria-label": ariaLabel,
}: ScrubberControlProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const sliderRef = useRef<HTMLSpanElement>(null);
  const currentValRef = useRef(value);
  const shouldRestoreFocusRef = useRef(false);

  useEffect(() => {
    currentValRef.current = value;
  }, [value]);

  useEffect(() => {
    if (!isEditing && shouldRestoreFocusRef.current) {
      shouldRestoreFocusRef.current = false;
      sliderRef.current?.focus({ preventScroll: true });
    }
  }, [isEditing]);

  const openInlineEdit = useCallback(() => {
    if (!isLocked) {
      shouldRestoreFocusRef.current = false;
      setIsEditing(true);
    }
  }, [isLocked]);

  const closeInlineEdit = useCallback((restoreFocus = false) => {
    shouldRestoreFocusRef.current = restoreFocus;
    setIsEditing(false);
  }, []);

  const {
    isScrubbing,
    resetScrub,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
  } = useScrubberDrag({
    value,
    min,
    max,
    step,
    isLocked,
    isEditing,
    currentValRef,
    sliderRef,
    onChange,
    onOpenEdit: openInlineEdit,
  });

  const { resetRepeat, handleKeyDown, handleKeyUp, handleBlur } =
    useScrubberKeyboard({
      value,
      min,
      max,
      step,
      isLocked,
      isEditing,
      currentValRef,
      onChange,
      onOpenEdit: openInlineEdit,
    });

  useEffect(() => {
    if (isLocked) {
      resetScrub();
      resetRepeat();
      shouldRestoreFocusRef.current = false;
      setIsEditing(false);
    }
  }, [isLocked, resetRepeat, resetScrub]);

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked || isEditing) {
        return;
      }
      e.preventDefault();
      openInlineEdit();
    },
    [isEditing, isLocked, openInlineEdit]
  );

  const hasActualOverride = actualValue !== undefined && actualValue !== value;
  const shownValue = hasActualOverride ? actualValue : value;
  const isLabelInteractive = Boolean(onToggleLock || onToggleVisibility);
  const accessibleName = ariaLabel || label;
  const formattedValueText = formatAriaValueText(
    shownValue,
    unitSuffix,
    ariaLabel,
    hasActualOverride ? value : undefined
  );
  const controlTooltip = hasActualOverride
    ? title || actualTooltip || "Adjusted value"
    : title || undefined;

  const rootClassName = buildRootClassName({
    bleedSurface,
    isScrubbing,
    isLocked,
    className,
  });

  return (
    <div className={rootClassName} data-tooltip={controlTooltip}>
      {isEditing ? (
        <ScrubberEditInput
          ariaLabel={accessibleName}
          max={max}
          min={min}
          onChange={onChange}
          onClose={closeInlineEdit}
          onSnapAdjust={onSnapAdjust}
          step={step}
          value={value}
        />
      ) : (
        <>
          {label && isLabelInteractive ? (
            <ScrubberLabel
              accessibleName={accessibleName}
              isHidden={isHidden}
              isLocked={isLocked}
              label={label}
              onToggleLock={onToggleLock}
              onToggleVisibility={onToggleVisibility}
            />
          ) : null}

          <span className={`scrubber-value-group ${label ? "is-right" : ""}`}>
            <ScrubberSlider
              accessibleName={accessibleName}
              formattedValueText={formattedValueText}
              hasActualOverride={hasActualOverride}
              inlineLabel={label && !isLabelInteractive ? label : undefined}
              isLocked={isLocked}
              max={max}
              min={min}
              onBlur={handleBlur}
              onDoubleClick={handleDoubleClick}
              onKeyDown={handleKeyDown}
              onKeyUp={handleKeyUp}
              onPointerCancel={handlePointerCancel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              shownValue={shownValue}
              sliderRef={sliderRef}
              unitSuffix={unitSuffix}
              value={value}
            />
          </span>

          {isLocked ? (
            <span aria-hidden="true" className="scrubber-lock-badge">
              <LockIcon />
            </span>
          ) : null}
        </>
      )}
    </div>
  );
};

ScrubberControl.displayName = "ScrubberControl";
