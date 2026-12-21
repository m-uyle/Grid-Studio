/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { KeyboardEvent } from "react";
import { useCallback, useLayoutEffect, useRef } from "react";
import { getSnappedMax, stepFromValue } from "./scrubber-math";
import type { ScrubberInteractionBase } from "./scrubber-types";

const PAGE_STEP_MULTIPLIER = 10;
const SHIFT_STEP_MULTIPLIER = 10;

const KEY_STEP_DIRECTION: ReadonlyMap<string, number> = new Map([
  ["ArrowUp", 1],
  ["ArrowRight", 1],
  ["ArrowDown", -1],
  ["ArrowLeft", -1],
  ["PageUp", PAGE_STEP_MULTIPLIER],
  ["PageDown", -PAGE_STEP_MULTIPLIER],
]);

const SHIFT_ARROW_SHORTCUTS = [
  "Shift+ArrowUp",
  "Shift+ArrowRight",
  "Shift+ArrowDown",
  "Shift+ArrowLeft",
] as const;

const BOUNDARY_AND_EDIT_KEYS = ["Home", "End", "Enter", "F2"] as const;

export const SCRUBBER_KEY_SHORTCUTS = [
  ...KEY_STEP_DIRECTION.keys(),
  ...SHIFT_ARROW_SHORTCUTS,
  ...BOUNDARY_AND_EDIT_KEYS,
].join(" ");

/**
 * Provides ARIA slider keyboard navigation with deferred commit on key-repeat release.
 */
export const useScrubberKeyboard = (options: ScrubberInteractionBase) => {
  // Keep latest props in a ref so keyboard handlers keep stable identities across value changes.
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });
  const didRepeatRef = useRef<boolean>(false);

  const resetRepeat = useCallback(() => {
    didRepeatRef.current = false;
  }, []);

  const commitIfRepeating = useCallback(() => {
    if (!didRepeatRef.current) {
      return;
    }
    didRepeatRef.current = false;
    const { isLocked, currentValRef, onChange } = optionsRef.current;
    if (!isLocked) {
      onChange(currentValRef.current, true);
    }
  }, []);

  const applyBoundaryKey = useCallback((key: string) => {
    const { value, min, max, step, currentValRef, onChange } =
      optionsRef.current;
    const target = key === "Home" ? min : getSnappedMax(min, max, step);
    const wasRepeating = didRepeatRef.current;
    didRepeatRef.current = false;
    if (target !== value || wasRepeating) {
      currentValRef.current = target;
      onChange(target, true);
    }
  }, []);

  const applyStepKey = useCallback(
    (baseDir: number, shiftKey: boolean, repeat: boolean) => {
      const { value, min, max, step, currentValRef, onChange } =
        optionsRef.current;
      const mult =
        shiftKey && Math.abs(baseDir) === 1 ? SHIFT_STEP_MULTIPLIER : 1;
      const origin = repeat ? currentValRef.current : value;
      const next = stepFromValue(origin, baseDir * mult, min, max, step);
      if (next !== origin) {
        didRepeatRef.current = repeat;
        currentValRef.current = next;
        onChange(next, !repeat);
      } else if (!repeat && didRepeatRef.current) {
        didRepeatRef.current = false;
        onChange(origin, true);
      }
    },
    []
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const { isLocked, isEditing, onOpenEdit } = optionsRef.current;
      if (isLocked || isEditing || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (e.key === "Enter" || e.key === "F2") {
        e.preventDefault();
        e.stopPropagation();
        onOpenEdit();
        return;
      }
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        applyBoundaryKey(e.key);
        return;
      }
      const baseDir = KEY_STEP_DIRECTION.get(e.key);
      if (baseDir !== undefined) {
        e.preventDefault();
        applyStepKey(baseDir, e.shiftKey, e.repeat);
      }
    },
    [applyBoundaryKey, applyStepKey]
  );

  const handleKeyUp = useCallback(
    (e: KeyboardEvent) => {
      const { isLocked, isEditing } = optionsRef.current;
      if (isLocked || isEditing) {
        return;
      }
      if (KEY_STEP_DIRECTION.has(e.key)) {
        commitIfRepeating();
      }
    },
    [commitIfRepeating]
  );

  const handleBlur = useCallback(() => {
    commitIfRepeating();
  }, [commitIfRepeating]);

  return {
    resetRepeat,
    handleKeyDown,
    handleKeyUp,
    handleBlur,
  };
};
