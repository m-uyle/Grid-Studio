/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { GRID_OVERRIDE_KEYS } from "../core/override-keys";
import type {
  FormatOverride,
  FormatOverrideGridKeys,
  GridState,
} from "../core/types";

type GridOverridePatch = Partial<Pick<GridState, FormatOverrideGridKeys>>;

const assignDefinedField = <K extends FormatOverrideGridKeys>(
  target: GridOverridePatch,
  source: Pick<GridState, FormatOverrideGridKeys> | FormatOverride,
  key: K
): void => {
  const value = source[key];
  if (value !== undefined) {
    target[key] = value;
  }
};

/** Extracts the per-format grid override fields from a full `GridState`. */
export const extractGridFields = (
  state: GridState
): Partial<FormatOverride> => {
  const fields: GridOverridePatch = {};
  for (const key of GRID_OVERRIDE_KEYS) {
    assignDefinedField(fields, state, key);
  }
  return fields;
};

/** Merges `gridFields` into `formatOverrides` for each specified format ID. */
export const mergeGridFieldsIntoOverrides = (
  overrides: Record<string, FormatOverride>,
  formatIds: readonly string[],
  gridFields: Partial<FormatOverride>
): Record<string, FormatOverride> => {
  const nextOverrides: Record<string, FormatOverride> = { ...overrides };
  for (const fid of formatIds) {
    nextOverrides[fid] = {
      ...nextOverrides[fid],
      ...gridFields,
    };
  }
  return nextOverrides;
};

const buildRestoredFields = (
  patch: Partial<GridState>,
  targetOverride: FormatOverride
): Partial<GridState> => {
  const restored: GridOverridePatch = {};
  for (const key of GRID_OVERRIDE_KEYS) {
    if (patch[key] === undefined) {
      assignDefinedField(restored, targetOverride, key);
    }
  }
  return restored;
};

const syncOnFormatSwitch = (
  prev: GridState,
  next: GridState,
  patch: Partial<GridState>
): GridState => {
  const shouldSavePrev =
    prev.familyFormatIds.includes(prev.formatId) &&
    next.familyFormatIds.includes(prev.formatId);
  const nextOverrides = shouldSavePrev
    ? mergeGridFieldsIntoOverrides(
        next.formatOverrides,
        [prev.formatId],
        extractGridFields(prev)
      )
    : { ...next.formatOverrides };

  const targetOverride = nextOverrides[next.formatId];
  if (!targetOverride) {
    return { ...next, formatOverrides: nextOverrides };
  }
  const restored = buildRestoredFields(patch, targetOverride);
  return { ...next, ...restored, formatOverrides: nextOverrides };
};

const syncOnGridEdit = (next: GridState): GridState => {
  const isMulti = next.familyFormatIds.length > 1;
  if (!(isMulti || Boolean(next.formatOverrides[next.formatId]))) {
    return next;
  }
  const targetIds =
    isMulti && next.syncAllFormats ? next.familyFormatIds : [next.formatId];
  return {
    ...next,
    formatOverrides: mergeGridFieldsIntoOverrides(
      next.formatOverrides,
      targetIds,
      extractGridFields(next)
    ),
  };
};

/** Synchronizes per-format overrides when switching formats or editing grid parameters. */
export const applyPerFormatGridSync = (
  prev: GridState,
  patch: Partial<GridState>
): GridState => {
  const domainChanged =
    patch.domain !== undefined && patch.domain !== prev.domain;
  const next: GridState = { ...prev, ...patch };
  if (domainChanged) {
    return next;
  }

  const formatSwitched =
    patch.formatId !== undefined && patch.formatId !== prev.formatId;
  if (formatSwitched) {
    return syncOnFormatSwitch(prev, next, patch);
  }

  const gridTouched = GRID_OVERRIDE_KEYS.some(
    (key) => patch[key] !== undefined
  );
  return gridTouched ? syncOnGridEdit(next) : next;
};
