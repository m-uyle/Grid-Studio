/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useEffect, useRef } from "react";

const DRAG_THRESHOLD_PX = 4;

interface Point {
  x: number;
  y: number;
}

interface PointerCoords {
  clientX: number;
  clientY: number;
}

interface PinchMetrics {
  cx: number;
  cy: number;
  dist: number;
}

const computePinchMetrics = (
  pointers: Map<number, PointerCoords>
): PinchMetrics | null => {
  const [p0, p1] = Array.from(pointers.values());
  if (!(p0 && p1)) {
    return null;
  }
  const dx = p1.clientX - p0.clientX;
  const dy = p1.clientY - p0.clientY;
  return {
    dist: Math.hypot(dx, dy),
    cx: (p0.clientX + p1.clientX) / 2,
    cy: (p0.clientY + p1.clientY) / 2,
  };
};

interface UseViewportGesturesOptions {
  endPan: () => void;
  getIsPanning: () => boolean;
  getIsSpaceDown: () => boolean;
  pinchZoomAt: (
    ratio: number,
    clientX: number,
    clientY: number,
    panDx: number,
    panDy: number
  ) => void;
  setIsPanActive: (active: boolean) => void;
  startPan: (clientX: number, clientY: number) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  updatePan: (clientX: number, clientY: number) => boolean;
}

/**
 * Handles mouse panning (middle-click, Alt+click, Space+click) and
 * multi-touch pinch-zoom / two-finger pan gestures on the SVG canvas.
 */
export const useViewportGestures = ({
  svgRef,
  startPan,
  updatePan,
  endPan,
  pinchZoomAt,
  getIsSpaceDown,
  getIsPanning,
  setIsPanActive,
}: UseViewportGesturesOptions) => {
  const activePointersRef = useRef<Map<number, PointerCoords>>(new Map());
  const prevPinchRef = useRef<PinchMetrics | null>(null);
  const pointerDownPosRef = useRef<Point | null>(null);
  const wasPanDragRef = useRef<boolean>(false);
  const panResetRafRef = useRef<number | null>(null);

  const cancelPanReset = useCallback(() => {
    if (panResetRafRef.current !== null) {
      window.cancelAnimationFrame(panResetRafRef.current);
      panResetRafRef.current = null;
    }
  }, []);

  useEffect(() => cancelPanReset, [cancelPanReset]);

  const clearGestures = useCallback(() => {
    activePointersRef.current.clear();
    prevPinchRef.current = null;
    pointerDownPosRef.current = null;
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      wasPanDragRef.current = false;

      if (e.pointerType === "touch") {
        activePointersRef.current.set(e.pointerId, {
          clientX: e.clientX,
          clientY: e.clientY,
        });
        try {
          svgRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on detached targets
        }
        if (activePointersRef.current.size === 2) {
          endPan();
          setIsPanActive(false);
          wasPanDragRef.current = true;
          prevPinchRef.current = computePinchMetrics(activePointersRef.current);
        }
      }

      const isPanTrigger =
        e.button === 1 || (e.button === 0 && (e.altKey || getIsSpaceDown()));

      if (isPanTrigger && activePointersRef.current.size < 2) {
        e.preventDefault();
        wasPanDragRef.current = true;
        startPan(e.clientX, e.clientY);
        setIsPanActive(true);
        try {
          svgRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on detached targets
        }
      }
    },
    [endPan, getIsSpaceDown, setIsPanActive, startPan, svgRef]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (pointerDownPosRef.current) {
        const dist = Math.hypot(
          e.clientX - pointerDownPosRef.current.x,
          e.clientY - pointerDownPosRef.current.y
        );
        if (dist > DRAG_THRESHOLD_PX) {
          wasPanDragRef.current = true;
        }
      }

      if (
        e.pointerType === "touch" &&
        activePointersRef.current.has(e.pointerId)
      ) {
        activePointersRef.current.set(e.pointerId, {
          clientX: e.clientX,
          clientY: e.clientY,
        });
        if (activePointersRef.current.size >= 2) {
          const nextPinch = computePinchMetrics(activePointersRef.current);
          if (
            nextPinch &&
            prevPinchRef.current &&
            prevPinchRef.current.dist > DRAG_THRESHOLD_PX
          ) {
            const ratio = nextPinch.dist / prevPinchRef.current.dist;
            const panDx = nextPinch.cx - prevPinchRef.current.cx;
            const panDy = nextPinch.cy - prevPinchRef.current.cy;
            pinchZoomAt(ratio, nextPinch.cx, nextPinch.cy, panDx, panDy);
          }
          prevPinchRef.current = nextPinch;
          return;
        }
      }
      updatePan(e.clientX, e.clientY);
    },
    [pinchZoomAt, updatePan]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      pointerDownPosRef.current = null;
      if (e.pointerType === "touch") {
        activePointersRef.current.delete(e.pointerId);
        prevPinchRef.current =
          activePointersRef.current.size < 2
            ? null
            : computePinchMetrics(activePointersRef.current);
        try {
          svgRef.current?.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture release errors
        }
      }
      if (getIsPanning()) {
        endPan();
        setIsPanActive(false);
        try {
          svgRef.current?.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture release errors
        }
      }
      if (wasPanDragRef.current) {
        cancelPanReset();
        panResetRafRef.current = window.requestAnimationFrame(() => {
          panResetRafRef.current = null;
          wasPanDragRef.current = false;
        });
      }
    },
    [cancelPanReset, endPan, getIsPanning, setIsPanActive, svgRef]
  );

  const consumePanInteraction = useCallback((): boolean => {
    if (wasPanDragRef.current || getIsSpaceDown() || getIsPanning()) {
      wasPanDragRef.current = false;
      return true;
    }
    return false;
  }, [getIsPanning, getIsSpaceDown]);

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    clearGestures,
    consumePanInteraction,
  };
};
