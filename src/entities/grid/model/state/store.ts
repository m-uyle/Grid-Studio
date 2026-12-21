/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useRef, useSyncExternalStore } from "react";
import type { UploadedReferenceImage } from "@/shared/lib";
import { createDefaultGridState } from "../core/defaults";
import type {
  GridState,
  LayerKey,
  LockFieldKey,
  ReferenceImage,
} from "../core/types";
import { HarmonicRandomizer } from "../engine/randomizer/harmonic-randomizer";
import {
  buildBaselineStepPatch,
  buildGutterXPatch,
  buildGutterYPatch,
  buildMarginPatch,
  CUSTOM_ARCHETYPE_ID,
  hasPatchChanges,
  type MarginSide,
} from "../patches/grid-field-patches";
import { HistoryStack } from "./history";
import {
  applyPerFormatGridSync,
  extractGridFields,
  mergeGridFieldsIntoOverrides,
} from "./per-format-sync";
import { createGridStatePersister, loadInitialGridState } from "./persistence";
import { sanitizeGridState } from "./validator";

/** User-facing notification emitted by `ReactiveGridStore` for UI presentation. */
export interface GridStoreNotice {
  message: string;
  type?: "info" | "error";
}

type NoticeListener = (notice: GridStoreNotice) => void;

/**
 * Headless reactive store managing `GridState`, undo/redo history,
 * debounced persistence, and per-format override synchronization.
 */
class ReactiveGridStore {
  private state: GridState;
  private readonly history: HistoryStack;
  private readonly listeners = new Set<() => void>();
  private readonly noticeListeners = new Set<NoticeListener>();
  private pendingCommit = false;
  private readonly persister = createGridStatePersister({
    onSaveError: () => {
      this.emitNotice(
        "Unable to autosave grid settings (storage unavailable or full)",
        "error"
      );
    },
  });

  constructor() {
    const initial = loadInitialGridState();
    this.state = initial;
    this.history = new HistoryStack(initial);
  }

  /** Returns the current immutable `GridState` snapshot. */
  getSnapshot = (): GridState => this.state;

  /** Subscribes to state changes and returns an unsubscribe function. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Subscribes to store notifications (autosave errors, sync/reset/randomize feedback). */
  subscribeNotices = (listener: NoticeListener): (() => void) => {
    this.noticeListeners.add(listener);
    return () => {
      this.noticeListeners.delete(listener);
    };
  };

  private notify(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  private emitNotice(message: string, type?: "info" | "error"): void {
    for (const fn of this.noticeListeners) {
      fn({ message, type });
    }
  }

  private applyFieldPatch(
    patch: Partial<GridState> | null,
    commit: boolean
  ): void {
    if (!patch) {
      return;
    }
    const changed = hasPatchChanges(this.state, patch);
    if (!(changed || (commit && this.pendingCommit))) {
      return;
    }
    const fullPatch: Partial<GridState> = {
      ...patch,
      activeArchetype: CUSTOM_ARCHETYPE_ID,
    };
    if (commit) {
      this.set(fullPatch);
    } else {
      this.setFast(fullPatch);
    }
  }

  /**
   * Applies a transient update (e.g. slider scrubbing) without pushing to
   * undo history or scheduling persistence until `set()` is called.
   */
  setFast(patch: Partial<GridState>): void {
    if (!hasPatchChanges(this.state, patch)) {
      return;
    }
    this.state = applyPerFormatGridSync(this.state, patch);
    this.pendingCommit = true;
    this.notify();
  }

  /** Applies a committed update, pushing to undo history and scheduling persistence. */
  set(patch: Partial<GridState>): void {
    const dirty = hasPatchChanges(this.state, patch);
    if (!(dirty || this.pendingCommit)) {
      return;
    }
    if (dirty) {
      this.state = applyPerFormatGridSync(this.state, patch);
    }
    this.pendingCommit = false;
    this.history.push(this.state);
    this.persister.schedule(this.state);
    this.notify();
  }

  /** Toggles the lock state of a grid field. */
  toggleLock(key: LockFieldKey): void {
    const nextLocks = { ...this.state.lockedFields };
    if (nextLocks[key]) {
      delete nextLocks[key];
    } else {
      nextLocks[key] = true;
    }
    this.set({ lockedFields: nextLocks });
  }

  /** Toggles visibility of a grid overlay layer. */
  toggleLayer(layerKey: LayerKey): void {
    const vis = this.state.visibleLayers;
    const isVisible = vis[layerKey] !== false;
    this.set({
      visibleLayers: { ...vis, [layerKey]: !isVisible },
    });
  }

  /** Updates horizontal gutter width, respecting locks and linked gutters. */
  setGutterX(val: number, commit = true): void {
    this.applyFieldPatch(buildGutterXPatch(this.state, val), commit);
  }

  /** Updates vertical gutter height, respecting locks and print baseline snap. */
  setGutterY(val: number, commit = true): void {
    this.applyFieldPatch(buildGutterYPatch(this.state, val), commit);
  }

  /** Updates a margin side, respecting locks and axis linking. */
  setMargin(side: MarginSide, val: number, commit = true): void {
    this.applyFieldPatch(buildMarginPatch(this.state, side, val), commit);
  }

  /** Updates baseline step and keeps row gutter aligned in snap mode. */
  setBaselineStep(val: number, commit = true): void {
    this.applyFieldPatch(buildBaselineStepPatch(this.state, val), commit);
  }

  /** Returns `true` when an undo step is available. */
  canUndo(): boolean {
    return this.history.canUndo();
  }

  /** Returns `true` when a redo step is available. */
  canRedo(): boolean {
    return this.history.canRedo();
  }

  /** Reverts state to the previous history entry. */
  undo(): void {
    const prevState = this.history.undo();
    if (!prevState) {
      return;
    }
    this.pendingCommit = false;
    this.state = sanitizeGridState(prevState);
    this.persister.schedule(this.state);
    this.notify();
  }

  /** Advances state to the next history entry. */
  redo(): void {
    const nextState = this.history.redo();
    if (!nextState) {
      return;
    }
    this.pendingCommit = false;
    this.state = sanitizeGridState(nextState);
    this.persister.schedule(this.state);
    this.notify();
  }

  /** Adds a format to the active family (or selects it if already open) and clears stale flip overrides. */
  addFormat(nextId: string): void {
    if (this.state.familyFormatIds.includes(nextId)) {
      this.set({ formatId: nextId });
      return;
    }
    const nextOverrides = { ...this.state.formatOverrides };
    if (nextOverrides[nextId]?.flipped) {
      nextOverrides[nextId] = {
        ...nextOverrides[nextId],
        flipped: false,
      };
    }
    this.set({
      familyFormatIds: [...this.state.familyFormatIds, nextId],
      formatId: nextId,
      formatOverrides: nextOverrides,
    });
  }

  /** Removes a format from the active family and cleans up its overrides and reference image. */
  removeFormat(fid: string): void {
    const nextFamily = this.state.familyFormatIds.filter((id) => id !== fid);
    const [fallbackFid] = nextFamily;
    if (!fallbackFid) {
      return;
    }
    const nextFid =
      this.state.formatId === fid ? fallbackFid : this.state.formatId;
    const nextOverrides = { ...this.state.formatOverrides };
    delete nextOverrides[fid];

    const patch: Partial<GridState> = {
      familyFormatIds: nextFamily,
      formatId: nextFid,
      formatOverrides: nextOverrides,
    };

    if (nextFamily.length <= 1 && this.state.viewMode === "family") {
      patch.viewMode = "single";
    }

    if (this.state.referenceImages[fid]) {
      const nextRefs = { ...this.state.referenceImages };
      delete nextRefs[fid];
      patch.referenceImages = nextRefs;
    }

    this.set(patch);
  }

  private putReferenceImage(
    formatId: string,
    reference: ReferenceImage
  ): boolean {
    const formatStillExists =
      this.state.formatId === formatId ||
      this.state.familyFormatIds.includes(formatId);
    if (!formatStillExists) {
      return false;
    }
    this.set({
      referenceImages: {
        ...this.state.referenceImages,
        [formatId]: reference,
      },
    });
    return true;
  }

  /**
   * Attaches or replaces a reference image for `formatId` if that format is still
   * active in the current state. Returns false if the format was removed mid-upload.
   */
  setReferenceImage(formatId: string, image: UploadedReferenceImage): boolean {
    return this.putReferenceImage(formatId, {
      ...image,
      visible: true,
      opacity: 1,
      targetFormatId: formatId,
    });
  }

  /** Updates `opacity` or `gridOpacity` on `formatId`'s reference image, if present. */
  setReferenceOpacity(
    formatId: string,
    field: "gridOpacity" | "opacity",
    alpha: number,
    commit = true
  ): void {
    const cur = this.state.referenceImages[formatId];
    if (!(cur && Number.isFinite(alpha))) {
      return;
    }
    const patch = {
      referenceImages: {
        ...this.state.referenceImages,
        [formatId]: {
          ...cur,
          [field]: alpha,
        },
      },
    };
    if (commit) {
      this.set(patch);
    } else {
      this.setFast(patch);
    }
  }

  /** Removes the reference image for `formatId`, if present. */
  removeReferenceImage(formatId: string): void {
    if (!this.state.referenceImages[formatId]) {
      return;
    }
    const nextRefs = { ...this.state.referenceImages };
    delete nextRefs[formatId];
    this.set({ referenceImages: nextRefs });
  }

  /** Restores a previously removed `ReferenceImage` if `formatId` is still active. */
  restoreReferenceImage(formatId: string, image: ReferenceImage): boolean {
    return this.putReferenceImage(formatId, image);
  }

  /** Toggles live synchronization across all formats in the active family. */
  toggleSyncAllFormats(): void {
    const ids = this.state.familyFormatIds;
    if (ids.length <= 1) {
      return;
    }
    const nextSync = !this.state.syncAllFormats;
    if (nextSync) {
      const nextOverrides = mergeGridFieldsIntoOverrides(
        this.state.formatOverrides,
        ids,
        extractGridFields(this.state)
      );
      this.set({ syncAllFormats: true, formatOverrides: nextOverrides });
      this.emitNotice(
        `Live Sync On — edits apply to all ${ids.length} formats`
      );
    } else {
      this.set({ syncAllFormats: false });
      this.emitNotice("Live Sync Off — each format edits independently");
    }
  }

  /** Resets all grid settings to domain defaults and flushes persistence. */
  reset(): void {
    this.state = createDefaultGridState();
    this.pendingCommit = false;
    this.history.push(this.state);
    this.persister.schedule(this.state);
    this.persister.flush();
    this.notify();
    this.emitNotice("All settings reset to default");
  }

  /** Disposes pending persistence timers and browser lifecycle listeners. */
  dispose(): void {
    this.persister.dispose();
  }

  /** Generates a harmonic random grid configuration and commits it. */
  randomize(): void {
    const { patch, summary } = HarmonicRandomizer.generate(this.state);
    this.set(patch);
    this.emitNotice(summary);
  }
}

/** Singleton `ReactiveGridStore` instance for the application. */
export const gridStore = new ReactiveGridStore();

/** Subscribes to store notifications and returns an unsubscribe function. */
export const subscribeGridStoreNotices = gridStore.subscribeNotices;

/** React hook returning `[state, gridStore]` subscribed to full `GridState` updates. */
export function useGridStore(): [GridState, typeof gridStore] {
  const state = useSyncExternalStore(
    gridStore.subscribe,
    gridStore.getSnapshot,
    gridStore.getSnapshot
  );
  return [state, gridStore];
}

type SelectorCache<T> =
  | { hasValue: false }
  | { hasValue: true; state: GridState; value: T };

/**
 * React hook subscribing to a derived slice of `GridState`.
 * Caches the previous selected value using `isEqual` (defaults to `Object.is`)
 * to prevent unnecessary re-renders or infinite loops on object/array selectors.
 */
export function useGridSelector<T>(
  selector: (state: GridState) => T,
  isEqual: (prev: T, next: T) => boolean = Object.is
): T {
  const cacheRef = useRef<SelectorCache<T>>({ hasValue: false });

  const getSelectedSnapshot = useCallback((): T => {
    const nextState = gridStore.getSnapshot();
    const cached = cacheRef.current;
    if (cached.hasValue && Object.is(cached.state, nextState)) {
      return cached.value;
    }
    const nextValue = selector(nextState);
    if (cached.hasValue && isEqual(cached.value, nextValue)) {
      cached.state = nextState;
      return cached.value;
    }
    cacheRef.current = {
      hasValue: true,
      state: nextState,
      value: nextValue,
    };
    return nextValue;
  }, [selector, isEqual]);

  return useSyncExternalStore(
    gridStore.subscribe,
    getSelectedSnapshot,
    getSelectedSnapshot
  );
}
