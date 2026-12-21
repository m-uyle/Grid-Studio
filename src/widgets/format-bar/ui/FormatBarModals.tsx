/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useMemo } from "react";
import { type FormatPreset, getShortFormatName } from "@/entities/grid";
import { ConfirmModal } from "@/shared/ui";
import type { FormatBarState } from "../model/format-bar-state";

interface FormatBarModalsProps {
  confirmResetOpen: boolean;
  confirmSyncOpen: boolean;
  hasFamily: boolean;
  onCancelCloseTab: () => void;
  onCancelReset: () => void;
  onCancelSync: () => void;
  onConfirmCloseTab: (fid: string) => void;
  onConfirmReset: () => void;
  onConfirmSync: () => void;
  pendingCloseTabId: string | null;
  pool: readonly FormatPreset[];
  state: FormatBarState;
}

/**
 * Confirmation modals for resetting workspace defaults, enabling live sync,
 * and closing a format tab.
 */
export const FormatBarModals: React.FC<FormatBarModalsProps> = ({
  state,
  pool,
  hasFamily,
  confirmResetOpen,
  confirmSyncOpen,
  pendingCloseTabId,
  onCancelReset,
  onConfirmReset,
  onCancelSync,
  onConfirmSync,
  onCancelCloseTab,
  onConfirmCloseTab,
}) => {
  const handleConfirmReset = useCallback(() => {
    onConfirmReset();
    onCancelReset();
  }, [onConfirmReset, onCancelReset]);

  const handleConfirmSync = useCallback(() => {
    onConfirmSync();
    onCancelSync();
  }, [onConfirmSync, onCancelSync]);

  const handleConfirmCloseTab = useCallback(() => {
    if (pendingCloseTabId) {
      onConfirmCloseTab(pendingCloseTabId);
    }
    onCancelCloseTab();
  }, [pendingCloseTabId, onConfirmCloseTab, onCancelCloseTab]);

  const closeTabDescription = useMemo(() => {
    const targetFmt = pendingCloseTabId
      ? pool.find((f) => f.id === pendingCloseTabId)
      : undefined;
    const label = targetFmt
      ? getShortFormatName(targetFmt.name)
      : "this format";
    const hasMedia = Boolean(
      pendingCloseTabId && state.referenceImages[pendingCloseTabId]
    );
    return hasMedia
      ? `Close "${label}" and remove its uploaded reference image and grid overrides?`
      : `Close "${label}" and discard its per-tab grid overrides?`;
  }, [pendingCloseTabId, pool, state.referenceImages]);

  const isCloseTabOpen = Boolean(
    pendingCloseTabId &&
      state.familyFormatIds.includes(pendingCloseTabId) &&
      state.familyFormatIds.length > 1
  );

  return (
    <>
      <ConfirmModal
        confirmLabel="Reset"
        description="Restore all canvas, grid, and margin settings to their defaults."
        id="resetConfirmModal"
        isOpen={confirmResetOpen}
        onCancel={onCancelReset}
        onConfirm={handleConfirmReset}
        title="Reset to defaults?"
      />

      <ConfirmModal
        confirmLabel="Sync all"
        description={`Apply the current grid to all ${state.familyFormatIds.length} open format tabs? Individual grid overrides on other tabs will be overwritten.`}
        id="syncConfirmModal"
        isOpen={confirmSyncOpen && hasFamily}
        onCancel={onCancelSync}
        onConfirm={handleConfirmSync}
        title="Enable Live Sync?"
      />

      <ConfirmModal
        confirmLabel="Close tab"
        description={closeTabDescription}
        id="closeTabConfirmModal"
        isOpen={isCloseTabOpen}
        onCancel={onCancelCloseTab}
        onConfirm={handleConfirmCloseTab}
        title="Close format tab?"
      />
    </>
  );
};
