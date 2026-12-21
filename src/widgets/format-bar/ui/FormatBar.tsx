/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useMemo, useRef, useState } from "react";
import {
  gridStore,
  useFormatsForDomain,
  useGridSelector,
} from "@/entities/grid";
import { ChevronDownIcon, MenuIcon, PlusIcon, ResetIcon } from "@/shared/icons";
import { showToast } from "@/shared/lib";
import { Button, SUPPORTS_ANCHOR_POSITIONING } from "@/shared/ui";
import {
  groupAvailableFormats,
  isFormatBarStateEqual,
  selectFormatBarState,
} from "../model/format-bar-state";
import { useAnchoredMenu } from "../model/use-anchored-menu";
import { useTabCompression } from "../model/use-tab-compression";
import { AddFormatMenu } from "./AddFormatMenu";
import { AllFormatsMenu } from "./AllFormatsMenu";
import { FormatBarModals } from "./FormatBarModals";
import { FormatTabList } from "./FormatTabList";
import "./FormatBar.css";

const ADD_MENU_INITIAL_MAX_HEIGHT = 280;
const ADD_MENU_MAX_HEIGHT_REM = 20;
const ALL_MENU_INITIAL_MAX_HEIGHT = 320;
const ALL_MENU_MAX_HEIGHT_REM = 21.25;

interface FormatBarProps {
  onToggleSidebar?: () => void;
  sidebarCollapsed?: boolean;
}

/**
 * Top workspace bar rendering format tabs, add/overflow menus,
 * family sync/view toggles, and workspace reset controls.
 */
export const FormatBar = ({
  onToggleSidebar,
  sidebarCollapsed = false,
}: FormatBarProps) => {
  const state = useGridSelector(selectFormatBarState, isFormatBarStateEqual);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [allFormatsMenuOpen, setAllFormatsMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [pendingCloseTabId, setPendingCloseTabId] = useState<string | null>(
    null
  );

  const viewportTopBarRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const addBtnWrapRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const allFormatsWrapRef = useRef<HTMLDivElement>(null);
  const allFormatsMenuRef = useRef<HTMLDivElement>(null);

  const pool = useFormatsForDomain(state.domain);

  const hasFamily = state.familyFormatIds.length > 1;
  const { tabsCompressed, tabsCompact, tabsOverflow } = useTabCompression({
    topBarRef: viewportTopBarRef,
    addBtnWrapRef,
    actionsRef,
    tabCount: state.familyFormatIds.length,
  });

  const effectiveAllFormatsOpen =
    allFormatsMenuOpen && hasFamily && tabsOverflow;

  const closeAddMenu = useCallback(() => {
    setAddMenuOpen(false);
  }, []);

  const closeAllFormatsMenu = useCallback(() => {
    setAllFormatsMenuOpen(false);
  }, []);

  const { coords: addMenuCoords, updateCoords: updateAddMenuCoords } =
    useAnchoredMenu({
      isOpen: addMenuOpen,
      onClose: closeAddMenu,
      anchorWrapRef: addBtnWrapRef,
      menuRef: addMenuRef,
      align: "start",
      maxHeightRem: ADD_MENU_MAX_HEIGHT_REM,
      initialMaxHeight: ADD_MENU_INITIAL_MAX_HEIGHT,
    });

  const { coords: allFormatsMenuCoords, updateCoords: updateAllFormatsCoords } =
    useAnchoredMenu({
      isOpen: effectiveAllFormatsOpen,
      onClose: closeAllFormatsMenu,
      anchorWrapRef: allFormatsWrapRef,
      menuRef: allFormatsMenuRef,
      align: "end",
      maxHeightRem: ALL_MENU_MAX_HEIGHT_REM,
      initialMaxHeight: ALL_MENU_INITIAL_MAX_HEIGHT,
      activeItemSelector: '[role="menuitemradio"][aria-checked="true"]',
    });

  const { availableFormats, availableGroups } = useMemo(
    () => groupAvailableFormats(pool, state.familyFormatIds),
    [pool, state.familyFormatIds]
  );

  const openAddFormatMenu = useCallback(() => {
    if (availableFormats.length === 0) {
      showToast("All formats already added");
      return;
    }
    if (addMenuOpen) {
      setAddMenuOpen(false);
      return;
    }
    if (!SUPPORTS_ANCHOR_POSITIONING) {
      updateAddMenuCoords();
    }
    setAddMenuOpen(true);
    setAllFormatsMenuOpen(false);
  }, [availableFormats.length, addMenuOpen, updateAddMenuCoords]);

  const openAllFormatsMenu = useCallback(() => {
    if (effectiveAllFormatsOpen) {
      setAllFormatsMenuOpen(false);
      return;
    }
    if (!SUPPORTS_ANCHOR_POSITIONING) {
      updateAllFormatsCoords();
    }
    setAllFormatsMenuOpen(true);
    setAddMenuOpen(false);
  }, [effectiveAllFormatsOpen, updateAllFormatsCoords]);

  const handleSelectFormat = useCallback((fid: string) => {
    gridStore.set({ formatId: fid });
  }, []);

  const handleSelectAddFormat = useCallback((nextId: string) => {
    gridStore.addFormat(nextId);
    setAddMenuOpen(false);
  }, []);

  const handleSelectAllFormat = useCallback((fid: string) => {
    gridStore.set({ formatId: fid });
    setAllFormatsMenuOpen(false);
  }, []);

  const handleRequestRemoveFormat = useCallback(
    (fid: string) => {
      if (state.familyFormatIds.length > 1) {
        setPendingCloseTabId(fid);
      }
    },
    [state.familyFormatIds.length]
  );

  const handleToggleSync = useCallback(() => {
    if (state.syncAllFormats) {
      gridStore.toggleSyncAllFormats();
    } else {
      setConfirmSyncOpen(true);
    }
  }, [state.syncAllFormats]);

  const handleToggleFamilyView = useCallback(() => {
    gridStore.set({
      viewMode: state.viewMode === "single" ? "family" : "single",
    });
  }, [state.viewMode]);

  const handleOpenResetConfirm = useCallback(() => {
    setConfirmResetOpen(true);
  }, []);

  const handleCancelReset = useCallback(() => {
    setConfirmResetOpen(false);
  }, []);

  const handleConfirmReset = useCallback(() => {
    gridStore.reset();
  }, []);

  const handleCancelSync = useCallback(() => {
    setConfirmSyncOpen(false);
  }, []);

  const handleConfirmSync = useCallback(() => {
    gridStore.toggleSyncAllFormats();
  }, []);

  const handleCancelCloseTab = useCallback(() => {
    setPendingCloseTabId(null);
  }, []);

  const handleConfirmCloseTab = useCallback((fid: string) => {
    gridStore.removeFormat(fid);
  }, []);

  return (
    <div className="viewport-top-bar" ref={viewportTopBarRef}>
      <div className="viewport-top-left">
        {onToggleSidebar ? (
          <Button
            aria-controls="inspector-sidebar"
            aria-expanded={!sidebarCollapsed}
            aria-label={
              sidebarCollapsed
                ? "Open inspector sidebar"
                : "Close inspector sidebar"
            }
            className="mobile-sidebar-toggle-btn"
            icon={<MenuIcon size="1rem" />}
            iconOnly
            onClick={onToggleSidebar}
            size="md"
            variant="ghost"
          />
        ) : null}

        <div className="header-format-nav floating-format-nav">
          <div className="floating-format-island">
            <FormatTabList
              onRequestRemove={handleRequestRemoveFormat}
              onSelectFormat={handleSelectFormat}
              pool={pool}
              state={state}
              tabsCompact={tabsCompact}
              tabsCompressed={tabsCompressed}
            />

            <div className="format-add-wrap" ref={addBtnWrapRef}>
              <Button
                aria-expanded={addMenuOpen}
                aria-haspopup="menu"
                aria-label="Add format"
                className="format-add-btn"
                icon={<PlusIcon />}
                iconOnly
                id="addFormatBtn"
                onClick={openAddFormatMenu}
                size="md"
                variant="ghost"
              />
            </div>
          </div>

          <AddFormatMenu
            anchorRef={addBtnWrapRef}
            coords={addMenuCoords}
            groups={availableGroups}
            isOpen={addMenuOpen}
            menuRef={addMenuRef}
            onSelect={handleSelectAddFormat}
          />
        </div>
      </div>

      <div className="format-tab-actions" ref={actionsRef}>
        {hasFamily && tabsOverflow ? (
          <div className="format-all-wrap" ref={allFormatsWrapRef}>
            <Button
              aria-expanded={effectiveAllFormatsOpen}
              aria-haspopup="menu"
              aria-label={`All format tabs (${state.familyFormatIds.length})`}
              className={`format-all-btn ${effectiveAllFormatsOpen ? "is-open" : ""}`}
              id="allFormatsBtn"
              onClick={openAllFormatsMenu}
              size="md"
              variant="ghost"
            >
              <span>{state.familyFormatIds.length}</span>
              <ChevronDownIcon className="format-all-chevron" size="0.75rem" />
            </Button>
          </div>
        ) : null}

        <AllFormatsMenu
          anchorRef={allFormatsWrapRef}
          coords={allFormatsMenuCoords}
          isOpen={effectiveAllFormatsOpen}
          menuRef={allFormatsMenuRef}
          onRequestRemove={handleRequestRemoveFormat}
          onSelect={handleSelectAllFormat}
          pool={pool}
          state={state}
        />

        {hasFamily ? (
          <>
            <Button
              active={Boolean(state.syncAllFormats)}
              aria-pressed={Boolean(state.syncAllFormats)}
              className="format-bar-toggle"
              data-tooltip="Live sync grid changes across all open format tabs"
              id="syncAllFormatsBtn"
              onClick={handleToggleSync}
              size="md"
              variant="ghost"
            >
              {state.syncAllFormats ? "Sync: On" : "Sync: Off"}
            </Button>
            <Button
              active={state.viewMode === "family"}
              aria-pressed={state.viewMode === "family"}
              className="format-bar-toggle"
              data-tooltip="Compare all open formats side-by-side"
              id="familyViewBtn"
              onClick={handleToggleFamilyView}
              size="md"
              variant="ghost"
            >
              {state.viewMode === "family" ? "Family: On" : "Family: Off"}
            </Button>
          </>
        ) : null}

        <Button
          aria-label="Reset all settings to defaults"
          className="format-reset-btn"
          data-tooltip="Reset all settings to defaults"
          icon={<ResetIcon size="0.875rem" />}
          iconOnly
          onClick={handleOpenResetConfirm}
          size="md"
          variant="ghost"
        />
      </div>

      <FormatBarModals
        confirmResetOpen={confirmResetOpen}
        confirmSyncOpen={confirmSyncOpen}
        hasFamily={hasFamily}
        onCancelCloseTab={handleCancelCloseTab}
        onCancelReset={handleCancelReset}
        onCancelSync={handleCancelSync}
        onConfirmCloseTab={handleConfirmCloseTab}
        onConfirmReset={handleConfirmReset}
        onConfirmSync={handleConfirmSync}
        pendingCloseTabId={pendingCloseTabId}
        pool={pool}
        state={state}
      />
    </div>
  );
};
