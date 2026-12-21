/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useId } from "react";
import { getFormatDisplayName } from "@/entities/grid";
import {
  PanelBlock,
  PresetPickerRow,
  SegmentedTabs,
  type TabOption,
} from "@/shared/ui";
import { MODIFIED_FORMAT_VALUE } from "../model/format-patches";
import { useFormatPanel } from "../model/use-format-panel";
import { FormatConfirmModals } from "./FormatConfirmModals";
import { FormatDimensionsRow } from "./FormatDimensionsRow";
import "./FormatPanel.css";

const UNIT_OPTIONS: TabOption<"px" | "mm">[] = [
  { value: "px", label: "Web (px)", title: "Pixels (Web)" },
  { value: "mm", label: "Print (mm)", title: "Millimeters (Print)" },
];

/**
 * Inspector panel for canvas domain/unit, format presets, dimensions, and base cadence.
 */
export const FormatPanel = () => {
  const blockId = useId();
  const {
    activeCustomFormat,
    autoFormatLabel,
    cadenceUnitLabel,
    cancelDelete,
    cancelRename,
    commitRename,
    confirmDeleteOpen,
    formatId,
    groupedFormats,
    handleCancelUnitSwitch,
    handleConfirmUnitSwitch,
    handleDeleteCustomFormat,
    handleDoubleClickFormatLabel,
    handleFlipDimensions,
    handleHeightChange,
    handleSaveCustomFormat,
    handleSelectFormat,
    handleToggleCadence,
    handleTogglePrintSpread,
    handleUnitSwitch,
    handleWidthChange,
    height,
    isFormatModified,
    isGridSnapped,
    isRenaming,
    isSquare,
    limits,
    pendingUnitSwitch,
    printSpread,
    renameDraft,
    requestDelete,
    restoreSelectorFocus,
    selectorRowRef,
    setRenameDraft,
    unit,
    width,
  } = useFormatPanel();

  const canRenameActiveCustom = Boolean(
    activeCustomFormat && !isFormatModified
  );

  return (
    <>
      <PanelBlock id={blockId} title="Format">
        <div className="format-control-card">
          <SegmentedTabs<"px" | "mm">
            aria-label="Dimension unit"
            fit="fill"
            onChange={handleUnitSwitch}
            options={UNIT_OPTIONS}
            role="group"
            value={unit}
            variant="underline"
          />

          <PresetPickerRow
            action={{
              isCustomActive: Boolean(activeCustomFormat),
              isModified: isFormatModified,
              isRenaming,
              itemLabel: "format",
              name: activeCustomFormat?.name,
              onDelete: requestDelete,
              onSave: handleSaveCustomFormat,
            }}
            aria-label="Canvas format preset"
            isRenaming={Boolean(isRenaming && activeCustomFormat)}
            ref={selectorRowRef}
            rename={{
              "aria-label": "Rename custom format",
              onCancel: cancelRename,
              onChange: setRenameDraft,
              onCommit: commitRename,
              onRestoreFocus: restoreSelectorFocus,
              value: renameDraft,
            }}
            select={{
              "aria-label": "Canvas format preset",
              children: (
                <>
                  {isFormatModified ? (
                    <option value={MODIFIED_FORMAT_VALUE}>
                      {autoFormatLabel}
                    </option>
                  ) : null}
                  {groupedFormats.map(([category, presets]) => (
                    <optgroup key={category} label={category}>
                      {presets.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {getFormatDisplayName(preset)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </>
              ),
              "data-tooltip": canRenameActiveCustom
                ? "Double-click to rename custom preset"
                : undefined,
              onChange: handleSelectFormat,
              onDoubleClickLabel: handleDoubleClickFormatLabel,
              title: "Canvas format preset",
              value: isFormatModified ? MODIFIED_FORMAT_VALUE : formatId,
            }}
          />

          <FormatDimensionsRow
            cadenceUnitLabel={cadenceUnitLabel}
            height={height}
            isGridSnapped={isGridSnapped}
            isSquare={isSquare}
            maxDim={limits.maxFormatDim}
            minDim={limits.minFormatDim}
            onFlip={handleFlipDimensions}
            onHeightChange={handleHeightChange}
            onToggleCadence={handleToggleCadence}
            onTogglePrintSpread={handleTogglePrintSpread}
            onWidthChange={handleWidthChange}
            printSpread={printSpread}
            step={limits.unitStep}
            unit={unit}
            width={width}
          />
        </div>
      </PanelBlock>

      <FormatConfirmModals
        activeCustomFormatName={activeCustomFormat?.name}
        confirmDeleteOpen={confirmDeleteOpen}
        onCancelDelete={cancelDelete}
        onCancelUnitSwitch={handleCancelUnitSwitch}
        onConfirmDelete={handleDeleteCustomFormat}
        onConfirmUnitSwitch={handleConfirmUnitSwitch}
        pendingUnitSwitch={pendingUnitSwitch}
      />
    </>
  );
};
