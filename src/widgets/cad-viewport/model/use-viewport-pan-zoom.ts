/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { getRemScale, isMobileViewport } from "@/shared/lib";
import {
  clampScale,
  computeFitTransform,
  computeWheelZoomFactor,
  createViewTransform,
  normalizeWheelDelta,
  snapSteppedScale,
  type ViewTransform,
  zoomAroundAnchor,
} from "./viewport-math";

export type { ViewTransform } from "./viewport-math";

export interface UseViewportPanZoomOptions {
  boxRef: React.RefObject<HTMLDivElement | null>;
  contentHeight: number;
  contentWidth: number;
  extraPadBottom?: number;
  getTopClearance?: (boxRect: DOMRect) => number;
}

interface ViewportInternalState {
  isPanning: boolean;
  scale: number;
  spaceDown: boolean;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
}

/**
 * Manages 2D pan/zoom state, wheel/pinch gestures, fit-to-screen, and resize compensation
 * for the CAD viewport canvas.
 */
export const useViewportPanZoom = ({
  contentWidth,
  contentHeight,
  boxRef,
  extraPadBottom = 0,
  getTopClearance,
}: UseViewportPanZoomOptions) => {
  const [viewTransform, setViewTransform] = useState<ViewTransform>({
    scale: 1,
    tx: 0,
    ty: 0,
  });
  const isAutoFittedRef = useRef<boolean>(true);
  const rafIdRef = useRef<number | null>(null);

  const viewRef = useRef<ViewportInternalState>({
    scale: 1,
    tx: 0,
    ty: 0,
    isPanning: false,
    sx: 0,
    sy: 0,
    spaceDown: false,
  });

  const cancelPendingCommit = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  useEffect(() => cancelPendingCommit, [cancelPendingCommit]);

  const readCurrentTransform = useCallback(
    (): ViewTransform => ({
      scale: viewRef.current.scale,
      tx: viewRef.current.tx,
      ty: viewRef.current.ty,
    }),
    []
  );

  const commitTransform = useCallback(
    (nextTransform: ViewTransform, immediate = true) => {
      viewRef.current.scale = nextTransform.scale;
      viewRef.current.tx = nextTransform.tx;
      viewRef.current.ty = nextTransform.ty;

      if (immediate) {
        cancelPendingCommit();
        setViewTransform(nextTransform);
        return;
      }

      if (rafIdRef.current !== null) {
        return;
      }
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        setViewTransform(readCurrentTransform());
      });
    },
    [cancelPendingCommit, readCurrentTransform]
  );

  const fitToScreen = useCallback(
    (w: number, h: number) => {
      const box = boxRef.current;
      if (!box) {
        return;
      }
      const rect = box.getBoundingClientRect();
      const topClearance = getTopClearance ? getTopClearance(rect) : 0;
      const nextTransform = computeFitTransform({
        boxWidth: rect.width,
        boxHeight: rect.height,
        contentWidth: w,
        contentHeight: h,
        uiScale: getRemScale(),
        isMobile: isMobileViewport(),
        extraPadBottom,
        topClearance,
      });
      if (!nextTransform) {
        return;
      }
      isAutoFittedRef.current = true;
      commitTransform(nextTransform);
    },
    [boxRef, extraPadBottom, getTopClearance, commitTransform]
  );

  const zoomTo100 = useCallback(() => {
    const box = boxRef.current;
    if (!box) {
      return;
    }
    const rect = box.getBoundingClientRect();
    isAutoFittedRef.current = false;
    commitTransform({
      scale: 1,
      tx: Math.round((rect.width - contentWidth) / 2),
      ty: Math.round((rect.height - contentHeight) / 2),
    });
  }, [boxRef, contentWidth, contentHeight, commitTransform]);

  const stepZoom = useCallback(
    (multiplier: number) => {
      const box = boxRef.current;
      if (!(box && Number.isFinite(multiplier)) || multiplier <= 0) {
        return;
      }
      const rect = box.getBoundingClientRect();
      const prevScale = viewRef.current.scale;
      if (!(prevScale > 0)) {
        return;
      }
      const nextScale = snapSteppedScale(prevScale, multiplier);
      const nextTransform = zoomAroundAnchor(
        viewRef.current,
        nextScale,
        rect.width / 2,
        rect.height / 2
      );
      isAutoFittedRef.current = false;
      commitTransform(nextTransform);
    },
    [boxRef, commitTransform]
  );

  const applyHorizontalWheelPan = useCallback(
    (rawDx: number, rawDy: number, shiftKey: boolean) => {
      const dx = shiftKey && rawDx === 0 ? rawDy : rawDx;
      if (!Number.isFinite(dx) || dx === 0) {
        return;
      }
      isAutoFittedRef.current = false;
      const nextTransform = createViewTransform(
        viewRef.current.scale,
        viewRef.current.tx - dx,
        viewRef.current.ty
      );
      commitTransform(nextTransform, false);
    },
    [commitTransform]
  );

  const applyWheelZoom = useCallback(
    (
      box: HTMLDivElement,
      rawDy: number,
      clientX: number,
      clientY: number,
      isModifierZoom: boolean
    ) => {
      if (!Number.isFinite(rawDy) || rawDy === 0) {
        return;
      }
      const prevScale = viewRef.current.scale;
      if (!(prevScale > 0)) {
        return;
      }
      const zoomFactor = computeWheelZoomFactor(rawDy, isModifierZoom);
      const nextScale = clampScale(prevScale * zoomFactor);
      if (nextScale === prevScale) {
        return;
      }
      isAutoFittedRef.current = false;
      const rect = box.getBoundingClientRect();
      const nextTransform = zoomAroundAnchor(
        viewRef.current,
        nextScale,
        clientX - rect.left,
        clientY - rect.top
      );
      commitTransform(nextTransform, false);
    },
    [commitTransform]
  );

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      const box = boxRef.current;
      if (!box) {
        return;
      }

      const { dx: rawDx, dy: rawDy } = normalizeWheelDelta(e, box.clientHeight);
      const isModifierZoom = e.ctrlKey || e.metaKey;
      // Horizontal pan only on Shift+Wheel or explicit horizontal swipe
      const isHorizontalPan =
        !isModifierZoom && (e.shiftKey || Math.abs(rawDx) > Math.abs(rawDy));

      if (isHorizontalPan) {
        applyHorizontalWheelPan(rawDx, rawDy, e.shiftKey);
        return;
      }

      applyWheelZoom(box, rawDy, e.clientX, e.clientY, isModifierZoom);
    },
    [boxRef, applyHorizontalWheelPan, applyWheelZoom]
  );

  const startPan = useCallback((clientX: number, clientY: number) => {
    isAutoFittedRef.current = false;
    viewRef.current.isPanning = true;
    viewRef.current.sx = clientX - viewRef.current.tx;
    viewRef.current.sy = clientY - viewRef.current.ty;
  }, []);

  const updatePan = useCallback(
    (clientX: number, clientY: number) => {
      if (!viewRef.current.isPanning) {
        return false;
      }
      const nextTransform = createViewTransform(
        viewRef.current.scale,
        clientX - viewRef.current.sx,
        clientY - viewRef.current.sy
      );
      commitTransform(nextTransform, false);
      return true;
    },
    [commitTransform]
  );

  const endPan = useCallback(() => {
    viewRef.current.isPanning = false;
    if (rafIdRef.current !== null) {
      commitTransform(readCurrentTransform());
    }
  }, [commitTransform, readCurrentTransform]);

  const setSpaceDown = useCallback((down: boolean) => {
    viewRef.current.spaceDown = down;
  }, []);

  const getIsSpaceDown = useCallback(() => viewRef.current.spaceDown, []);

  const getIsPanning = useCallback(() => viewRef.current.isPanning, []);

  const adjustForResize = useCallback(
    (dx: number, dy: number) => {
      if (
        (dx === 0 && dy === 0) ||
        !Number.isFinite(dx) ||
        !Number.isFinite(dy)
      ) {
        return;
      }
      const nextTransform = createViewTransform(
        viewRef.current.scale,
        viewRef.current.tx + dx,
        viewRef.current.ty + dy
      );
      commitTransform(nextTransform);
    },
    [commitTransform]
  );

  const pinchZoomAt = useCallback(
    (
      ratio: number,
      clientX: number,
      clientY: number,
      panDx: number,
      panDy: number
    ) => {
      const box = boxRef.current;
      if (
        !box ||
        ratio <= 0 ||
        !Number.isFinite(ratio) ||
        !Number.isFinite(clientX) ||
        !Number.isFinite(clientY) ||
        !Number.isFinite(panDx) ||
        !Number.isFinite(panDy)
      ) {
        return;
      }
      const prevScale = viewRef.current.scale;
      if (!(prevScale > 0)) {
        return;
      }
      const nextScale = clampScale(prevScale * ratio);
      const rect = box.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      const nextTransform = zoomAroundAnchor(
        viewRef.current,
        nextScale,
        mx,
        my,
        mx - panDx,
        my - panDy
      );
      if (
        nextTransform.scale === prevScale &&
        nextTransform.tx === viewRef.current.tx &&
        nextTransform.ty === viewRef.current.ty
      ) {
        return;
      }
      isAutoFittedRef.current = false;
      commitTransform(nextTransform, false);
    },
    [boxRef, commitTransform]
  );

  return {
    viewTransform,
    isAutoFittedRef,
    fitToScreen,
    zoomTo100,
    stepZoom,
    handleWheel,
    startPan,
    updatePan,
    endPan,
    setSpaceDown,
    getIsSpaceDown,
    getIsPanning,
    adjustForResize,
    pinchZoomAt,
  };
};
