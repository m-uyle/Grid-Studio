/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useRef } from "react";
import "./SegmentedTabs.css";

/** Single option item for {@link SegmentedTabs}. */
export interface TabOption<T extends string | number> {
  disabled?: boolean;
  label: React.ReactNode;
  title?: string;
  value: T;
}

/** Props for the {@link SegmentedTabs} segmented control. */
export interface SegmentedTabsProps<T extends string | number> {
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  /** Stretch segments equally on compact viewports (`<= 600px`) even when `fit="hug"`. */
  compactFill?: boolean;
  disabled?: boolean;
  fit?: "fill" | "hug";
  onChange: (val: T) => void;
  options: readonly TabOption<T>[];
  /**
   * Semantic ARIA container role:
   * - `"tablist"` when switching view panels (`role="tab"` + `aria-selected`)
   * - `"group"` when selecting a setting/value (`<button aria-pressed>`)
   */
  role?: "tablist" | "group";
  size?: "md" | "sm";
  value: T;
  variant?: "pill" | "underline";
}

interface SegmentedOptionButtonProps {
  disabled: boolean;
  index: number;
  isActive: boolean;
  isGroup: boolean;
  label: React.ReactNode;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
  tabIndex: number;
  title?: string;
}

const findEnabledIndex = <T extends string | number>(
  options: readonly TabOption<T>[],
  startIdx: number,
  delta: 1 | -1
): number | null => {
  const len = options.length;
  for (let step = 1; step <= len; step += 1) {
    const candidate = (startIdx + delta * step + len) % len;
    if (!options[candidate]?.disabled) {
      return candidate;
    }
  }
  return null;
};

const resolveTargetIndex = <T extends string | number>(
  key: string,
  currentIdx: number,
  options: readonly TabOption<T>[],
  firstEnabledIdx: number,
  isGroup: boolean
): number | null => {
  if (key === "ArrowRight" || (isGroup && key === "ArrowDown")) {
    return findEnabledIndex(options, currentIdx, 1);
  }
  if (key === "ArrowLeft" || (isGroup && key === "ArrowUp")) {
    return findEnabledIndex(options, currentIdx, -1);
  }
  if (key === "Home") {
    return firstEnabledIdx >= 0 ? firstEnabledIdx : null;
  }
  if (key === "End") {
    return findEnabledIndex(options, 0, -1);
  }
  return null;
};

const SegmentedOptionButton = ({
  index,
  isActive,
  isGroup,
  disabled,
  tabIndex,
  title,
  label,
  onClick,
  onKeyDown,
}: SegmentedOptionButtonProps) => {
  const content =
    typeof label === "string" || typeof label === "number" ? (
      <span className="segmented-tabs-label">{label}</span>
    ) : (
      label
    );
  const sharedProps = {
    className: "segmented-tabs-btn",
    "data-tab-index": index,
    disabled,
    onClick,
    onKeyDown,
    tabIndex,
    title,
    type: "button" as const,
  };

  if (isGroup) {
    return (
      <button {...sharedProps} aria-pressed={isActive}>
        {content}
      </button>
    );
  }

  return (
    <button {...sharedProps} aria-selected={isActive} role="tab">
      {content}
    </button>
  );
};

/**
 * Accessible segmented control supporting pill and underline variants,
 * roving tabindex, and full keyboard navigation.
 */
export function SegmentedTabs<T extends string | number>({
  options,
  value,
  onChange,
  fit = "fill",
  compactFill = false,
  variant = "pill",
  size = "md",
  role = "tablist",
  disabled = false,
  className = "",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: SegmentedTabsProps<T>) {
  const containerRef = useRef<HTMLElement | null>(null);
  const setContainerRef = useCallback((node: HTMLElement | null) => {
    containerRef.current = node;
  }, []);
  const isGroup = role === "group";
  const classes = className ? `segmented-tabs ${className}` : "segmented-tabs";

  const firstEnabledIdx = options.findIndex(
    (opt) => !(disabled || opt.disabled)
  );
  const activeEnabledIdx = options.findIndex(
    (opt) => !(disabled || opt.disabled) && value === opt.value
  );
  const tabbableIdx =
    activeEnabledIdx >= 0 ? activeEnabledIdx : firstEnabledIdx;

  const handleOptionClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const idx = Number(e.currentTarget.dataset.tabIndex);
      const opt = options[idx];
      if (!opt || disabled || opt.disabled || opt.value === value) {
        return;
      }
      onChange(opt.value);
    },
    [disabled, onChange, options, value]
  );

  const handleOptionKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled || options.length <= 1) {
        return;
      }
      const idx = Number(e.currentTarget.dataset.tabIndex);
      const targetIdx = resolveTargetIndex(
        e.key,
        idx,
        options,
        firstEnabledIdx,
        isGroup
      );
      if (targetIdx === null) {
        return;
      }

      e.preventDefault();
      const nextOpt = options[targetIdx];
      if (nextOpt && !nextOpt.disabled && nextOpt.value !== value) {
        onChange(nextOpt.value);
      }
      const targetBtn =
        containerRef.current?.querySelectorAll<HTMLButtonElement>(
          ":scope > .segmented-tabs-btn"
        )[targetIdx];
      targetBtn?.focus();
      targetBtn?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
    [disabled, firstEnabledIdx, isGroup, onChange, options, value]
  );

  const items = options.map((opt, idx) => {
    const isActive = value === opt.value;
    const isOptDisabled = disabled || Boolean(opt.disabled);
    const tabIndex = !isOptDisabled && idx === tabbableIdx ? 0 : -1;

    return (
      <SegmentedOptionButton
        disabled={isOptDisabled}
        index={idx}
        isActive={isActive}
        isGroup={isGroup}
        key={`${typeof opt.value}:${String(opt.value)}`}
        label={opt.label}
        onClick={handleOptionClick}
        onKeyDown={handleOptionKeyDown}
        tabIndex={tabIndex}
        title={opt.title}
      />
    );
  });

  const containerProps = {
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    className: classes,
    "data-compact-fill": compactFill ? "true" : undefined,
    "data-fit": fit,
    "data-size": size,
    "data-variant": variant,
    ref: setContainerRef,
  };

  if (isGroup) {
    return <fieldset {...containerProps}>{items}</fieldset>;
  }

  return (
    <div {...containerProps} role="tablist">
      {items}
    </div>
  );
}
