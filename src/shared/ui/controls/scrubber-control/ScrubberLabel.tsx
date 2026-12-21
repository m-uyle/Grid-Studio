/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useEffect, useRef } from "react";

interface ScrubberLabelProps {
  accessibleName?: string;
  isHidden: boolean;
  isLocked: boolean;
  label: string;
  onToggleLock?: () => void;
  onToggleVisibility?: () => void;
}

const DOUBLE_CLICK_DELAY_MS = 180;

const clearPendingTimer = (timerRef: React.RefObject<number | null>) => {
  if (timerRef.current !== null) {
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }
};

const stopPointerPropagation = (e: React.PointerEvent<HTMLButtonElement>) => {
  e.stopPropagation();
};

const getLabelTooltip = (
  isLocked: boolean,
  isHidden: boolean,
  hasLockToggle: boolean,
  hasVisibilityToggle: boolean
): string => {
  if (!hasLockToggle && hasVisibilityToggle) {
    return isHidden ? "Click to show" : "Click to hide";
  }
  if (isLocked) {
    return "Click to unlock";
  }
  if (hasVisibilityToggle) {
    return isHidden
      ? "Click to lock, double-click to show"
      : "Click to lock, double-click to hide";
  }
  return "Click to lock";
};

const buildLabelClassName = (isLocked: boolean, isHidden: boolean): string => {
  const classes = ["scrubber-label", "is-interactive"];
  if (isLocked) {
    classes.push("is-locked");
  }
  if (isHidden) {
    classes.push("is-hidden");
  }
  return classes.join(" ");
};

/**
 * Interactive parameter label supporting click-to-lock, double-click visibility toggle,
 * and a keyboard-accessible sr-only visibility button.
 */
export const ScrubberLabel = ({
  label,
  accessibleName,
  isLocked,
  isHidden,
  onToggleLock,
  onToggleVisibility,
}: ScrubberLabelProps) => {
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => () => clearPendingTimer(clickTimerRef), []);

  const hasLockToggle = Boolean(onToggleLock);
  const hasVisibilityToggle = Boolean(onToggleVisibility);
  const targetName = accessibleName?.trim() || "value";
  const lockLabel = isLocked ? `Unlock ${targetName}` : `Lock ${targetName}`;
  const visibilityLabel = isHidden
    ? `Show ${targetName}`
    : `Hide ${targetName}`;

  const handleLabelClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    if (!onToggleLock) {
      onToggleVisibility?.();
      return;
    }

    if (!onToggleVisibility || e.detail === 0) {
      clearPendingTimer(clickTimerRef);
      onToggleLock();
      return;
    }

    // Defer single-click lock when double-click visibility is also active to avoid toggling lock twice.
    clearPendingTimer(clickTimerRef);
    if (e.detail === 1) {
      clickTimerRef.current = window.setTimeout(() => {
        clickTimerRef.current = null;
        onToggleLock();
      }, DOUBLE_CLICK_DELAY_MS);
    }
  };

  const handleLabelDoubleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    clearPendingTimer(clickTimerRef);
    onToggleVisibility?.();
  };

  const isVisibilityOnly = !hasLockToggle && hasVisibilityToggle;
  const primaryAriaLabel = isVisibilityOnly ? visibilityLabel : lockLabel;
  const primaryPressed = isVisibilityOnly ? isHidden : isLocked;

  return (
    <>
      <button
        aria-label={primaryAriaLabel}
        aria-pressed={primaryPressed}
        className={buildLabelClassName(isLocked, isHidden)}
        data-tooltip={getLabelTooltip(
          isLocked,
          isHidden,
          hasLockToggle,
          hasVisibilityToggle
        )}
        onClick={handleLabelClick}
        onDoubleClick={
          hasLockToggle && hasVisibilityToggle
            ? handleLabelDoubleClick
            : undefined
        }
        onPointerDown={stopPointerPropagation}
        type="button"
      >
        {label}
      </button>
      {hasLockToggle && hasVisibilityToggle ? (
        <button
          aria-label={visibilityLabel}
          aria-pressed={isHidden}
          className="scrubber-vis-sr-btn sr-only"
          onClick={onToggleVisibility}
          onPointerDown={stopPointerPropagation}
          type="button"
        >
          {visibilityLabel}
        </button>
      ) : null}
    </>
  );
};
