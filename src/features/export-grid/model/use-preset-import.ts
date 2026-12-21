/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type ChangeEvent, useCallback, useEffect, useRef } from "react";
import {
  importCustomPresetsJson,
  MAX_IMPORT_FILE_BYTES,
  PresetsImportError,
  type PresetsImportErrorCode,
} from "@/entities/grid";
import { showToast } from "@/shared/lib";

const BYTES_PER_MIB = 1024 * 1024;
const RAW_MAX_IMPORT_MIB = MAX_IMPORT_FILE_BYTES / BYTES_PER_MIB;
const MAX_IMPORT_FILE_MIB_LABEL = Number.isInteger(RAW_MAX_IMPORT_MIB)
  ? String(RAW_MAX_IMPORT_MIB)
  : RAW_MAX_IMPORT_MIB.toFixed(1);

const EMPTY_OR_TOO_LARGE_MESSAGE = `Presets file is empty or exceeds ${MAX_IMPORT_FILE_MIB_LABEL} MB limit`;

const IMPORT_ERROR_MESSAGES: Record<PresetsImportErrorCode, string> = {
  EMPTY_OR_TOO_LARGE: EMPTY_OR_TOO_LARGE_MESSAGE,
  UNSUPPORTED_VERSION: "Unsupported presets file version",
  INVALID_JSON: "Invalid presets JSON file",
  INVALID_STRUCTURE: "Invalid presets JSON file",
};

const readPresetFileText = async (file: File): Promise<string | null> => {
  try {
    return await file.text();
  } catch {
    showToast("Failed to read presets file", "error");
    return null;
  }
};

const notifyImportResult = (
  res: ReturnType<typeof importCustomPresetsJson>
): void => {
  const totalAdded = res.formatsAdded + res.gridsAdded;
  const totalSkipped = res.skippedFormats + res.skippedGrids;

  if (totalAdded === 0) {
    showToast(
      totalSkipped > 0
        ? `No new presets imported (skipped ${totalSkipped} invalid)`
        : "No presets found in file",
      "error"
    );
    return;
  }

  const baseMessage = `Imported ${res.formatsAdded} format(s) and ${res.gridsAdded} grid(s)`;
  showToast(
    totalSkipped > 0
      ? `${baseMessage} (skipped ${totalSkipped} invalid)`
      : baseMessage
  );
};

/** Handles hidden file input ref, validation, and error toasts for JSON preset imports. */
export const usePresetImport = () => {
  const presetImportRef = useRef<HTMLInputElement>(null);
  const isImportingRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const triggerPresetImport = useCallback(() => {
    if (isImportingRef.current) {
      return;
    }
    presetImportRef.current?.click();
  }, []);

  const handlePresetFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.currentTarget.files?.[0];
      e.currentTarget.value = "";
      if (!file || isImportingRef.current) {
        return;
      }
      if (file.size === 0 || file.size > MAX_IMPORT_FILE_BYTES) {
        showToast(EMPTY_OR_TOO_LARGE_MESSAGE, "error");
        return;
      }
      isImportingRef.current = true;
      try {
        const text = await readPresetFileText(file);
        if (text === null || !isMountedRef.current) {
          return;
        }
        const res = importCustomPresetsJson(text);
        notifyImportResult(res);
      } catch (error) {
        if (!isMountedRef.current) {
          return;
        }
        const message =
          error instanceof PresetsImportError
            ? IMPORT_ERROR_MESSAGES[error.code]
            : "Invalid presets JSON file";
        showToast(message, "error");
      } finally {
        isImportingRef.current = false;
      }
    },
    []
  );

  return {
    presetImportRef,
    triggerPresetImport,
    handlePresetFileChange,
  };
};
