/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type DomainGridLimits, r3, roundHalfStep } from "../core/constants";
import type { DomainType, EngineMode } from "../core/types";
import { getArchetype } from "../presets/archetypes";
import { hasCustomGridPreset } from "../presets/custom/custom-presets";

export interface OverrideSanitizeContext {
  domain: DomainType;
  engineMode: EngineMode;
  isPrint: boolean;
  limits: DomainGridLimits;
  validIds: ReadonlySet<string>;
}

export const isPlainRecord = (val: unknown): val is Record<string, unknown> =>
  Boolean(val && typeof val === "object" && !Array.isArray(val));

export const clamp = (
  val: unknown,
  min: number,
  max: number,
  fallback: number
): number => {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, val));
};

export const clampInt = (
  val: unknown,
  min: number,
  max: number,
  fallback: number
): number => Math.round(clamp(val, min, max, fallback));

export const clampOptional = (
  val: unknown,
  min: number,
  max: number,
  roundFn: (num: number) => number
): number | undefined => {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    return undefined;
  }
  return roundFn(Math.min(max, Math.max(min, val)));
};

export const ensureBoolean = (val: unknown, fallback: boolean): boolean =>
  typeof val === "boolean" ? val : fallback;

export const ensureString = <T extends string>(
  val: unknown,
  allowed: readonly T[],
  fallback: T
): T => {
  if (typeof val === "string" && (allowed as readonly string[]).includes(val)) {
    return val as T;
  }
  return fallback;
};

export const roundGridUnit = (val: number, isPrint: boolean): number =>
  isPrint ? roundHalfStep(val) : Math.round(val);

export const roundGutterY = (
  val: number,
  isPrint: boolean,
  mode: EngineMode
): number => {
  if (!isPrint) {
    return Math.round(val);
  }
  return mode === "strict" ? roundHalfStep(val) : r3(val);
};

export const resolveValidArchetype = (
  rawArchetype: unknown,
  domain: DomainType,
  fallback: string
): string => {
  const candidate = typeof rawArchetype === "string" ? rawArchetype : fallback;
  const matched = getArchetype(candidate);
  const isValid =
    candidate === "custom" ||
    matched?.domain === domain ||
    hasCustomGridPreset(candidate, domain);
  return isValid ? candidate : "custom";
};

export const assignIfDefined = <T extends object, K extends keyof T>(
  target: T,
  key: K,
  value: T[K] | undefined
): void => {
  if (value !== undefined) {
    target[key] = value;
  }
};
