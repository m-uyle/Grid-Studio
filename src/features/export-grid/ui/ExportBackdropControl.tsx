/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { TabOption } from "@/shared/ui";
import type { ExportBackdrop } from "../lib/export-formats";
import { ExportOptionGroup } from "./ExportOptionGroup";

export interface ExportBackdropControlProps {
  "aria-label"?: string;
  className?: string;
  disabled?: boolean;
  onChange: (value: ExportBackdrop) => void;
  value: ExportBackdrop;
}

const BACKDROP_OPTIONS = [
  { value: "white", label: "White" },
  { value: "transparent", label: "Transparent" },
] as const satisfies readonly TabOption<ExportBackdrop>[];

export const ExportBackdropControl = ({
  "aria-label": ariaLabel,
  className,
  disabled = false,
  onChange,
  value,
}: ExportBackdropControlProps) => {
  const groupClassName = className
    ? `export-opt-group ${className}`
    : "export-opt-group";

  return (
    <ExportOptionGroup<ExportBackdrop>
      aria-label={ariaLabel}
      className={groupClassName}
      disabled={disabled}
      fit="hug"
      label="Backdrop:"
      onChange={onChange}
      options={BACKDROP_OPTIONS}
      role="group"
      value={value}
    />
  );
};
