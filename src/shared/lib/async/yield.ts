/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { raceWithAbort, throwIfAborted } from "./abort";

interface SchedulerYieldOptions {
  signal?: AbortSignal;
}

interface SchedulerGlobal {
  scheduler?: {
    yield?: (options?: SchedulerYieldOptions) => Promise<void>;
  };
}

/**
 * Yields control back to the browser's main thread to prevent long tasks (> 50ms)
 * and maintain interactive responsiveness (INP <= 200ms).
 * Uses `scheduler.yield()` when available, falling back to a cancellable macrotask.
 */
export const yieldToMain = async (
  signal?: AbortSignal,
  abortMessage?: string
): Promise<void> => {
  throwIfAborted(signal, abortMessage);

  const sched = (globalThis as SchedulerGlobal).scheduler;
  if (typeof sched?.yield === "function") {
    try {
      await sched.yield(signal ? { signal } : undefined);
      throwIfAborted(signal, abortMessage);
      return;
    } catch {
      // Propagate abort immediately; otherwise fall back to setTimeout when scheduler.yield rejects.
      throwIfAborted(signal, abortMessage);
    }
  }

  let timerId: ReturnType<typeof setTimeout> | undefined;
  const macrotask = new Promise<void>((resolve) => {
    timerId = setTimeout(resolve, 0);
  });

  await raceWithAbort(macrotask, signal, abortMessage, () => {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  });
};
