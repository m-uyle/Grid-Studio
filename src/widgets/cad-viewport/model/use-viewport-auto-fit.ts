/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { GridState } from "@/entities/grid";

interface Bounds {
  height: number;
  width: number;
}

interface UseViewportAutoFitOptions {
  adjustForResize: (dw: number, dh: number) => void;
  boxRef: React.RefObject<HTMLDivElement | null>;
  currentBounds: Bounds;
  fitToScreen: (width: number, height: number) => void;
  isAutoFittedRef: React.RefObject<boolean>;
  isFamily: boolean;
  state: GridState;
}

interface FitContextSnapshot {
  domain: string;
  familyFlipSignature: string;
  familyScaleMode: string;
  familySignature: string;
  formatId: string;
  hasCustomDims: boolean;
  isFamily: boolean;
}

/**
 * Coordinates automatic fit-to-screen behavior on mount, structural layout changes,
 * custom dimension resets, and container resizes.
 */
export const useViewportAutoFit = ({
  boxRef,
  currentBounds,
  state,
  isFamily,
  isAutoFittedRef,
  fitToScreen,
  adjustForResize,
}: UseViewportAutoFitOptions) => {
  const [stageWidth, setStageWidth] = useState(0);
  const latestBoundsRef = useRef<Bounds>(currentBounds);
  const hasFittedRef = useRef<boolean>(false);
  const prevContextRef = useRef<FitContextSnapshot | null>(null);

  useLayoutEffect(() => {
    latestBoundsRef.current = currentBounds;
  }, [currentBounds]);

  const familySignature = state.familyFormatIds.join(",");
  const familyFlipSignature = state.familyFormatIds
    .map((fid) => (state.formatOverrides[fid]?.flipped ? "1" : "0"))
    .join(",");

  const activeOverride = state.formatOverrides[state.formatId];
  const hasCustomDims = Boolean(
    activeOverride?.width || activeOverride?.height
  );

  // Fit on initial mount, structural/format changes, custom-dim resets, or bounds edits while in Fit mode
  useEffect(() => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      hasFittedRef.current = true;
    }

    const prev = prevContextRef.current;
    const isInitial = prev === null;
    const structureChanged =
      prev === null ||
      prev.isFamily !== isFamily ||
      prev.domain !== state.domain ||
      prev.familyScaleMode !== state.familyScaleMode ||
      prev.familySignature !== familySignature ||
      prev.familyFlipSignature !== familyFlipSignature;
    const singleFormatChanged = !isFamily && prev?.formatId !== state.formatId;
    const customDimsCleared = Boolean(prev?.hasCustomDims && !hasCustomDims);

    prevContextRef.current = {
      isFamily,
      domain: state.domain,
      familyScaleMode: state.familyScaleMode,
      familySignature,
      familyFlipSignature,
      formatId: state.formatId,
      hasCustomDims,
    };

    if (
      isInitial ||
      structureChanged ||
      singleFormatChanged ||
      customDimsCleared ||
      isAutoFittedRef.current
    ) {
      fitToScreen(currentBounds.width, currentBounds.height);
    }
  }, [
    boxRef,
    isFamily,
    state.formatId,
    state.domain,
    state.familyScaleMode,
    familySignature,
    familyFlipSignature,
    hasCustomDims,
    currentBounds.width,
    currentBounds.height,
    isAutoFittedRef,
    fitToScreen,
  ]);

  // Keep artboard fitted/centered when container resizes (sidebar toggle or window resize)
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === "undefined") {
      return;
    }
    let lastSize: Bounds | null = null;
    const observer = new ResizeObserver((entries) => {
      const [entry] = entries;
      if (!entry) {
        return;
      }
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) {
        return;
      }
      setStageWidth(width);
      if (!hasFittedRef.current || isAutoFittedRef.current) {
        hasFittedRef.current = true;
        fitToScreen(
          latestBoundsRef.current.width,
          latestBoundsRef.current.height
        );
      } else if (lastSize) {
        adjustForResize(
          (width - lastSize.width) / 2,
          (height - lastSize.height) / 2
        );
      }
      lastSize = { width, height };
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [boxRef, adjustForResize, fitToScreen, isAutoFittedRef]);

  return {
    latestBoundsRef,
    stageWidth,
  };
};
