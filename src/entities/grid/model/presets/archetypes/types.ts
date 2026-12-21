/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { DomainType, GridState, SpatialCadence } from "../../core/types";
import type { PrintFormatId, WebFormatId } from "../formats";

export type WebArchetypeCategory = "mobile" | "tablet" | "desktop" | "modular";
export type PrintArchetypeCategory = "book" | "magazine" | "poster";
export type ArchetypeCategory = WebArchetypeCategory | PrintArchetypeCategory;

type BaseArchetypeConfig = Readonly<
  Pick<
    GridState,
    | "baselineStep"
    | "columns"
    | "gutterX"
    | "gutterY"
    | "marginBottom"
    | "marginLeft"
    | "marginRight"
    | "marginTop"
    | "rows"
  >
> & {
  readonly name: string;
};

/**
 * Web grid archetype preset. All geometric dimensions (`margin*`, `gutter*`,
 * `baselineStep`) are expressed in CSS reference pixels (`px`).
 */
export interface WebArchetypeConfig extends BaseArchetypeConfig {
  readonly category: WebArchetypeCategory;
  readonly domain: "web";
  readonly formatId: WebFormatId;
  readonly spatialCadence: SpatialCadence;
}

/**
 * Print grid archetype preset. All geometric dimensions (`margin*`, `gutter*`,
 * `baselineStep`) are expressed in millimeters (`mm`).
 */
export interface PrintArchetypeConfig extends BaseArchetypeConfig {
  readonly category: PrintArchetypeCategory;
  readonly domain: "print";
  readonly formatId: PrintFormatId;
}

export type ArchetypeConfig = WebArchetypeConfig | PrintArchetypeConfig;

/** Preset definition input omitting the `domain` discriminator injected by factory helpers. */
export type ArchetypeInput<T extends ArchetypeConfig> = Omit<T, "domain">;

interface ArchetypeDomainMap {
  readonly print: {
    readonly category: PrintArchetypeCategory;
    readonly config: PrintArchetypeConfig;
  };
  readonly web: {
    readonly category: WebArchetypeCategory;
    readonly config: WebArchetypeConfig;
  };
}

/** Ordered category metadata entry used to group preset selectors per domain. */
export type ArchetypeCategoryMeta<D extends DomainType = DomainType> = {
  readonly [K in DomainType]: {
    readonly category: ArchetypeDomainMap[K]["category"];
    readonly domain: K;
    readonly label: string;
  };
}[D];

/** Pre-grouped category entry with its matching `[id, config]` archetype pairs. */
export type ArchetypeGroup<D extends DomainType = DomainType> = {
  readonly [K in DomainType]: {
    readonly category: ArchetypeDomainMap[K]["category"];
    readonly items: readonly (readonly [
      string,
      ArchetypeDomainMap[K]["config"],
    ])[];
    readonly label: string;
  };
}[D];
