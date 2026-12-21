/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback } from "react";
import {
  buildDeleteCustomFormatPatch,
  buildSaveCustomFormatPatch,
  DEFAULT_FORMAT_ID,
  deleteCustomFormat,
  getFormatsForDomain,
  type gridStore,
  renameCustomFormat,
  restoreCustomFormat,
  saveCustomFormat,
  useCustomFormats,
} from "@/entities/grid";
import { showToast, useDeleteConfirm, useInlineRename } from "@/shared/lib";

interface UseCustomFormatActionsOptions {
  autoFormatLabel: string;
  domain: "web" | "print";
  formatId: string;
  height: number;
  isFormatModified: boolean;
  store: typeof gridStore;
  unit: "px" | "mm";
  width: number;
}

/**
 * Manages custom format save, delete/undo, and inline rename state for FormatPanel.
 */
export const useCustomFormatActions = ({
  autoFormatLabel,
  domain,
  formatId,
  height,
  isFormatModified,
  store,
  unit,
  width,
}: UseCustomFormatActionsOptions) => {
  const customFormats = useCustomFormats();
  const activeCustomFormat = customFormats.find(
    (f) => f.id === formatId && f.domain === domain
  );

  const { cancelDelete, closeDeleteConfirm, confirmDeleteOpen, requestDelete } =
    useDeleteConfirm(activeCustomFormat?.id);
  const {
    cancelRename,
    commitRename,
    isRenaming,
    renameDraft,
    resetRename,
    restoreSelectorFocus,
    selectorRowRef,
    setRenameDraft,
    startRename,
  } = useInlineRename({
    activeId: activeCustomFormat?.id,
    onCommit: renameCustomFormat,
  });

  const triggerRenameActiveFormat = useCallback(() => {
    if (!(activeCustomFormat && !isFormatModified)) {
      return;
    }
    startRename(activeCustomFormat.id, activeCustomFormat.name);
  }, [activeCustomFormat, isFormatModified, startRename]);

  const handleDoubleClickFormatLabel =
    activeCustomFormat && !isFormatModified
      ? triggerRenameActiveFormat
      : undefined;

  const handleSaveCustomFormat = useCallback(() => {
    const currentState = store.getSnapshot();
    const saved = saveCustomFormat({
      width,
      height,
      unit,
      domain: currentState.domain,
      name: autoFormatLabel,
    });
    store.set(buildSaveCustomFormatPatch(currentState, saved.id));
    startRename(saved.id, saved.name);
    showToast(`Saved format "${saved.name}"`);
  }, [autoFormatLabel, height, startRename, store, unit, width]);

  const handleDeleteCustomFormat = useCallback(() => {
    if (!activeCustomFormat) {
      return;
    }
    const currentState = store.getSnapshot();
    const deletedPreset = { ...activeCustomFormat };
    const prevFamily = [...currentState.familyFormatIds];
    const prevOverrides = { ...currentState.formatOverrides };

    closeDeleteConfirm();
    deleteCustomFormat(deletedPreset.id);

    const remainingPool = getFormatsForDomain(currentState.domain);
    const fallbackId =
      remainingPool[0]?.id || DEFAULT_FORMAT_ID[currentState.domain];
    store.set(
      buildDeleteCustomFormatPatch(currentState, deletedPreset.id, fallbackId)
    );
    resetRename();

    showToast(`Removed format "${deletedPreset.name}"`, {
      actionLabel: "Undo",
      onAction: () => {
        restoreCustomFormat(deletedPreset);
        store.set({
          domain: deletedPreset.domain,
          formatId: deletedPreset.id,
          familyFormatIds: prevFamily,
          formatOverrides: prevOverrides,
        });
      },
    });
  }, [activeCustomFormat, closeDeleteConfirm, resetRename, store]);

  return {
    activeCustomFormat,
    cancelDelete,
    cancelRename,
    commitRename,
    confirmDeleteOpen,
    handleDeleteCustomFormat,
    handleDoubleClickFormatLabel,
    handleSaveCustomFormat,
    isRenaming,
    renameDraft,
    requestDelete,
    resetRename,
    restoreSelectorFocus,
    selectorRowRef,
    setRenameDraft,
  };
};
