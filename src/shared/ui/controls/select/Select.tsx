/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDownIcon } from "../../../icons";
import { SUPPORTS_ANCHOR_POSITIONING } from "../../../lib";
import { DropdownMenu } from "../dropdown-menu/DropdownMenu";
import {
  parseSelectChildren,
  type SelectOption,
} from "./parse-select-children";
import { SelectOptionItem } from "./SelectOptionItem";
import { useSelectFallbackPosition } from "./use-select-fallback-position";
import { useSelectKeyboard } from "./use-select-keyboard";
import "./Select.css";

interface SelectChangeEvent {
  target: {
    value: string;
  };
}

export interface SelectProps {
  "aria-label"?: string;
  children?: ReactNode;
  "data-tooltip"?: string;
  disabled?: boolean;
  onChange?: (e: SelectChangeEvent) => void;
  onDoubleClickLabel?: () => void;
  title?: string;
  value?: string | number;
}

/**
 * Custom accessible combobox/listbox control accepting declarative `<option>`
 * and `<optgroup>` children, backed by `DropdownMenu` in the Top Layer.
 */
export const Select = ({
  value = "",
  children,
  disabled = false,
  title,
  "data-tooltip": dataTooltip,
  "aria-label": ariaLabel,
  onChange,
  onDoubleClickLabel,
}: SelectProps) => {
  const selectId = useId();
  const listboxId = `${selectId}-listbox`;
  const tooltipText = dataTooltip ?? title;

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const effectiveOpen = isOpen && !disabled;

  const { menuStyle, updatePosition } = useSelectFallbackPosition({
    isOpen: effectiveOpen,
    menuRef,
    triggerRef,
  });

  const { flatOptions, sections } = useMemo(
    () => parseSelectChildren(children),
    [children]
  );

  const currentValue = String(value);
  const selectedOption = flatOptions.find((opt) => opt.value === currentValue);
  const displayLabel = selectedOption ? selectedOption.label : "";

  const openMenu = useCallback(() => {
    if (disabled) {
      return;
    }
    if (!SUPPORTS_ANCHOR_POSITIONING) {
      updatePosition();
    }
    setIsOpen(true);

    const activeIdx = flatOptions.findIndex(
      (opt) => opt.value === currentValue && !opt.disabled
    );
    const firstEnabled = flatOptions.findIndex((opt) => !opt.disabled);
    setHighlightedIndex(activeIdx >= 0 ? activeIdx : firstEnabled);
  }, [disabled, updatePosition, flatOptions, currentValue]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    setHighlightedIndex(-1);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const selectValue = useCallback(
    (val: string) => {
      onChange?.({ target: { value: val } });
      closeMenu(true);
    },
    [onChange, closeMenu]
  );

  const { handleKeyDown } = useSelectKeyboard({
    disabled,
    flatOptions,
    highlightedIndex,
    isOpen: effectiveOpen,
    onClose: closeMenu,
    onOpen: openMenu,
    onSelect: selectValue,
    setHighlightedIndex,
  });

  const toggleMenu = useCallback(() => {
    if (disabled) {
      return;
    }
    if (effectiveOpen) {
      closeMenu(false);
    } else {
      openMenu();
    }
  }, [disabled, effectiveOpen, closeMenu, openMenu]);

  const handleDoubleClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      if (!onDoubleClickLabel) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      closeMenu(false);
      onDoubleClickLabel();
    },
    [closeMenu, onDoubleClickLabel]
  );

  useEffect(() => {
    if (!effectiveOpen) {
      return;
    }

    const handlePointerDown = (e: PointerEvent) => {
      const { target } = e;
      if (!(target instanceof Node)) {
        return;
      }
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        closeMenu(false);
      }
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
      }
    };

    const controller = new AbortController();
    const { signal } = controller;

    window.addEventListener("pointerdown", handlePointerDown, { signal });
    window.addEventListener("keydown", handleGlobalKeyDown, { signal });

    return () => controller.abort();
  }, [effectiveOpen, closeMenu]);

  const activeDescendantId =
    effectiveOpen &&
    highlightedIndex >= 0 &&
    highlightedIndex < flatOptions.length
      ? `${selectId}-opt-${highlightedIndex}`
      : undefined;

  useEffect(() => {
    if (!(effectiveOpen && activeDescendantId && menuRef.current)) {
      return;
    }
    menuRef.current
      .querySelector(`#${CSS.escape(activeDescendantId)}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [effectiveOpen, activeDescendantId]);

  const renderOption = (opt: SelectOption) => (
    <SelectOptionItem
      isHighlighted={opt.index === highlightedIndex}
      isSelected={opt.value === currentValue}
      key={`${opt.value}-${opt.index}`}
      onHighlight={setHighlightedIndex}
      onSelect={selectValue}
      option={opt}
      selectId={selectId}
    />
  );

  let triggerAriaLabel: string | undefined;
  if (ariaLabel) {
    triggerAriaLabel = displayLabel
      ? `${ariaLabel}: ${displayLabel}`
      : ariaLabel;
  }

  return (
    <div className="ui-select">
      <button
        aria-activedescendant={activeDescendantId}
        aria-controls={effectiveOpen ? listboxId : undefined}
        aria-expanded={effectiveOpen}
        aria-haspopup="listbox"
        aria-label={triggerAriaLabel}
        className="ui-select-trigger ui-bleed-surface"
        data-tooltip={dataTooltip}
        disabled={disabled}
        onClick={toggleMenu}
        onDoubleClick={onDoubleClickLabel ? handleDoubleClick : undefined}
        onKeyDown={handleKeyDown}
        ref={triggerRef}
        role="combobox"
        title={title}
        type="button"
      >
        <span className="ui-truncate">{displayLabel}</span>
        <span aria-hidden="true" className="ui-icon-slot ui-select-chevron">
          <ChevronDownIcon size="xs" />
        </span>
      </button>

      {effectiveOpen
        ? createPortal(
            <DropdownMenu
              anchorElement={triggerRef.current}
              aria-label={ariaLabel || tooltipText}
              id={listboxId}
              ref={menuRef}
              role="listbox"
              style={menuStyle}
            >
              {sections.map((sec) =>
                sec.type === "group" ? (
                  <div
                    className="ui-dropdown-group"
                    key={`group-${sec.label}-${sec.options[0]?.index ?? 0}`}
                  >
                    <div className="ui-dropdown-group-header">{sec.label}</div>
                    {sec.options.map(renderOption)}
                  </div>
                ) : (
                  renderOption(sec.option)
                )
              )}
            </DropdownMenu>,
            document.body
          )
        : null}
    </div>
  );
};

Select.displayName = "Select";
