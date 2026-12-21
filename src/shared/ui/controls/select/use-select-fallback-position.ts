/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { CSSProperties, RefObject } from "react";
import { useCallback, useEffect, useState } from "react";
import { getRootFontSize, SUPPORTS_ANCHOR_POSITIONING } from "../../../lib";

const FALLBACK_EDGE_PAD_REM = 0.75;
const FALLBACK_SIDE_PAD_REM = 0.5;
const FALLBACK_GAP_REM = 0.25;
const FALLBACK_FLIP_THRESHOLD_REM = 12.5;
const FALLBACK_MIN_HEIGHT_REM = 7.5;
// Synced with `--dropdown-max-h` and `--dropdown-min-w` in DropdownMenu.css.
const FALLBACK_MAX_HEIGHT_REM = 20;
const FALLBACK_MIN_WIDTH_REM = 11;
const DEFAULT_MAX_HEIGHT_PX = 280;

interface MenuCoords {
  flipUp: boolean;
  left: number;
  maxHeight: number;
  top: number;
  width: number;
}

const computeMenuCoords = (triggerEl: HTMLElement): MenuCoords => {
  const rect = triggerEl.getBoundingClientRect();
  const rootFs = getRootFontSize();
  const edgePad = FALLBACK_EDGE_PAD_REM * rootFs;
  const sidePad = FALLBACK_SIDE_PAD_REM * rootFs;
  const gap = FALLBACK_GAP_REM * rootFs;
  const spaceBelow = window.innerHeight - rect.bottom - edgePad;
  const spaceAbove = rect.top - edgePad;
  const flipUp =
    spaceBelow < FALLBACK_FLIP_THRESHOLD_REM * rootFs &&
    spaceAbove > spaceBelow;
  const maxHeight = Math.max(
    FALLBACK_MIN_HEIGHT_REM * rootFs,
    Math.min(FALLBACK_MAX_HEIGHT_REM * rootFs, flipUp ? spaceAbove : spaceBelow)
  );
  const menuWidth = Math.max(rect.width, FALLBACK_MIN_WIDTH_REM * rootFs);
  const clampLeft = Math.max(
    sidePad,
    Math.min(window.innerWidth - menuWidth - sidePad, rect.left)
  );

  return {
    left: Math.round(clampLeft),
    top: Math.round(
      flipUp ? Math.max(sidePad, rect.top - gap) : rect.bottom + gap
    ),
    width: Math.round(rect.width),
    flipUp,
    maxHeight: Math.round(maxHeight),
  };
};

interface UseSelectFallbackPositionOptions {
  isOpen: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

/**
 * Computes and updates fixed coordinates for `Select` when CSS Anchor Positioning
 * is unsupported by the host browser.
 */
export const useSelectFallbackPosition = ({
  isOpen,
  menuRef,
  triggerRef,
}: UseSelectFallbackPositionOptions) => {
  const [coords, setCoords] = useState<MenuCoords>({
    top: 0,
    left: 0,
    width: 0,
    flipUp: false,
    maxHeight: DEFAULT_MAX_HEIGHT_PX,
  });

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) {
      return;
    }
    setCoords(computeMenuCoords(triggerRef.current));
  }, [triggerRef]);

  useEffect(() => {
    if (!isOpen || SUPPORTS_ANCHOR_POSITIONING) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    const handleScroll = (e: Event) => {
      if (
        e.target === document ||
        e.target === document.body ||
        (menuRef.current && !menuRef.current.contains(e.target as Node))
      ) {
        updatePosition();
      }
    };

    window.addEventListener("scroll", handleScroll, {
      capture: true,
      signal,
    });
    window.addEventListener("resize", updatePosition, { signal });

    return () => controller.abort();
  }, [isOpen, menuRef, updatePosition]);

  const menuStyle: CSSProperties | undefined = SUPPORTS_ANCHOR_POSITIONING
    ? undefined
    : {
        left: `${coords.left}px`,
        top: coords.flipUp ? undefined : `${coords.top}px`,
        bottom: coords.flipUp
          ? `${window.innerHeight - coords.top}px`
          : undefined,
        minWidth: `${coords.width}px`,
        maxHeight: `${coords.maxHeight}px`,
      };

  return { menuStyle, updatePosition };
};
