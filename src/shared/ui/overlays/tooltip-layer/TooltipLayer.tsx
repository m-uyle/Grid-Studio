/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import {
  positionTooltip,
  safeHidePopover,
  safeShowPopover,
} from "./tooltip-dom";
import { useTooltipController } from "./use-tooltip-controller";
import "./TooltipLayer.css";

export const TooltipLayer: React.FC = () => {
  const { activeElRef, isMounted, popoverMode, tip, tipRef, tooltipId } =
    useTooltipController();

  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el) {
      return;
    }
    if (!(tip.open && activeElRef.current)) {
      safeHidePopover(el);
      return;
    }
    // Show first so tipRect reflects rendered top-layer dimensions before clamping.
    safeShowPopover(el);
    positionTooltip(el, activeElRef.current);
  }, [activeElRef, tip, tipRef]);

  if (!isMounted || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="ui-tooltip"
      id={tooltipId}
      popover={popoverMode}
      ref={tipRef}
      role="tooltip"
    >
      {tip.text}
    </div>,
    document.body
  );
};

TooltipLayer.displayName = "TooltipLayer";
