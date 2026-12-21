/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { solveScene, useFormatsForDomain, useGridStore } from "@/entities/grid";
import { useReferenceUpload } from "@/features/reference-overlay";
import { BottomHud } from "@/features/viewport-hud";
import { isMobileViewport } from "@/shared/lib";
import { useFamilyLayout } from "../model/use-family-layout";
import { useViewportAutoFit } from "../model/use-viewport-auto-fit";
import { useViewportDropzone } from "../model/use-viewport-dropzone";
import { useViewportGestures } from "../model/use-viewport-gestures";
import { useViewportHotkeys } from "../model/use-viewport-hotkeys";
import { useViewportPanZoom } from "../model/use-viewport-pan-zoom";
import { CadFamilyArtboard } from "./CadFamilyArtboard";
import { CadFamilyMetricsOverlay } from "./CadFamilyMetricsOverlay";
import { CadSingleArtboard } from "./CadSingleArtboard";
import { CadViewportShadowLayer } from "./CadViewportShadowLayer";
import "./CadViewport.css";

const PAD_BOTTOM_FAMILY = 68;
const PAD_BOTTOM_SINGLE = 48;
const TOP_CLEARANCE_MARGIN_MOBILE = 10;
const TOP_CLEARANCE_MARGIN_DESKTOP = 12;

export interface CadViewportProps {
  topBarRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Main CAD viewport widget coordinating scene solving, pan/zoom camera,
 * keyboard/pointer interactions, drag-and-drop reference upload, and artboard layers.
 */
export const CadViewport = ({ topBarRef }: CadViewportProps) => {
  const [state, store] = useGridStore();
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { uploadReferenceFile, isUploading } = useReferenceUpload();

  const sc = useMemo(() => solveScene(state), [state]);
  const pool = useFormatsForDomain(state.domain);
  const isFamily =
    state.viewMode === "family" && state.familyFormatIds.length > 1;

  const familyLayout = useFamilyLayout(state, pool, isFamily);
  const isPrintSpread =
    !isFamily && state.domain === "print" && Boolean(state.printSpread);

  const currentBounds = useMemo(
    () =>
      isFamily && familyLayout
        ? { width: familyLayout.width, height: familyLayout.height }
        : {
            width: sc.format.width * (isPrintSpread ? 2 : 1),
            height: sc.format.height,
          },
    [isFamily, familyLayout, sc.format.width, sc.format.height, isPrintSpread]
  );

  const getTopClearance = useCallback(
    (boxRect: DOMRect) => {
      const topBarEl = topBarRef?.current;
      if (!topBarEl) {
        return 0;
      }
      const margin = isMobileViewport()
        ? TOP_CLEARANCE_MARGIN_MOBILE
        : TOP_CLEARANCE_MARGIN_DESKTOP;
      return Math.max(
        0,
        Math.round(
          topBarEl.getBoundingClientRect().bottom - boxRect.top + margin
        )
      );
    },
    [topBarRef]
  );

  const {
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
  } = useViewportPanZoom({
    contentWidth: currentBounds.width,
    contentHeight: currentBounds.height,
    boxRef,
    extraPadBottom: isFamily ? PAD_BOTTOM_FAMILY : PAD_BOTTOM_SINGLE,
    getTopClearance,
  });

  const [isSpaceDown, setIsSpaceDownState] = useState(false);
  const [isPanActive, setIsPanActive] = useState(false);

  const { latestBoundsRef, stageWidth } = useViewportAutoFit({
    boxRef,
    currentBounds,
    state,
    isFamily,
    isAutoFittedRef,
    fitToScreen,
    adjustForResize,
  });

  const {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    clearGestures,
    consumePanInteraction,
  } = useViewportGestures({
    svgRef,
    startPan,
    updatePan,
    endPan,
    pinchZoomAt,
    getIsSpaceDown,
    getIsPanning,
    setIsPanActive,
  });

  const resetInteractionState = useCallback(() => {
    setSpaceDown(false);
    setIsSpaceDownState(false);
    endPan();
    setIsPanActive(false);
    clearGestures();
  }, [setSpaceDown, endPan, clearGestures]);

  useViewportHotkeys({
    latestBoundsRef,
    setSpaceDown,
    setSpaceDownState: setIsSpaceDownState,
    getIsSpaceDown,
    stepZoom,
    zoomTo100,
    fitToScreen,
    onResetAll: resetInteractionState,
  });

  // Attach non-passive wheel listener so pinch-zoom prevents browser page zoom cleanly
  useEffect(() => {
    const box = boxRef.current;
    if (!box) {
      return;
    }
    box.addEventListener("wheel", handleWheel, { passive: false });
    return () => box.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  const { isDraggingOver } = useViewportDropzone({
    boxRef,
    onUploadFile: uploadReferenceFile,
  });

  const handleSelectFamilyFormat = useCallback(
    (fid: string) => {
      if (consumePanInteraction()) {
        return;
      }
      store.set({ formatId: fid });
    },
    [consumePanInteraction, store]
  );

  const handleFitView = useCallback(() => {
    fitToScreen(currentBounds.width, currentBounds.height);
  }, [fitToScreen, currentBounds.width, currentBounds.height]);

  const svgClassNames = [
    "cad-svg-canvas",
    isSpaceDown && !isPanActive ? "is-space-pan" : "",
    isPanActive ? "is-panning" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="cad-canvas-box" id="canvasBox">
      <div
        aria-busy={isUploading}
        className="cad-stage-wrap"
        data-uploading={isUploading ? "true" : undefined}
        ref={boxRef}
      >
        {isDraggingOver ? (
          <div aria-hidden="true" className="cad-drag-drop-curtain">
            <div className="cad-drag-drop-card">
              Drop design image to place under grid
            </div>
          </div>
        ) : null}

        <CadViewportShadowLayer
          familyLayout={familyLayout}
          isFamily={isFamily}
          singleHeight={currentBounds.height}
          singleWidth={currentBounds.width}
          viewTransform={viewTransform}
        />

        <svg
          aria-label="Interactive Parametric Grid Artboard"
          className={svgClassNames}
          id="cadSvg"
          onLostPointerCapture={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
        >
          <g
            id="viewport-root"
            transform={`matrix(${viewTransform.scale} 0 0 ${viewTransform.scale} ${viewTransform.tx} ${viewTransform.ty})`}
          >
            {isFamily && familyLayout ? (
              <CadFamilyArtboard
                activeFormatId={state.formatId}
                onSelectFormat={handleSelectFamilyFormat}
                placements={familyLayout.placements}
                referenceImages={state.referenceImages}
                visibleLayers={state.visibleLayers}
                zoomScale={viewTransform.scale}
              />
            ) : (
              <CadSingleArtboard
                isSpread={isPrintSpread}
                referenceImage={state.referenceImages[sc.format.id]}
                scene={sc}
                visibleLayers={state.visibleLayers}
              />
            )}
          </g>
        </svg>

        {isFamily && familyLayout ? (
          <CadFamilyMetricsOverlay
            activeFormatId={state.formatId}
            isPanPassthrough={isSpaceDown || isPanActive}
            onSelectFormat={handleSelectFamilyFormat}
            placements={familyLayout.placements}
            stageWidth={stageWidth}
            unit={sc.format.unit}
            viewTransform={viewTransform}
          />
        ) : null}
      </div>

      <BottomHud
        isFamily={isFamily}
        onFitView={handleFitView}
        onZoomReset={zoomTo100}
        scene={isFamily ? null : sc}
        zoomLevel={viewTransform.scale}
      />
    </div>
  );
};
