/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { type RefObject, useCallback } from "react";
import {
  type FormatPreset,
  getFormat,
  getShortFormatName,
} from "@/entities/grid";
import { CheckIcon, CloseIcon } from "@/shared/icons";
import { DropdownMenu } from "@/shared/ui";
import type { FormatBarState } from "../model/format-bar-state";
import {
  getAnchoredMenuStyle,
  type MenuCoords,
  renderMenuOverlay,
} from "../model/use-anchored-menu";
import "./FormatMenus.css";

interface AllFormatsMenuProps {
  anchorRef: RefObject<HTMLElement | null>;
  coords: MenuCoords;
  isOpen: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  onRequestRemove: (fid: string) => void;
  onSelect: (fid: string) => void;
  pool: readonly FormatPreset[];
  state: FormatBarState;
}

/**
 * Overflow dropdown menu listing all open format tabs with quick switch and close actions.
 */
export const AllFormatsMenu: React.FC<AllFormatsMenuProps> = ({
  isOpen,
  anchorRef,
  menuRef,
  coords,
  state,
  pool,
  onSelect,
  onRequestRemove,
}) => {
  const handleSelectClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const { fid } = e.currentTarget.dataset;
      if (fid) {
        onSelect(fid);
      }
    },
    [onSelect]
  );

  const handleRemoveClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      const targetId = e.currentTarget.dataset.fid;
      if (targetId) {
        onRequestRemove(targetId);
      }
    },
    [onRequestRemove]
  );

  if (!isOpen) {
    return null;
  }

  return renderMenuOverlay(
    <DropdownMenu
      anchorRef={anchorRef}
      aria-label="Open format tabs"
      className="format-all-menu"
      ref={menuRef}
      role="menu"
      style={getAnchoredMenuStyle(coords)}
    >
      {state.familyFormatIds.map((fid) => {
        const fmt = pool.find((f) => f.id === fid);
        if (!fmt) {
          return null;
        }
        const effectiveFmt = getFormat(state, fid);
        const isActive = fid === state.formatId;
        const shortName = getShortFormatName(fmt.name);

        return (
          <div
            className={`format-all-menu-row ${isActive ? "is-selected" : ""}`}
            key={fid}
            role="presentation"
          >
            <button
              aria-checked={isActive}
              className={`ui-dropdown-item format-all-menu-option ${isActive ? "is-selected" : ""}`}
              data-fid={fid}
              onClick={handleSelectClick}
              role="menuitemradio"
              type="button"
            >
              <span className="ui-truncate">{shortName}</span>
              <span className="format-all-menu-item-meta">
                <span className="format-tab-meta">
                  {effectiveFmt.width}×{effectiveFmt.height}
                </span>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="ui-icon-slot ui-dropdown-item-check"
                  >
                    <CheckIcon size="0.75rem" />
                  </span>
                ) : null}
              </span>
            </button>
            {state.familyFormatIds.length > 1 ? (
              <button
                aria-label={`Remove ${shortName} tab`}
                className="format-remove-btn format-all-menu-remove"
                data-fid={fid}
                onClick={handleRemoveClick}
                role="menuitem"
                type="button"
              >
                <CloseIcon size="0.75rem" />
              </button>
            ) : null}
          </div>
        );
      })}
    </DropdownMenu>
  );
};
