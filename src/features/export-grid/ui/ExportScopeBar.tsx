/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useMemo } from "react";
import type { TabOption } from "@/shared/ui";
import type { ExportScope } from "../lib/export-formats";
import { ExportOptionGroup } from "./ExportOptionGroup";

/** Props for {@link ExportScopeBar}. */
export interface ExportScopeBarProps {
  activeFormatName: string;
  "aria-label"?: string;
  className?: string;
  disabled?: boolean;
  exportScope: ExportScope;
  familyCount: number;
  onScopeChange: (scope: ExportScope) => void;
}

/**
 * Toolbar for switching export output between the active format and the full format family.
 */
export const ExportScopeBar = ({
  activeFormatName,
  "aria-label": ariaLabel,
  className,
  disabled = false,
  exportScope,
  familyCount,
  onScopeChange,
}: ExportScopeBarProps) => {
  const safeFamilyCount = Number.isFinite(familyCount)
    ? Math.max(0, Math.trunc(familyCount))
    : 0;
  const formatUnit = safeFamilyCount === 1 ? "Format" : "Formats";

  const options = useMemo<readonly TabOption<ExportScope>[]>(
    () => [
      { value: "active", label: `Active Format (${activeFormatName})` },
      {
        value: "family",
        label: `Full System (${safeFamilyCount} ${formatUnit})`,
      },
    ],
    [activeFormatName, formatUnit, safeFamilyCount]
  );

  const barClassName = className
    ? `export-scope-bar ${className}`
    : "export-scope-bar";

  return (
    <ExportOptionGroup<ExportScope>
      aria-label={ariaLabel}
      className={barClassName}
      compactFill
      disabled={disabled}
      fit="hug"
      label="Export Scope:"
      labelClassName="export-scope-label"
      onChange={onScopeChange}
      options={options}
      role="group"
      tabsClassName="export-scope-tabs"
      value={exportScope}
    />
  );
};
