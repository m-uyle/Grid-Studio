/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { Button } from "@/shared/ui";
import type { ExportTabId } from "../lib/export-formats";

interface ExportModalActionsProps {
  activeTab: ExportTabId;
  isDownloadDisabled: boolean;
  isPresetsEmpty: boolean;
  onCopyCode: () => void;
  onCopyFigmaSvg: () => void;
  onDownloadFile: () => void;
  onTriggerPresetImport: () => void;
}

/** Footer action buttons for the export modal, tailored to the active format tab. */
export const ExportModalActions = ({
  activeTab,
  isDownloadDisabled,
  isPresetsEmpty,
  onCopyCode,
  onCopyFigmaSvg,
  onDownloadFile,
  onTriggerPresetImport,
}: ExportModalActionsProps) => (
  <>
    {activeTab === "presets" ? (
      <Button onClick={onTriggerPresetImport} variant="tonal">
        Import JSON
      </Button>
    ) : null}
    {activeTab === "figma" ? (
      <Button
        data-tooltip="Copy vector SVG to clipboard — paste directly into Figma (Ctrl+V)"
        onClick={onCopyFigmaSvg}
        variant="tonal"
      >
        Copy SVG for Figma
      </Button>
    ) : null}
    <Button
      disabled={isDownloadDisabled || isPresetsEmpty}
      onClick={onDownloadFile}
      variant="tonal"
    >
      Download File
    </Button>
    {activeTab === "png" ? null : (
      <Button disabled={isPresetsEmpty} onClick={onCopyCode} variant="solid">
        Copy to Clipboard
      </Button>
    )}
  </>
);
