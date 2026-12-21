/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useSyncExternalStore } from "react";

const INFO_BASE_DURATION_MS = 2400;
const ACTION_BASE_DURATION_MS = 5500;
const ERROR_BASE_DURATION_MS = 5800;
const AUTO_READ_MAX_MS = 8000;
const MS_PER_CHAR = 50;
const MIN_TOAST_DURATION_MS = 1000;
const MAX_TOAST_DURATION_MS = 60_000;
const MAX_TOAST_QUEUE_SIZE = 5;

export type ToastVariant = "info" | "error";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastPayload {
  action?: ToastAction;
  message: string;
  variant: ToastVariant;
}

export interface ShowToastOptions {
  actionLabel?: string;
  /**
   * Auto-dismiss delay in ms. Clamped to [1000, 60_000], or pass
   * `Number.POSITIVE_INFINITY` for a persistent toast.
   */
  durationMs?: number;
  onAction?: () => void;
  variant?: ToastVariant;
}

interface QueuedToast {
  durationMs: number;
  payload: ToastPayload;
}

const getBaseDurationMs = (
  variant: ToastVariant,
  hasAction: boolean
): number => {
  if (hasAction) {
    return ACTION_BASE_DURATION_MS;
  }
  if (variant === "error") {
    return ERROR_BASE_DURATION_MS;
  }
  return INFO_BASE_DURATION_MS;
};

const computeDurationMs = (
  message: string,
  variant: ToastVariant,
  hasAction: boolean,
  customDurationMs?: number
): number => {
  const baseMs = getBaseDurationMs(variant, hasAction);
  const autoReadMs = Math.max(
    baseMs,
    Math.min(AUTO_READ_MAX_MS, message.length * MS_PER_CHAR)
  );
  const rawDuration = customDurationMs ?? autoReadMs;
  if (rawDuration === Number.POSITIVE_INFINITY) {
    return Number.POSITIVE_INFINITY;
  }
  if (!Number.isFinite(rawDuration)) {
    return baseMs;
  }
  return Math.max(
    MIN_TOAST_DURATION_MS,
    Math.min(MAX_TOAST_DURATION_MS, rawDuration)
  );
};

class ToastService {
  private readonly listeners = new Set<() => void>();
  private readonly queue: QueuedToast[] = [];
  private toastData: ToastPayload | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private remainingMs: number | null = null;
  private timerStartedAt: number | null = null;
  private isPaused = false;

  getSnapshot = (): ToastPayload | null => this.toastData;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  private clearTimer(): void {
    if (this.toastTimer !== null) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  private scheduleDismiss(durationMs: number): void {
    this.clearTimer();
    if (durationMs === Number.POSITIVE_INFINITY) {
      this.remainingMs = null;
      this.timerStartedAt = null;
      return;
    }
    this.remainingMs = durationMs;
    this.timerStartedAt = Date.now();
    this.toastTimer = setTimeout(() => {
      this.advanceOrClear();
    }, durationMs);
  }

  private advanceOrClear(): void {
    this.clearTimer();
    this.remainingMs = null;
    this.timerStartedAt = null;
    const next = this.queue.shift();
    if (next) {
      this.toastData = next.payload;
      this.notify();
      this.scheduleDismiss(next.durationMs);
      return;
    }
    if (this.toastData !== null) {
      this.toastData = null;
      this.notify();
    }
  }

  private enqueue(item: QueuedToast): void {
    const isDuplicateOfCurrent =
      this.toastData?.message === item.payload.message &&
      this.toastData?.variant === item.payload.variant;
    const lastQueued = this.queue.at(-1);
    const isDuplicateOfLast =
      lastQueued?.payload.message === item.payload.message &&
      lastQueued?.payload.variant === item.payload.variant;

    if (isDuplicateOfCurrent || isDuplicateOfLast) {
      return;
    }
    if (this.queue.length >= MAX_TOAST_QUEUE_SIZE) {
      this.queue.shift();
    }
    this.queue.push(item);
  }

  show(
    message: string,
    variantOrOptions: ToastVariant | ShowToastOptions = "info"
  ): void {
    const opts: ShowToastOptions =
      typeof variantOrOptions === "string"
        ? { variant: variantOrOptions }
        : variantOrOptions;
    const variant: ToastVariant = opts.variant ?? "info";
    const action: ToastAction | undefined =
      opts.actionLabel && opts.onAction
        ? { label: opts.actionLabel, onClick: opts.onAction }
        : undefined;
    const payload: ToastPayload = { message, variant, action };
    const durationMs = computeDurationMs(
      message,
      variant,
      Boolean(action),
      opts.durationMs
    );

    if (this.toastData !== null) {
      const currentIsImportant =
        this.toastData.variant === "error" || Boolean(this.toastData.action);
      if (currentIsImportant) {
        this.enqueue({ payload, durationMs });
        return;
      }
    }

    this.isPaused = false;
    this.toastData = payload;
    this.notify();
    this.scheduleDismiss(durationMs);
  }

  pause(): void {
    if (!this.toastData || this.isPaused) {
      return;
    }
    this.isPaused = true;
    if (
      this.toastTimer !== null &&
      this.remainingMs !== null &&
      this.timerStartedAt !== null
    ) {
      const elapsed = Date.now() - this.timerStartedAt;
      this.remainingMs = Math.max(
        MIN_TOAST_DURATION_MS,
        this.remainingMs - elapsed
      );
      this.clearTimer();
      this.timerStartedAt = null;
    }
  }

  resume(): void {
    if (!(this.toastData && this.isPaused)) {
      return;
    }
    this.isPaused = false;
    if (this.remainingMs !== null) {
      this.scheduleDismiss(this.remainingMs);
    }
  }

  dismiss(): void {
    this.isPaused = false;
    this.advanceOrClear();
  }
}

const toastService = new ToastService();

/**
 * Display a global toast notification. Low-priority info toasts replace each
 * other immediately, while active errors or action toasts queue incoming items.
 */
export const showToast = (
  message: string,
  variantOrOptions: ToastVariant | ShowToastOptions = "info"
): void => {
  toastService.show(message, variantOrOptions);
};

/** Dismiss the currently visible toast and advance the queue if non-empty. */
export const dismissToast = (): void => {
  toastService.dismiss();
};

/** Pause the active toast auto-dismiss timer (e.g., on hover or focus). */
export const pauseToastTimer = (): void => {
  toastService.pause();
};

/** Resume the active toast auto-dismiss timer with the remaining duration. */
export const resumeToastTimer = (): void => {
  toastService.resume();
};

/** Subscribe to the active global toast state via `useSyncExternalStore`. */
export const useToast = (): ToastPayload | null =>
  useSyncExternalStore(
    toastService.subscribe,
    toastService.getSnapshot,
    toastService.getSnapshot
  );
