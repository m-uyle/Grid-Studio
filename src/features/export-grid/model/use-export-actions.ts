/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type RefObject, useCallback } from "react";
import {
  copyTextToClipboard,
  downloadFile,
  downloadImageUrl,
  selectElementText,
  showToast,
} from "@/shared/lib";
import { EXPORT_FORMAT_META, type ExportTabId } from "../lib/export-formats";

const FALLBACK_EXPORT_FILENAME_BASE = "grid-studio-export";

const EXPORT_MESSAGES = {
  clipboardRestricted: "Clipboard write restricted",
  clipboardRestrictedSelected:
    "Clipboard write restricted — text selected for manual copy",
  defaultCopySuccess: "Specification copied to clipboard",
  emptyExport: "Nothing to copy yet",
  figmaSvgCopied: "SVG copied — paste directly into Figma (Ctrl+V)",
  fileDownloadFailed: "Failed to download export file",
  pngDownloadFailed: "Failed to download PNG image",
} as const;

const resolveFallbackFilename = (tab: ExportTabId): string =>
  `${FALLBACK_EXPORT_FILENAME_BASE}.${EXPORT_FORMAT_META[tab].ext}`;

const copyWithFeedback = async (
  text: string,
  successMessage: string,
  fallbackElement?: HTMLElement | null
): Promise<void> => {
  if (!text) {
    showToast(EXPORT_MESSAGES.emptyExport, "info");
    return;
  }

  const ok = await copyTextToClipboard(text);
  if (ok) {
    showToast(successMessage, "info");
    return;
  }

  const selected =
    fallbackElement !== null &&
    fallbackElement !== undefined &&
    selectElementText(fallbackElement);
  showToast(
    selected
      ? EXPORT_MESSAGES.clipboardRestrictedSelected
      : EXPORT_MESSAGES.clipboardRestricted,
    "error"
  );
};

interface UseExportActionsParams {
  activeTab: ExportTabId;
  codeOutputRef: RefObject<HTMLPreElement | null>;
  currentFilename: string;
  exportCode: string;
  getFigmaSvg: () => string;
  isPngReady: boolean;
  pngPreviewUrl: string;
}

/** Provides clipboard copy and file download handlers for the active export tab. */
export const useExportActions = ({
  activeTab,
  codeOutputRef,
  currentFilename,
  exportCode,
  getFigmaSvg,
  isPngReady,
  pngPreviewUrl,
}: UseExportActionsParams) => {
  const handleCopyCode = useCallback(async () => {
    const successMessage =
      EXPORT_FORMAT_META[activeTab].copySuccessMessage ??
      EXPORT_MESSAGES.defaultCopySuccess;
    await copyWithFeedback(exportCode, successMessage, codeOutputRef.current);
  }, [activeTab, codeOutputRef, exportCode]);

  const handleCopyFigmaSvg = useCallback(async () => {
    await copyWithFeedback(getFigmaSvg(), EXPORT_MESSAGES.figmaSvgCopied);
  }, [getFigmaSvg]);

  const handleDownloadFile = useCallback(() => {
    const fallbackFilename = resolveFallbackFilename(activeTab);

    if (activeTab === "png") {
      if (!(isPngReady && pngPreviewUrl)) {
        return;
      }
      try {
        downloadImageUrl(pngPreviewUrl, currentFilename, fallbackFilename);
      } catch {
        showToast(EXPORT_MESSAGES.pngDownloadFailed, "error");
      }
      return;
    }

    if (!exportCode) {
      return;
    }

    try {
      downloadFile(
        exportCode,
        currentFilename,
        EXPORT_FORMAT_META[activeTab].mime,
        fallbackFilename
      );
    } catch {
      showToast(EXPORT_MESSAGES.fileDownloadFailed, "error");
    }
  }, [activeTab, currentFilename, exportCode, isPngReady, pngPreviewUrl]);

  return {
    handleCopyCode,
    handleCopyFigmaSvg,
    handleDownloadFile,
  };
};
