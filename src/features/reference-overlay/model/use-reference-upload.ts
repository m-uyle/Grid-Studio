/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useSyncExternalStore } from "react";
import { gridStore } from "@/entities/grid";
import { readReferenceImageFile, showToast } from "@/shared/lib";
import {
  createReferenceUploadController,
  type ReferenceUploadController,
} from "./reference-upload-controller";

const defaultReferenceUploadController = createReferenceUploadController({
  getActiveFormatId: () => gridStore.getSnapshot().formatId,
  onError: (message) => showToast(message, "error"),
  onSuccess: (message) => showToast(message),
  readImage: readReferenceImageFile,
  setReferenceImage: (formatId, image) =>
    gridStore.setReferenceImage(formatId, image),
});

/**
 * Provides a shared, abort-safe handler for loading a reference image into the
 * active format canvas across all upload entry points (panel input and viewport dropzone).
 */
export const useReferenceUpload = (
  controller: ReferenceUploadController = defaultReferenceUploadController
) => {
  const isUploading = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getServerSnapshot
  );

  return {
    uploadReferenceFile: controller.upload,
    cancelPendingUpload: controller.abort,
    isUploading,
  };
};
