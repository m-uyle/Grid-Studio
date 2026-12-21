/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useState } from "react";

export interface UseDeleteConfirmResult {
  cancelDelete: () => void;
  closeDeleteConfirm: () => void;
  confirmDeleteOpen: boolean;
  requestDelete: () => void;
}

/** Manages confirmation modal state scoped to the currently active item ID. */
export const useDeleteConfirm = (
  activeId: string | undefined
): UseDeleteConfirmResult => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const confirmDeleteOpen = Boolean(
    confirmDeleteId && confirmDeleteId === activeId
  );

  const requestDelete = useCallback(() => {
    setConfirmDeleteId(activeId ?? null);
  }, [activeId]);

  const cancelDelete = useCallback(() => {
    setConfirmDeleteId(null);
  }, []);

  const closeDeleteConfirm = useCallback(() => {
    setConfirmDeleteId(null);
  }, []);

  return {
    cancelDelete,
    closeDeleteConfirm,
    confirmDeleteOpen,
    requestDelete,
  };
};
