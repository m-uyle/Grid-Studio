/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridState } from "../core/types";

/**
 * Builds a state patch for selecting a format preset from the active domain pool.
 */
export const buildFormatSelectPatch = (
  state: GridState,
  formatId: string
): Partial<GridState> => {
  const nextFamily = [...state.familyFormatIds];
  if (!nextFamily.includes(formatId)) {
    const activeIdx = nextFamily.indexOf(state.formatId);
    if (activeIdx >= 0) {
      nextFamily[activeIdx] = formatId;
    } else {
      nextFamily[0] = formatId;
    }
  }

  const nextOverrides = { ...state.formatOverrides };
  delete nextOverrides[formatId];

  return {
    formatId,
    familyFormatIds: nextFamily,
    formatOverrides: nextOverrides,
  };
};

/**
 * Builds a state patch for toggling canvas orientation (`flipped`) on the active format.
 */
export const buildFormatFlipPatch = (
  state: GridState,
  currentFlipped: boolean
): Partial<GridState> => {
  const { formatId } = state;
  const currentOverride = state.formatOverrides[formatId] ?? {};
  return {
    formatOverrides: {
      ...state.formatOverrides,
      [formatId]: { ...currentOverride, flipped: !currentFlipped },
    },
  };
};

/**
 * Builds a state patch for promoting the current dimensions into a saved custom format.
 */
export const buildSaveCustomFormatPatch = (
  state: GridState,
  savedId: string
): Partial<GridState> => {
  const nextFamily = [...state.familyFormatIds];
  const activeIdx = nextFamily.indexOf(state.formatId);
  if (activeIdx >= 0) {
    nextFamily[activeIdx] = savedId;
  } else {
    nextFamily.unshift(savedId);
  }

  const nextOverrides = { ...state.formatOverrides };
  delete nextOverrides[state.formatId];
  delete nextOverrides[savedId];

  const patch: Partial<GridState> = {
    formatId: savedId,
    familyFormatIds: Array.from(new Set(nextFamily)),
    formatOverrides: nextOverrides,
  };

  const currentRef = state.referenceImages[state.formatId];
  if (currentRef) {
    patch.referenceImages = {
      ...state.referenceImages,
      [savedId]: { ...currentRef, targetFormatId: savedId },
    };
  }

  return patch;
};

/**
 * Builds a state patch for removing a deleted custom format and falling back to a valid preset.
 */
export const buildDeleteCustomFormatPatch = (
  state: GridState,
  deletedId: string,
  fallbackId: string
): Partial<GridState> => {
  const nextFamily = state.familyFormatIds.filter((id) => id !== deletedId);
  const nextFormatId = nextFamily[0] || fallbackId;
  if (nextFamily.length === 0) {
    nextFamily.push(fallbackId);
  }

  const nextOverrides = { ...state.formatOverrides };
  delete nextOverrides[deletedId];

  return {
    formatId: nextFormatId,
    familyFormatIds: nextFamily,
    formatOverrides: nextOverrides,
  };
};
