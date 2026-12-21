/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type CSSProperties,
  type ReactElement,
  type RefObject,
  useCallback,
  useEffect,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { getRootFontSize } from "@/shared/lib";
import { SUPPORTS_ANCHOR_POSITIONING, SUPPORTS_POPOVER } from "@/shared/ui";

const MENU_WIDTH_REM = 16.5;
const MENU_SIDE_PAD_REM = 0.5;
const MENU_GAP_REM = 0.25;
const MENU_MIN_HEIGHT_REM = 8.75;
const MENU_ITEM_SELECTOR =
  '[role="menuitem"], [role="menuitemradio"], [role="option"]';

export interface MenuCoords {
  left: number;
  maxHeight: number;
  top: number;
}

interface UseAnchoredMenuOptions {
  activeItemSelector?: string;
  align: "start" | "end";
  anchorWrapRef: RefObject<HTMLDivElement | null>;
  initialMaxHeight: number;
  isOpen: boolean;
  maxHeightRem: number;
  menuRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

const navigateMenuItems = (e: KeyboardEvent, container: HTMLElement | null) => {
  if (!container) {
    return;
  }
  const items = Array.from(
    container.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)
  );
  if (items.length === 0) {
    return;
  }
  const idx = items.indexOf(document.activeElement as HTMLElement);
  if (e.key === "ArrowDown") {
    e.preventDefault();
    const next = idx < 0 ? 0 : (idx + 1) % items.length;
    items[next]?.focus();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    const prev = idx <= 0 ? items.length - 1 : idx - 1;
    items[prev]?.focus();
  } else if (e.key === "Home") {
    e.preventDefault();
    items[0]?.focus();
  } else if (e.key === "End") {
    e.preventDefault();
    items.at(-1)?.focus();
  }
};

/**
 * Shared positioning, outside-click dismissal, Escape focus restoration,
 * and arrow-key navigation for anchored dropdown menus.
 */
export const useAnchoredMenu = ({
  isOpen,
  onClose,
  anchorWrapRef,
  menuRef,
  align,
  maxHeightRem,
  initialMaxHeight,
  activeItemSelector,
}: UseAnchoredMenuOptions) => {
  const [coords, setCoords] = useState<MenuCoords>({
    top: 0,
    left: 0,
    maxHeight: initialMaxHeight,
  });

  const updateCoords = useCallback(() => {
    const anchorEl = anchorWrapRef.current;
    if (!anchorEl) {
      return;
    }
    const rect = anchorEl.getBoundingClientRect();
    const rootFs = getRootFontSize();
    const measuredW = menuRef.current?.offsetWidth ?? 0;
    const menuW = measuredW > 0 ? measuredW : MENU_WIDTH_REM * rootFs;
    const sidePad = MENU_SIDE_PAD_REM * rootFs;
    const gap = MENU_GAP_REM * rootFs;
    const preferredLeft = align === "end" ? rect.right - menuW : rect.left;
    const clampLeft = Math.max(
      sidePad,
      Math.min(window.innerWidth - menuW - sidePad, preferredLeft)
    );
    const maxHeight = Math.max(
      MENU_MIN_HEIGHT_REM * rootFs,
      Math.min(maxHeightRem * rootFs, window.innerHeight - rect.bottom - rootFs)
    );
    setCoords({
      left: Math.round(clampLeft),
      top: Math.round(rect.bottom + gap),
      maxHeight: Math.round(maxHeight),
    });
  }, [anchorWrapRef, menuRef, align, maxHeightRem]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      const targetItem =
        (activeItemSelector
          ? menuRef.current?.querySelector<HTMLElement>(activeItemSelector)
          : null) ??
        menuRef.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR);
      targetItem?.focus();
    });

    const handleOutside = (e: PointerEvent) => {
      const { target } = e;
      if (!(target instanceof Node)) {
        return;
      }
      if (
        anchorWrapRef.current &&
        !anchorWrapRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        onClose();
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        anchorWrapRef.current?.querySelector("button")?.focus();
        return;
      }
      if (e.key === "Tab") {
        onClose();
        return;
      }
      navigateMenuItems(e, menuRef.current);
    };

    const controller = new AbortController();
    const { signal } = controller;

    window.addEventListener("pointerdown", handleOutside, { signal });
    window.addEventListener("keydown", handleKey, { signal });
    if (!SUPPORTS_ANCHOR_POSITIONING) {
      window.addEventListener("resize", updateCoords, { signal });
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      controller.abort();
    };
  }, [
    isOpen,
    onClose,
    anchorWrapRef,
    menuRef,
    activeItemSelector,
    updateCoords,
  ]);

  return { coords, updateCoords };
};

/** Computes inline positioning styles for `DropdownMenu` with native Anchor Positioning fallback. */
export const getAnchoredMenuStyle = (coords: MenuCoords): CSSProperties =>
  SUPPORTS_ANCHOR_POSITIONING
    ? { maxHeight: `${coords.maxHeight}px` }
    : {
        left: `${coords.left}px`,
        top: `${coords.top}px`,
        maxHeight: `${coords.maxHeight}px`,
      };

/** Uses native Top Layer when Popover API is available, falling back to a `document.body` portal. */
export const renderMenuOverlay = (menu: ReactElement) =>
  SUPPORTS_POPOVER ? menu : createPortal(menu, document.body);
