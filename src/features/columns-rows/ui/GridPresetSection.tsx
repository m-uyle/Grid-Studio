/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useId, useMemo } from "react";
import {
  buildArchetypePatch,
  buildCustomGridPatch,
  deleteCustomGrid,
  formatAutoGridName,
  type GridState,
  getArchetypeGroups,
  getCustomGridById,
  gridStore,
  renameCustomGrid,
  restoreCustomGrid,
  saveCustomGrid,
  useCustomGrids,
} from "@/entities/grid";
import { showToast, useDeleteConfirm, useInlineRename } from "@/shared/lib";
import { ConfirmModal, PresetPickerRow } from "@/shared/ui";

export interface GridPresetSectionProps {
  activeArchetype: string;
  domain: GridState["domain"];
  onApplyPatch: (patch: Partial<GridState>) => void;
}

/** Archetype and custom grid preset selector with inline rename and undoable delete. */
export const GridPresetSection = ({
  activeArchetype,
  domain,
  onApplyPatch,
}: GridPresetSectionProps) => {
  const deleteModalId = useId();
  const customGrids = useCustomGrids();

  const domainCustomGrids = useMemo(
    () => customGrids.filter((g) => g.domain === domain),
    [customGrids, domain]
  );
  const isCustomGridModified = !activeArchetype || activeArchetype === "custom";
  const activeCustomGrid = domainCustomGrids.find(
    (g) => g.id === activeArchetype
  );

  const { cancelDelete, closeDeleteConfirm, confirmDeleteOpen, requestDelete } =
    useDeleteConfirm(activeCustomGrid?.id);

  const {
    cancelRename,
    commitRename,
    isRenaming,
    renameDraft,
    resetRename,
    restoreSelectorFocus,
    selectorRowRef,
    setRenameDraft,
    startRename,
  } = useInlineRename({
    activeId: activeCustomGrid?.id,
    onCommit: renameCustomGrid,
  });

  const handleSaveCustomGrid = useCallback(() => {
    const currentState = gridStore.getSnapshot();
    const autoGridLabel = formatAutoGridName(currentState);
    const saved = saveCustomGrid(currentState, autoGridLabel);
    onApplyPatch({ activeArchetype: saved.id });
    startRename(saved.id, saved.name);
    showToast(`Saved grid "${saved.name}"`);
  }, [onApplyPatch, startRename]);

  const handleDeleteCustomGrid = useCallback(() => {
    if (!activeCustomGrid) {
      return;
    }
    const deletedPreset = { ...activeCustomGrid };
    closeDeleteConfirm();
    deleteCustomGrid(deletedPreset.id);
    onApplyPatch({ activeArchetype: "custom" });
    resetRename();
    showToast(`Removed grid "${deletedPreset.name}"`, {
      actionLabel: "Undo",
      onAction: () => {
        restoreCustomGrid(deletedPreset);
        onApplyPatch({
          domain: deletedPreset.domain,
          ...buildCustomGridPatch(deletedPreset),
        });
      },
    });
  }, [activeCustomGrid, closeDeleteConfirm, onApplyPatch, resetRename]);

  const handleSelectChange = useCallback(
    (e: { target: { value: string } }) => {
      const nextVal = e.target.value;
      const customPreset = getCustomGridById(nextVal);
      if (customPreset) {
        onApplyPatch(buildCustomGridPatch(customPreset));
        return;
      }
      const patch = buildArchetypePatch(gridStore.getSnapshot(), nextVal);
      if (patch) {
        onApplyPatch(patch);
      }
    },
    [onApplyPatch]
  );

  const handleDoubleClickLabel = useCallback(() => {
    if (activeCustomGrid) {
      startRename(activeCustomGrid.id, activeCustomGrid.name);
    }
  }, [activeCustomGrid, startRename]);

  return (
    <>
      <PresetPickerRow
        action={{
          isCustomActive: Boolean(activeCustomGrid),
          isModified: isCustomGridModified,
          isRenaming,
          itemLabel: "grid",
          name: activeCustomGrid?.name,
          onDelete: requestDelete,
          onSave: handleSaveCustomGrid,
        }}
        aria-label="Grid preset"
        isRenaming={Boolean(isRenaming && activeCustomGrid)}
        ref={selectorRowRef}
        rename={{
          "aria-label": "Rename custom grid preset",
          onCancel: cancelRename,
          onChange: setRenameDraft,
          onCommit: commitRename,
          onRestoreFocus: restoreSelectorFocus,
          value: renameDraft,
        }}
        select={{
          "aria-label": "Grid archetype preset",
          children: (
            <>
              {isCustomGridModified ? (
                <option value="custom">Custom</option>
              ) : null}
              {domainCustomGrids.length > 0 ? (
                <optgroup label="Custom">
                  {domainCustomGrids.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {getArchetypeGroups(domain).map(({ category, items, label }) => (
                <optgroup key={category} label={label}>
                  {items.map(([k, a]) => (
                    <option key={k} value={k}>
                      {a.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </>
          ),
          "data-tooltip": activeCustomGrid
            ? "Double-click to rename custom preset"
            : undefined,
          onChange: handleSelectChange,
          onDoubleClickLabel: activeCustomGrid
            ? handleDoubleClickLabel
            : undefined,
          title: "Curated grid archetypes",
          value: activeArchetype || "custom",
        }}
      />

      <ConfirmModal
        confirmLabel="Delete"
        description={`Delete custom grid preset "${activeCustomGrid?.name}"? You can undo this immediately after.`}
        id={deleteModalId}
        isOpen={confirmDeleteOpen}
        onCancel={cancelDelete}
        onConfirm={handleDeleteCustomGrid}
        title="Delete custom grid?"
      />
    </>
  );
};
