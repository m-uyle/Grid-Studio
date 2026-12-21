/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useMemo, useRef, useState } from "react";
import {
  buildFamilyScenes,
  exportCustomPresetsJson,
  getShortFormatName,
  solveScene,
  useCustomPresets,
  useGridStore,
} from "@/entities/grid";
import {
  buildExportFilename,
  EXPORT_FORMAT_META,
  type ExportBackdrop,
  type ExportScope,
  type ExportTabId,
  generateExportCode,
  resolveExportSummaryLabel,
} from "../lib/export-formats";
import { getSingleSceneExportSize } from "../lib/svg-export";
import { computeFamilyExportLayout } from "../lib/svg-family-export";
import { useExportActions } from "./use-export-actions";
import { usePngExportPreview } from "./use-png-export-preview";
import { usePresetImport } from "./use-preset-import";

const DEFAULT_EXPORT_TAB: ExportTabId = "figma";
const DEFAULT_EXPORT_BACKDROP: ExportBackdrop = "white";
const DEFAULT_SVG_VIEW = "preview" as const;
const EMPTY_SVG_DIMENSIONS = { width: 0, height: 0, unit: "px" } as const;
const INCLUDE_FIGMA_SVG_BACKGROUND = false;

/** Orchestrates export modal state, format serialization, PNG preview, and clipboard/file actions. */
export const useExportModal = (isOpen: boolean) => {
  const [state] = useGridStore();
  const customPresets = useCustomPresets();
  const canFamilyDefault =
    state.viewMode === "family" && state.familyFormatIds.length > 1;

  const [activeTab, setActiveTab] = useState<ExportTabId>(DEFAULT_EXPORT_TAB);
  const [exportScope, setExportScope] = useState<ExportScope>(() =>
    canFamilyDefault ? "family" : "active"
  );
  const [svgView, setSvgView] = useState<"preview" | "code">(DEFAULT_SVG_VIEW);
  const [visualBg, setVisualBg] = useState<ExportBackdrop>(
    DEFAULT_EXPORT_BACKDROP
  );
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const codeOutputRef = useRef<HTMLPreElement>(null);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setExportScope(canFamilyDefault ? "family" : "active");
      setSvgView(DEFAULT_SVG_VIEW);
    }
  }

  const { presetImportRef, triggerPresetImport, handlePresetFileChange } =
    usePresetImport();

  const sc = useMemo(
    () => (isOpen ? solveScene(state) : null),
    [isOpen, state]
  );
  const supportsFamilyScope =
    state.familyFormatIds.length > 1 &&
    EXPORT_FORMAT_META[activeTab].supportsFamily;
  const effectiveScope: ExportScope = supportsFamilyScope
    ? exportScope
    : "active";

  const familyScenes = useMemo(() => {
    if (!isOpen || effectiveScope !== "family") {
      return [];
    }
    return buildFamilyScenes(state);
  }, [isOpen, effectiveScope, state]);

  const svgDimensions = useMemo(() => {
    if (!(isOpen && sc) || (activeTab !== "svg" && activeTab !== "png")) {
      return EMPTY_SVG_DIMENSIONS;
    }
    if (effectiveScope === "family" && familyScenes.length > 0) {
      const layout = computeFamilyExportLayout(
        familyScenes,
        state.familyScaleMode
      );
      return { width: layout.width, height: layout.height, unit: layout.unit };
    }
    const { width, height, unit } = getSingleSceneExportSize(sc, state);
    return { width, height, unit };
  }, [isOpen, activeTab, effectiveScope, familyScenes, state, sc]);

  const pngPreview = usePngExportPreview({
    isOpen,
    activeTab,
    effectiveScope,
    familyScenes,
    visualBg,
    sc,
    state,
    fallbackDimensions: {
      width: svgDimensions.width,
      height: svgDimensions.height,
    },
  });

  const exportCode = useMemo(() => {
    if (!(isOpen && sc) || activeTab === "png") {
      return "";
    }
    if (activeTab === "presets") {
      return exportCustomPresetsJson(customPresets);
    }
    return generateExportCode(
      activeTab,
      effectiveScope,
      sc,
      state,
      familyScenes,
      visualBg === "white"
    );
  }, [
    isOpen,
    activeTab,
    customPresets,
    effectiveScope,
    visualBg,
    familyScenes,
    state,
    sc,
  ]);

  const currentFilename = useMemo(
    () =>
      isOpen && sc
        ? buildExportFilename(activeTab, effectiveScope, sc, state)
        : "",
    [isOpen, activeTab, effectiveScope, sc, state]
  );

  const shortFormatName = sc ? getShortFormatName(sc.format.name) : "";

  const isPngReady =
    !pngPreview.isPngRendering &&
    Boolean(pngPreview.pngPreviewUrl) &&
    !pngPreview.exportError;

  const getFigmaSvg = useCallback(
    () =>
      sc
        ? generateExportCode(
            "svg",
            effectiveScope,
            sc,
            state,
            familyScenes,
            INCLUDE_FIGMA_SVG_BACKGROUND
          )
        : "",
    [effectiveScope, familyScenes, sc, state]
  );

  const { handleCopyCode, handleCopyFigmaSvg, handleDownloadFile } =
    useExportActions({
      activeTab,
      codeOutputRef,
      currentFilename,
      exportCode,
      getFigmaSvg,
      isPngReady,
      pngPreviewUrl: pngPreview.pngPreviewUrl,
    });

  const isPresetsEmpty =
    activeTab === "presets" &&
    customPresets.formats.length === 0 &&
    customPresets.grids.length === 0;
  const isDownloadDisabled = activeTab === "png" && !isPngReady;

  const summaryLabel = sc
    ? resolveExportSummaryLabel({
        activeTab,
        effectiveScope,
        formatsCount: customPresets.formats.length,
        gridsCount: customPresets.grids.length,
        familyScenesCount: familyScenes.length,
        shortFormatName,
        width: sc.format.width,
        height: sc.format.height,
        unit: sc.format.unit,
      })
    : "";

  return {
    activeTab,
    setActiveTab,
    exportScope,
    setExportScope,
    svgView,
    setSvgView,
    visualBg,
    setVisualBg,
    codeOutputRef,
    presetImportRef,
    triggerPresetImport,
    handlePresetFileChange,
    supportsFamilyScope,
    familyCount: state.familyFormatIds.length,
    shortFormatName,
    unit: sc?.format.unit ?? "px",
    svgDimensions,
    exportCode,
    currentFilename,
    summaryLabel,
    isPresetsEmpty,
    isDownloadDisabled,
    handleCopyCode,
    handleCopyFigmaSvg,
    handleDownloadFile,
    ...pngPreview,
  };
};
