/**
 * @license
 * SPDX-License-Identifier: MIT
 */

type DeepReadonlyBuiltin =
  | ((...args: never[]) => unknown)
  | Date
  | RegExp
  | Error
  | Promise<unknown>;

/**
 * Recursively marks object properties, arrays, tuples, `Map`, and `Set`
 * instances as `readonly`, leaving functions and built-in value objects intact.
 */
export type DeepReadonly<T> = T extends DeepReadonlyBuiltin
  ? T
  : T extends ReadonlyMap<infer K, infer V>
    ? ReadonlyMap<DeepReadonly<K>, DeepReadonly<V>>
    : T extends ReadonlySet<infer V>
      ? ReadonlySet<DeepReadonly<V>>
      : T extends readonly unknown[]
        ? number extends T["length"]
          ? readonly DeepReadonly<T[number]>[]
          : { readonly [K in keyof T]: DeepReadonly<T[K]> }
        : T extends object
          ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
          : T;

const freezeNested = (value: unknown): void => {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    deepFreeze(value);
  }
};

/**
 * Recursively freezes an object graph in place (including `Symbol` keys and
 * nested `Map`/`Set` entries) and returns it as `DeepReadonly<T>`.
 */
export const deepFreeze = <T extends object>(obj: T): DeepReadonly<T> => {
  Object.freeze(obj);

  if (obj instanceof Map) {
    for (const [key, value] of obj.entries()) {
      freezeNested(key);
      freezeNested(value);
    }
    return obj as DeepReadonly<T>;
  }

  if (obj instanceof Set) {
    for (const value of obj.values()) {
      freezeNested(value);
    }
    return obj as DeepReadonly<T>;
  }

  for (const key of Reflect.ownKeys(obj)) {
    freezeNested((obj as Record<PropertyKey, unknown>)[key]);
  }

  return obj as DeepReadonly<T>;
};
