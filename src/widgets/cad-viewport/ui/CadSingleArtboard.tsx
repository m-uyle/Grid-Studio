/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { memo, useId, useMemo } from "react";
import {
  type GridScene,
  type GridState,
  type ReferenceImage,
  r3,
} from "@/entities/grid";
import {
  buildBaselinesPath,
  buildColumnsPath,
  buildModulesPath,
  buildRowsPath,
  computeReferenceBox,
} from "../model/artboard-paths";
import "./CadArtboard.css";

interface ArtboardGuidesProps {
  dBaselines: string;
  dColumns: string;
  dModules: string;
  dRows: string;
  omitIds?: boolean;
  withId: (baseId: string) => string;
}

const ArtboardGuides = ({
  dModules,
  dBaselines,
  dColumns,
  dRows,
  omitIds = false,
  withId,
}: ArtboardGuidesProps) => (
  <>
    {dModules.length > 0 ? (
      <path
        className="cad-path-modules"
        d={dModules}
        id={omitIds ? undefined : withId("path-modules")}
      />
    ) : null}
    {dBaselines.length > 0 ? (
      <path
        className="cad-path-baselines"
        d={dBaselines}
        id={omitIds ? undefined : withId("path-baselines")}
      />
    ) : null}
    {dColumns.length > 0 ? (
      <path
        className="cad-path-columns"
        d={dColumns}
        id={omitIds ? undefined : withId("path-columns")}
      />
    ) : null}
    {dRows.length > 0 ? (
      <path
        className="cad-path-rows"
        d={dRows}
        id={omitIds ? undefined : withId("path-rows")}
      />
    ) : null}
  </>
);

export interface CadSingleArtboardProps {
  hideBaselines?: boolean;
  idPrefix?: string;
  isSpread?: boolean;
  referenceImage?: ReferenceImage;
  scene: GridScene;
  showReferenceImage?: boolean;
  visibleLayers?: GridState["visibleLayers"];
}

const CadSingleArtboardInner = ({
  scene,
  visibleLayers,
  referenceImage,
  idPrefix = "",
  showReferenceImage = true,
  hideBaselines = false,
  isSpread = false,
}: CadSingleArtboardProps) => {
  const clipId = useId();
  const vis = visibleLayers ?? {};
  const withId = (baseId: string) =>
    idPrefix ? `${idPrefix}-${baseId}` : baseId;

  const showModules = vis.modules !== false;
  const showColumns = vis.columns !== false;
  const showRows = vis.rows !== false;
  const showBaselines =
    !hideBaselines && vis.baselines !== false && scene.baseline.step > 0;

  const dModules = useMemo(
    () => (showModules ? buildModulesPath(scene.rows, scene.columns) : ""),
    [showModules, scene.rows, scene.columns]
  );

  const dColumns = useMemo(
    () =>
      showColumns
        ? buildColumnsPath(scene.columns, scene.margins.innerBox)
        : "",
    [showColumns, scene.columns, scene.margins.innerBox]
  );

  const dRows = useMemo(
    () => (showRows ? buildRowsPath(scene.rows, scene.margins.innerBox) : ""),
    [showRows, scene.rows, scene.margins.innerBox]
  );

  const dBaselines = useMemo(
    () =>
      showBaselines
        ? buildBaselinesPath(scene.baseline, scene.margins.innerBox)
        : "",
    [showBaselines, scene.baseline, scene.margins.innerBox]
  );

  const W = scene.format.width;
  const H = scene.format.height;
  const totalW = isSpread ? W * 2 : W;

  const refImg = showReferenceImage ? referenceImage : undefined;
  const hasActiveRef = Boolean(refImg?.visible);

  const refBox = useMemo(
    () =>
      hasActiveRef
        ? computeReferenceBox(refImg, scene.format.unit, totalW, H)
        : null,
    [hasActiveRef, refImg, scene.format.unit, totalW, H]
  );

  return (
    <g className={`cad-artboard-root ${hasActiveRef ? "is-auto-diff" : ""}`}>
      <defs>
        <clipPath id={clipId}>
          <rect height={H} width={totalW} x="0" y="0" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`} id={withId("layer-artboards")}>
        <rect
          className="cad-artboard-canvas"
          fill="var(--ui-sheet)"
          height={H}
          stroke="none"
          width={totalW}
          x="0"
          y="0"
        />
        {hasActiveRef && refImg && refBox ? (
          <image
            height={refBox.height}
            href={refImg.dataUrl}
            id={withId("layer-design-overlay")}
            opacity={refImg.opacity}
            preserveAspectRatio="xMidYMid meet"
            width={refBox.width}
            x={refBox.x}
            y={refBox.y}
          />
        ) : null}
      </g>

      {/* Grid Guides with controllable opacity & auto difference blend over reference media */}
      <g
        className="cad-guides-layer"
        clipPath={`url(#${clipId})`}
        id={withId("layer-grid-guides")}
        opacity={hasActiveRef ? (refImg?.gridOpacity ?? 1) : 1}
      >
        {isSpread ? (
          <>
            {[
              {
                key: "verso",
                transform: `translate(${r3(W)}, 0) scale(-1, 1)`,
              },
              { key: "recto", transform: `translate(${r3(W)}, 0)` },
            ].map(({ key, transform }) => (
              <g key={key} transform={transform}>
                <ArtboardGuides
                  dBaselines={dBaselines}
                  dColumns={dColumns}
                  dModules={dModules}
                  dRows={dRows}
                  omitIds
                  withId={withId}
                />
              </g>
            ))}
            {/* Center spine fold line */}
            <line
              className="cad-spine-line"
              x1={r3(W)}
              x2={r3(W)}
              y1="0"
              y2={r3(H)}
            />
          </>
        ) : (
          <ArtboardGuides
            dBaselines={dBaselines}
            dColumns={dColumns}
            dModules={dModules}
            dRows={dRows}
            withId={withId}
          />
        )}
      </g>
    </g>
  );
};

export const CadSingleArtboard = memo(CadSingleArtboardInner);
CadSingleArtboard.displayName = "CadSingleArtboard";
