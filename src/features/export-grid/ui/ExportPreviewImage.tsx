/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { isPositiveFinite } from "@/shared/lib";

interface ExportPreviewImageProps {
  alt: string;
  dimensions: { width: number; height: number };
  src: string;
  unit?: "px" | "mm";
}

/** Aspect-preserving preview image that only emits HTML pixel dimensions for `px` units. */
export const ExportPreviewImage = ({
  alt,
  dimensions,
  src,
  unit = "px",
}: ExportPreviewImageProps) => {
  const hasPixelDimensions =
    unit === "px" &&
    isPositiveFinite(dimensions.width) &&
    isPositiveFinite(dimensions.height);

  return (
    <img
      alt={alt}
      className="export-preview-img"
      decoding="async"
      height={hasPixelDimensions ? dimensions.height : undefined}
      src={src}
      width={hasPixelDimensions ? dimensions.width : undefined}
    />
  );
};
