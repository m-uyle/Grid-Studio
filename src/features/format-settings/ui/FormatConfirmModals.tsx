/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useId } from "react";
import { ConfirmModal } from "@/shared/ui";

interface FormatConfirmModalsProps {
  activeCustomFormatName?: string;
  confirmDeleteOpen: boolean;
  onCancelDelete: () => void;
  onCancelUnitSwitch: () => void;
  onConfirmDelete: () => void;
  onConfirmUnitSwitch: () => void;
  pendingUnitSwitch: "px" | "mm" | null;
}

/**
 * Confirmation dialogs for deleting a custom format and switching between Web (px) and Print (mm).
 */
export const FormatConfirmModals = ({
  activeCustomFormatName,
  confirmDeleteOpen,
  onCancelDelete,
  onCancelUnitSwitch,
  onConfirmDelete,
  onConfirmUnitSwitch,
  pendingUnitSwitch,
}: FormatConfirmModalsProps) => {
  const deleteModalId = useId();
  const switchModalId = useId();

  return (
    <>
      <ConfirmModal
        confirmLabel="Delete"
        description={`Delete custom format "${activeCustomFormatName ?? ""}"? You can undo this immediately after.`}
        id={deleteModalId}
        isOpen={confirmDeleteOpen}
        onCancel={onCancelDelete}
        onConfirm={onConfirmDelete}
        title="Delete custom format?"
      />

      <ConfirmModal
        confirmLabel={
          pendingUnitSwitch === "mm" ? "Switch to Print" : "Switch to Web"
        }
        confirmVariant="solid"
        description={
          pendingUnitSwitch === "mm"
            ? "Switching to Print (mm) replaces the open Web tabs with Print formats and rescales margins, gutters, and baseline to millimeters/points."
            : "Switching to Web (px) replaces the open Print tabs with Web formats and rescales margins, gutters, and baseline to pixels."
        }
        id={switchModalId}
        isOpen={Boolean(pendingUnitSwitch)}
        onCancel={onCancelUnitSwitch}
        onConfirm={onConfirmUnitSwitch}
        title={
          pendingUnitSwitch === "mm"
            ? "Switch to Print (mm)?"
            : "Switch to Web (px)?"
        }
      />
    </>
  );
};
