/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { UploadedReferenceImage } from "@/shared/lib";
import { isAbortError } from "@/shared/lib";

const DEFAULT_READ_ERROR_MESSAGE = "Failed to read image file";
const FORMAT_INACTIVE_ERROR_MESSAGE =
  "Could not attach reference image: target format is no longer active";

const formatUploadSuccessMessage = (fileName: string): string =>
  `Reference image loaded: ${fileName}`;

export interface ReferenceUploadDeps {
  getActiveFormatId: () => string;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  readImage: (
    file: File,
    options: { signal: AbortSignal }
  ) => Promise<UploadedReferenceImage>;
  setReferenceImage: (
    formatId: string,
    image: UploadedReferenceImage
  ) => boolean;
}

export interface ReferenceUploadController {
  abort: () => void;
  getServerSnapshot: () => boolean;
  getSnapshot: () => boolean;
  subscribe: (listener: () => void) => () => void;
  upload: (file: File) => Promise<boolean>;
}

/**
 * Creates an isolated, abort-safe controller coordinating reference image uploads
 * across multiple UI entry points without relying on module-level singletons.
 */
export const createReferenceUploadController = (
  deps: ReferenceUploadDeps
): ReferenceUploadController => {
  let activeController: AbortController | null = null;
  const listeners = new Set<() => void>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener();
    }
  };

  const abort = (): void => {
    if (!activeController) {
      return;
    }
    activeController.abort();
    activeController = null;
    notify();
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        abort();
      }
    };
  };

  const getSnapshot = (): boolean => activeController !== null;

  const getServerSnapshot = (): boolean => false;

  const upload = async (file: File): Promise<boolean> => {
    abort();
    const controller = new AbortController();
    activeController = controller;
    notify();

    const targetFormatId = deps.getActiveFormatId();
    try {
      const uploaded = await deps.readImage(file, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) {
        return false;
      }
      const applied = deps.setReferenceImage(targetFormatId, uploaded);
      if (!applied) {
        deps.onError(FORMAT_INACTIVE_ERROR_MESSAGE);
        return false;
      }
      deps.onSuccess(formatUploadSuccessMessage(file.name));
      return true;
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) {
        return false;
      }
      deps.onError(
        err instanceof Error ? err.message : DEFAULT_READ_ERROR_MESSAGE
      );
      return false;
    } finally {
      if (activeController === controller) {
        activeController = null;
        notify();
      }
    }
  };

  return {
    abort,
    getServerSnapshot,
    getSnapshot,
    subscribe,
    upload,
  };
};
