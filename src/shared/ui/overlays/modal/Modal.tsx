/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { PointerEvent, ReactNode, SyntheticEvent } from "react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CloseIcon } from "../../../icons";
import { Button } from "../../controls/button/Button";
import {
  isPointerOutsideDialog,
  supportsClosedBy,
  supportsTopLayerExit,
  waitForAnimations,
} from "./modal-platform";
import "./Modal.css";

type ModalClosedBy = "any" | "closerequest" | "none";
type ModalHeadingLevel = "h1" | "h2" | "h3";
type ModalSize = "sm" | "md" | "lg";
type ModalVariant = "default" | "compact";

export interface ModalProps {
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  closedBy?: ModalClosedBy;
  closeLabel?: string;
  headerDivider?: boolean;
  headingAs?: ModalHeadingLevel;
  id?: string;
  isOpen: boolean;
  onClose: () => void;
  size?: ModalSize;
  title: ReactNode;
  unmountOnClose?: boolean;
  variant?: ModalVariant;
}

const EXIT_ANIMATION_TIMEOUT_MS = 2000;

export const Modal = ({
  id,
  isOpen,
  onClose,
  title,
  closedBy = "any",
  closeLabel = "Close modal",
  headerDivider = true,
  headingAs: Heading = "h1",
  size = "md",
  variant = "default",
  unmountOnClose = false,
  className,
  actions,
  children,
}: ModalProps) => {
  const generatedId = useId();
  const modalBaseId = id || `ui-modal-${generatedId}`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsideRef = useRef<boolean>(false);
  const isOpenRef = useRef(isOpen);
  useLayoutEffect(() => {
    isOpenRef.current = isOpen;
  });
  const [isContentRetained, setIsContentRetained] = useState(isOpen);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (isOpen) {
      dialog.removeAttribute("data-closing");
      if (unmountOnClose) {
        setIsContentRetained(true);
      }
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    if (!dialog.open) {
      if (unmountOnClose) {
        setIsContentRetained(false);
      }
      return;
    }

    if (supportsTopLayerExit()) {
      dialog.close();
      if (!unmountOnClose) {
        return;
      }
      return waitForAnimations(dialog, EXIT_ANIMATION_TIMEOUT_MS, () => {
        setIsContentRetained(false);
      });
    }

    // Fallback for browsers without native top-layer exit transitions (overlay + allow-discrete)
    dialog.setAttribute("data-closing", "");
    return waitForAnimations(dialog, EXIT_ANIMATION_TIMEOUT_MS, () => {
      if (!dialog.hasAttribute("data-closing")) {
        return;
      }
      dialog.removeAttribute("data-closing");
      if (dialog.open) {
        dialog.close();
      }
      if (unmountOnClose) {
        setIsContentRetained(false);
      }
    });
  }, [isOpen, unmountOnClose]);

  const handleCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    if (closedBy !== "none") {
      onClose();
    }
  };

  const handleNativeClose = () => {
    if (unmountOnClose && !supportsTopLayerExit()) {
      setIsContentRetained(false);
    }
    if (isOpenRef.current) {
      onClose();
    }
  };

  // Track pointerdown + pointerup outside bounds so text-selection drags ending on the backdrop do not dismiss
  const handlePointerDown = (e: PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || closedBy !== "any") {
      return;
    }
    pointerDownOutsideRef.current = isPointerOutsideDialog(
      dialog,
      e.clientX,
      e.clientY
    );
  };

  const handlePointerUp = (e: PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    const wasOutsideDown = pointerDownOutsideRef.current;
    pointerDownOutsideRef.current = false;

    if (!dialog || closedBy !== "any" || supportsClosedBy()) {
      return;
    }
    if (
      wasOutsideDown &&
      isPointerOutsideDialog(dialog, e.clientX, e.clientY)
    ) {
      onClose();
    }
  };

  const shouldRenderContent = !unmountOnClose || isOpen || isContentRetained;

  const classes = [
    "ui-modal",
    `ui-modal-${size}`,
    variant === "compact" ? "ui-modal-compact" : "",
    headerDivider ? "" : "ui-modal-seamless-header",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <dialog
      aria-labelledby={`${modalBaseId}-title`}
      className={classes}
      {...({ closedby: closedBy } as Record<string, string>)}
      id={modalBaseId}
      onCancel={handleCancel}
      onClose={handleNativeClose}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      ref={dialogRef}
    >
      {shouldRenderContent ? (
        <>
          <div className="ui-modal-header">
            <Heading className="ui-modal-title" id={`${modalBaseId}-title`}>
              {title}
            </Heading>
            {variant === "compact" ? null : (
              <Button
                aria-label={closeLabel}
                className="ui-modal-close-btn"
                icon={<CloseIcon size="sm" />}
                iconOnly
                onClick={onClose}
                size="md"
                variant="ghost"
              />
            )}
          </div>

          <div className="ui-modal-body">
            {typeof children === "string" ? (
              <p className="ui-modal-text">{children}</p>
            ) : (
              children
            )}
          </div>

          {actions ? <div className="ui-modal-footer">{actions}</div> : null}
        </>
      ) : null}
    </dialog>
  );
};
