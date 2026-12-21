/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";

const SCROLL_EDGE_THRESHOLD_PX = 4;
const IDLE_SCROLL_STATE = { left: false, right: false };

/** Tracks horizontal overflow fade edges for the collapsible metrics drawer. */
export const useDrawerScrollFade = (
  collapsible: boolean,
  isExpanded: boolean
) => {
  const drawerRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState(IDLE_SCROLL_STATE);
  const activeDrawer = collapsible && isExpanded;

  const updateDrawerScroll = useCallback(() => {
    const el = drawerRef.current;
    if (!(el && activeDrawer)) {
      setScrollState((prev) =>
        prev.left || prev.right ? IDLE_SCROLL_STATE : prev
      );
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    const nextLeft = el.scrollLeft > SCROLL_EDGE_THRESHOLD_PX;
    const nextRight =
      maxScroll > SCROLL_EDGE_THRESHOLD_PX &&
      el.scrollLeft < maxScroll - SCROLL_EDGE_THRESHOLD_PX;
    setScrollState((prev) =>
      prev.left === nextLeft && prev.right === nextRight
        ? prev
        : { left: nextLeft, right: nextRight }
    );
  }, [activeDrawer]);

  useEffect(() => {
    if (!activeDrawer) {
      setScrollState((prev) =>
        prev.left || prev.right ? IDLE_SCROLL_STATE : prev
      );
      return;
    }
    const rafId = window.requestAnimationFrame(updateDrawerScroll);
    const el = drawerRef.current;
    if (!el) {
      return () => window.cancelAnimationFrame(rafId);
    }

    const ro = new ResizeObserver(updateDrawerScroll);
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [activeDrawer, updateDrawerScroll]);

  return {
    canScrollLeft: activeDrawer && scrollState.left,
    canScrollRight: activeDrawer && scrollState.right,
    drawerRef,
    updateDrawerScroll,
  };
};
