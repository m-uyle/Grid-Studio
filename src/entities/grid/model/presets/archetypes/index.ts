/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { deepFreeze } from "@/shared/lib";
import type { DomainType } from "../../core/types";
import { PRINT_ARCHETYPES } from "./print";
import type {
  ArchetypeCategoryMeta,
  ArchetypeConfig,
  ArchetypeGroup,
  PrintArchetypeCategory,
  PrintArchetypeConfig,
  WebArchetypeCategory,
  WebArchetypeConfig,
} from "./types";
import { WEB_ARCHETYPES } from "./web";

export type {
  ArchetypeCategory,
  ArchetypeCategoryMeta,
  ArchetypeConfig,
  ArchetypeGroup,
  ArchetypeInput,
  PrintArchetypeCategory,
  PrintArchetypeConfig,
  WebArchetypeCategory,
  WebArchetypeConfig,
} from "./types";

/**
 * Ordered archetype category metadata used to group preset selectors per domain.
 */
const ARCHETYPE_CATEGORIES = deepFreeze([
  { domain: "print", category: "book", label: "Books & Manuscripts" },
  { domain: "print", category: "magazine", label: "Magazines & Editorial" },
  { domain: "print", category: "poster", label: "Posters & Exhibition" },
  { domain: "web", category: "mobile", label: "Mobile Devices (390–430px)" },
  { domain: "web", category: "tablet", label: "Tablets (768–1024px)" },
  {
    domain: "web",
    category: "desktop",
    label: "Desktop & Web Systems (1280–1920px)",
  },
  { domain: "web", category: "modular", label: "Modular & Golden Canon" },
] as const satisfies readonly ArchetypeCategoryMeta[]);

const mergeDisjointArchetypes = <
  A extends Record<string, ArchetypeConfig>,
  B extends Record<string, ArchetypeConfig>,
>(
  first: A,
  second: B & Record<keyof A & keyof B, never>
): A & B => ({ ...first, ...second }) as A & B;

/**
 * Registry of all built-in grid archetypes (`web` in `px`, `print` in `mm`).
 */
const ARCHETYPES = deepFreeze(
  mergeDisjointArchetypes(WEB_ARCHETYPES, PRINT_ARCHETYPES)
) satisfies Record<string, ArchetypeConfig>;

export type ArchetypeId = keyof typeof ARCHETYPES;

const pushBucket = <K, V>(map: Map<K, V[]>, key: K, item: V): void => {
  const bucket = map.get(key);
  if (bucket) {
    bucket.push(item);
  } else {
    map.set(key, [item]);
  }
};

const collectDomainGroups = <D extends DomainType>(
  domain: D,
  buckets: ReadonlyMap<
    ArchetypeCategoryMeta<D>["category"],
    readonly (readonly [
      string,
      Extract<ArchetypeConfig, { readonly domain: D }>,
    ])[]
  >
): readonly ArchetypeGroup<D>[] => {
  const groups: ArchetypeGroup<D>[] = [];
  for (const meta of ARCHETYPE_CATEGORIES) {
    if (meta.domain !== domain) {
      continue;
    }
    const category = meta.category as ArchetypeCategoryMeta<D>["category"];
    const items = buckets.get(category);
    if (items && items.length > 0) {
      groups.push({
        category,
        label: meta.label,
        items,
      } as unknown as ArchetypeGroup<D>);
    }
  }
  return groups;
};

const buildArchetypeGroupsByDomain = (): {
  readonly [D in DomainType]: readonly ArchetypeGroup<D>[];
} => {
  const webBuckets = new Map<
    WebArchetypeCategory,
    [string, WebArchetypeConfig][]
  >();
  const printBuckets = new Map<
    PrintArchetypeCategory,
    [string, PrintArchetypeConfig][]
  >();

  for (const [id, arch] of Object.entries(ARCHETYPES)) {
    if (arch.domain === "web") {
      pushBucket(webBuckets, arch.category, [id, arch]);
    } else {
      pushBucket(printBuckets, arch.category, [id, arch]);
    }
  }

  return deepFreeze({
    web: collectDomainGroups("web", webBuckets),
    print: collectDomainGroups("print", printBuckets),
  });
};

const ARCHETYPE_GROUPS_BY_DOMAIN = buildArchetypeGroupsByDomain();

/**
 * Safely looks up a built-in archetype by `id`, guarding against prototype keys.
 */
export const getArchetype = (id: string): ArchetypeConfig | undefined =>
  Object.hasOwn(ARCHETYPES, id) ? ARCHETYPES[id as ArchetypeId] : undefined;

/**
 * Returns pre-grouped, non-empty archetype categories for the requested domain.
 */
export const getArchetypeGroups = <D extends DomainType>(
  domain: D
): readonly ArchetypeGroup<D>[] =>
  Object.hasOwn(ARCHETYPE_GROUPS_BY_DOMAIN, domain)
    ? ARCHETYPE_GROUPS_BY_DOMAIN[domain]
    : [];
