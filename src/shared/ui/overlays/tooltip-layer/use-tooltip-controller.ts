/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useEffect, useId, useRef, useState } from "react";
import {
  createTooltipObserver,
  detectPopoverMode,
  findTipTarget,
  isTextDuplicateOfAccessibleName,
  normalizeText,
} from "./tooltip-dom";

export interface TooltipState {
  open: boolean;
  text: string;
}

const SHOW_DELAY_MS = 420;
const HIDE_GRACE_MS = 90;

export const useTooltipController = () => {
  const [tip, setTip] = useState<TooltipState>({ open: false, text: "" });
  const [popoverMode, setPopoverMode] = useState<"hint" | "manual">("manual");
  const [isMounted, setIsMounted] = useState(false);
  const tooltipId = useId();
  const showTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);
  const activeElRef = useRef<HTMLElement | null>(null);
  const describedElRef = useRef<HTMLElement | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPopoverMode(detectPopoverMode());
    setIsMounted(true);

    const clearShowTimer = () => {
      if (showTimerRef.current !== null) {
        window.clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }
    };

    const clearHideTimer = () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const disconnectObserver = () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };

    const clearDescribedBy = () => {
      const prevEl = describedElRef.current;
      if (prevEl && prevEl.getAttribute("aria-describedby") === tooltipId) {
        prevEl.removeAttribute("aria-describedby");
      }
      describedElRef.current = null;
    };

    const attachDescribedBy = (el: HTMLElement, tipText: string) => {
      clearDescribedBy();
      if (el.hasAttribute("aria-describedby")) {
        return;
      }
      if (isTextDuplicateOfAccessibleName(el, tipText)) {
        return;
      }
      el.setAttribute("aria-describedby", tooltipId);
      describedElRef.current = el;
    };

    const hide = () => {
      clearShowTimer();
      clearHideTimer();
      disconnectObserver();
      clearDescribedBy();
      activeElRef.current = null;
      setTip((prev) => (prev.open ? { ...prev, open: false } : prev));
    };

    const scheduleHide = () => {
      clearHideTimer();
      hideTimerRef.current = window.setTimeout(hide, HIDE_GRACE_MS);
    };

    const showForTarget = (el: HTMLElement) => {
      if (!el.isConnected) {
        activeElRef.current = null;
        return;
      }
      const currentText = normalizeText(el.getAttribute("data-tooltip"));
      if (!currentText) {
        activeElRef.current = null;
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        activeElRef.current = null;
        return;
      }
      attachDescribedBy(el, currentText);
      disconnectObserver();
      observerRef.current = createTooltipObserver(
        el,
        (updated) =>
          setTip((prev) =>
            prev.open && prev.text !== updated
              ? { ...prev, text: updated }
              : prev
          ),
        hide
      );
      setTip({ open: true, text: currentText });
    };

    const scheduleShow = (el: HTMLElement) => {
      clearHideTimer();
      const text = normalizeText(el.getAttribute("data-tooltip"));
      if (!text || activeElRef.current === el) {
        return;
      }
      clearShowTimer();
      activeElRef.current = el;
      showTimerRef.current = window.setTimeout(
        () => showForTarget(el),
        SHOW_DELAY_MS
      );
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        return;
      }
      if (e.target instanceof Node && tipRef.current?.contains(e.target)) {
        clearHideTimer();
        return;
      }
      const el = findTipTarget(e.target);
      if (el) {
        scheduleShow(el);
      } else if (activeElRef.current) {
        scheduleHide();
      }
    };

    const onPointerOut = (e: PointerEvent) => {
      if (!activeElRef.current) {
        return;
      }
      const related = e.relatedTarget;
      if (related instanceof Node && tipRef.current?.contains(related)) {
        clearHideTimer();
        return;
      }
      const next = findTipTarget(related);
      if (next !== activeElRef.current) {
        scheduleHide();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      const el = findTipTarget(e.target);
      if (!el) {
        return;
      }
      const text = normalizeText(el.getAttribute("data-tooltip"));
      if (text) {
        attachDescribedBy(el, text);
      }
      scheduleShow(el);
    };

    const onFocusOut = (e: FocusEvent) => {
      if (
        e.relatedTarget instanceof Node &&
        tipRef.current?.contains(e.relatedTarget)
      ) {
        return;
      }
      hide();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hide();
      }
    };

    const ctrl = new AbortController();
    const opts = { signal: ctrl.signal };
    document.addEventListener("pointerover", onPointerOver, opts);
    document.addEventListener("pointerout", onPointerOut, opts);
    document.addEventListener("focusin", onFocusIn, opts);
    document.addEventListener("focusout", onFocusOut, opts);
    document.addEventListener("pointerdown", hide, opts);
    document.addEventListener("keydown", onKeyDown, opts);
    // Capture scroll on any scrollable ancestor so detached tooltips never float out of place.
    window.addEventListener("scroll", hide, {
      capture: true,
      passive: true,
      signal: ctrl.signal,
    });
    window.addEventListener("resize", hide, opts);

    return () => {
      clearShowTimer();
      clearHideTimer();
      disconnectObserver();
      clearDescribedBy();
      ctrl.abort();
    };
  }, [tooltipId]);

  return {
    activeElRef,
    isMounted,
    popoverMode,
    tip,
    tipRef,
    tooltipId,
  };
};
