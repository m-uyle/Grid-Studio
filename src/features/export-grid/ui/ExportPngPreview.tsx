/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useMemo } from "react";
import { Skeleton } from "@/shared/ui";
import type { ExportBackdrop } from "../lib/export-formats";
import {
  MAX_EXPORT_DIMENSION,
  MAX_EXPORT_PIXELS,
  PNG_SCALE_PRESETS,
  type PngClampReason,
} from "../lib/png-export";
import { ExportOptionGroup } from "./ExportOptionGroup";
import { ExportPreviewEmpty } from "./ExportPreviewEmpty";
import { ExportPreviewImage } from "./ExportPreviewImage";
import { ExportPreviewShell } from "./ExportPreviewShell";

interface ExportPngPreviewProps {
  clampReason?: PngClampReason | null;
  isLoading?: boolean;
  onBgChange: (bg: ExportBackdrop) => void;
  onScaleChange: (scale: number) => void;
  pngBg: ExportBackdrop;
  pngDimensions: { width: number; height: number };
  pngPreviewUrl: string;
  pngScale: number;
  unit?: "px" | "mm";
  wasClamped?: boolean;
}

const resolveClampNotice = (
  clampReason: PngClampReason | null | undefined,
  wasClamped: boolean
): string | null => {
  if (clampReason === "pixels") {
    const maxMegapixels = Math.round(MAX_EXPORT_PIXELS / 1_000_000);
    return `(max ${maxMegapixels}MP)`;
  }
  if (clampReason === "dimension" || wasClamped) {
    return `(max ${MAX_EXPORT_DIMENSION}px)`;
  }
  return null;
};

/** Controls bar and raster preview stage for the PNG export tab. */
export const ExportPngPreview = ({
  clampReason = null,
  pngScale,
  onScaleChange,
  pngBg,
  onBgChange,
  pngPreviewUrl,
  pngDimensions,
  isLoading = false,
  wasClamped = false,
  unit = "px",
}: ExportPngPreviewProps) => {
  const isMm = unit === "mm";
  const scaleOptions = useMemo(
    () =>
      PNG_SCALE_PRESETS.map((preset) => ({
        value: preset.scale,
        label: isMm ? preset.mmLabel : preset.pxLabel,
      })),
    [isMm]
  );

  const clampNotice = isLoading
    ? null
    : resolveClampNotice(clampReason, wasClamped);

  const renderPreviewContent = () => {
    if (isLoading) {
      return (
        <div aria-busy="true" className="export-skeleton-container">
          <Skeleton
            className="export-skeleton-preview"
            height="100%"
            width="100%"
          />
        </div>
      );
    }

    if (pngPreviewUrl) {
      return (
        <ExportPreviewImage
          alt="PNG Raster Preview"
          dimensions={pngDimensions}
          src={pngPreviewUrl}
          unit="px"
        />
      );
    }

    return (
      <ExportPreviewEmpty description="Adjust resolution or canvas dimensions to generate raster preview." />
    );
  };

  return (
    <ExportPreviewShell
      backdrop={pngBg}
      backdropAriaLabel="PNG backdrop"
      controls={
        <ExportOptionGroup
          fit="hug"
          label="Resolution:"
          onChange={onScaleChange}
          options={scaleOptions}
          role="group"
          value={pngScale}
        />
      }
      dimensions={pngDimensions}
      meta={
        <>
          {isLoading
            ? "Rendering…"
            : `${pngDimensions.width} × ${pngDimensions.height} px`}
          {clampNotice ? (
            <span className="export-clamp-notice">{clampNotice}</span>
          ) : null}
        </>
      }
      onBackdropChange={onBgChange}
      statusMessage={
        isLoading ? `Rendering ${pngScale}x raster PNG preview...` : ""
      }
    >
      {renderPreviewContent()}
    </ExportPreviewShell>
  );
};
