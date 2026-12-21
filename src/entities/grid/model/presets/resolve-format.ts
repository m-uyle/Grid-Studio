/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type DomainGridLimits,
  FALLBACK_FORMAT_DIMENSIONS,
  getGridLimits,
} from "../core/constants";
import type { FormatPreset, GridState, ResolvedFormat } from "../core/types";
import { getFormatsForDomain } from "./custom/custom-presets";
import { DEFAULT_FORMAT_ID } from "./formats";

const CUSTOM_FORMAT_NAME = "Custom Format";

export interface ResolveFormatOptions {
  /** Pre-resolved domain format pool to avoid redundant preset lookups and keep resolution pure. */
  pool?: readonly FormatPreset[];
}

const clampFormatDim = (
  value: number,
  fallback: number,
  limits: DomainGridLimits
): number => {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(limits.minFormatDim, Math.min(limits.maxFormatDim, value));
};

const resolveOverrideDim = (
  rawOverride: number | undefined,
  safeFound: number,
  limits: DomainGridLimits
): number => {
  if (
    typeof rawOverride === "number" &&
    Number.isFinite(rawOverride) &&
    rawOverride >= limits.minFormatDim
  ) {
    return Math.min(limits.maxFormatDim, rawOverride);
  }
  return safeFound;
};

/** Returns `targetFormatId` when non-empty, otherwise falls back to `state.formatId`. */
export const resolveFormatId = (
  state: Pick<GridState, "formatId">,
  targetFormatId: string | null = null
): string =>
  targetFormatId !== null && targetFormatId.length > 0
    ? targetFormatId
    : state.formatId;

/** Resolves the active format preset with any per-format dimension or orientation overrides applied. */
export const getFormat = (
  state: Pick<GridState, "domain" | "formatId" | "formatOverrides">,
  formatId: string | null = null,
  options: ResolveFormatOptions = {}
): ResolvedFormat => {
  const fid = resolveFormatId(state, formatId);
  const pool = options.pool ?? getFormatsForDomain(state.domain);
  const fallbackDims = FALLBACK_FORMAT_DIMENSIONS[state.domain];
  const defaultFallbackId = DEFAULT_FORMAT_ID[state.domain];
  const found = pool.find((f) => f.id === fid) ??
    pool[0] ?? {
      id: fid.length > 0 ? fid : defaultFallbackId,
      name: CUSTOM_FORMAT_NAME,
      width: fallbackDims.width,
      height: fallbackDims.height,
      unit: state.domain === "print" ? "mm" : "px",
    };

  const override = state.formatOverrides[found.id] ?? {};
  const limits = getGridLimits(state.domain === "print");
  const safeFoundW = clampFormatDim(found.width, fallbackDims.width, limits);
  const safeFoundH = clampFormatDim(found.height, fallbackDims.height, limits);
  const baseW = resolveOverrideDim(override.width, safeFoundW, limits);
  const baseH = resolveOverrideDim(override.height, safeFoundH, limits);
  const isFlipped = Boolean(override.flipped);

  return {
    ...found,
    width: isFlipped ? baseH : baseW,
    height: isFlipped ? baseW : baseH,
  };
};
