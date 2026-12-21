/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type DeepReadonly, deepFreeze } from "@/shared/lib";
import type { DomainType } from "../../core/types";
import type { ArchetypeConfig, ArchetypeInput } from "./types";

type ArchetypeConfigFor<D extends DomainType> = Extract<
  ArchetypeConfig,
  { readonly domain: D }
>;

/**
 * Creates a domain-bound archetype factory that attaches `domain` to each
 * entry, freezes the resulting registry, and preserves exact literal keys.
 */
export const createArchetypeFactory =
  <D extends DomainType>(domain: D) =>
  <const T extends Record<string, ArchetypeInput<ArchetypeConfigFor<D>>>>(
    entries: T
  ): DeepReadonly<{
    readonly [K in keyof T]: T[K] & { readonly domain: D };
  }> => {
    const result: Record<string, ArchetypeConfig> = {};
    for (const [key, value] of Object.entries(entries)) {
      result[key] = { ...value, domain } as ArchetypeConfig;
    }
    return deepFreeze(result) as DeepReadonly<{
      readonly [K in keyof T]: T[K] & { readonly domain: D };
    }>;
  };
