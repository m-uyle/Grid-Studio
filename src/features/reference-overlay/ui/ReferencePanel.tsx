/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useId } from "react";
import { CloseIcon, UploadIcon } from "@/shared/icons";
import { REFERENCE_IMAGE_ACCEPT } from "@/shared/lib";
import {
  ConfirmModal,
  PairedRow,
  PanelBlock,
  ScrubberControl,
} from "@/shared/ui";
import {
  ALPHA_MAX_PCT,
  ALPHA_STEP_PCT,
  GRID_ALPHA_MIN_PCT,
  IMAGE_ALPHA_MIN_PCT,
  useReferencePanel,
} from "../model/use-reference-panel";
import "./ReferencePanel.css";

export const ReferencePanel = () => {
  const baseId = useId();
  const {
    confirmRemoveOpen,
    fileInputRef,
    gridAlphaPct,
    handleCancelRemove,
    handleConfirmRemove,
    handleFileChange,
    handleGridAlphaChange,
    handleImageAlphaChange,
    handleRequestRemove,
    handleUploadClick,
    imageAlphaPct,
    isUploading,
    refImg,
    uploadBtnRef,
  } = useReferencePanel();

  return (
    <>
      <input
        accept={REFERENCE_IMAGE_ACCEPT}
        aria-label="Upload reference image"
        className="reference-file-input"
        id={`${baseId}-file-input`}
        name="referenceImageFile"
        onChange={handleFileChange}
        ref={fileInputRef}
        type="file"
      />

      {refImg ? (
        <PanelBlock id={`${baseId}-block`} title="Reference">
          <div className="reference-controls-stack">
            <div className="ui-flex-row reference-file-row">
              <span className="reference-file-name" title={refImg.fileName}>
                {refImg.fileName}
              </span>
              <div className="reference-file-actions">
                <button
                  aria-busy={isUploading}
                  aria-label="Replace reference image"
                  className="reference-icon-btn ui-focus-inset"
                  data-tooltip="Import another image"
                  onClick={handleUploadClick}
                  type="button"
                >
                  <UploadIcon size="sm" />
                </button>
                <button
                  aria-label="Remove reference image"
                  className="reference-icon-btn is-delete ui-focus-inset"
                  data-tooltip="Remove image"
                  onClick={handleRequestRemove}
                  type="button"
                >
                  <CloseIcon size="xs" />
                </button>
              </div>
            </div>

            <PairedRow>
              <ScrubberControl
                aria-label="Grid guide opacity"
                label="Grid"
                max={ALPHA_MAX_PCT}
                min={GRID_ALPHA_MIN_PCT}
                onChange={handleGridAlphaChange}
                step={ALPHA_STEP_PCT}
                unitSuffix="%"
                value={gridAlphaPct}
              />

              <ScrubberControl
                aria-label="Reference image opacity"
                label="Image"
                max={ALPHA_MAX_PCT}
                min={IMAGE_ALPHA_MIN_PCT}
                onChange={handleImageAlphaChange}
                step={ALPHA_STEP_PCT}
                unitSuffix="%"
                value={imageAlphaPct}
              />
            </PairedRow>
          </div>
        </PanelBlock>
      ) : (
        <PanelBlock id={`${baseId}-block`}>
          <button
            aria-busy={isUploading}
            className="reference-empty-heading-btn ui-bleed-surface"
            data-tooltip="Overlay mockup image on active canvas (or drag & drop onto viewport)"
            id={`${baseId}-upload-btn`}
            onClick={handleUploadClick}
            ref={uploadBtnRef}
            type="button"
          >
            <span className="reference-empty-heading-label">Upload image</span>
            <UploadIcon size="md" />
          </button>
        </PanelBlock>
      )}

      <ConfirmModal
        confirmLabel="Remove"
        description={`Remove "${refImg?.fileName ?? ""}" from this format canvas?`}
        id={`${baseId}-confirm-modal`}
        isOpen={confirmRemoveOpen}
        onCancel={handleCancelRemove}
        onConfirm={handleConfirmRemove}
        title="Remove reference image?"
      />
    </>
  );
};
