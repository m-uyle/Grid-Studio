/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import { Button, type ButtonVariant } from "../../controls/button/Button";
import { Modal } from "../modal/Modal";

export interface ConfirmModalProps {
  cancelLabel?: string;
  confirmLabel?: string;
  confirmVariant?: ButtonVariant;
  description: ReactNode;
  id?: string;
  isConfirming?: boolean;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
}

export const ConfirmModal = ({
  cancelLabel = "Cancel",
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  description,
  id,
  isConfirming = false,
  isOpen,
  onCancel,
  onConfirm,
  title,
}: ConfirmModalProps) => {
  const handleClose = () => {
    if (!isConfirming) {
      onCancel();
    }
  };

  return (
    <Modal
      actions={
        <>
          <Button
            autoFocus={confirmVariant === "danger"}
            disabled={isConfirming}
            onClick={handleClose}
            size="md"
            variant="tonal"
          >
            {cancelLabel}
          </Button>
          <Button
            loading={isConfirming}
            onClick={onConfirm}
            size="md"
            variant={confirmVariant}
          >
            {confirmLabel}
          </Button>
        </>
      }
      closedBy={isConfirming ? "none" : "any"}
      id={id}
      isOpen={isOpen}
      onClose={handleClose}
      size="sm"
      title={title}
      variant="compact"
    >
      {description}
    </Modal>
  );
};
