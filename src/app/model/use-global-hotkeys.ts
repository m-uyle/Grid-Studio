/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useEffect, useRef } from "react";
import { gridStore } from "@/entities/grid";
import { isMobileViewport, showToast } from "@/shared/lib";

interface UseGlobalHotkeysOptions {
  exportModalOpen: boolean;
  onCollapseMobileSidebar: () => boolean;
  onToggleExportModal: () => void;
}

const HOTKEY_CODES = {
  exportModal: "KeyE",
  randomize: "KeyR",
  redo: "KeyY",
  undo: "KeyZ",
} as const;

const ESCAPE_KEY = "Escape";
const UNDO_TOAST_MESSAGE = "Undone";
const REDO_TOAST_MESSAGE = "Redone";

const isTextInputFocused = (): boolean => {
  const { activeElement } = document;
  if (!(activeElement instanceof HTMLElement)) {
    return false;
  }
  const activeTag = activeElement.tagName.toLowerCase();
  return (
    activeTag === "input" ||
    activeTag === "textarea" ||
    activeTag === "select" ||
    activeElement.isContentEditable
  );
};

const hasActiveModal = (): boolean =>
  Boolean(document.querySelector('dialog[open], [role="dialog"]'));

const hasActiveMenu = (): boolean =>
  Boolean(
    document.querySelector(
      '[role="listbox"], [role="menu"], [data-ui-overlay="menu"]'
    )
  );

const tryHandleUndoRedo = (
  e: KeyboardEvent,
  mod: boolean,
  blocked: boolean
): boolean => {
  if (!mod) {
    return false;
  }
  const isUndo = !e.shiftKey && e.code === HOTKEY_CODES.undo;
  const isRedo =
    (e.shiftKey && e.code === HOTKEY_CODES.undo) ||
    (!e.shiftKey && e.code === HOTKEY_CODES.redo);

  if (!(isUndo || isRedo)) {
    return false;
  }
  if (blocked) {
    // Preserve native browser undo/redo inside text inputs and open modals
    return true;
  }

  e.preventDefault();
  if (isUndo && gridStore.canUndo()) {
    gridStore.undo();
    showToast(UNDO_TOAST_MESSAGE);
  } else if (isRedo && gridStore.canRedo()) {
    gridStore.redo();
    showToast(REDO_TOAST_MESSAGE);
  }
  return true;
};

const tryHandleExportShortcut = (
  e: KeyboardEvent,
  mod: boolean,
  exportModalOpen: boolean,
  hasOpenModal: boolean,
  onToggleExportModal: () => void
): boolean => {
  if (!(mod && !e.shiftKey && e.code === HOTKEY_CODES.exportModal)) {
    return false;
  }
  if (!(hasOpenModal && !exportModalOpen)) {
    e.preventDefault();
    onToggleExportModal();
  }
  return true;
};

const tryHandleMobileEscape = (
  e: KeyboardEvent,
  hasOpenModal: boolean,
  onCollapseMobileSidebar: () => boolean
): boolean => {
  if (
    e.key !== ESCAPE_KEY ||
    !isMobileViewport() ||
    hasOpenModal ||
    hasActiveMenu()
  ) {
    return false;
  }
  if (onCollapseMobileSidebar()) {
    e.preventDefault();
  }
  return true;
};

const tryHandleRandomize = (
  e: KeyboardEvent,
  isInputFocused: boolean,
  hasOpenModal: boolean
): boolean => {
  const noModifiers = !(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey);
  if (
    !noModifiers ||
    e.repeat ||
    e.code !== HOTKEY_CODES.randomize ||
    isInputFocused ||
    hasOpenModal ||
    hasActiveMenu()
  ) {
    return false;
  }
  e.preventDefault();
  gridStore.randomize();
  return true;
};

export const useGlobalHotkeys = (options: UseGlobalHotkeysOptions): void => {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) {
        return;
      }

      const { exportModalOpen, onToggleExportModal, onCollapseMobileSidebar } =
        optionsRef.current;
      const isInputFocused = isTextInputFocused();
      const hasOpenModal = hasActiveModal();
      const mod = (e.metaKey || e.ctrlKey) && !e.altKey;

      if (tryHandleUndoRedo(e, mod, hasOpenModal || isInputFocused)) {
        return;
      }

      if (
        tryHandleExportShortcut(
          e,
          mod,
          exportModalOpen,
          hasOpenModal,
          onToggleExportModal
        )
      ) {
        return;
      }

      if (tryHandleMobileEscape(e, hasOpenModal, onCollapseMobileSidebar)) {
        return;
      }

      tryHandleRandomize(e, isInputFocused, hasOpenModal);
    };

    const controller = new AbortController();
    window.addEventListener("keydown", handleGlobalKeyDown, {
      signal: controller.signal,
    });
    return () => controller.abort();
  }, []);
};
