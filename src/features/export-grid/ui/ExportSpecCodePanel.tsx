/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { RefObject } from "react";
import { ExportCodeView } from "./ExportCodeView";

interface ExportSpecCodePanelProps {
  code: string;
  codeRef: RefObject<HTMLPreElement | null>;
  filename: string;
  summaryLabel: string;
}

/** Code specification panel displaying format metadata and literal monospace output. */
export const ExportSpecCodePanel = ({
  code,
  codeRef,
  filename,
  summaryLabel,
}: ExportSpecCodePanelProps) => (
  <div>
    <div className="export-meta-bar">
      <span className="export-meta-summary">{summaryLabel}</span>
      <span className="export-meta-filename">{filename}</span>
    </div>
    <ExportCodeView
      ariaLabel="Generated code specification"
      code={code}
      codeRef={codeRef}
    />
  </div>
);
