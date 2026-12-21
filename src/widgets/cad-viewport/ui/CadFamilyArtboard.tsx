/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback } from "react";
import {
  type FamilyPlacement,
  type GridState,
  getShortFormatName,
  type ReferenceImage,
  r3,
} from "@/entities/grid";
import { useRemScale } from "@/shared/lib";
import { CadSingleArtboard } from "./CadSingleArtboard";
import "./CadArtboard.css";

interface CadFamilyArtboardProps {
  activeFormatId: string;
  onSelectFormat: (formatId: string) => void;
  placements: FamilyPlacement[];
  referenceImages: GridState["referenceImages"];
  visibleLayers: GridState["visibleLayers"];
  zoomScale: number;
}

const MIN_SAFE_ZOOM = 0.05;
// Dampen inverse header scaling below 16% zoom so labels shrink gently instead of overlapping neighbors
const HEADER_DAMP_ZOOM_THRESHOLD = 0.16;
const HEADER_DAMP_MIN_FACTOR = 0.72;
const HEADER_OFFSET_Y = -12;
const HEADER_RIGHT_PADDING = 6;
const MIN_HEADER_TEXT_WIDTH = 24;
const DIMS_GAP_PX = 6;
const DIMS_DX = 4;
const AVG_CHAR_PX_BASE = 6.2;
const ACTIVE_FRAME_STROKE_WIDTH = 1.5;
const INACTIVE_FRAME_STROKE_WIDTH = 1;

const truncateLabel = (
  text: string,
  maxPx: number,
  avgCharPx = AVG_CHAR_PX_BASE
): string => {
  if (
    !(Number.isFinite(maxPx) && Number.isFinite(avgCharPx)) ||
    avgCharPx <= 0
  ) {
    return text;
  }
  const maxChars = Math.floor(maxPx / avgCharPx);
  if (maxChars >= text.length) {
    return text;
  }
  if (maxChars <= 4) {
    return text.slice(0, Math.max(1, maxChars));
  }
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
};

interface ArtboardBodyProps {
  isActive: boolean;
  originX: number;
  originY: number;
  referenceImage?: ReferenceImage;
  scale: number;
  scene: FamilyPlacement["sc"];
  showReferenceImage: boolean;
  visibleLayers?: GridState["visibleLayers"];
}

const ArtboardBody = React.memo(
  ({
    scene,
    scale,
    originX,
    originY,
    isActive,
    showReferenceImage,
    referenceImage,
    visibleLayers,
  }: ArtboardBodyProps) => (
    <g transform={`translate(${r3(originX)} ${r3(originY)}) scale(${scale})`}>
      <CadSingleArtboard
        hideBaselines
        idPrefix={`family-${scene.format.id}`}
        referenceImage={referenceImage}
        scene={scene}
        showReferenceImage={showReferenceImage}
        visibleLayers={visibleLayers}
      />
      <rect
        className={`cad-family-frame ${isActive ? "is-active" : ""}`}
        fill="none"
        height={scene.format.height}
        stroke={isActive ? "var(--text-main)" : "var(--ui-line-strong)"}
        strokeOpacity={
          isActive ? "var(--opacity-muted)" : "var(--opacity-disabled-subtle)"
        }
        strokeWidth={
          isActive ? ACTIVE_FRAME_STROKE_WIDTH : INACTIVE_FRAME_STROKE_WIDTH
        }
        vectorEffect="non-scaling-stroke"
        width={scene.format.width}
        x="0"
        y="0"
      />
    </g>
  )
);

ArtboardBody.displayName = "ArtboardBody";

interface ArtboardHeaderProps {
  avgCharPx: number;
  dims: string;
  headerEffectiveFactor: number;
  headerScale: number;
  isActive: boolean;
  originX: number;
  originY: number;
  safeZoom: number;
  scale: number;
  shortName: string;
  width: number;
}

const ArtboardHeader = React.memo(
  ({
    shortName,
    dims,
    width,
    scale,
    originX,
    originY,
    isActive,
    safeZoom,
    headerScale,
    headerEffectiveFactor,
    avgCharPx,
  }: ArtboardHeaderProps) => {
    const screenW = width * scale * safeZoom;
    const headerUnitsW = screenW / headerEffectiveFactor;
    const availTextW = Math.max(
      MIN_HEADER_TEXT_WIDTH,
      headerUnitsW - HEADER_RIGHT_PADDING
    );
    const canFitDims =
      (shortName.length + dims.length) * avgCharPx + DIMS_GAP_PX <= availTextW;
    const displayName = canFitDims
      ? shortName
      : truncateLabel(shortName, availTextW, avgCharPx);

    return (
      <g
        transform={`translate(${r3(originX)} ${r3(originY)}) scale(${headerScale})`}
      >
        <text
          dominantBaseline="central"
          fill={isActive ? "var(--text-main)" : "var(--text-muted)"}
          fontFamily="var(--font-sans)"
          fontSize="var(--fs-base)"
          fontWeight="var(--fw-base)"
          x={0}
          y={HEADER_OFFSET_Y}
        >
          {displayName}
          {canFitDims && (
            <>
              {" "}
              <tspan
                className="cad-family-dims"
                dx={DIMS_DX}
                fill={isActive ? "var(--text-muted)" : "var(--text-faint)"}
                fontSize="var(--fs-micro)"
              >
                {dims}
              </tspan>
            </>
          )}
        </text>
      </g>
    );
  }
);

ArtboardHeader.displayName = "ArtboardHeader";

interface CadFamilyArtboardItemProps {
  avgCharPx: number;
  headerEffectiveFactor: number;
  headerScale: number;
  isActive: boolean;
  onSelectFormat: (formatId: string) => void;
  placement: FamilyPlacement;
  referenceImage?: ReferenceImage;
  safeZoom: number;
  visibleLayers?: GridState["visibleLayers"];
}

const CadFamilyArtboardItem = React.memo(
  ({
    placement,
    isActive,
    referenceImage,
    visibleLayers,
    safeZoom,
    headerScale,
    headerEffectiveFactor,
    avgCharPx,
    onSelectFormat,
  }: CadFamilyArtboardItemProps) => {
    const { sc: scene, scale, originX, originY } = placement;
    const formatId = scene.format.id;
    const shortName = getShortFormatName(scene.format.name);
    const dims = `${scene.format.width}×${scene.format.height}`;
    const showReferenceImage = Boolean(referenceImage);

    const handleClick = useCallback(() => {
      onSelectFormat(formatId);
    }, [formatId, onSelectFormat]);

    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<SVGGElement>) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onSelectFormat(formatId);
        }
      },
      [formatId, onSelectFormat]
    );

    return (
      // biome-ignore lint/a11y/useSemanticElements: SVG <g> cannot use HTML <button>
      <g
        aria-label={`Select ${shortName} (${dims})`}
        aria-pressed={isActive}
        className="cad-artboard-interactive"
        data-artboard-id={formatId}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
      >
        <ArtboardBody
          isActive={isActive}
          originX={originX}
          originY={originY}
          referenceImage={referenceImage}
          scale={scale}
          scene={scene}
          showReferenceImage={showReferenceImage}
          visibleLayers={visibleLayers}
        />
        <ArtboardHeader
          avgCharPx={avgCharPx}
          dims={dims}
          headerEffectiveFactor={headerEffectiveFactor}
          headerScale={headerScale}
          isActive={isActive}
          originX={originX}
          originY={originY}
          safeZoom={safeZoom}
          scale={scale}
          shortName={shortName}
          width={scene.format.width}
        />
      </g>
    );
  }
);

CadFamilyArtboardItem.displayName = "CadFamilyArtboardItem";

export const CadFamilyArtboard = React.memo(
  ({
    placements,
    activeFormatId,
    referenceImages,
    visibleLayers,
    zoomScale,
    onSelectFormat,
  }: CadFamilyArtboardProps) => {
    const safeZoom = Number.isFinite(zoomScale)
      ? Math.max(MIN_SAFE_ZOOM, zoomScale)
      : 1;
    const invZoom = 1 / safeZoom;
    const headerScale = r3(
      safeZoom < HEADER_DAMP_ZOOM_THRESHOLD
        ? invZoom *
            Math.max(
              HEADER_DAMP_MIN_FACTOR,
              safeZoom / HEADER_DAMP_ZOOM_THRESHOLD
            )
        : invZoom
    );
    const headerEffectiveFactor = Math.max(
      MIN_SAFE_ZOOM,
      headerScale * safeZoom
    );
    const remScale = useRemScale();
    const avgCharPx = AVG_CHAR_PX_BASE * remScale;

    return (
      <>
        {placements.map((placement) => (
          <CadFamilyArtboardItem
            avgCharPx={avgCharPx}
            headerEffectiveFactor={headerEffectiveFactor}
            headerScale={headerScale}
            isActive={placement.sc.format.id === activeFormatId}
            key={placement.sc.format.id}
            onSelectFormat={onSelectFormat}
            placement={placement}
            referenceImage={referenceImages[placement.sc.format.id]}
            safeZoom={safeZoom}
            visibleLayers={visibleLayers}
          />
        ))}
      </>
    );
  }
);

CadFamilyArtboard.displayName = "CadFamilyArtboard";
