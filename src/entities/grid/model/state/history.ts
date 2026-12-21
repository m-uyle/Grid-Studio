/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { GridState, ReferenceImage } from "../core/types";

const DEFAULT_MAX_HISTORY = 50;
const DATA_URL_FINGERPRINT_EDGE = 64;

const areDataUrlsEquivalent = (a: string, b: string): boolean => {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  return (
    a.slice(0, DATA_URL_FINGERPRINT_EDGE) ===
      b.slice(0, DATA_URL_FINGERPRINT_EDGE) &&
    a.slice(-DATA_URL_FINGERPRINT_EDGE) === b.slice(-DATA_URL_FINGERPRINT_EDGE)
  );
};

const areRecordsEqual = <T extends object>(
  a: T,
  b: T,
  skipKey?: keyof T,
  compareValue: (va: unknown, vb: unknown) => boolean = areValuesEqual
): boolean => {
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;

  for (const key of Object.keys(objA)) {
    if (key === skipKey) {
      continue;
    }
    const valA = objA[key];
    if (valA !== undefined && !compareValue(valA, objB[key])) {
      return false;
    }
  }
  for (const key of Object.keys(objB)) {
    if (key !== skipKey && objB[key] !== undefined && objA[key] === undefined) {
      return false;
    }
  }
  return true;
};

const areValuesEqual = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) {
    return true;
  }
  if (
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  ) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!(Array.isArray(a) && Array.isArray(b)) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i += 1) {
      if (!areValuesEqual(a[i], b[i])) {
        return false;
      }
    }
    return true;
  }
  return areRecordsEqual(a, b);
};

const areReferenceImagesEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) {
    return true;
  }
  if (!(a && b && typeof a === "object" && typeof b === "object")) {
    return false;
  }
  const imgA = a as ReferenceImage;
  const imgB = b as ReferenceImage;
  if (!areDataUrlsEquivalent(imgA.dataUrl || "", imgB.dataUrl || "")) {
    return false;
  }
  return areRecordsEqual(imgA, imgB, "dataUrl");
};

const areGridStatesEqual = (a: GridState, b: GridState): boolean => {
  if (a === b) {
    return true;
  }
  if (
    !areRecordsEqual(
      a.referenceImages,
      b.referenceImages,
      undefined,
      areReferenceImagesEqual
    )
  ) {
    return false;
  }
  return areRecordsEqual(a, b, "referenceImages");
};

const cloneEntry = (entry: GridState): GridState => {
  // Share immutable dataUrl string references across snapshots to avoid cloning multi-megabyte base64 payloads.
  const dataUrls = new Map<string, string>();
  const strippedRefs: GridState["referenceImages"] = {};
  for (const [fid, img] of Object.entries(entry.referenceImages)) {
    dataUrls.set(fid, img.dataUrl);
    strippedRefs[fid] = { ...img, dataUrl: "" };
  }

  const cloned: GridState = structuredClone({
    ...entry,
    referenceImages: strippedRefs,
  });

  for (const [fid, dataUrl] of dataUrls) {
    const target = cloned.referenceImages[fid];
    if (target) {
      target.dataUrl = dataUrl;
    }
  }
  return cloned;
};

/** Bounded in-memory Undo/Redo snapshot stack for `GridState`. */
export class HistoryStack {
  private readonly history: GridState[] = [];
  private pointer = -1;
  private readonly maxLimit: number;

  constructor(initialState: GridState, maxLimit = DEFAULT_MAX_HISTORY) {
    const safeLimit = Number.isFinite(maxLimit)
      ? Math.floor(maxLimit)
      : DEFAULT_MAX_HISTORY;
    this.maxLimit = Math.max(1, safeLimit);
    this.push(initialState);
  }

  /** Number of snapshots currently stored in the stack. */
  get size(): number {
    return this.history.length;
  }

  /** Pushes a new state snapshot if it differs from the current active entry. */
  push(state: GridState): void {
    const current = this.pointer >= 0 ? this.history[this.pointer] : undefined;
    if (current && areGridStatesEqual(state, current)) {
      return;
    }
    if (this.pointer < this.history.length - 1) {
      this.history.splice(this.pointer + 1);
    }
    this.history.push(cloneEntry(state));
    if (this.history.length > this.maxLimit) {
      this.history.shift();
    }
    this.pointer = this.history.length - 1;
  }

  /** Returns `true` when an earlier snapshot is available. */
  canUndo(): boolean {
    return this.pointer > 0;
  }

  /** Returns `true` when a forward snapshot is available. */
  canRedo(): boolean {
    return this.pointer < this.history.length - 1;
  }

  /** Moves backward one snapshot and returns a cloned copy, or `null` at the oldest entry. */
  undo(): GridState | null {
    if (!this.canUndo()) {
      return null;
    }
    return this.step(-1);
  }

  /** Moves forward one snapshot and returns a cloned copy, or `null` at the newest entry. */
  redo(): GridState | null {
    if (!this.canRedo()) {
      return null;
    }
    return this.step(1);
  }

  /** Releases all stored snapshots and resets the history cursor. */
  clear(): void {
    this.history.length = 0;
    this.pointer = -1;
  }

  private step(delta: -1 | 1): GridState | null {
    this.pointer += delta;
    const entry = this.history[this.pointer];
    return entry ? cloneEntry(entry) : null;
  }
}
