/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useEffect, useState } from "react";

interface UseViewportDropzoneOptions {
  boxRef: React.RefObject<HTMLDivElement | null>;
  onUploadFile: (file: File) => Promise<unknown>;
}

/**
 * Manages file drag-and-drop overlay state and safe upload invocation for
 * reference images dropped onto the CAD viewport.
 */
export const useViewportDropzone = ({
  boxRef,
  onUploadFile,
}: UseViewportDropzoneOptions) => {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    const handleDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) {
        return;
      }
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setIsDraggingOver(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      if (box.contains(e.relatedTarget as Node | null)) {
        return;
      }
      setIsDraggingOver(false);
    };

    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      setIsDraggingOver(false);
      const file = e.dataTransfer?.files[0];
      if (!file) {
        return;
      }
      try {
        await onUploadFile(file);
      } catch {
        // Upload errors are surfaced via store/toast notifications
      }
    };

    const clearDrag = () => setIsDraggingOver(false);

    box.addEventListener("dragover", handleDragOver, { signal });
    box.addEventListener("dragleave", handleDragLeave, { signal });
    box.addEventListener("drop", handleDrop, { signal });
    // Clear stuck drag-over curtain if drag cancels outside browser window
    window.addEventListener("dragend", clearDrag, { signal });
    window.addEventListener("drop", clearDrag, { signal });

    return () => controller.abort();
  }, [boxRef, onUploadFile]);

  return {
    isDraggingOver,
  };
};
