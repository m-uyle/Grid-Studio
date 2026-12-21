/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useId } from "react";
import { SegmentedTabs, type TabOption } from "@/shared/ui";

/** Props for {@link ExportOptionGroup}. */
export interface ExportOptionGroupProps<T extends string | number> {
  "aria-label"?: string;
  className?: string;
  compactFill?: boolean;
  disabled?: boolean;
  fit?: "fill" | "hug";
  label: React.ReactNode;
  labelClassName?: string;
  onChange: (value: T) => void;
  options: readonly TabOption<T>[];
  role?: "tablist" | "group";
  size?: "md" | "sm";
  tabsClassName?: string;
  value: T;
  variant?: "pill" | "underline";
}

/**
 * Shared labelled segmented-control group used across export modal controls.
 */
export function ExportOptionGroup<T extends string | number>({
  "aria-label": ariaLabel,
  className = "export-opt-group",
  compactFill = false,
  disabled = false,
  fit = "hug",
  label,
  labelClassName,
  onChange,
  options,
  role = "group",
  size = "md",
  tabsClassName,
  value,
  variant = "pill",
}: ExportOptionGroupProps<T>) {
  const labelId = useId();
  const resolvedLabelClassName = labelClassName
    ? `export-opt-label ${labelClassName}`
    : "export-opt-label";

  return (
    <div className={className}>
      <span className={resolvedLabelClassName} id={labelId}>
        {label}
      </span>
      <SegmentedTabs<T>
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : labelId}
        className={tabsClassName}
        compactFill={compactFill}
        disabled={disabled}
        fit={fit}
        onChange={onChange}
        options={options}
        role={role}
        size={size}
        value={value}
        variant={variant}
      />
    </div>
  );
}
