/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { CSSProperties, ReactNode } from "react";
import type { ExportBackdrop } from "../lib/export-formats";
import { resolvePreviewAspectRatio } from "../lib/format-utils";
import { ExportBackdropControl } from "./ExportBackdropControl";
import "./ExportPreviewShell.css";

interface PreviewDimensions {
  height: number;
  width: number;
}

type StageStyle = CSSProperties & {
  "--preview-aspect"?: string;
};

interface ExportPreviewShellProps {
  backdrop: ExportBackdrop;
  backdropAriaLabel: string;
  backdropDisabled?: boolean;
  children?: ReactNode;
  controls: ReactNode;
  customBody?: ReactNode;
  dimensions?: PreviewDimensions;
  meta: ReactNode;
  onBackdropChange: (bg: ExportBackdrop) => void;
  /** Mounts a persistent `role="status"` live region inside the preview stage when defined. */
  statusMessage?: string;
}

/** Shared controls bar and checkerboard preview stage for PNG and SVG export tabs. */
export const ExportPreviewShell = ({
  backdrop,
  backdropAriaLabel,
  backdropDisabled = false,
  children,
  controls,
  customBody,
  dimensions,
  meta,
  onBackdropChange,
  statusMessage,
}: ExportPreviewShellProps) => {
  const aspectRatio = dimensions
    ? resolvePreviewAspectRatio(dimensions.width, dimensions.height)
    : undefined;
  const stageStyle: StageStyle | undefined = aspectRatio
    ? { "--preview-aspect": aspectRatio }
    : undefined;

  return (
    <div className="export-preview-container">
      <div className="export-controls-bar">
        {controls}
        <ExportBackdropControl
          aria-label={backdropAriaLabel}
          disabled={backdropDisabled}
          onChange={onBackdropChange}
          value={backdrop}
        />
        <span className="export-opt-meta">{meta}</span>
      </div>
      {customBody ?? (
        <div className="export-preview-stage" style={stageStyle}>
          {statusMessage !== undefined && (
            <p className="sr-only" role="status">
              {statusMessage}
            </p>
          )}
          {children}
        </div>
      )}
    </div>
  );
};
