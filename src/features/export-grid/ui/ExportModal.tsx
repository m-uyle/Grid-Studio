/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { TemplateIcon } from "@/shared/icons";
import {
  Button,
  EmptyState,
  ErrorState,
  Modal,
  SegmentedTabs,
} from "@/shared/ui";
import {
  EXPORT_FORMAT_META,
  EXPORT_TAB_OPTIONS,
  type ExportTabId,
} from "../lib/export-formats";
import { useExportModal } from "../model/use-export-modal";
import { ExportModalActions } from "./ExportModalActions";
import { ExportPngPreview } from "./ExportPngPreview";
import { ExportScopeBar } from "./ExportScopeBar";
import { ExportSpecCodePanel } from "./ExportSpecCodePanel";
import { ExportSvgPreview } from "./ExportSvgPreview";
import "./ExportModal.css";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Modal dialog for exporting grid specifications, vector/raster previews, and presets. */
export const ExportModal = ({ isOpen, onClose }: ExportModalProps) => {
  const modal = useExportModal(isOpen);

  const renderPanelContent = () => {
    if (modal.activeTab === "png") {
      if (modal.exportError) {
        return (
          <ErrorState
            code="Render Fail"
            description={modal.exportError}
            onRetry={modal.retryPngRender}
            retryLabel="Retry Render"
            role="status"
            title="Raster Export Failed"
          />
        );
      }
      return (
        <ExportPngPreview
          clampReason={modal.pngClampReason}
          isLoading={modal.isPngRendering}
          onBgChange={modal.setVisualBg}
          onScaleChange={modal.setPngScale}
          pngBg={modal.visualBg}
          pngDimensions={modal.pngDimensions}
          pngPreviewUrl={modal.pngPreviewUrl}
          pngScale={modal.pngScale}
          unit={modal.unit}
          wasClamped={modal.pngClamped}
        />
      );
    }

    if (modal.activeTab === "svg") {
      return (
        <ExportSvgPreview
          codeRef={modal.codeOutputRef}
          filename={modal.currentFilename}
          onBgChange={modal.setVisualBg}
          onViewChange={modal.setSvgView}
          svgBg={modal.visualBg}
          svgCode={modal.exportCode}
          svgDimensions={modal.svgDimensions}
          svgView={modal.svgView}
        />
      );
    }

    if (modal.isPresetsEmpty) {
      return (
        <EmptyState
          action={
            <Button
              onClick={modal.triggerPresetImport}
              size="md"
              variant="tonal"
            >
              Import JSON
            </Button>
          }
          description="You haven't saved any custom grids or formats yet. Save presets from the sidebar or import an existing JSON configuration."
          icon={<TemplateIcon size="lg" />}
          title="No Custom Presets Saved"
        />
      );
    }

    return (
      <ExportSpecCodePanel
        code={modal.exportCode}
        codeRef={modal.codeOutputRef}
        filename={modal.currentFilename}
        summaryLabel={modal.summaryLabel}
      />
    );
  };

  return (
    <Modal
      actions={
        <ExportModalActions
          activeTab={modal.activeTab}
          isDownloadDisabled={modal.isDownloadDisabled}
          isPresetsEmpty={modal.isPresetsEmpty}
          onCopyCode={modal.handleCopyCode}
          onCopyFigmaSvg={modal.handleCopyFigmaSvg}
          onDownloadFile={modal.handleDownloadFile}
          onTriggerPresetImport={modal.triggerPresetImport}
        />
      }
      className="export-modal"
      headerDivider={false}
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Export Grid Specification"
      unmountOnClose
    >
      <input
        accept="application/json,.json"
        aria-hidden="true"
        className="sr-only"
        onChange={modal.handlePresetFileChange}
        ref={modal.presetImportRef}
        tabIndex={-1}
        type="file"
      />
      <div className="export-tabs-bar">
        <SegmentedTabs<ExportTabId>
          aria-label="Export specification formats"
          className="export-tabs"
          fit="hug"
          onChange={modal.setActiveTab}
          options={EXPORT_TAB_OPTIONS}
          role="tablist"
          value={modal.activeTab}
          variant="underline"
        />
      </div>

      {modal.supportsFamilyScope ? (
        <ExportScopeBar
          activeFormatName={modal.shortFormatName}
          exportScope={modal.exportScope}
          familyCount={modal.familyCount}
          onScopeChange={modal.setExportScope}
        />
      ) : null}

      <div
        aria-label={EXPORT_FORMAT_META[modal.activeTab].label}
        className="export-content-body"
        role="tabpanel"
      >
        {renderPanelContent()}
      </div>
    </Modal>
  );
};
