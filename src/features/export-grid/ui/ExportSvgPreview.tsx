/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type RefObject, useEffect, useState } from "react";
import type { TabOption } from "@/shared/ui";
import type { ExportBackdrop } from "../lib/export-formats";
import { ExportCodeView } from "./ExportCodeView";
import { ExportOptionGroup } from "./ExportOptionGroup";
import { ExportPreviewEmpty } from "./ExportPreviewEmpty";
import { ExportPreviewImage } from "./ExportPreviewImage";
import { ExportPreviewShell } from "./ExportPreviewShell";

interface ExportSvgPreviewProps {
  codeRef?: RefObject<HTMLPreElement | null>;
  filename: string;
  onBgChange: (bg: ExportBackdrop) => void;
  onViewChange: (view: "preview" | "code") => void;
  svgBg: ExportBackdrop;
  svgCode: string;
  svgDimensions: { width: number; height: number; unit: "px" | "mm" };
  svgView: "preview" | "code";
}

const SVG_VIEW_OPTIONS = [
  { value: "preview", label: "Preview" },
  { value: "code", label: "Code" },
] as const satisfies readonly TabOption<"preview" | "code">[];

/** Controls bar, vector preview stage, and SVG markup view for the SVG export tab. */
export const ExportSvgPreview = ({
  svgView,
  onViewChange,
  svgBg,
  onBgChange,
  svgCode,
  svgDimensions,
  filename,
  codeRef,
}: ExportSvgPreviewProps) => {
  const isCodeView = svgView === "code";
  const [svgPreviewUrl, setSvgPreviewUrl] = useState("");

  useEffect(() => {
    if (isCodeView || !svgCode) {
      setSvgPreviewUrl("");
      return;
    }

    const blob = new Blob([svgCode], {
      type: "image/svg+xml;charset=utf-8",
    });
    const objectUrl = URL.createObjectURL(blob);
    setSvgPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [isCodeView, svgCode]);

  const renderPreviewBody = () => {
    if (svgPreviewUrl) {
      return (
        <ExportPreviewImage
          alt="Vector SVG Preview"
          dimensions={svgDimensions}
          src={svgPreviewUrl}
          unit={svgDimensions.unit}
        />
      );
    }

    return (
      <ExportPreviewEmpty description="Adjust grid settings or dimensions to generate vector SVG preview." />
    );
  };

  return (
    <ExportPreviewShell
      backdrop={svgBg}
      backdropAriaLabel="SVG backdrop"
      backdropDisabled={isCodeView}
      controls={
        <ExportOptionGroup<"preview" | "code">
          fit="hug"
          label="View:"
          onChange={onViewChange}
          options={SVG_VIEW_OPTIONS}
          role="group"
          value={svgView}
        />
      }
      customBody={
        isCodeView ? (
          <ExportCodeView
            ariaLabel="Generated SVG markup"
            code={svgCode}
            codeRef={codeRef}
          />
        ) : undefined
      }
      dimensions={svgDimensions}
      meta={
        isCodeView
          ? filename
          : `${svgDimensions.width} × ${svgDimensions.height} ${svgDimensions.unit}`
      }
      onBackdropChange={onBgChange}
    >
      {isCodeView ? null : renderPreviewBody()}
    </ExportPreviewShell>
  );
};
