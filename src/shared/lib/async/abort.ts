/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const DEFAULT_ABORT_MESSAGE = "Operation aborted";

/** Creates a standard DOMException with name "AbortError". */
export const createAbortError = (
  message = DEFAULT_ABORT_MESSAGE
): DOMException => new DOMException(message, "AbortError");

/** Returns true when `error` is a standard DOMException AbortError. */
export const isAbortError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError";

/** Throws an AbortError if the provided AbortSignal is already aborted. */
export const throwIfAborted = (
  signal?: AbortSignal,
  message = DEFAULT_ABORT_MESSAGE
): void => {
  if (signal?.aborted) {
    throw createAbortError(message);
  }
};

/**
 * Races an async operation against an optional AbortSignal,
 * cleaning up the abort listener once the race settles.
 */
export const raceWithAbort = async <T>(
  promise: Promise<T>,
  signal?: AbortSignal,
  message = DEFAULT_ABORT_MESSAGE,
  onAbort?: () => void
): Promise<T> => {
  throwIfAborted(signal, message);
  if (!signal) {
    return await promise;
  }

  // Prevent unhandled rejection if the signal aborts before the underlying promise rejects.
  promise.catch(() => undefined);

  let handleAbort: (() => void) | null = null;
  try {
    const abortPromise = new Promise<never>((_, reject) => {
      handleAbort = () => {
        onAbort?.();
        reject(createAbortError(message));
      };
      signal.addEventListener("abort", handleAbort, { once: true });
    });
    return await Promise.race([promise, abortPromise]);
  } finally {
    if (handleAbort) {
      signal.removeEventListener("abort", handleAbort);
    }
  }
};
