/**
 * @license
 * SPDX-License-Identifier: MIT
 */

export { resolveActualDisplayValue } from "./lib/actual-value";
export type { CadenceAreaAlert } from "./lib/cadence-alert";
export { getCanonicalRatioLabel } from "./lib/canonical-ratio";
export {
  resolveFitSquareModuleOutcome,
  resolveSubpixelSnapOutcome,
} from "./lib/columns-rows-actions";
export { formatDiagnosticMessage } from "./lib/diagnostic-message";
export { getFormatDisplayName, getShortFormatName } from "./lib/format-label";
export {
  formatGutterLinkToast,
  formatMarginLinkToast,
} from "./lib/link-toggle-toast";
export { useCadenceAreaSnap } from "./lib/use-cadence-area-snap";
export {
  getGridLimits,
  MM_PER_PT,
  MM_PER_PX_96,
  ptToMm,
  r2,
  r3,
  roundHalfStep,
} from "./model/core/constants";
export type {
  FamilyScaleMode,
  GridScene,
  GridState,
  ReferenceImage,
  SpatialCadence,
} from "./model/core/types";
export {
  type BuildFamilyScenesOptions,
  buildFamilyScenes,
} from "./model/engine/family/export-scene";
export {
  computeFamilyLayout,
  type FamilyLayout,
  type FamilyPlacement,
  getFamilyArtboardGap,
} from "./model/engine/family/family-layout";
export {
  auditCadence,
  buildCadenceSnapPatch,
  type CadenceArea,
} from "./model/engine/optimizers/cadence";
export { isSquareModule } from "./model/engine/optimizers/fit-square-module";
export { solveScene } from "./model/engine/solver/solve-scene";
export {
  baselineLinesToGutterY,
  computeBaselineFieldLimits,
  computeGutterFieldLimits,
  computeMarginFieldLimits,
  gutterYToBaselineLines,
} from "./model/limits/field-limits";
export { buildArchetypePatch } from "./model/patches/archetype-patch";
export { buildDomainSwitchPatch } from "./model/patches/domain-switch-patch";
export { buildFormatDimensionPatch } from "./model/patches/format-dimension-patch";
export {
  buildDeleteCustomFormatPatch,
  buildFormatFlipPatch,
  buildFormatSelectPatch,
  buildSaveCustomFormatPatch,
} from "./model/patches/format-preset-patches";
export { buildBaselineSnapModePatch } from "./model/patches/grid-field-patches";
export {
  buildGutterLinkTogglePatch,
  buildMarginLinkTogglePatch,
  type MarginLinkAxis,
} from "./model/patches/margin-gutter-links";
export { getArchetypeGroups } from "./model/presets/archetypes";
export {
  buildCustomGridPatch,
  deleteCustomFormat,
  deleteCustomGrid,
  exportCustomPresetsJson,
  formatAutoFormatName,
  formatAutoGridName,
  getCustomGridById,
  getFormatsForDomain,
  importCustomPresetsJson,
  MAX_IMPORT_FILE_BYTES,
  PresetsImportError,
  type PresetsImportErrorCode,
  renameCustomFormat,
  renameCustomGrid,
  restoreCustomFormat,
  restoreCustomGrid,
  saveCustomFormat,
  saveCustomGrid,
  subscribeCustomPresetsStorageError,
  useCustomFormats,
  useCustomGrids,
  useCustomPresets,
  useFormatsForDomain,
} from "./model/presets/custom/custom-presets";
export { DEFAULT_FORMAT_ID, type FormatPreset } from "./model/presets/formats";
export { getFormat } from "./model/presets/resolve-format";
export {
  gridStore,
  subscribeGridStoreNotices,
  useGridSelector,
  useGridStore,
} from "./model/state/store";
