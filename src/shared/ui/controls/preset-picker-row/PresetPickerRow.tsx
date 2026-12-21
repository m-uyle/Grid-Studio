/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { Ref } from "react";
import { ControlActionRow } from "../../layout/control-action-row/ControlActionRow";
import {
  PresetSaveDeleteButton,
  type PresetSaveDeleteButtonProps,
} from "../preset-save-delete-button/PresetSaveDeleteButton";
import type { RenameInputProps } from "../rename-input/RenameInput";
import { RenameInput } from "../rename-input/RenameInput";
import { Select, type SelectProps } from "../select/Select";

export interface PresetPickerRowProps {
  action: PresetSaveDeleteButtonProps;
  "aria-label"?: string;
  className?: string;
  isRenaming: boolean;
  ref?: Ref<HTMLDivElement>;
  rename: RenameInputProps;
  select: SelectProps;
}

/**
 * Composite preset selector row switching between Select and inline RenameInput alongside Save/Delete.
 */
export const PresetPickerRow = ({
  action,
  "aria-label": ariaLabel,
  className,
  isRenaming,
  ref,
  rename,
  select,
}: PresetPickerRowProps) => (
  <ControlActionRow
    aria-label={ariaLabel}
    className={className}
    ref={ref}
    role={ariaLabel ? "group" : undefined}
  >
    {isRenaming ? <RenameInput {...rename} /> : <Select {...select} />}
    <PresetSaveDeleteButton {...action} />
  </ControlActionRow>
);
