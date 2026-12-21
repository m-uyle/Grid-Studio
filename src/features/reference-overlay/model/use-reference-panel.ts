/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useGridStore } from "@/entities/grid";
import { showToast } from "@/shared/lib";
import { useReferenceUpload } from "./use-reference-upload";

export const GRID_ALPHA_MIN_PCT = 5;
export const IMAGE_ALPHA_MIN_PCT = 10;
export const ALPHA_MAX_PCT = 100;
export const ALPHA_STEP_PCT = 5;

/** Coordinates reference image upload, opacity updates, and undoable removal. */
export const useReferencePanel = () => {
  const [state, store] = useGridStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadBtnRef = useRef<HTMLButtonElement>(null);
  const focusRafRef = useRef<number | null>(null);
  const { uploadReferenceFile, cancelPendingUpload, isUploading } =
    useReferenceUpload();
  const [confirmRemoveFormatId, setConfirmRemoveFormatId] = useState<
    string | null
  >(null);

  useEffect(
    () => () => {
      if (focusRafRef.current !== null) {
        window.cancelAnimationFrame(focusRafRef.current);
      }
    },
    []
  );

  const activeFormatId = state.formatId;
  const refImg = state.referenceImages[activeFormatId] ?? null;
  const confirmRemoveOpen = Boolean(
    refImg && confirmRemoveFormatId === activeFormatId
  );

  const handleRequestRemove = useCallback(() => {
    setConfirmRemoveFormatId(activeFormatId);
  }, [activeFormatId]);

  const handleCancelRemove = useCallback(() => {
    setConfirmRemoveFormatId(null);
  }, []);

  const updateReferenceAlpha = useCallback(
    (
      field: "gridOpacity" | "opacity",
      minAlpha: number,
      val: number,
      commit: boolean
    ) => {
      if (!Number.isFinite(val)) {
        return;
      }
      const alpha = Math.max(minAlpha, Math.min(1, val / ALPHA_MAX_PCT));
      store.setReferenceOpacity(activeFormatId, field, alpha, commit);
    },
    [activeFormatId, store]
  );

  const handleGridAlphaChange = useCallback(
    (val: number, commit: boolean) => {
      updateReferenceAlpha(
        "gridOpacity",
        GRID_ALPHA_MIN_PCT / ALPHA_MAX_PCT,
        val,
        commit
      );
    },
    [updateReferenceAlpha]
  );

  const handleImageAlphaChange = useCallback(
    (val: number, commit: boolean) => {
      updateReferenceAlpha(
        "opacity",
        IMAGE_ALPHA_MIN_PCT / ALPHA_MAX_PCT,
        val,
        commit
      );
    },
    [updateReferenceAlpha]
  );

  const handleFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      // Clear input value so re-selecting the same file still fires onChange.
      e.target.value = "";
      if (!file) {
        return;
      }
      await uploadReferenceFile(file);
    },
    [uploadReferenceFile]
  );

  const handleConfirmRemove = useCallback(() => {
    cancelPendingUpload();
    const prevImage = refImg;
    const targetFid = activeFormatId;
    setConfirmRemoveFormatId(null);
    if (!prevImage) {
      return;
    }
    store.removeReferenceImage(targetFid);
    if (focusRafRef.current !== null) {
      window.cancelAnimationFrame(focusRafRef.current);
    }
    focusRafRef.current = window.requestAnimationFrame(() => {
      focusRafRef.current = null;
      uploadBtnRef.current?.focus();
    });
    showToast(`Removed reference "${prevImage.fileName}"`, {
      actionLabel: "Undo",
      onAction: () => {
        const restored = store.restoreReferenceImage(targetFid, prevImage);
        if (!restored) {
          showToast(
            "Could not restore reference: target format is no longer active",
            "error"
          );
        }
      },
    });
  }, [activeFormatId, cancelPendingUpload, refImg, store]);

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const gridAlphaPct = Math.round((refImg?.gridOpacity ?? 1) * ALPHA_MAX_PCT);
  const imageAlphaPct = Math.round((refImg?.opacity ?? 1) * ALPHA_MAX_PCT);

  return {
    confirmRemoveOpen,
    fileInputRef,
    gridAlphaPct,
    handleCancelRemove,
    handleConfirmRemove,
    handleFileChange,
    handleGridAlphaChange,
    handleImageAlphaChange,
    handleRequestRemove,
    handleUploadClick,
    imageAlphaPct,
    isUploading,
    refImg,
    uploadBtnRef,
  };
};
