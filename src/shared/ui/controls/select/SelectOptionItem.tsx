/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { memo, useCallback } from "react";
import { CheckIcon } from "../../../icons";
import type { SelectOption } from "./parse-select-children";

interface SelectOptionItemProps {
  isHighlighted: boolean;
  isSelected: boolean;
  onHighlight: (index: number) => void;
  onSelect: (value: string) => void;
  option: SelectOption;
  selectId: string;
}

/**
 * Renders a single non-focusable `role="option"` row inside the Select listbox.
 * Focus remains on the combobox trigger while `aria-activedescendant` tracks highlight.
 */
export const SelectOptionItem = memo(
  ({
    isHighlighted,
    isSelected,
    onHighlight,
    onSelect,
    option,
    selectId,
  }: SelectOptionItemProps) => {
    const handleClick = useCallback(() => {
      if (!option.disabled) {
        onSelect(option.value);
      }
    }, [option.disabled, option.value, onSelect]);

    const handlePointerEnter = useCallback(() => {
      if (!(option.disabled || isHighlighted)) {
        onHighlight(option.index);
      }
    }, [option.disabled, isHighlighted, option.index, onHighlight]);

    const itemClassName = `ui-dropdown-item${isSelected ? " is-selected" : ""}${isHighlighted ? " is-highlighted" : ""}`;

    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: Focus remains on combobox trigger via aria-activedescendant; keyboard selection is handled by useSelectKeyboard
      <div
        aria-disabled={option.disabled || undefined}
        aria-selected={isSelected}
        className={itemClassName}
        id={`${selectId}-opt-${option.index}`}
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        role="option"
        tabIndex={-1}
      >
        <span className="ui-truncate">{option.label}</span>
        {isSelected ? (
          <span
            aria-hidden="true"
            className="ui-icon-slot ui-dropdown-item-check"
          >
            <CheckIcon size="xs" />
          </span>
        ) : null}
      </div>
    );
  }
);
