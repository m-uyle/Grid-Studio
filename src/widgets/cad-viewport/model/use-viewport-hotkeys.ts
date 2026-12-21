/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useEffect, useRef } from "react";

const ZOOM_STEP_FACTOR = 1.2;

const NAVIGATION_KEYS = new Set([
  "Tab",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

const INTERACTIVE_ROLES_SELECTOR =
  '[role="button"], [role="switch"], [role="tab"], [role="slider"], [role="option"]';

const OPEN_OVERLAY_SELECTOR =
  'dialog[open], [role="dialog"], [role="listbox"], [role="menu"]';

const isEditableElement = (el: HTMLElement | null): boolean => {
  if (!el) {
    return false;
  }
  const tag = el.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    el.getAttribute("contenteditable") === "true"
  );
};

const isInteractiveFocused = (
  el: HTMLElement | null,
  isKeyboardNav: boolean
): boolean => {
  if (!(el && isKeyboardNav)) {
    return false;
  }
  const tag = el.tagName.toLowerCase();
  return (
    tag === "button" ||
    tag === "a" ||
    Boolean(el.matches(INTERACTIVE_ROLES_SELECTOR))
  );
};

interface ZoomShortcutActions {
  fitToScreen: () => void;
  stepZoom: (multiplier: number) => void;
  zoomTo100: () => void;
}

const handleZoomShortcut = (
  e: KeyboardEvent,
  actions: ZoomShortcutActions
): boolean => {
  const hasModifier = e.metaKey || e.ctrlKey;

  if (hasModifier && (e.key === "=" || e.key === "+")) {
    e.preventDefault();
    actions.stepZoom(ZOOM_STEP_FACTOR);
    return true;
  }
  if (hasModifier && e.key === "-") {
    e.preventDefault();
    actions.stepZoom(1 / ZOOM_STEP_FACTOR);
    return true;
  }
  if (hasModifier && e.key === "0") {
    e.preventDefault();
    actions.zoomTo100();
    return true;
  }
  if (e.shiftKey && !hasModifier && !e.altKey && e.code === "Digit1") {
    e.preventDefault();
    actions.fitToScreen();
    return true;
  }
  return false;
};

const tryHandleSpacePan = (
  e: KeyboardEvent,
  activeEl: HTMLElement | null,
  isKeyboardNav: boolean,
  setSpaceDown: (down: boolean) => void,
  setSpaceDownState: (down: boolean) => void
): boolean => {
  if (e.code !== "Space" || isInteractiveFocused(activeEl, isKeyboardNav)) {
    return false;
  }
  e.preventDefault();
  if (activeEl && activeEl !== document.body) {
    activeEl.blur();
  }
  if (!e.repeat) {
    setSpaceDown(true);
    setSpaceDownState(true);
  }
  return true;
};

interface UseViewportHotkeysOptions {
  fitToScreen: (width: number, height: number) => void;
  getIsSpaceDown: () => boolean;
  latestBoundsRef: React.RefObject<{ width: number; height: number }>;
  onResetAll: () => void;
  setSpaceDown: (down: boolean) => void;
  setSpaceDownState: (down: boolean) => void;
  stepZoom: (multiplier: number) => void;
  zoomTo100: () => void;
}

/**
 * Registers global keyboard shortcuts for CAD panning (Space) and zoom controls,
 * while respecting open modals, text inputs, and keyboard focus navigation.
 */
export const useViewportHotkeys = ({
  latestBoundsRef,
  setSpaceDown,
  setSpaceDownState,
  getIsSpaceDown,
  stepZoom,
  zoomTo100,
  fitToScreen,
  onResetAll,
}: UseViewportHotkeysOptions) => {
  const isKeyboardNavRef = useRef<boolean>(false);

  useEffect(() => {
    const handleGlobalPointerDown = () => {
      isKeyboardNavRef.current = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (NAVIGATION_KEYS.has(e.key)) {
        isKeyboardNavRef.current = true;
      }
      if (document.querySelector(OPEN_OVERLAY_SELECTOR)) {
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      if (isEditableElement(activeEl)) {
        return;
      }

      if (
        tryHandleSpacePan(
          e,
          activeEl,
          isKeyboardNavRef.current,
          setSpaceDown,
          setSpaceDownState
        )
      ) {
        return;
      }

      handleZoomShortcut(e, {
        stepZoom,
        zoomTo100,
        fitToScreen: () =>
          fitToScreen(
            latestBoundsRef.current.width,
            latestBoundsRef.current.height
          ),
      });
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        if (getIsSpaceDown()) {
          e.preventDefault();
        }
        setSpaceDown(false);
        setSpaceDownState(false);
      }
    };

    const handleBlur = () => {
      isKeyboardNavRef.current = false;
      onResetAll();
    };

    const controller = new AbortController();
    const { signal } = controller;

    window.addEventListener("pointerdown", handleGlobalPointerDown, {
      capture: true,
      signal,
    });
    window.addEventListener("keydown", handleKeyDown, { signal });
    window.addEventListener("keyup", handleKeyUp, { signal });
    window.addEventListener("blur", handleBlur, { signal });
    return () => controller.abort();
  }, [
    latestBoundsRef,
    setSpaceDown,
    setSpaceDownState,
    getIsSpaceDown,
    stepZoom,
    zoomTo100,
    fitToScreen,
    onResetAll,
  ]);
};
