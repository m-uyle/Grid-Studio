/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { type RefObject, useCallback } from "react";
import { getShortFormatName } from "@/entities/grid";
import { DropdownMenu } from "@/shared/ui";
import type { FormatGroup } from "../model/format-bar-state";
import {
  getAnchoredMenuStyle,
  type MenuCoords,
  renderMenuOverlay,
} from "../model/use-anchored-menu";
import "./FormatMenus.css";

interface AddFormatMenuProps {
  anchorRef: RefObject<HTMLElement | null>;
  coords: MenuCoords;
  groups: FormatGroup[];
  isOpen: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  onSelect: (formatId: string) => void;
}

/**
 * Anchored dropdown menu listing available format presets grouped by category.
 */
export const AddFormatMenu: React.FC<AddFormatMenuProps> = ({
  isOpen,
  anchorRef,
  menuRef,
  coords,
  groups,
  onSelect,
}) => {
  const handleItemClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const { fmtId } = e.currentTarget.dataset;
      if (fmtId) {
        onSelect(fmtId);
      }
    },
    [onSelect]
  );

  if (!isOpen) {
    return null;
  }

  return renderMenuOverlay(
    <DropdownMenu
      anchorRef={anchorRef}
      aria-label="Add format preset"
      className="format-add-menu"
      ref={menuRef}
      role="menu"
      style={getAnchoredMenuStyle(coords)}
    >
      {groups.map((grp) => (
        <div className="ui-dropdown-group" key={grp.label}>
          <div className="ui-dropdown-group-header">{grp.label}</div>
          {grp.items.map((fmt) => (
            <button
              className="ui-dropdown-item"
              data-fmt-id={fmt.id}
              key={fmt.id}
              onClick={handleItemClick}
              role="menuitem"
              type="button"
            >
              <span className="ui-truncate">
                {getShortFormatName(fmt.name)}
              </span>
              <span className="format-tab-meta">
                {fmt.width}×{fmt.height}
              </span>
            </button>
          ))}
        </div>
      ))}
    </DropdownMenu>
  );
};
