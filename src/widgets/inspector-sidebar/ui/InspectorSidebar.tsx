/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type TouchEvent, useEffect, useRef } from "react";
import { gridStore } from "@/entities/grid";
import { BaselinePanel } from "@/features/baseline";
import { ColumnsRowsPanel } from "@/features/columns-rows";
import { FormatPanel } from "@/features/format-settings";
import { GuttersPanel } from "@/features/gutters";
import { MarginsPanel } from "@/features/margins";
import { ReferencePanel } from "@/features/reference-overlay";
import { Button } from "@/shared/ui";
import "./InspectorSidebar.css";

const SWIPE_DISMISS_THRESHOLD_PX = 48;

const handleRandomize = () => {
  gridStore.randomize();
};

interface InspectorSidebarProps {
  collapsed: boolean;
  isMobile: boolean;
  onCollapse?: () => void;
  onOpenExportModal: () => void;
}

export const InspectorSidebar = ({
  collapsed,
  isMobile,
  onCollapse,
  onOpenExportModal,
}: InspectorSidebarProps) => {
  const asideRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const wasMobileOpenRef = useRef(false);
  const isMobileDrawerOpen = isMobile && !collapsed;

  useEffect(() => {
    if (isMobileDrawerOpen && !wasMobileOpenRef.current) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      asideRef.current?.focus();
    } else if (!isMobileDrawerOpen && wasMobileOpenRef.current) {
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
      previousFocusRef.current = null;
    }

    wasMobileOpenRef.current = isMobileDrawerOpen;
  }, [isMobileDrawerOpen]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (!isMobileDrawerOpen || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches.item(0);
    if (!touch) {
      return;
    }
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!(start && isMobileDrawerOpen && onCollapse)) {
      return;
    }
    const touch = e.changedTouches.item(0);
    if (!touch) {
      return;
    }
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const isRtl = asideRef.current?.ownerDocument.documentElement.dir === "rtl";
    const swipedTowardEdge = isRtl
      ? dx > SWIPE_DISMISS_THRESHOLD_PX
      : dx < -SWIPE_DISMISS_THRESHOLD_PX;
    if (swipedTowardEdge && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onCollapse();
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
  };

  const dialogProps = isMobileDrawerOpen
    ? ({ role: "dialog", "aria-modal": true } as const)
    : undefined;

  return (
    <aside
      aria-label="Grid inspector"
      className="sidebar-panel"
      data-collapsed={collapsed ? "true" : undefined}
      id="inspector-sidebar"
      inert={collapsed}
      onTouchCancel={handleTouchCancel}
      onTouchEnd={handleTouchEnd}
      onTouchStart={handleTouchStart}
      ref={asideRef}
      tabIndex={isMobileDrawerOpen ? -1 : undefined}
      {...dialogProps}
    >
      <header className="inspector-header">
        <Button
          aria-keyshortcuts="r"
          className="inspector-random-btn"
          data-tooltip="Generate harmonic variations (R). Locked fields stay fixed"
          onClick={handleRandomize}
          size="md"
          variant="solid"
        >
          Harmony Randomize
        </Button>
      </header>

      <div className="sidebar-scrollable-content">
        <FormatPanel />
        <ColumnsRowsPanel />
        <MarginsPanel />
        <GuttersPanel />
        <BaselinePanel />
        <ReferencePanel />
      </div>

      <footer className="sidebar-footer">
        <Button
          aria-label="Export grid"
          className="sidebar-footer-btn sidebar-footer-export-btn"
          onClick={onOpenExportModal}
          size="md"
          variant="tonal"
        >
          Export
        </Button>
      </footer>
    </aside>
  );
};
