/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { CloseIcon, PlusIcon } from "../../../icons";
import { Button } from "../button/Button";
import "./PresetSaveDeleteButton.css";

export interface PresetSaveDeleteButtonProps {
  deleteLabel?: string;
  deleteTooltip?: string;
  isCustomActive: boolean;
  isModified: boolean;
  isRenaming: boolean;
  itemLabel?: string;
  loading?: boolean;
  name?: string;
  onDelete: () => void;
  onSave: () => void;
  saveLabel?: string;
  saveTooltip?: string;
}

const resolveActionCopy = ({
  deleteLabel,
  deleteTooltip,
  isDeleteMode,
  itemLabel,
  name,
  saveLabel,
  saveTooltip,
}: {
  deleteLabel?: string;
  deleteTooltip?: string;
  isDeleteMode: boolean;
  itemLabel: string;
  name?: string;
  saveLabel?: string;
  saveTooltip?: string;
}) => {
  const trimmedName = name?.trim();

  if (isDeleteMode) {
    return {
      ariaLabel:
        deleteLabel ??
        `Delete custom ${itemLabel}${trimmedName ? ` ${trimmedName}` : ""}`,
      tooltip: deleteTooltip ?? `Delete custom ${itemLabel}`,
    };
  }

  return {
    ariaLabel: saveLabel ?? `Save custom ${itemLabel}`,
    tooltip: saveTooltip ?? `Save current as custom ${itemLabel}`,
  };
};

export const PresetSaveDeleteButton = ({
  deleteLabel,
  deleteTooltip,
  isCustomActive,
  isModified,
  isRenaming,
  itemLabel = "item",
  loading = false,
  name,
  onDelete,
  onSave,
  saveLabel,
  saveTooltip,
}: PresetSaveDeleteButtonProps) => {
  const isDeleteMode = isCustomActive && !isModified;
  const isDisabled = isDeleteMode ? isRenaming : !isModified;

  const { ariaLabel, tooltip } = resolveActionCopy({
    deleteLabel,
    deleteTooltip,
    isDeleteMode,
    itemLabel,
    name,
    saveLabel,
    saveTooltip,
  });

  const handleClick = () => {
    if (isDisabled || loading) {
      return;
    }
    if (isDeleteMode) {
      onDelete();
    } else {
      onSave();
    }
  };

  return (
    <Button
      aria-disabled={isDisabled || undefined}
      aria-label={ariaLabel}
      className={
        isDeleteMode ? "preset-action-btn is-delete" : "preset-action-btn"
      }
      data-tooltip={tooltip}
      icon={isDeleteMode ? <CloseIcon size="xs" /> : <PlusIcon size="sm" />}
      iconOnly
      loading={loading}
      onClick={handleClick}
      size="md"
      variant="ghost"
    />
  );
};
