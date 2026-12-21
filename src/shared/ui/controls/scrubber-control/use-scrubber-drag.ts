/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { getRemScale } from "../../../lib";
import { calcPxPerStep, stepFromValue } from "./scrubber-math";
import type { ScrubberInteractionBase } from "./scrubber-types";

const SCRUBBER_SPEED_FAST = 5;
const SCRUBBER_SPEED_FINE = 0.25;
const SCRUBBER_SPEED_NORMAL = 1;
const TOUCH_TAP_THRESHOLD_PX = 4;

interface UseScrubberDragOptions extends ScrubberInteractionBase {
  sliderRef: React.RefObject<HTMLSpanElement | null>;
}

interface UseScrubberDragResult {
  handlePointerCancel: (e: React.PointerEvent<HTMLSpanElement>) => void;
  handlePointerDown: (e: React.PointerEvent<HTMLSpanElement>) => void;
  handlePointerMove: (e: React.PointerEvent<HTMLSpanElement>) => void;
  handlePointerUp: (e: React.PointerEvent<HTMLSpanElement>) => void;
  isScrubbing: boolean;
  resetScrub: () => void;
}

interface DragSession {
  active: boolean;
  anchorVal: number;
  anchorX: number;
  initialVal: number;
  lastSpeed: number;
  pointerId: number;
  pxPerStep: number;
  startX: number;
  startY: number;
}

const getDragSpeed = (shiftKey: boolean, altKey: boolean): number => {
  if (shiftKey) {
    return SCRUBBER_SPEED_FAST;
  }
  if (altKey) {
    return SCRUBBER_SPEED_FINE;
  }
  return SCRUBBER_SPEED_NORMAL;
};

/**
 * Manages horizontal pointer-drag scrubbing with pointer capture and touch tap-to-edit.
 */
export const useScrubberDrag = (
  options: UseScrubberDragOptions
): UseScrubberDragResult => {
  const [isScrubbing, setIsScrubbing] = useState(false);
  // Keep latest props in a ref so pointer handlers keep stable identities across drag steps.
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  // Synchronous session flag prevents double-commit if pointerup and lostpointercapture fire in one tick.
  const dragRef = useRef<DragSession>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    anchorX: 0,
    anchorVal: 0,
    initialVal: 0,
    lastSpeed: SCRUBBER_SPEED_NORMAL,
    pxPerStep: 1,
  });

  const resetScrub = useCallback(() => {
    const session = dragRef.current;
    if (session.active) {
      session.active = false;
      try {
        optionsRef.current.sliderRef.current?.releasePointerCapture(
          session.pointerId
        );
      } catch {
        // Ignore release failure when capture was already lost.
      }
    }
    setIsScrubbing(false);
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      const {
        value,
        min,
        max,
        step,
        isLocked,
        isEditing,
        currentValRef,
        sliderRef,
      } = optionsRef.current;

      if (isLocked || isEditing || e.button !== 0 || dragRef.current.active) {
        return;
      }
      e.preventDefault();
      sliderRef.current?.focus({ preventScroll: true });
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        anchorX: e.clientX,
        anchorVal: value,
        initialVal: value,
        lastSpeed: getDragSpeed(e.shiftKey, e.altKey),
        // Cache rem scale on pointerdown to avoid getComputedStyle on every pointermove.
        pxPerStep: calcPxPerStep(min, max, step, getRemScale()),
      };
      setIsScrubbing(true);
      currentValRef.current = value;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic or detached targets.
      }
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      const session = dragRef.current;
      const { min, max, step, isLocked, currentValRef, onChange } =
        optionsRef.current;
      if (!session.active || e.pointerId !== session.pointerId || isLocked) {
        return;
      }
      const speed = getDragSpeed(e.shiftKey, e.altKey);
      if (speed !== session.lastSpeed) {
        // Rebase anchor when modifier speed changes mid-drag to prevent value jumps.
        session.anchorX = e.clientX;
        session.anchorVal = currentValRef.current;
        session.lastSpeed = speed;
      }
      const dx = e.clientX - session.anchorX;
      const wholeSteps = Math.trunc((dx / session.pxPerStep) * speed);
      const next =
        wholeSteps === 0
          ? session.anchorVal
          : stepFromValue(session.anchorVal, wholeSteps, min, max, step);
      if (next !== currentValRef.current) {
        currentValRef.current = next;
        onChange(next, false);
      }
    },
    []
  );

  const finishPointerSession = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>, allowTapEdit: boolean) => {
      const session = dragRef.current;
      if (!session.active || e.pointerId !== session.pointerId) {
        return;
      }
      session.active = false;
      setIsScrubbing(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release failure when capture was already lost.
      }
      const { isLocked, currentValRef, onChange, onOpenEdit } =
        optionsRef.current;
      if (isLocked) {
        return;
      }
      if (currentValRef.current !== session.initialVal) {
        onChange(currentValRef.current, true);
      } else if (
        allowTapEdit &&
        e.pointerType === "touch" &&
        Math.hypot(e.clientX - session.startX, e.clientY - session.startY) <
          TOUCH_TAP_THRESHOLD_PX
      ) {
        onOpenEdit();
      }
    },
    []
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      finishPointerSession(e, true);
    },
    [finishPointerSession]
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      finishPointerSession(e, false);
    },
    [finishPointerSession]
  );

  return {
    isScrubbing,
    resetScrub,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
  };
};
